import { createHmac, timingSafeEqual } from 'node:crypto'

export type BillingPlan = 'monitor' | 'agency'
export type BillingConfig = {
  enabled: true
  launchVerified: true
  secretKey: string
  webhookSecret: string
  apiVersion: string
  baseUrl: string
  prices: Record<BillingPlan, string>
  portalConfiguration?: string
}
export type StripeTransport = (url: string, init: RequestInit) => Promise<Response>
type StripeRecord = Record<string, unknown>

export class BillingUnavailableError extends Error {}

/** Configuration alone is not evidence that the hosted launch gates passed. */
export function getBillingConfig(env: Record<string, string | undefined> = process.env): BillingConfig {
  if (env.BILLING_ENABLED !== 'true' || env.BILLING_LAUNCH_VERIFIED !== 'true') {
    throw new BillingUnavailableError('Paid monitoring has not launched. Billing is disabled.')
  }
  const { STRIPE_SECRET_KEY: secretKey, STRIPE_WEBHOOK_SECRET: webhookSecret, STRIPE_API_VERSION: apiVersion,
    STRIPE_MONITOR_PRICE_ID: monitor, STRIPE_AGENCY_PRICE_ID: agency, LEGIBLY_BASE_URL: baseUrl } = env
  if (!secretKey || !/^sk_(test|live)_/.test(secretKey) || !webhookSecret?.startsWith('whsec_') ||
    !apiVersion || !/^\d{4}-\d{2}-\d{2}(\.[a-z]+)?$/.test(apiVersion) ||
    !monitor?.startsWith('price_') || !agency?.startsWith('price_') || monitor === agency || !baseUrl) {
    throw new BillingUnavailableError('Billing configuration is incomplete.')
  }
  let origin: URL
  try { origin = new URL(baseUrl) } catch { throw new BillingUnavailableError('Billing return URL is invalid.') }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
  if (origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/' ||
    (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && local && env.NODE_ENV !== 'production'))) {
    throw new BillingUnavailableError('Billing requires a trusted HTTPS origin.')
  }
  return { enabled: true, launchVerified: true, secretKey, webhookSecret, apiVersion, baseUrl: origin.origin,
    prices: { monitor, agency }, portalConfiguration: env.STRIPE_PORTAL_CONFIGURATION_ID || undefined }
}

function assertEnabled(config: BillingConfig) {
  if (config.enabled !== true || config.launchVerified !== true) throw new BillingUnavailableError('Billing is disabled.')
}
function identifier(value: unknown, prefix: string): string {
  if (typeof value !== 'string' || value.length > 255 || !new RegExp(`^${prefix}[A-Za-z0-9_]+$`).test(value)) {
    throw new Error('Stripe returned an invalid identifier.')
  }
  return value
}
function object(value: unknown): StripeRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Stripe returned an invalid object.')
  return value as StripeRecord
}
function reference(value: unknown, prefix: string): string {
  return identifier(typeof value === 'string' ? value : object(value).id, prefix)
}
function idempotencyKey(kind: string, accountId: string, operationId: string) {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(accountId) || !/^[A-Za-z0-9_-]{8,100}$/.test(operationId)) {
    throw new Error('A stable server-generated operation identifier is required.')
  }
  return `${kind}:${accountId}:${operationId}`
}
async function stripeRequest(config: BillingConfig, path: string, options: {
  method?: 'GET' | 'POST'; body?: URLSearchParams; key?: string; transport?: StripeTransport
} = {}): Promise<StripeRecord> {
  assertEnabled(config)
  const response = await (options.transport ?? fetch)(`https://api.stripe.com/v1/${path}`, {
    method: options.method ?? 'GET',
    headers: { Authorization: `Bearer ${config.secretKey}`, 'Stripe-Version': config.apiVersion,
      ...(options.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(options.key ? { 'Idempotency-Key': options.key } : {}) },
    body: options.body?.toString(),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error(`Billing provider request failed (${response.status}).`)
  return object(await response.json())
}
function stripeHostedUrl(value: unknown, hostname: string): string {
  if (typeof value !== 'string') throw new Error('Stripe returned no hosted page URL.')
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.hostname !== hostname || url.username || url.password) {
    throw new Error('Stripe returned an unexpected hosted page URL.')
  }
  return url.href
}

/** Amounts, price IDs, customer mapping and return origins must never come from browser input. */
export async function createCheckout(config: BillingConfig, input: {
  accountId: string; customerId: string; plan: BillingPlan; operationId: string
}, transport?: StripeTransport): Promise<{ id: string; url: string }> {
  assertEnabled(config)
  const price = config.prices[input.plan]
  if (!price) throw new Error('Unknown billing plan.')
  const body = new URLSearchParams({ mode: 'subscription', customer: identifier(input.customerId, 'cus_'),
    'line_items[0][price]': identifier(price, 'price_'), 'line_items[0][quantity]': '1',
    client_reference_id: input.accountId, 'subscription_data[metadata][accountId]': input.accountId,
    success_url: `${config.baseUrl}/dashboard?billing=return`, cancel_url: `${config.baseUrl}/dashboard?billing=cancelled` })
  const session = await stripeRequest(config, 'checkout/sessions', {
    method: 'POST', body, key: idempotencyKey('checkout', input.accountId, input.operationId), transport,
  })
  return { id: identifier(session.id, 'cs_'), url: stripeHostedUrl(session.url, 'checkout.stripe.com') }
}
export async function createPortal(config: BillingConfig, input: {
  accountId: string; customerId: string; operationId: string
}, transport?: StripeTransport): Promise<{ url: string }> {
  const body = new URLSearchParams({ customer: identifier(input.customerId, 'cus_'), return_url: `${config.baseUrl}/dashboard` })
  if (config.portalConfiguration) body.set('configuration', config.portalConfiguration)
  const session = await stripeRequest(config, 'billing_portal/sessions', {
    method: 'POST', body, key: idempotencyKey('portal', input.accountId, input.operationId), transport,
  })
  return { url: stripeHostedUrl(session.url, 'billing.stripe.com') }
}

export type StripeEvent = { id: string; type: string; data: { object: StripeRecord } }
/** Call with unmodified request.text(), before JSON parsing. No live service required. */
export function verifyWebhook(rawBody: string, signature: string | null, secret: string, now = Date.now()): StripeEvent {
  if (Buffer.byteLength(rawBody, 'utf8') > 1024 * 1024 || !signature || signature.length > 4096 || !secret.startsWith('whsec_')) {
    throw new Error('Invalid webhook signature.')
  }
  const parts = signature.split(',').map(part => part.trim())
  const timestamps = parts.filter(part => part.startsWith('t=')).map(part => part.slice(2))
  if (timestamps.length !== 1 || !/^\d{1,12}$/.test(timestamps[0])) throw new Error('Invalid webhook timestamp.')
  const timestamp = Number(timestamps[0])
  if (!Number.isSafeInteger(timestamp) || Math.abs(Math.floor(now / 1000) - timestamp) > 300) {
    throw new Error('Expired webhook signature.')
  }
  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest()
  const signatures = parts.filter(part => part.startsWith('v1=')).map(part => part.slice(3)).filter(value => /^[\da-f]{64}$/i.test(value))
  if (!signatures.some(value => timingSafeEqual(expected, Buffer.from(value, 'hex')))) throw new Error('Invalid webhook signature.')
  const value = object(JSON.parse(rawBody))
  const data = object(value.data)
  if (typeof value.type !== 'string') throw new Error('Invalid webhook event.')
  return { id: identifier(value.id, 'evt_'), type: value.type, data: { object: object(data.object) } }
}

export type SubscriptionSnapshot = {
  subscriptionId: string; customerId: string; plan: BillingPlan | null; status: string
  cancelAtPeriodEnd: boolean; periodEnd: number | null; entitled: boolean
}
export interface BillingRepository {
  /** False only for a completed event or one already owned by a durable retry queue. */
  claimWebhook(eventId: string): Promise<boolean>
  findAccountByCustomer(customerId: string): Promise<{ accountId: string; customerId: string } | null>
  /** MUST atomically apply this authoritative snapshot and mark eventId processed. */
  applySubscription(input: { eventId: string; accountId: string; snapshot: SubscriptionSnapshot }): Promise<void>
  /** Release a failed claim so provider retry can perform reconciliation again. */
  releaseWebhook(eventId: string): Promise<void>
}
const subscriptionEvents = new Set(['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'])
const invoiceEvents = new Set(['invoice.paid', 'invoice.payment_failed'])
function subscriptionReference(event: StripeEvent): string | null {
  const item = event.data.object
  if (subscriptionEvents.has(event.type)) return identifier(item.id, 'sub_')
  if (event.type === 'checkout.session.completed') return item.subscription ? reference(item.subscription, 'sub_') : null
  if (invoiceEvents.has(event.type)) {
    if (item.subscription) return reference(item.subscription, 'sub_')
    const parent = item.parent ? object(item.parent) : null
    const details = parent?.subscription_details ? object(parent.subscription_details) : null
    return details?.subscription ? reference(details.subscription, 'sub_') : null
  }
  return null
}
/**
 * Re-fetch current provider state. Stale event snapshots never grant access.
 * Durable adapters must serialize reconciliation per subscription/customer; see readiness doc.
 */
export async function reconcileWebhook(config: BillingConfig, event: StripeEvent, repository: BillingRepository,
  transport?: StripeTransport): Promise<{ status: 'ignored' | 'duplicate' | 'applied'; snapshot?: SubscriptionSnapshot }> {
  assertEnabled(config)
  const subscriptionId = subscriptionReference(event)
  if (!subscriptionId) return { status: 'ignored' }
  if (!await repository.claimWebhook(event.id)) return { status: 'duplicate' }
  try {
    const subscription = await stripeRequest(config, `subscriptions/${encodeURIComponent(subscriptionId)}`, { transport })
    if (identifier(subscription.id, 'sub_') !== subscriptionId) throw new Error('Subscription response did not match the event.')
    const customerId = reference(subscription.customer, 'cus_')
    const account = await repository.findAccountByCustomer(customerId)
    const metadata = subscription.metadata ? object(subscription.metadata) : {}
    if (!account || account.customerId !== customerId || metadata.accountId !== account.accountId) {
      throw new Error('Subscription customer does not match a Legibly account.')
    }
    const items = object(subscription.items)
    if (!Array.isArray(items.data) || items.data.length !== 1) throw new Error('Expected exactly one subscription price.')
    const item = object(items.data[0])
    const priceId = reference(item.price, 'price_')
    const plan = (Object.entries(config.prices) as [BillingPlan, string][]).find(([, price]) => price === priceId)?.[0] ?? null
    const status = typeof subscription.status === 'string' ? subscription.status : 'unknown'
    const candidateEnd = item.current_period_end ?? subscription.current_period_end
    const periodEnd = typeof candidateEnd === 'number' && Number.isFinite(candidateEnd) ? candidateEnd : null
    const snapshot: SubscriptionSnapshot = {
      subscriptionId, customerId, plan, status, cancelAtPeriodEnd: subscription.cancel_at_period_end === true,
      periodEnd, entitled: plan !== null && ['active', 'trialing'].includes(status),
    }
    await repository.applySubscription({ eventId: event.id, accountId: account.accountId, snapshot })
    return { status: 'applied', snapshot }
  } catch (error) {
    await repository.releaseWebhook(event.id)
    throw error
  }
}

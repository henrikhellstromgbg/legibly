import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import { createCheckout, createPortal, getBillingConfig, reconcileWebhook, verifyWebhook,
  type BillingRepository, type StripeEvent, type StripeTransport, type SubscriptionSnapshot } from './billing.ts'

const env = {
  BILLING_ENABLED: 'true', BILLING_LAUNCH_VERIFIED: 'true', NODE_ENV: 'test',
  STRIPE_SECRET_KEY: 'sk_test_fixture', STRIPE_WEBHOOK_SECRET: 'whsec_fixture', STRIPE_API_VERSION: '2025-06-30.basil',
  STRIPE_MONITOR_PRICE_ID: 'price_monitor', STRIPE_AGENCY_PRICE_ID: 'price_agency', LEGIBLY_BASE_URL: 'https://legibly.se',
}
const config = getBillingConfig(env)
const NOW = 1800000000000
function event(type = 'customer.subscription.updated', id = 'evt_first'): StripeEvent {
  return { id, type, data: { object: { id: 'sub_current', status: 'active' } } }
}
function subscription(status = 'active', overrides: Record<string, unknown> = {}) {
  return { id: 'sub_current', customer: 'cus_one', status, metadata: { accountId: 'account_one' }, cancel_at_period_end: false,
    items: { data: [{ price: { id: 'price_monitor' }, current_period_end: 1900000000 }] }, ...overrides }
}
function signed(raw: string, timestamp = Math.floor(NOW / 1000)) {
  return `t=${timestamp},v1=${createHmac('sha256', env.STRIPE_WEBHOOK_SECRET).update(`${timestamp}.${raw}`).digest('hex')}`
}
class TestRepository implements BillingRepository {
  claims = new Set<string>()
  applied: { eventId: string; accountId: string; snapshot: SubscriptionSnapshot }[] = []
  releases: string[] = []
  account: { accountId: string; customerId: string } | null = { accountId: 'account_one', customerId: 'cus_one' }
  async claimWebhook(id: string) { if (this.claims.has(id)) return false; this.claims.add(id); return true }
  async findAccountByCustomer() { return this.account }
  async applySubscription(input: { eventId: string; accountId: string; snapshot: SubscriptionSnapshot }) { this.applied.push(input) }
  async releaseWebhook(id: string) { this.claims.delete(id); this.releases.push(id) }
}

test('billing remains disabled unless both explicit gates and all required settings exist', () => {
  assert.throws(() => getBillingConfig({}), /disabled/)
  assert.throws(() => getBillingConfig({ ...env, BILLING_ENABLED: 'false' }), /disabled/)
  assert.throws(() => getBillingConfig({ ...env, BILLING_LAUNCH_VERIFIED: undefined }), /disabled/)
  for (const key of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_API_VERSION', 'STRIPE_MONITOR_PRICE_ID', 'STRIPE_AGENCY_PRICE_ID', 'LEGIBLY_BASE_URL']) {
    assert.throws(() => getBillingConfig({ ...env, [key]: undefined }), key)
  }
  assert.throws(() => getBillingConfig({ ...env, STRIPE_AGENCY_PRICE_ID: env.STRIPE_MONITOR_PRICE_ID }))
  assert.throws(() => getBillingConfig({ ...env, LEGIBLY_BASE_URL: 'http://legibly.se' }), /HTTPS/)
  assert.throws(() => getBillingConfig({ ...env, LEGIBLY_BASE_URL: 'https://user:password@legibly.se' }))
  assert.throws(() => getBillingConfig({ ...env, LEGIBLY_BASE_URL: 'https://legibly.se/untrusted-path' }))
  assert.throws(() => getBillingConfig({ ...env, NODE_ENV: 'production', LEGIBLY_BASE_URL: 'http://localhost:3002' }))
  assert.equal(getBillingConfig({ ...env, LEGIBLY_BASE_URL: 'http://localhost:3002' }).baseUrl, 'http://localhost:3002')
})

test('checkout uses server prices, stored customer, trusted return URLs and stable idempotency', async () => {
  const calls: { url: string; init: RequestInit }[] = []
  const transport: StripeTransport = async (url, init) => { calls.push({ url, init }); return Response.json({ id: 'cs_test_one', url: 'https://checkout.stripe.com/c/pay/test_one' }) }
  const input = { accountId: 'account_one', customerId: 'cus_one', plan: 'monitor' as const, operationId: 'operation_one' }
  const result = await createCheckout(config, input, transport)
  await createCheckout(config, input, transport)
  assert.equal(result.url, 'https://checkout.stripe.com/c/pay/test_one')
  assert.equal(calls[0].url, 'https://api.stripe.com/v1/checkout/sessions')
  const body = new URLSearchParams(String(calls[0].init.body))
  assert.equal(body.get('line_items[0][price]'), 'price_monitor')
  assert.equal(body.get('customer'), 'cus_one')
  assert.equal(body.get('mode'), 'subscription')
  assert.equal(body.get('subscription_data[metadata][accountId]'), 'account_one')
  assert.equal(body.get('success_url'), 'https://legibly.se/dashboard?billing=return')
  const firstHeaders = new Headers(calls[0].init.headers), secondHeaders = new Headers(calls[1].init.headers)
  assert.equal(firstHeaders.get('Stripe-Version'), env.STRIPE_API_VERSION)
  assert.equal(firstHeaders.get('Idempotency-Key'), secondHeaders.get('Idempotency-Key'))
  await assert.rejects(createCheckout(config, { ...input, plan: 'untrusted' as 'monitor' }, transport), /Unknown/)
  await assert.rejects(createCheckout(config, { ...input, operationId: '' }, transport), /operation identifier/)
  await assert.rejects(createCheckout(config, input, async () => Response.json({ id: 'cs_test_one', url: 'https://evil.example/pay' })), /unexpected/)
})

test('portal supports provider self-service navigation without granting entitlements', async () => {
  let body = new URLSearchParams()
  const result = await createPortal({ ...config, portalConfiguration: 'bpc_cancel_enabled' }, { accountId: 'account_one', customerId: 'cus_one', operationId: 'portal_op_one' }, async (url, init) => {
    assert.equal(url, 'https://api.stripe.com/v1/billing_portal/sessions')
    body = new URLSearchParams(String(init.body))
    return Response.json({ url: 'https://billing.stripe.com/p/session/test_one' })
  })
  assert.equal(result.url, 'https://billing.stripe.com/p/session/test_one')
  assert.equal(body.get('customer'), 'cus_one')
  assert.equal(body.get('configuration'), 'bpc_cancel_enabled')
  assert.equal(body.get('return_url'), 'https://legibly.se/dashboard')
})

test('raw webhook signatures require exact body and bounded timestamps, support key rotation', () => {
  const raw = JSON.stringify(event())
  assert.deepEqual(verifyWebhook(raw, signed(raw), env.STRIPE_WEBHOOK_SECRET, NOW), event())
  assert.equal(verifyWebhook(raw, `${signed(raw)},v1=${'00'.repeat(32)}`, env.STRIPE_WEBHOOK_SECRET, NOW).id, 'evt_first')
  assert.throws(() => verifyWebhook(raw + ' ', signed(raw), env.STRIPE_WEBHOOK_SECRET, NOW), /signature/)
  assert.throws(() => verifyWebhook(raw, signed(raw), 'whsec_wrong', NOW), /signature/)
  assert.throws(() => verifyWebhook(raw, signed(raw, Math.floor(NOW / 1000) - 301), env.STRIPE_WEBHOOK_SECRET, NOW), /Expired/)
  assert.throws(() => verifyWebhook(raw, signed(raw, Math.floor(NOW / 1000) + 301), env.STRIPE_WEBHOOK_SECRET, NOW), /Expired/)
  assert.throws(() => verifyWebhook(raw, `t=0,${signed(raw)}`, env.STRIPE_WEBHOOK_SECRET, NOW), /timestamp/)
  assert.throws(() => verifyWebhook(raw, `t=${NOW / 1000},v1=garbage`, env.STRIPE_WEBHOOK_SECRET, NOW), /signature/)
  assert.throws(() => verifyWebhook('x'.repeat(1024 * 1024 + 1), signed(raw), env.STRIPE_WEBHOOK_SECRET, NOW), /signature/)
})

test('duplicate signed events apply once and do not fetch the provider again', async () => {
  const repository = new TestRepository()
  let calls = 0
  const transport: StripeTransport = async () => { calls++; return Response.json(subscription()) }
  const verified = verifyWebhook(JSON.stringify(event()), signed(JSON.stringify(event())), env.STRIPE_WEBHOOK_SECRET, NOW)
  assert.equal((await reconcileWebhook(config, verified, repository, transport)).status, 'applied')
  assert.equal((await reconcileWebhook(config, verified, repository, transport)).status, 'duplicate')
  assert.equal(calls, 1)
  assert.equal(repository.applied.length, 1)
})

test('failed reconciliation releases the claim and the same event can retry', async () => {
  const repository = new TestRepository()
  await assert.rejects(reconcileWebhook(config, event(), repository, async () => new Response('', { status: 503 })), /503/)
  assert.deepEqual(repository.releases, ['evt_first'])
  assert.equal(repository.applied.length, 0)
  assert.equal((await reconcileWebhook(config, event(), repository, async () => Response.json(subscription()))).status, 'applied')
})

test('old events reconcile current cancellation and failed-payment state instead of stale payloads', async () => {
  const repository = new TestRepository()
  let current = subscription('active', { cancel_at_period_end: true })
  const transport: StripeTransport = async () => Response.json(current)
  const scheduledCancellation = await reconcileWebhook(config, event('customer.subscription.updated', 'evt_cancel'), repository, transport)
  assert.equal(scheduledCancellation.snapshot?.entitled, true)
  assert.equal(scheduledCancellation.snapshot?.cancelAtPeriodEnd, true)
  current = subscription('canceled')
  const oldActiveEvent = await reconcileWebhook(config, event('customer.subscription.created', 'evt_old_active'), repository, transport)
  assert.equal(oldActiveEvent.snapshot?.entitled, false)
  assert.equal(oldActiveEvent.snapshot?.status, 'canceled')
  current = subscription('past_due')
  const oldPaidInvoice: StripeEvent = { id: 'evt_old_paid', type: 'invoice.paid', data: { object: { parent: { subscription_details: { subscription: 'sub_current' } } } } }
  assert.equal((await reconcileWebhook(config, oldPaidInvoice, repository, transport)).snapshot?.entitled, false)
})

test('tenant/customer mismatches and incorrect subscription responses cannot mutate access', async () => {
  for (const value of [subscription('active', { metadata: { accountId: 'other_account' } }), subscription('active', { customer: 'cus_other' }), subscription('active', { id: 'sub_other' })]) {
    const repository = new TestRepository()
    await assert.rejects(reconcileWebhook(config, event(), repository, async () => Response.json(value)))
    assert.equal(repository.applied.length, 0)
    assert.deepEqual(repository.releases, ['evt_first'])
  }
  const unknown = new TestRepository(); unknown.account = null
  await assert.rejects(reconcileWebhook(config, event(), unknown, async () => Response.json(subscription())), /does not match/)
})

test('unknown prices explicitly revoke entitlement and unrelated events do no work', async () => {
  const repository = new TestRepository()
  const result = await reconcileWebhook(config, event(), repository, async () => Response.json(subscription('active', { items: { data: [{ price: 'price_unrecognised' }] } })))
  assert.equal(result.snapshot?.plan, null)
  assert.equal(result.snapshot?.entitled, false)
  const ignored = await reconcileWebhook(config, event('customer.updated', 'evt_unrelated'), repository, async () => { throw new Error('must not fetch') })
  assert.equal(ignored.status, 'ignored')
})

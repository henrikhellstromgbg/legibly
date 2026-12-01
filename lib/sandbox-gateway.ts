import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { safeFetch, NetworkPolicyError, type SafeFetchOptions } from './network.ts'

const DAY = 86400000
export const GATEWAY_PATH = '/api/scanner/fetch'
export const GATEWAY_LIMITS = { requests: 300, bytes: 15 * 1024 * 1024, response: 1024 * 1024, input: 4096 }
export type GatewayCapability = { jobId: string; nonce: string; expiresAtMs: number }
function signature(payload: string, secret: string) { return createHmac('sha256', secret).update(payload).digest('base64url') }
export function issueGatewayCapability(jobId: string, secret: string, now = Date.now()) {
  if (secret.length < 32 || !jobId || jobId.length > 200) throw new Error('Invalid scanner capability configuration.')
  const payload = Buffer.from(JSON.stringify({ jobId, nonce: randomBytes(24).toString('hex'), expiresAtMs: now + 120000 })).toString('base64url')
  return `${payload}.${signature(payload, secret)}`
}
export function verifyGatewayCapability(token: string, secret: string, now = Date.now()): GatewayCapability {
  if (secret.length < 32 || token.length > 1024) throw new Error('Invalid scanner capability.')
  const [payload, signed, extra] = token.split('.')
  if (!payload || !signed || extra) throw new Error('Invalid scanner capability.')
  const expected = Buffer.from(signature(payload, secret)), actual = Buffer.from(signed)
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error('Invalid scanner capability.')
  const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString()) as GatewayCapability
  if (typeof parsed.jobId !== 'string' || !/^[a-f0-9]{48}$/.test(parsed.nonce) || !Number.isSafeInteger(parsed.expiresAtMs) || parsed.expiresAtMs <= now || parsed.expiresAtMs > now + 120000) throw new Error('Expired scanner capability.')
  return parsed
}
/** Assets are allowed; obvious state-changing and credential-bearing URLs are not. */
export function validateGatewayTarget(url: URL) {
  let path: string
  try { path = decodeURIComponent(url.pathname) } catch { throw new NetworkPolicyError('Invalid target encoding.') }
  if (/\/(?:logout|log-out|signout|sign-out|unsubscribe|delete|remove|destroy|checkout|cart|basket|submit|purchase)(?:\/|$)/i.test(path) ||
      [...url.searchParams.keys()].some(key => /^(?:action|do|delete|remove|logout|token|nonce|password|session|auth|submit|add-to-cart)$/i.test(key))) throw new NetworkPolicyError('Target is outside the read-only scan policy.')
}
type Dependencies = {
  secret: string
  consumeBudget: (key: string, limit: number, windowMs: number, now: number, amount?: number) => unknown | Promise<unknown>
  releaseBudget: (key: string, windowMs: number, now: number, amount: number) => unknown | Promise<unknown>
  fetcher?: typeof safeFetch
  now?: number
}
async function boundedInput(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) throw new Error('Missing request.')
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break
      size += part.value.length
      if (size > GATEWAY_LIMITS.input) { await reader.cancel(); throw new Error('Request exceeds limit.') }
      chunks.push(part.value)
    }
  } finally { reader.releaseLock() }
  return JSON.parse(Buffer.concat(chunks).toString()) as { url?: unknown; method?: unknown }
}
export async function handleGatewayRequest(request: Request, deps: Dependencies): Promise<Response> {
  const headers = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' }
  let capability: GatewayCapability
  try { capability = verifyGatewayCapability(request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '', deps.secret, deps.now) }
  catch { return Response.json({ error: 'Invalid or expired scan capability.' }, { status: 401, headers }) }
  try {
    const input = await boundedInput(request)
    if (typeof input.url !== 'string' || !['GET', 'HEAD'].includes(String(input.method))) throw new Error('Only GET and HEAD targets are supported.')
    const key = `sandbox:${capability.nonce}`
    await deps.consumeBudget(`${key}:requests`, GATEWAY_LIMITS.requests, DAY, capability.expiresAtMs)
    const options: SafeFetchOptions = { method: input.method as 'GET' | 'HEAD', maxBytes: GATEWAY_LIMITS.response, timeoutMs: 10000, responseMode: 'binary', followRedirects: false, validateTarget: validateGatewayTarget }
    // The policy runs here as well as at the pinned socket boundary (also when a test fetcher is injected).
    validateGatewayTarget(new URL(input.url))
    // Reserve the maximum upstream response BEFORE opening a socket. Concurrent
    // assets cannot overspend the transfer budget. Failed requests retain their
    // reservation because bytes may already have crossed the network.
    await deps.consumeBudget(`${key}:bytes`, GATEWAY_LIMITS.bytes, DAY, capability.expiresAtMs, GATEWAY_LIMITS.response)
    const result = await (deps.fetcher ?? safeFetch)(input.url, options)
    const bodyBase64 = result.bodyBase64 ?? Buffer.from(result.body).toString('base64')
    const bytes = Buffer.byteLength(bodyBase64, 'base64')
    if (bytes > GATEWAY_LIMITS.response) throw new Error('Response exceeds limit.')
    if (bytes < GATEWAY_LIMITS.response) await deps.releaseBudget(`${key}:bytes`, DAY, capability.expiresAtMs, GATEWAY_LIMITS.response - bytes)
    // Preserve rendering/security semantics, while omitting cookies, credentials,
    // hop-by-hop fields and transport length. Bodies remain raw encoded bytes.
    const allowed = new Set(['content-type', 'location', 'content-language', 'content-encoding', 'content-security-policy', 'content-security-policy-report-only', 'x-content-type-options', 'access-control-allow-origin', 'access-control-allow-credentials', 'cross-origin-resource-policy', 'cross-origin-embedder-policy', 'cross-origin-opener-policy', 'referrer-policy'])
    const responseHeaders = Object.fromEntries(Object.entries(result.headers).filter(([name]) => allowed.has(name.toLowerCase())))
    return Response.json({ status: result.status, headers: responseHeaders, bodyBase64 }, { headers })
  } catch (error) {
    // Machine-readable, allowlisted reasons help the scanner explain a failed main
    // document. Never return upstream bodies, raw error messages or private addresses.
    const message = error instanceof Error ? error.message : ''
    const code = /timeout|timed out/i.test(message) ? 'timeout'
      : /byte limit|exceed|allowance|budget|limit/i.test(message) ? 'resource-limit'
      : error instanceof NetworkPolicyError ? 'network-policy' : 'unavailable'
    return Response.json({ error: 'The target was blocked, unavailable or exceeded the scan budget.', code }, { status: 422, headers })
  }
}

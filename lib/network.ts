import { lookup } from 'node:dns/promises'
import { request as httpRequest, type ClientRequest, type IncomingMessage } from 'node:http'
import { request as httpsRequest, type RequestOptions } from 'node:https'
import { isIP } from 'node:net'

export class NetworkPolicyError extends Error {
  constructor(message: string) { super(message); this.name = 'NetworkPolicyError' }
}

export type Resolver = (hostname: string) => Promise<{ address: string; family: number }[]>
export type PinnedTarget = { url: URL; address: string; family: 4 | 6 }
export type RequestFunction = (options: RequestOptions, callback: (response: IncomingMessage) => void) => ClientRequest
const defaultResolver: Resolver = hostname => lookup(hostname, { all: true, verbatim: true })

/** Conservative global-unicast allow list. Reserved/documentation/transition ranges are excluded. */
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b, c] = address.split('.').map(Number)
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 0 || b === 168 || (b === 88 && c === 99))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113))
  }
  if (isIP(address) !== 6 || !/^[23]/i.test(address)) return false
  const [first, second = '0'] = address.toLowerCase().split(':')
  const a = parseInt(first, 16), b = parseInt(second || '0', 16)
  return !(a === 0x2001 && (b < 0x200 || b === 0xdb8)) &&
    a !== 0x2002 && !(a === 0x3fff && b < 0x1000)
}

export async function validatePublicUrl(value: string, resolver: Resolver = defaultResolver): Promise<PinnedTarget> {
  let url: URL
  try { url = new URL(value) } catch { throw new NetworkPolicyError('Enter a valid public HTTP or HTTPS URL.') }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
    (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80'))) {
    throw new NetworkPolicyError('Only public HTTP/HTTPS URLs on standard ports without credentials are allowed.')
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  const name = hostname.replace(/\.$/, '')
  if (name === 'localhost' || /\.(localhost|local|internal|home|test|invalid)$/.test(name)) {
    throw new NetworkPolicyError('Private and local network targets are blocked.')
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const addresses = isIP(hostname) ? [{ address: hostname, family: isIP(hostname) }] : await Promise.race([
      resolver(hostname),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new NetworkPolicyError('DNS lookup timed out.')), 3000) }),
    ])
    if (!addresses.length || addresses.some(item => !isPublicAddress(item.address) || item.family !== isIP(item.address))) {
      throw new NetworkPolicyError('Private, reserved and mixed public/private network targets are blocked.')
    }
    // The returned address, not the hostname, is passed to the socket. Never resolve twice.
    const address = addresses[0]
    url.hash = ''
    return { url, address: address.address, family: address.family as 4 | 6 }
  } catch (error) {
    if (error instanceof NetworkPolicyError) throw error
    throw new NetworkPolicyError('This website could not be resolved.')
  } finally { clearTimeout(timer) }
}

export type SafeFetchResult = { url: string; status: number; headers: Record<string, string>; body: string; bodyBase64?: string }
export type SafeFetchOptions = {
  method?: 'GET' | 'HEAD'; maxBytes?: number; timeoutMs?: number; maxRedirects?: number; allowedOrigin?: string
  responseMode?: 'text' | 'binary'
  followRedirects?: boolean
  resolver?: Resolver
  /** Trusted caller policy checked before every redirect hop and DNS/socket work. */
  validateTarget?: (url: URL) => void
  /** Dependency injection for deterministic socket-boundary tests; never accept from request input. */
  request?: RequestFunction
}
const redirects = new Set([301, 302, 303, 307, 308])

function requestPinned(target: PinnedTarget, options: SafeFetchOptions, timeoutMs: number): Promise<SafeFetchResult> {
  return new Promise((resolve, reject) => {
    const maxBytes = Math.min(options.maxBytes ?? 1024 * 1024, 5 * 1024 * 1024)
    const request = options.request ?? (target.url.protocol === 'https:' ? httpsRequest : httpRequest)
    const originalHost = target.url.hostname.replace(/^\[|\]$/g, '')
    const req = request({
      protocol: target.url.protocol, hostname: target.address, family: target.family,
      port: target.url.protocol === 'https:' ? 443 : 80,
      servername: isIP(originalHost) ? undefined : originalHost,
      path: target.url.pathname + target.url.search,
      method: options.method ?? 'GET', agent: false,
      headers: { host: target.url.host, 'user-agent': 'Legibly/1.0 (read-only accessibility discovery)', 'accept-encoding': 'identity', accept: 'text/html, application/xml, text/xml;q=0.9, */*;q=0.1' },
    }, response => {
      const headers = Object.fromEntries(Object.entries(response.headers).map(([key, value]) => [key, Array.isArray(value) ? value.join(', ') : value ?? '']))
      const status = response.statusCode ?? 502
      if (redirects.has(status) && headers.location) {
        response.destroy()
        finish(undefined, { url: target.url.href, status, headers, body: '' })
        return
      }
      if (Number(headers['content-length']) > maxBytes) {
        const error = new NetworkPolicyError('Response exceeds the byte limit.')
        finish(error); req.destroy(error)
        return
      }
      let bytes = 0
      const chunks: Buffer[] = []
      response.on('data', (chunk: Buffer) => {
        bytes += chunk.length
        if (bytes > maxBytes) {
          const error = new NetworkPolicyError('Response exceeds the byte limit.')
          finish(error); req.destroy(error); return
        }
        chunks.push(Buffer.from(chunk))
      })
      response.once('error', error => finish(error))
      response.once('aborted', () => finish(new NetworkPolicyError('Response ended before it completed.')))
      response.once('end', () => finish(undefined, { url: target.url.href, status, headers, body: options.responseMode === 'binary' ? '' : Buffer.concat(chunks).toString('utf8'), ...(options.responseMode === 'binary' ? { bodyBase64: Buffer.concat(chunks).toString('base64') } : {}) }))
    })
    let settled = false
    const timer = setTimeout(() => req.destroy(new NetworkPolicyError('Request timed out.')), timeoutMs)
    function finish(error?: Error, result?: SafeFetchResult) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(result!)
    }
    req.once('error', error => finish(error))
    req.end()
  })
}

/** No ambient cookies/authentication, no redirects without revalidation, no second DNS resolution. */
export async function safeFetch(value: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  if (options.method && !['GET', 'HEAD'].includes(options.method)) throw new NetworkPolicyError('Only GET and HEAD are allowed.')
  const deadline = Date.now() + Math.min(options.timeoutMs ?? 10000, 30000)
  const maxRedirects = Math.min(Math.max(options.maxRedirects ?? 3, 0), 5)
  const visited = new Set<string>()
  let next = value
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (options.validateTarget) {
      let candidate: URL
      try { candidate = new URL(next) } catch { throw new NetworkPolicyError('Invalid redirect URL.') }
      options.validateTarget(candidate)
    }
    if (options.allowedOrigin) {
      let origin: string
      try { origin = new URL(next).origin } catch { throw new NetworkPolicyError('Invalid redirect URL.') }
      if (origin !== new URL(options.allowedOrigin).origin) throw new NetworkPolicyError('Cross-origin redirects are outside the selected site.')
    }
    const target = await validatePublicUrl(next, options.resolver)
    if (Date.now() >= deadline) throw new NetworkPolicyError('Request timed out.')
    if (visited.has(target.url.href)) throw new NetworkPolicyError('Redirect loop detected.')
    visited.add(target.url.href)
    const response = await requestPinned(target, options, deadline - Date.now())
    if (options.followRedirects === false || !redirects.has(response.status) || !response.headers.location) return response
    if (hop === maxRedirects) throw new NetworkPolicyError('Redirect limit exceeded.')
    try { next = new URL(response.headers.location, target.url).href } catch { throw new NetworkPolicyError('Invalid redirect target.') }
  }
  throw new NetworkPolicyError('Redirect limit exceeded.')
}

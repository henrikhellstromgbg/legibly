import { createServer, request, type Server, type IncomingMessage, type ServerResponse } from 'node:http'
import { connect as connectSocket, type Socket } from 'node:net'
import { NetworkPolicyError, validatePublicUrl, type PinnedTarget, type Resolver, type RequestFunction } from './network.ts'

export type EgressProxyOptions = {
  resolver?: Resolver
  request?: RequestFunction
  /** Test-only socket factory; the production path connects to the already validated literal IP. */
  connect?: (target: PinnedTarget) => Socket
  maxConnections?: number
  timeoutMs?: number
  maxBytes?: number
}
const hopHeaders = new Set(['connection', 'proxy-connection', 'proxy-authorization', 'proxy-authenticate', 'keep-alive', 'te', 'trailer', 'transfer-encoding', 'upgrade'])
function headersWithoutHop(input: IncomingMessage['headers']) {
  return Object.fromEntries(Object.entries(input).filter(([key]) => !hopHeaders.has(key) && key !== 'authorization'))
}

/**
 * A public-only, DNS-pinned egress gateway. The browser container must have no direct
 * external route. CONNECT is opaque TLS: GET/HEAD enforcement also belongs in the
 * browser interceptor; this gateway is the network boundary, not a TLS inspector.
 */
export function createEgressProxy(options: EgressProxyOptions = {}): Server {
  const maxConnections = options.maxConnections ?? 32
  const maxBytes = options.maxBytes ?? 20 * 1024 * 1024
  const timeoutMs = options.timeoutMs ?? 15000
  let active = 0
  const server = createServer({ maxHeaderSize: 8192, headersTimeout: 10000, requestTimeout: 15000 }, (req, res) => {
    if (!['GET', 'HEAD'].includes(req.method ?? '') || req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) > 0) {
      res.writeHead(405, { connection: 'close', allow: 'GET, HEAD' }); res.end('Read-only requests only.'); return
    }
    if (active >= maxConnections) { res.writeHead(503, { connection: 'close' }); res.end('Egress capacity reached.'); return }
    active++
    let upstream: ReturnType<typeof request> | undefined
    const timer = setTimeout(() => { upstream?.destroy(); res.destroy() }, timeoutMs)
    res.once('close', () => { active--; clearTimeout(timer); upstream?.destroy() })
    void forwardHttp(req, res).catch(error => {
      if (res.headersSent) res.destroy()
      else { res.writeHead(error instanceof NetworkPolicyError ? 403 : 502, { connection: 'close' }); res.end('Egress request blocked or unavailable.') }
    })
    async function forwardHttp(incoming: IncomingMessage, outgoing: ServerResponse) {
      const target = await validatePublicUrl(incoming.url ?? '', options.resolver)
      if (target.url.protocol !== 'http:') throw new NetworkPolicyError('HTTPS requires CONNECT.')
      if (outgoing.destroyed) return
      upstream = (options.request ?? request)({
        hostname: target.address, family: target.family, port: 80, method: incoming.method,
        path: target.url.pathname + target.url.search, agent: false,
        headers: { ...headersWithoutHop(incoming.headers), host: target.url.host, connection: 'close' },
      }, response => {
        if (Number(response.headers['content-length']) > maxBytes) { upstream?.destroy(); outgoing.destroy(); return }
        outgoing.writeHead(response.statusCode ?? 502, { ...headersWithoutHop(response.headers), connection: 'close' })
        let received = 0
        response.on('data', (chunk: Buffer) => {
          received += chunk.length
          if (received > maxBytes) { upstream?.destroy(); outgoing.destroy() }
        })
        response.once('error', () => outgoing.destroy())
        response.once('aborted', () => outgoing.destroy())
        response.pipe(outgoing)
      })
      upstream.once('error', () => {
        if (!outgoing.headersSent) { outgoing.writeHead(502, { connection: 'close' }); outgoing.end('Egress request failed.') }
        else outgoing.destroy()
      })
      upstream.end()
    }
  })
  server.maxConnections = maxConnections
  server.keepAliveTimeout = 1000
  server.maxRequestsPerSocket = 100
  server.on('upgrade', (_req, socket) => socket.destroy())
  server.on('connect', (req, rawClient, head) => {
    const client = rawClient as Socket
    if (active >= maxConnections || head.length > maxBytes) { client.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'); return }
    active++
    let upstream: Socket | undefined
    const timer = setTimeout(() => { upstream?.destroy(); client.destroy() }, timeoutMs)
    client.once('close', () => { active--; clearTimeout(timer); upstream?.destroy() })
    client.once('error', () => { upstream?.destroy() })
    client.once('end', () => { upstream?.destroy(); client.destroy() })
    void (async () => {
      // Authority form only, including mandatory :443. A path/userinfo is never accepted.
      const authority = req.url ?? ''
      if (!/^(?:\[[a-f\d:]+\]|[a-z\d.-]+):443$/i.test(authority)) throw new NetworkPolicyError('Invalid CONNECT authority.')
      const target = await validatePublicUrl(`https://${authority}/`, options.resolver)
      if (client.destroyed) return
      upstream = options.connect ? options.connect(target) : connectSocket({ host: target.address, family: target.family, port: 443 })
      let established = false
      upstream.once('error', () => {
        if (!established && !client.destroyed) client.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n')
        else client.destroy()
      })
      upstream.once('connect', () => {
        if (client.destroyed) { upstream?.destroy(); return }
        established = true
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
        let transferred = head.length
        const count = (chunk: Buffer) => {
          transferred += chunk.length
          if (transferred > maxBytes) { upstream?.destroy(); client.destroy() }
        }
        client.on('data', count)
        upstream!.on('data', count)
        if (head.length) upstream!.write(head)
        client.pipe(upstream!)
        upstream!.pipe(client)
      })
      upstream.once('close', () => client.destroy())
    })().catch(() => { if (!client.destroyed) client.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n') })
  })
  return server
}

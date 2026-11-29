import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer as createTlsServer } from 'node:https'
import { connect } from 'node:net'
import { after, before, test } from 'node:test'
import { Readable } from 'node:stream'
import puppeteer, { type Browser } from 'puppeteer-core'
import type { ClientRequest, IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createEgressProxy } from './egress-proxy.ts'
import type { RequestFunction } from './network.ts'
import { scanAccessibility, validateScanUrl, ScanInputError } from './scanner.ts'

const original = { nodeEnv: process.env.NODE_ENV, proxy: process.env.SCAN_EGRESS_PROXY_URL, isolated: process.env.LEGIBLY_WORKER_ISOLATED, cdp: process.env.BROWSER_CDP_URL }
let daemon: Browser
const observed: { path: string; method: string; address: string }[] = []
const html = (body: string) => `<!doctype html><html lang="en"><head><title>Read-only fixture</title></head><body><main><h1>Fixture</h1>${body}</main></body></html>`
function fixture(path: string): { status: number; content: string; headers: Record<string, string> } {
  let status = 200
  let content = html('<p>Loaded through the gateway.</p>')
  let headers: Record<string, string> = { 'content-type': 'text/html' }
  if (path === '/private-redirect') {
    status = 302; headers.location = 'https://private.example.net/secret'; content = ''
  } else if (path === '/safe-redirect') {
    status = 302; headers.location = '/final'; content = ''
  } else if (path === '/offsite-redirect') {
    status = 302; headers.location = 'https://other.example.net/outside'; content = ''
  } else if (path === '/effects') {
    content = html(`<script>
      fetch('/write', {method:'POST', body:'must-not-send'}).catch(()=>{});
      navigator.sendBeacon('/beacon', 'must-not-send'); window.open('/popup');
      try { new WebSocket('wss://public.example.net/socket') } catch {}
      try { new RTCPeerConnection() } catch {}
      try { new Worker('/worker.js') } catch {}
      try { navigator.serviceWorker.register('/service-worker.js') } catch {}
    </script><img src="http://127.0.0.1/private.png" alt="">`)
  } else if (path === '/request-budget') {
    content = html(Array.from({ length: 205 }, (_, i) => `<img alt="" src="/image-${i}.gif">`).join(''))
  } else if (path === '/byte-budget') {
    content = html(`<p>${'X'.repeat(16 * 1024 * 1024)}</p>`)
  } else if (path.endsWith('.gif')) {
    headers = { 'content-type': 'image/gif' }; content = ''
  }
  return { status, content, headers: { ...headers, 'content-length': String(Buffer.byteLength(content)) } }
}
const upstream: RequestFunction = (options, callback) => {
  const path = String(options.path)
  observed.push({ path, method: String(options.method), address: String(options.hostname) })
  const req = new EventEmitter() as ClientRequest
  req.destroy = (() => req) as ClientRequest['destroy']
  req.end = (() => {
    queueMicrotask(() => {
      const result = fixture(path)
      const response = Readable.from([Buffer.from(result.content)]) as IncomingMessage
      response.statusCode = result.status; response.headers = result.headers
      callback(response)
    })
    return req
  }) as ClientRequest['end']
  return req
}
// Test-only TLS origin. The gateway still validates the requested address before
// its injected socket factory connects to this local fixture; production has no injection.
const certificates = mkdtempSync(join(tmpdir(), 'legibly-egress-fixture-'))
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=public.example.net', '-keyout', join(certificates, 'key.pem'), '-out', join(certificates, 'cert.pem')], { stdio: 'ignore' })
const tls = createTlsServer({ key: readFileSync(join(certificates, 'key.pem')), cert: readFileSync(join(certificates, 'cert.pem')) }, (req, res) => {
  observed.push({ path: req.url ?? '/', method: req.method ?? 'GET', address: '8.8.8.8' })
  const result = fixture(req.url ?? '/')
  res.writeHead(result.status, result.headers); res.end(result.content)
})
const proxy = createEgressProxy({
  // Do not fabricate a working origin for Chrome's unrelated background services.
  // Page mutations to our actual fixture hosts still reach the strict assertions.
  resolver: async hostname => hostname === 'private.example.net'
    ? [{ address: '127.0.0.1', family: 4 }]
    : ['public.example.net', 'other.example.net'].includes(hostname)
      ? [{ address: '8.8.8.8', family: 4 }] : [],
  request: upstream,
  connect: () => connect({ host: '127.0.0.1', port: (tls.address() as AddressInfo).port }),
})
before(async () => {
  await new Promise<void>(resolve => tls.listen(0, '127.0.0.1', resolve))
  await new Promise<void>(resolve => proxy.listen(0, '127.0.0.1', resolve))
  process.env.SCAN_EGRESS_PROXY_URL = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`
  daemon = await puppeteer.launch({
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: [`--proxy-server=${process.env.SCAN_EGRESS_PROXY_URL}`, '--proxy-bypass-list=<-loopback>', '--disable-quic', '--disable-background-networking', '--disable-features=HttpsUpgrades', '--ignore-certificate-errors'],
  })
  const socket = new URL(daemon.wsEndpoint())
  process.env.BROWSER_CDP_URL = `http://${socket.host}`
  process.env.LEGIBLY_WORKER_ISOLATED = 'true'
  Object.assign(process.env, { NODE_ENV: 'production' })
})
after(async () => {
  const restore = (name: string, value?: string) => { if (value === undefined) delete process.env[name]; else process.env[name] = value }
  await daemon?.close()
  restore('BROWSER_CDP_URL', original.cdp)
  restore('NODE_ENV', original.nodeEnv); restore('SCAN_EGRESS_PROXY_URL', original.proxy); restore('LEGIBLY_WORKER_ISOLATED', original.isolated)
  proxy.closeAllConnections()
  await new Promise<void>(resolve => proxy.close(() => resolve()))
  tls.closeAllConnections()
  await new Promise<void>(resolve => tls.close(() => resolve()))
  rmSync(certificates, { recursive: true, force: true })
})

test('production direct execution fails closed before any browser work', async () => {
  const configured = process.env.SCAN_EGRESS_PROXY_URL
  delete process.env.SCAN_EGRESS_PROXY_URL
  try { await assert.rejects(scanAccessibility('https://public.example.net/'), /isolated worker/) }
  finally { process.env.SCAN_EGRESS_PROXY_URL = configured }
  process.env.LEGIBLY_WORKER_ISOLATED = 'false'
  try { await assert.rejects(scanAccessibility('https://public.example.net/'), /isolated worker/) }
  finally { process.env.LEGIBLY_WORKER_ISOLATED = 'true' }
})

test('proxy validation needs no external DNS but still rejects private literals, ports and schemes', async () => {
  assert.equal((await validateScanUrl('http://unresolvable-but-public.example.net/')).hostname, 'unresolvable-but-public.example.net')
  for (const url of ['http://127.0.0.1/', 'http://169.254.169.254/', 'http://localhost/', 'http://public.example.net:8080/', 'wss://public.example.net/']) {
    await assert.rejects(validateScanUrl(url), ScanInputError)
  }
})

test('real Chrome follows safe redirects through the pinned gateway and records scope and costs', async () => {
  const result = await scanAccessibility('https://public.example.net/safe-redirect')
  assert.equal(result.status, 'completed', JSON.stringify({result, observed}))
  assert.equal(result.finalUrl, 'https://public.example.net/final')
  assert.ok(result.metrics.requests >= 2)
  assert.ok(result.metrics.bytes > 0)
  assert.ok(observed.some(item => item.path === '/final' && item.address === '8.8.8.8'))
})

test('a private DNS redirect is blocked by the actual gateway without reaching an outbound socket', async () => {
  const beforeCount = observed.length
  const result = await scanAccessibility('https://public.example.net/private-redirect')
  assert.notEqual(result.status, 'completed')
  assert.equal(result.violations.length, 0)
  assert.equal(result.passes.length, 0)
  assert.ok(!observed.slice(beforeCount).some(item => item.path === '/secret'))
})

test('public scans block POST, beacons, popups, WebSockets, workers and private subresources', async () => {
  const beforeCount = observed.length
  const result = await scanAccessibility('https://public.example.net/effects')
  assert.equal(result.status, 'completed', JSON.stringify({result, observed}))
  const requests = observed.slice(beforeCount)
  assert.ok(requests.every(item => ['GET', 'HEAD'].includes(item.method)), JSON.stringify(requests))
  for (const forbidden of ['/write', '/beacon', '/popup', '/socket', '/worker.js', '/service-worker.js', '/private.png']) {
    assert.ok(!requests.some(item => item.path === forbidden), forbidden)
  }
  assert.ok(result.notTested.some(item => /blocked/i.test(item)))
})

test('request and byte budgets terminate scans instead of returning false passes', async () => {
  const requests = await scanAccessibility('https://public.example.net/request-budget')
  assert.equal(requests.status, 'blocked', requests.error)
  assert.match(requests.error ?? '', /request.*budget/)
  assert.equal(requests.passes.length, 0)
  const bytes = await scanAccessibility('https://public.example.net/byte-budget')
  assert.equal(bytes.status, 'blocked', bytes.error)
  assert.match(bytes.error ?? '', /byte budget/)
  assert.equal(bytes.passes.length, 0)
})


test('site-scoped monitoring blocks cross-origin redirects before scanning the destination', async () => {
  const beforeCount = observed.length
  const result = await scanAccessibility('https://public.example.net/offsite-redirect', { allowedOrigin: 'https://public.example.net' })
  assert.equal(result.status, 'blocked', result.error)
  assert.match(result.error ?? '', /outside the selected site/)
  assert.equal(result.passes.length, 0)
  assert.ok(!observed.slice(beforeCount).some(item => item.path === '/outside'))
})

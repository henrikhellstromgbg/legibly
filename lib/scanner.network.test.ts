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
function fixture(path: string): { status: number; content: string; headers: Record<string, string>; holdOpen?: boolean } {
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
    // Keep DOMContentLoaded pending until the resource-budget abort stops the
    // deferred script. Image request ordering must not decide the scan outcome.
    content = html('<script defer src="/hold-dcl.js"></script>' + Array.from({ length: 205 }, (_, i) => `<img alt="" src="/image-${i}.gif">`).join(''))
  } else if (path === '/hold-dcl.js') {
    return { status: 200, content: '', headers: { 'content-type': 'application/javascript' }, holdOpen: true }
  } else if (path === '/loaded-request-budget') {
    content = html(`<label for="known">Known field</label><input id="known"><input id="missing-label"><script>
      window.addEventListener('DOMContentLoaded', () => setTimeout(() => {
        for (let i = 0; i < 205; i++) { const image = document.createElement('img'); image.alt = ''; image.src = '/late-image-' + i + '.gif'; document.body.append(image) }
      }, 100));
    </script>`)
  } else if (path === '/blank-loaded-request-budget') {
    content = `<!doctype html><html lang="en"><head><title>Blank resource fixture</title></head><body><script>
      window.addEventListener('DOMContentLoaded', () => setTimeout(() => {
        for (let i = 0; i < 205; i++) { const image = document.createElement('img'); image.alt = ''; image.src = '/blank-image-' + i + '.gif'; document.body.append(image) }
      }, 100));
    </script></body></html>`
  } else if (path === '/denied-budget') {
    status = 403
    content = html('<input id="must-not-test">' + Array.from({ length: 205 }, (_, i) => `<img alt="" src="/denied-image-${i}.gif">`).join(''))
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
      const response = (result.holdOpen ? new Readable({ read() {} }) : Readable.from([Buffer.from(result.content)])) as IncomingMessage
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
  res.writeHead(result.status, result.headers)
  if (result.holdOpen) res.flushHeaders()
  else res.end(result.content)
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
  assert.notEqual(result.coverage, 'partial')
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

test('pre-navigation request and main-document byte budgets fail closed without accessibility passes', async () => {
  const beforeCount = observed.length
  const requests = await scanAccessibility('https://public.example.net/request-budget')
  assert.ok(observed.slice(beforeCount).some(request => request.path === '/hold-dcl.js'), 'the deferred script must hold main-document readiness')
  assert.equal(requests.status, 'blocked', requests.error)
  assert.notEqual(requests.coverage, 'partial')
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


test('loaded public DOM retains deterministic findings with explicit partial coverage at the request budget', async () => {
  const beforeCount = observed.length
  const result = await scanAccessibility('https://public.example.net/loaded-request-budget')
  assert.equal(result.status, 'completed', result.error)
  assert.equal(result.coverage, 'partial')
  assert.ok(result.violations.some(finding => finding.id === 'label' && finding.nodes.some(node => node.html.includes('missing-label'))))
  assert.ok(result.notTested.some(reason => /200 request scan budget/.test(reason)))
  assert.ok(result.notTested.some(reason => /already loaded page state/.test(reason)))
  assert.ok(result.inspection)
  assert.ok(observed.slice(beforeCount).length <= 200, 'the partial scan cannot open more than the original outbound request allowance')
})

test('an HTTP-denied main page never becomes partial coverage or receives accessibility passes', async () => {
  const result = await scanAccessibility('https://public.example.net/denied-budget')
  assert.notEqual(result.status, 'completed')
  assert.notEqual(result.coverage, 'partial')
  assert.equal(result.violations.length, 0)
  assert.equal(result.passes.length, 0)
})


test('a blank loaded document cannot be salvaged as a partial accessibility result', async () => {
  const result = await scanAccessibility('https://public.example.net/blank-loaded-request-budget')
  assert.equal(result.status, 'blocked')
  assert.notEqual(result.coverage, 'partial')
  assert.equal(result.violations.length, 0)
  assert.equal(result.passes.length, 0)
})


test('Lighthouse opt-in preserves pinned redirects, one loaded state and mutation/private denial in the real scanner', { timeout: 45000 }, async () => {
  const beforeCount = observed.length
  const result = await scanAccessibility('https://public.example.net/effects', { includeLighthouse: true })
  assert.equal(result.status, 'completed', JSON.stringify({ status: result.status, error: result.error, lighthouse: result.lighthouse }))
  assert.equal(result.lighthouse?.status, 'completed', JSON.stringify(result.lighthouse))
  assert.equal(result.lighthouse?.version, '13.6.0')
  assert.ok(result.lighthouse?.categories.every(category => category.score !== null))
  assert.ok(result.passes.length > 0)
  assert.ok(result.inspection)
  const requests = observed.slice(beforeCount)
  assert.ok(requests.every(item => ['GET', 'HEAD'].includes(item.method)), JSON.stringify(requests))
  for (const forbidden of ['/write', '/beacon', '/popup', '/socket', '/worker.js', '/service-worker.js', '/private.png']) assert.ok(!requests.some(item => item.path === forbidden), forbidden)
  assert.ok(result.metrics.requests <= 200)
  assert.ok(result.metrics.bytes <= 15 * 1024 * 1024)
})

test('Lighthouse opt-in cannot turn a private redirect or denied document into accessibility or performance passes', { timeout: 45000 }, async () => {
  for (const path of ['/private-redirect', '/denied-budget']) {
    const beforeCount = observed.length
    const result = await scanAccessibility(`https://public.example.net${path}`, { includeLighthouse: true })
    assert.notEqual(result.status, 'completed'); assert.equal(result.passes.length, 0)
    assert.equal(result.lighthouse?.status, 'unavailable'); assert.ok(result.lighthouse.categories.every(category => category.score === null))
    assert.ok(!observed.slice(beforeCount).some(item => item.path === '/secret'))
  }
})


test('asynchronous Lighthouse worker startup failure preserves the primary axe scan without pretending Lighthouse passed', { timeout: 10000 }, async () => {
  const originalDirectory = process.cwd(), missingWorkerDirectory = mkdtempSync(join(tmpdir(), 'legibly-no-lighthouse-worker-'))
  try {
    // Reproduce an old snapshot without the trusted worker file; no repository files are changed.
    process.chdir(missingWorkerDirectory)
    const result = await scanAccessibility('https://public.example.net/', { includeLighthouse: true })
    assert.equal(result.status, 'completed', result.error)
    assert.ok(result.passes.length > 0)
    assert.ok(result.inspection)
    assert.equal(result.lighthouse?.status, 'unavailable')
    assert.equal(result.lighthouse?.version, null)
    assert.ok(result.lighthouse.categories.every(category => category.score === null))
  } finally {
    process.chdir(originalDirectory)
    rmSync(missingWorkerDirectory, { recursive: true, force: true })
  }
})

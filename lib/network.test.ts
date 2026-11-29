import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import type { ClientRequest, IncomingMessage } from 'node:http'
import type { RequestOptions } from 'node:https'
import test from 'node:test'
import { isPublicAddress, NetworkPolicyError, safeFetch, validatePublicUrl, type RequestFunction, type Resolver } from './network.ts'

const publicResolver: Resolver = async () => [{ address: '93.184.216.34', family: 4 }]
function transport(responses: { status?: number; headers?: Record<string, string>; chunks?: Buffer[] }[], observed: RequestOptions[]): RequestFunction {
  return (options, callback) => {
    observed.push(options)
    const req = new EventEmitter() as ClientRequest
    let destroyed = false
    req.destroy = (error?: Error) => { destroyed = true; if (error) queueMicrotask(() => req.emit('error', error)); return req }
    req.end = (() => {
      queueMicrotask(() => {
        if (destroyed) return
        const response = responses.shift()!
        const stream = Readable.from(response.chunks ?? [Buffer.from('ok')]) as IncomingMessage
        stream.statusCode = response.status ?? 200
        stream.headers = response.headers ?? {}
        callback(stream)
      })
      return req
    }) as ClientRequest['end']
    return req
  }
}

test('blocks non-public IPv4 and IPv6, including URL-normalised shorthand and special ranges', async () => {
  for (const host of ['127.0.0.1', '127.5.6.7', '0.0.0.0', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '192.0.2.1', '198.51.100.1', '203.0.113.1', '198.18.0.1', '224.0.0.1', '255.255.255.255', '2130706433', '0x7f000001', '[::1]', '[::ffff:127.0.0.1]', '[fc00::1]', '[fe80::1]', '[2001:db8::1]', '[2001::1]', '[2002:7f00:1::]', '[3fff::1]']) {
    await assert.rejects(validatePublicUrl(`http://${host}`), NetworkPolicyError, host)
  }
  assert.ok(isPublicAddress('8.8.8.8'))
  assert.ok(isPublicAddress('2606:4700:4700::1111'))
  assert.ok(isPublicAddress('2001:4860:4860::8888'))
})

test('blocks unsafe protocols, credentials, local names and nonstandard ports before DNS', async () => {
  const resolver: Resolver = async () => { throw new Error('DNS must not run') }
  for (const url of ['file:///etc/passwd', 'ftp://example.com', 'http://user:pass@example.com', 'http://localhost.', 'http://a.local', 'https://example.com:8443', 'http://example.com:443']) {
    await assert.rejects(validatePublicUrl(url, resolver), NetworkPolicyError)
  }
})

test('rejects mixed public/private DNS answers without opening a socket', async () => {
  let connected = false
  await assert.rejects(safeFetch('https://public.example.net', {
    resolver: async () => [{ address: '8.8.8.8', family: 4 }, { address: '10.0.0.1', family: 4 }],
    request: () => { connected = true; throw new Error('must not connect') },
  }), NetworkPolicyError)
  assert.equal(connected, false)
})

test('pins the validated literal IP to the HTTP/TLS request without a second DNS lookup', async () => {
  const observed: RequestOptions[] = []
  let resolutions = 0
  const result = await safeFetch('https://public.example.net/path?q=1#fragment', {
    resolver: async () => [{ address: ++resolutions === 1 ? '8.8.8.8' : '127.0.0.1', family: 4 }],
    request: transport([{}], observed),
  })
  assert.equal(resolutions, 1)
  assert.equal(observed[0].hostname, '8.8.8.8')
  assert.equal(observed[0].servername, 'public.example.net')
  assert.equal((observed[0].headers as Record<string, string>).host, 'public.example.net')
  assert.equal(observed[0].path, '/path?q=1')
  assert.equal(observed[0].agent, false)
  assert.equal(result.url, 'https://public.example.net/path?q=1')
})

test('redirects to private networks never open a second socket', async () => {
  const observed: RequestOptions[] = []
  await assert.rejects(safeFetch('https://public.example.net', {
    resolver: publicResolver,
    request: transport([{ status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }], observed),
  }), NetworkPolicyError)
  assert.equal(observed.length, 1)
})

test('a DNS answer rebinding between redirect hops is revalidated and blocked', async () => {
  const observed: RequestOptions[] = []
  let lookups = 0
  await assert.rejects(safeFetch('https://public.example.net', {
    resolver: async () => [{ address: ++lookups === 1 ? '8.8.8.8' : '127.0.0.1', family: 4 }],
    request: transport([{ status: 302, headers: { location: '/redirected' } }], observed),
  }), NetworkPolicyError)
  assert.equal(lookups, 2)
  assert.equal(observed.length, 1)
})

test('site-scoped fetch blocks cross-origin redirects before DNS or connection', async () => {
  const observed: RequestOptions[] = []
  let lookups = 0
  await assert.rejects(safeFetch('https://public.example.net', {
    allowedOrigin: 'https://public.example.net', resolver: async host => { lookups++; return publicResolver(host) },
    request: transport([{ status: 302, headers: { location: 'https://other.example.net' } }], observed),
  }), /Cross-origin/)
  assert.equal(lookups, 1)
  assert.equal(observed.length, 1)
})

test('same-origin redirects work and repeated URLs or excessive hops stop', async () => {
  const observed: RequestOptions[] = []
  const result = await safeFetch('https://public.example.net', {
    resolver: publicResolver, allowedOrigin: 'https://public.example.net',
    request: transport([{ status: 302, headers: { location: '/final' } }, { chunks: [Buffer.from('final page')] }], observed),
  })
  assert.equal(result.url, 'https://public.example.net/final')
  assert.equal(result.body, 'final page')
  await assert.rejects(safeFetch('https://public.example.net', {
    resolver: publicResolver, request: transport([{ status: 302, headers: { location: '/' } }], []),
  }), /loop/)
  await assert.rejects(safeFetch('https://public.example.net', {
    resolver: publicResolver, maxRedirects: 0,
    request: transport([{ status: 302, headers: { location: '/next' } }], []),
  }), /limit/)
})

test('byte budget stops both declared and streaming oversized responses', async () => {
  for (const response of [{ headers: { 'content-length': '100' } }, { chunks: [Buffer.alloc(4), Buffer.alloc(4)] }]) {
    await assert.rejects(safeFetch('https://public.example.net', {
      resolver: publicResolver, maxBytes: 5, request: transport([response], []),
    }), /byte limit/)
  }
})

test('non-responsive sockets are terminated by an overall deadline', async () => {
  let destroyed = false
  await assert.rejects(safeFetch('https://public.example.net', {
    resolver: publicResolver, timeoutMs: 10,
    request: () => {
      const req = new EventEmitter() as ClientRequest
      req.end = (() => req) as ClientRequest['end']
      req.destroy = (error?: Error) => { destroyed = true; queueMicrotask(() => req.emit('error', error)); return req }
      return req
    },
  }), /timed out/)
  assert.equal(destroyed, true)
})

test('binary gateway mode preserves arbitrary bytes instead of UTF-8 decoding', async () => {
  const raw = Buffer.from([0, 255, 128, 195, 40])
  const response = await safeFetch('https://public.example.net/asset.woff2', {
    resolver: publicResolver, responseMode: 'binary', request: transport([{ chunks: [raw] }], []),
  })
  assert.equal(response.body, '')
  assert.deepEqual(Buffer.from(response.bodyBase64!, 'base64'), raw)
})

test('no-follow mode returns a redirect without resolving or fetching its target', async () => {
  const sockets: RequestOptions[] = []
  const response = await safeFetch('https://public.example.net/', {
    resolver: publicResolver, followRedirects: false, responseMode: 'binary',
    request: transport([{ status: 302, headers: { location: 'http://127.0.0.1/secret' } }], sockets),
  })
  assert.equal(response.status, 302)
  assert.equal(response.headers.location, 'http://127.0.0.1/secret')
  assert.equal(sockets.length, 1)
})

import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { request, type ClientRequest, type IncomingMessage } from 'node:http'
import { connect, type Socket, type AddressInfo } from 'node:net'
import { Duplex, Readable } from 'node:stream'
import type { RequestOptions } from 'node:https'
import test from 'node:test'
import { createEgressProxy, type EgressProxyOptions } from './egress-proxy.ts'
import type { PinnedTarget, RequestFunction, Resolver } from './network.ts'

const resolver: Resolver = async () => [{ address: '8.8.8.8', family: 4 }]
async function withProxy(options: EgressProxyOptions, run: (port: number) => Promise<void>) {
  const server = createEgressProxy(options)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  try { await run((server.address() as AddressInfo).port) }
  finally {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
}
function throughHttp(port: number, path: string, method = 'GET'): Promise<{ status: number; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method, agent: false }, res => {
      const chunks: Buffer[] = []
      res.on('data', chunk => chunks.push(chunk))
      res.once('end', () => resolve({ status: res.statusCode!, body: Buffer.concat(chunks) }))
      res.once('error', reject)
    })
    req.once('error', reject)
    req.end()
  })
}
function throughConnect(port: number, authority: string, payload?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: '127.0.0.1', port })
    let result = ''
    const timer = setTimeout(() => { socket.destroy(); reject(new Error('test CONNECT timeout')) }, 2000)
    socket.once('connect', () => socket.write(`CONNECT ${authority} HTTP/1.1\r\nHost: ${authority}\r\n\r\n`))
    socket.on('data', chunk => {
      result += chunk.toString()
      if (result.includes('200 Connection Established') && payload && !result.includes(payload)) { socket.write(payload); payload = undefined; return }
      if (result.includes('\r\n\r\n') && (!result.startsWith('HTTP/1.1 200') || result.includes('echo-test'))) { clearTimeout(timer); socket.destroy(); resolve(result) }
    })
    socket.once('error', error => { clearTimeout(timer); reject(error) })
    socket.once('close', () => { clearTimeout(timer); if (result) resolve(result) })
  })
}

test('HTTP proxy rejects mutation methods and private addresses before opening outbound sockets', async () => {
  let connected = false
  await withProxy({ resolver, request: () => { connected = true; throw new Error('unexpected socket') } }, async port => {
    assert.equal((await throughHttp(port, 'http://public.example.net/', 'POST')).status, 405)
    assert.equal((await throughHttp(port, 'http://127.0.0.1/')).status, 403)
    assert.equal((await throughHttp(port, 'http://169.254.169.254/')).status, 403)
    assert.equal((await throughHttp(port, 'http://public.example.net:8080/')).status, 403)
  })
  assert.equal(connected, false)
})

test('HTTP proxy connects to the pinned address and preserves binary responses', async () => {
  const observed: RequestOptions[] = []
  const binary = Buffer.from([0, 255, 254, 128, 65])
  const upstream: RequestFunction = (options, callback) => {
    observed.push(options)
    const req = new EventEmitter() as ClientRequest
    req.destroy = (() => req) as ClientRequest['destroy']
    req.end = (() => {
      queueMicrotask(() => {
        const res = Readable.from([binary]) as IncomingMessage
        res.statusCode = 200; res.headers = { 'content-type': 'application/octet-stream' }
        callback(res)
      })
      return req
    }) as ClientRequest['end']
    return req
  }
  await withProxy({ resolver, request: upstream }, async port => {
    const result = await throughHttp(port, 'http://public.example.net/image')
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, binary)
  })
  assert.equal(observed[0].hostname, '8.8.8.8')
  assert.equal((observed[0].headers as Record<string, string>).host, 'public.example.net')
})

test('CONNECT blocks private targets, mixed DNS answers and unsafe authority/ports', async () => {
  let connected = false
  await withProxy({ resolver: async () => [{ address: '8.8.8.8', family: 4 }, { address: '10.0.0.1', family: 4 }], connect: () => { connected = true; throw new Error('unexpected socket') } }, async port => {
    for (const authority of ['127.0.0.1:443', '169.254.169.254:443', 'public.example.net:443', 'public.example.net:80', 'user@public.example.net:443', 'public.example.net:443/path']) {
      assert.match(await throughConnect(port, authority), /403 Forbidden/)
    }
  })
  assert.equal(connected, false)
})

test('CONNECT pins its one DNS answer rather than resolving the host again', async () => {
  let lookups = 0
  const pins: PinnedTarget[] = []
  await withProxy({
    resolver: async () => [{ address: ++lookups === 1 ? '8.8.8.8' : '127.0.0.1', family: 4 }],
    connect: target => {
      pins.push(target)
      const stream = new Duplex({ read() {}, write(chunk, _encoding, callback) { this.push(chunk); callback() } }) as Socket
      queueMicrotask(() => stream.emit('connect'))
      return stream
    },
  }, async port => { assert.match(await throughConnect(port, 'public.example.net:443', 'echo-test'), /echo-test/) })
  assert.equal(lookups, 1)
  assert.equal(pins[0].address, '8.8.8.8')
  assert.equal(pins[0].family, 4)
})

test('CONNECT has hard transfer and lifetime budgets', async () => {
  const echoConnector = () => {
    const stream = new Duplex({ read() {}, write(chunk, _encoding, callback) { this.push(chunk); callback() } }) as Socket
    queueMicrotask(() => stream.emit('connect'))
    return stream
  }
  await withProxy({ resolver, connect: echoConnector, maxBytes: 3, timeoutMs: 100 }, async port => {
    const response = await throughConnect(port, 'public.example.net:443', 'echo-test')
    assert.match(response, /200 Connection Established/)
    assert.ok(!response.includes('echo-test'))
  })
  const start = Date.now()
  await withProxy({ resolver, connect: echoConnector, timeoutMs: 30 }, async port => {
    assert.match(await throughConnect(port, 'public.example.net:443'), /200 Connection Established/)
  })
  assert.ok(Date.now() - start < 1000)
})

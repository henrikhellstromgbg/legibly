import assert from 'node:assert/strict'
import test from 'node:test'
import { handleGatewayRequest, issueGatewayCapability, verifyGatewayCapability, validateGatewayTarget, GATEWAY_LIMITS } from './sandbox-gateway.ts'
import { NetworkPolicyError } from './network.ts'
const secret = 'test-secret-for-scanner-gateway-32-bytes'
const now = 1800000000000
function request(token: string, input: unknown = { url: 'https://example.com/style.css', method: 'GET' }) {
  return new Request('https://preview.example.com/api/scanner/fetch', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(input) })
}
test('capability authenticates bounded lifetime and rejects tampering, expiry and wrong secret', () => {
  const token = issueGatewayCapability('job-1', secret, now)
  assert.equal(verifyGatewayCapability(token, secret, now).jobId, 'job-1')
  assert.throws(() => verifyGatewayCapability(`${token}x`, secret, now))
  assert.throws(() => verifyGatewayCapability(token, secret, now + 120000))
  assert.throws(() => verifyGatewayCapability(token, `${secret}other`, now))
  assert.throws(() => verifyGatewayCapability(token, secret, now - 1))
})
test('read-only policy permits binary assets but rejects action paths and credential parameters', () => {
  validateGatewayTarget(new URL('https://example.com/fonts/a.woff2'))
  for (const target of ['/%64elete/item', '/logout', '/a?token=x', '/a?action=delete']) assert.throws(() => validateGatewayTarget(new URL(target, 'https://example.com')), NetworkPolicyError)
})
test('unauthenticated input is rejected before fetching or charging', async () => {
  const response = await handleGatewayRequest(request('bad'), { secret, now, releaseBudget: () => {}, consumeBudget: () => assert.fail(), fetcher: async () => assert.fail() })
  assert.equal(response.status, 401)
})
test('gateway pins no-follow binary fetch and strips cookies and hop-by-hop response headers', async () => {
  const calls: unknown[][] = []
  const response = await handleGatewayRequest(request(issueGatewayCapability('job-1', secret, now)), {
    secret, now, releaseBudget: () => {}, consumeBudget: (...args) => { calls.push(args) },
    fetcher: async (url, options) => {
      assert.equal(options?.followRedirects, false); assert.equal(options?.responseMode, 'binary')
      assert.equal(options?.maxBytes, 1024 * 1024); assert.equal(options?.validateTarget, validateGatewayTarget)
      return { url, status: 200, headers: { 'set-cookie': 'secret', connection: 'keep-alive', 'content-type': 'font/woff2', 'content-encoding': 'gzip' }, body: '', bodyBase64: Buffer.from([255, 0]).toString('base64') }
    },
  })
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.deepEqual(result.headers, { 'content-type': 'font/woff2', 'content-encoding': 'gzip' })
  assert.equal(calls.length, 2)
  assert.equal(calls[0][3], now + 120000)
  assert.equal(calls[1][4], GATEWAY_LIMITS.response)
  assert.equal(response.headers.get('cache-control'), 'private, no-store')
})
test('gateway rejects oversized input, mutation methods, action URLs and exhausted quotas without fetching', async () => {
  for (const input of [{ url: 'x'.repeat(5000), method: 'GET' }, { url: 'https://example.com', method: 'POST' }, { url: 'https://example.com/logout', method: 'GET' }]) {
    const response = await handleGatewayRequest(request(issueGatewayCapability('job', secret, now), input), { secret, now, releaseBudget: () => {}, consumeBudget: () => {}, fetcher: async () => assert.fail() })
    assert.equal(response.status, 422)
  }
  const response = await handleGatewayRequest(request(issueGatewayCapability('job', secret, now)), { secret, now, releaseBudget: () => {}, consumeBudget: () => { throw new Error('allowance') }, fetcher: async () => assert.fail() })
  assert.equal(response.status, 422)
})
test('gateway uses distributed request and byte limits and never releases over-budget bodies', async () => {
  let charges = 0
  const response = await handleGatewayRequest(request(issueGatewayCapability('job', secret, now)), {
    secret, now, releaseBudget: () => {}, consumeBudget: (_key, limit) => { if (++charges === 2) { assert.equal(limit, GATEWAY_LIMITS.bytes); throw new Error('allowance') } },
    fetcher: async url => ({ url, status: 200, body: 'ok', headers: {} }),
  })
  assert.equal(response.status, 422)
})

test('gateway reports allowlisted failure categories without disclosing upstream details', async () => {
  for (const [error, code] of [
    [new Error('Scan allowance reached.'), 'resource-limit'],
    [new NetworkPolicyError('Response exceeds the byte limit.'), 'resource-limit'],
    [new NetworkPolicyError('DNS lookup timed out.'), 'timeout'],
    [new NetworkPolicyError('Private target 10.1.2.3 blocked.'), 'network-policy'],
    [new Error('Upstream https://user:password@internal/ failed.'), 'unavailable'],
  ] as const) {
    const response = await handleGatewayRequest(request(issueGatewayCapability('job', secret, now)), {
      secret, now, releaseBudget: () => {}, consumeBudget: () => {}, fetcher: async () => { throw error },
    })
    assert.equal(response.status, 422)
    const body = await response.json()
    assert.equal(body.code, code)
    assert.ok(!JSON.stringify(body).includes('password'))
    assert.ok(!JSON.stringify(body).includes('10.1.2.3'))
  }
})

test('concurrent upstream requests reserve transfer allowance before opening sockets', async () => {
  const { Store } = await import('./store.ts')
  const store = new Store(':memory:')
  let fetched = 0
  const token = issueGatewayCapability('parallel-job', secret, now)
  try {
    const responses = await Promise.all(Array.from({ length: 16 }, () => handleGatewayRequest(request(token), {
      secret, now,
      consumeBudget: (...args) => store.consumeBudget(...args),
      releaseBudget: (...args) => store.releaseBudget(...args),
      fetcher: async url => { fetched++; await new Promise(resolve => setTimeout(resolve, 5)); return { url, status: 200, headers: {}, body: '', bodyBase64: Buffer.alloc(GATEWAY_LIMITS.response).toString('base64') } },
    })))
    assert.equal(fetched, 15)
    assert.equal(responses.filter(response => response.status === 200).length, 15)
    assert.equal(responses.filter(response => response.status === 422).length, 1)
  } finally { store.close() }
})
test('successful small assets release unused reservations while failed transfers retain them', async () => {
  const { Store } = await import('./store.ts')
  const store = new Store(':memory:')
  const token = issueGatewayCapability('small-job', secret, now)
  try {
    for (let i = 0; i < 20; i++) {
      const response = await handleGatewayRequest(request(token), {
        secret, now, consumeBudget: (...args) => store.consumeBudget(...args), releaseBudget: (...args) => store.releaseBudget(...args),
        fetcher: async url => ({ url, status: 200, headers: {}, body: 'ok' }),
      })
      assert.equal(response.status, 200)
    }
    for (let i = 0; i < 15; i++) await handleGatewayRequest(request(token), {
      secret, now, consumeBudget: (...args) => store.consumeBudget(...args), releaseBudget: (...args) => store.releaseBudget(...args),
      fetcher: async () => { throw new Error('transfer interrupted') },
    })
    const exhausted = await handleGatewayRequest(request(token), {
      secret, now, consumeBudget: (...args) => store.consumeBudget(...args), releaseBudget: (...args) => store.releaseBudget(...args),
      fetcher: async () => assert.fail('must not open another upstream socket'),
    })
    assert.equal(exhausted.status, 422)
  } finally { store.close() }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { normaliseScanUrl, publicScanLighthouseOption, publicReportPath, readPublicScanAccess, readPublicScan, startPublicScan, waitForPublicScan } from './public-scan.ts'
import { publicAnalyticsPage } from './analytics.ts'
import type { ScanReport } from './scan-types.ts'

const access = { jobId: '9e527840-d199-4e23-a592-fb6fa21c4f1a', token: 'private-capability-0123456789', url: 'https://example.com/contact?source=example', viewport: 'mobile' as const }
const report: ScanReport = { schemaVersion: 1, createdAt: '2026-11-30T12:00:00Z', scope: { selectedUrls: [access.url], viewports: ['mobile'], states: ['initial'], notTested: [] }, pages: [], groups: [], summary: { completed: 1, failed: 0, failedRules: 0, affectedElements: 0, reviewChecks: 0, passedChecks: 1 } }
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

test('report capabilities and submitted addresses round-trip only in the fragment', () => {
  const path = publicReportPath(access), url = new URL(path, 'https://legibly.eu')
  assert.equal(url.pathname, `/report/${access.jobId}`)
  assert.equal(url.search, '')
  assert.doesNotMatch(url.pathname, /private-capability|example\.com/)
  assert.deepEqual(readPublicScanAccess(access.jobId, url.hash), access)
  assert.equal(publicAnalyticsPage(url.href), null)
})

test('malformed or ambiguous access links cannot produce a capability', () => {
  for (const fragment of ['', '#token=short', '#token=private-capability%0Ainjected', `#token=${access.token}&token=${access.token}`, `#token=${access.token}&viewport=large`, `#token=${access.token}&url=javascript%3Aalert(1)`, `#token=${access.token}&url=https%3A%2F%2Fuser%3Apassword%40example.com`]) assert.equal(readPublicScanAccess(access.jobId, fragment), null)
  assert.equal(readPublicScanAccess('../api/scan', `#token=${access.token}`), null)
  assert.throws(() => publicReportPath({ ...access, token: 'bad\nheader-value-here' }))
})

test('URL normalisation preserves the selected page but removes untested fragments', () => {
  assert.equal(normaliseScanUrl(' example.com/path?q=1#menu '), 'https://example.com/path?q=1')
  assert.equal(normaliseScanUrl('http://example.com/'), 'http://example.com/')
  for (const value of ['', 'javascript:alert(1)', 'file:///etc/hosts', 'https://user:password@example.com/', 'x'.repeat(2049)]) assert.throws(() => normaliseScanUrl(value))
})

test('an explicit start makes one same-origin POST and returns a resumable access link', async () => {
  const calls: { url: string; init?: RequestInit }[] = []
  const fetcher: typeof fetch = async (url, init) => { calls.push({ url: String(url), init }); return response({ jobId: access.jobId, token: access.token, status: 'queued' }, 202) }
  const actual = await startPublicScan('example.com/contact?source=example#ignored', 'mobile', { fetcher })
  assert.deepEqual(actual, access)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/scan')
  assert.equal(calls[0].init?.method, 'POST')
  assert.equal(calls[0].init?.referrerPolicy, 'no-referrer')
  assert.equal(calls[0].init?.cache, 'no-store')
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { url: access.url, viewport: 'mobile', includeLighthouse: true })
  assert.doesNotMatch(String(calls[0].init?.body), /private-capability/)
})

test('refresh and polling use GET with a Bearer capability and never create another job', async () => {
  const calls: { url: string; init?: RequestInit }[] = []
  const states = [{ status: 'queued' }, { status: 'running' }, { status: 'completed', report }]
  const fetcher: typeof fetch = async (url, init) => { calls.push({ url: String(url), init }); return response(states.shift()) }
  assert.deepEqual(await readPublicScan(access, { fetcher }), { status: 'queued' })
  assert.deepEqual(await readPublicScan(access, { fetcher }), { status: 'running' })
  assert.deepEqual(await readPublicScan(access, { fetcher }), { status: 'completed', report })
  for (const call of calls) {
    assert.equal(call.init?.method, 'GET')
    assert.equal(call.url, `/api/scan?id=${access.jobId}`)
    assert.doesNotMatch(call.url, /token|example\.com|private-capability/)
    assert.equal(new Headers(call.init?.headers).get('Authorization'), `Bearer ${access.token}`)
    assert.equal(call.init?.cache, 'no-store')
    assert.equal(call.init?.referrerPolicy, 'no-referrer')
  }
})

test('invalid capabilities make no request; errors and expired reports are not invented successes', async () => {
  let calls = 0
  const forbiddenFetch: typeof fetch = async () => { calls++; throw Error('Should not request') }
  await assert.rejects(readPublicScan({ ...access, token: 'bad' }, { fetcher: forbiddenFetch }), /incomplete/)
  assert.equal(calls, 0)
  await assert.rejects(startPublicScan('https://example.com/', 'desktop', { fetcher: async () => response({ error: 'Scan allowance reached.' }, 429) }), /allowance reached/)
  await assert.rejects(startPublicScan('https://example.com/', 'desktop', { fetcher: async () => response({ jobId: access.jobId, token: access.token }, 200) }), /unreadable access/)
  await assert.rejects(readPublicScan(access, { fetcher: async () => response({ error: 'Scan not found or expired.' }, 404) }), /expired/)
  await assert.rejects(readPublicScan(access, { fetcher: async () => response({ status: 'completed', report: {} }) }), /unreadable result/)
  assert.deepEqual(await readPublicScan(access, { fetcher: async () => response({ status: 'failed', error: 'Isolated scanner timed out.' }) }), { status: 'failed', error: 'Isolated scanner timed out.' })
})

test('poll waiting is abortable so navigation cannot leave a poll timer behind', async () => {
  const controller = new AbortController()
  const pending = waitForPublicScan(10000, controller.signal)
  controller.abort(new Error('Navigated away'))
  await assert.rejects(pending, /Navigated away/)
  await assert.rejects(waitForPublicScan(10000, controller.signal), /Navigated away/)
})


test('public Lighthouse request flags accept only explicit booleans and omitted means no extra work', () => {
  assert.equal(publicScanLighthouseOption(undefined), false)
  assert.equal(publicScanLighthouseOption(false), false)
  assert.equal(publicScanLighthouseOption(true), true)
  for (const value of [null, 0, 1, 'true', 'false', {}, []]) assert.throws(() => publicScanLighthouseOption(value), /include Lighthouse/)
})

test('full scanner can explicitly omit Lighthouse and invalid flags make no request', async () => {
  const calls: RequestInit[] = []
  const fetcher: typeof fetch = async (_url, init) => { calls.push(init!); return response({ jobId: access.jobId, token: access.token }, 202) }
  await startPublicScan(access.url, 'desktop', { fetcher, includeLighthouse: false })
  assert.equal(JSON.parse(String(calls[0].body)).includeLighthouse, false)
  for (const value of [null, 'true', 1]) await assert.rejects(startPublicScan(access.url, 'desktop', { fetcher, includeLighthouse: value as unknown as boolean }), /include Lighthouse/)
  assert.equal(calls.length, 1)
})

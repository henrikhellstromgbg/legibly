import test from 'node:test'
import assert from 'node:assert/strict'
import { checkLinks, checkableLink, classifyLink, selectCapturedLinks } from './link-checker.ts'
import { safeFetch, type SafeFetchResult, type RequestFunction } from './network.ts'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import type { ClientRequest, IncomingMessage } from 'node:http'
import type { ScanReport } from './scan-types.ts'
const response = (url: string, status = 200): SafeFetchResult => ({ url, status, headers: {}, body: '' })

test('safe candidate selection preserves query values while excluding actions, files and credentials', () => {
  assert.equal(checkableLink('https://example.com/page?utm_source=site&x=1#section'), 'https://example.com/page?utm_source=site&x=1')
  for (const url of ['javascript:alert(1)', 'https://example.com/logout', 'https://example.com/?action=delete', 'https://example.com/report.pdf', 'https://user:pass@example.com/']) assert.throws(() => checkableLink(url))
})
test('HTTP failures differ from bot/auth restrictions and indeterminate status', () => {
  assert.equal(classifyLink('https://example.com', response('https://example.com/', 204)).status, 'reachable')
  assert.equal(classifyLink('https://example.com', response('https://example.com/', 404)).status, 'http-failure')
  for (const status of [401, 403, 429, 451]) assert.equal(classifyLink('https://example.com', response('https://example.com/', status)).status, 'restricted')
  assert.equal(classifyLink('https://example.com', response('https://example.com/', 304)).status, 'unavailable')
})
test('checks are deduplicated, at most two concurrent and HEAD-only unless unsupported', async () => {
  let active = 0, maximum = 0
  const calls: string[] = []
  const batch = await checkLinks(['https://example.com/a', 'https://example.com/b', 'https://example.com/a', 'https://example.com/c'], { fetcher: async (url, options) => {
    calls.push(`${url}:${options?.method}`); active++; maximum = Math.max(maximum, active)
    assert.equal(options?.maxRedirects, 3); assert.ok((options?.timeoutMs || 0) <= 5000)
    await new Promise(resolve => setTimeout(resolve, 4)); active--
    return response(url, url.endsWith('/b') && options?.method === 'HEAD' ? 405 : 200)
  } })
  assert.equal(batch.results.length, 3); assert.equal(maximum, 2)
  assert.equal(calls.filter(call => call.endsWith(':GET')).length, 1)
  assert.ok(batch.results.every(result => result.status === 'reachable'))
})
test('unsafe destinations are skipped and network errors never become false broken or reachable verdicts', async () => {
  let requested = 0
  const batch = await checkLinks(['https://example.com/logout', 'https://example.com/fails'], { fetcher: async () => { requested++; throw new Error('Request timed out') } })
  assert.equal(requested, 1); assert.equal(batch.results[0].status, 'skipped'); assert.equal(batch.results[1].status, 'unavailable')
  await assert.rejects(checkLinks([], {}))
  await assert.rejects(checkLinks(Array.from({ length: 21 }, (_, n) => `https://example.com/${n}`), {}))
})

test('report-bound selection cannot turn link checks into an arbitrary URL fetch endpoint', () => {
  const report = { pages: [{ inspection: { links: [{ href: 'https://example.com/recorded#section' }, { href: 'https://example.com/logout' }] } }] } as unknown as ScanReport
  assert.deepEqual(selectCapturedLinks(report,['https://example.com/recorded']),['https://example.com/recorded'])
  assert.throws(() => selectCapturedLinks(report,['https://attacker.example/not-in-report']), /outside/)
  assert.throws(() => selectCapturedLinks(report,['http://169.254.169.254/latest/meta-data']), /outside/)
  assert.throws(() => selectCapturedLinks(report,['https://example.com/logout']), /read-only/)
  assert.throws(() => selectCapturedLinks(report,[]), /Choose/)
})

test('a private destination captured in untrusted HTML still fails at the real shared network boundary', async () => {
  const report = { pages: [{ inspection: { links: [{ href: 'http://169.254.169.254/latest/meta-data/' }] } }] } as unknown as ScanReport
  const selection = selectCapturedLinks(report, ['http://169.254.169.254/latest/meta-data/'])
  const result = await checkLinks(selection)
  assert.equal(result.results[0].status, 'unavailable')
  assert.equal(result.results[0].httpStatus, null)
  assert.match(result.results[0].reason, /Private|reserved|network/i)
})

test('an initially safe link cannot redirect to an unsubscribe or action URL before another socket opens', async () => {
  for (const location of ['/unsubscribe?token=private', '/next?action=delete']) {
    const requests: string[] = []
    let dns = 0
    const request: RequestFunction = (options, callback) => {
      requests.push(String(options.path))
      const req = new EventEmitter() as ClientRequest
      req.destroy = ((error?: Error) => { if (error) queueMicrotask(() => req.emit('error', error)); return req })
      req.end = (() => {
        queueMicrotask(() => { const res = Readable.from([]) as IncomingMessage; res.statusCode = 302; res.headers = { location }; callback(res) })
        return req
      }) as ClientRequest['end']
      return req
    }
    const batch = await checkLinks(['https://example.com/safe'], { fetcher: (url, options) => safeFetch(url, { ...options, resolver: async () => { dns++; return [{ address: '8.8.8.8', family: 4 }] }, request }) })
    assert.deepEqual(requests, ['/safe'])
    assert.equal(dns, 1)
    assert.equal(batch.results[0].status, 'unavailable')
    assert.match(batch.results[0].reason, /read-only|policy/i)
  }
})

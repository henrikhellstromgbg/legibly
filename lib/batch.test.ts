import assert from 'node:assert/strict'
import test from 'node:test'
import { runSelectedPages } from './batch.ts'
import { VIEWPORTS, type PageScan, type ScanOptions } from './scan-types.ts'

function page(url: string, options?: ScanOptions): PageScan {
  return {
    schemaVersion: 1, url, finalUrl: url, scannedAt: '2026-11-29T12:00:00.000Z', status: 'completed',
    viewport: VIEWPORTS[options?.viewport ?? 'desktop'], state: 'initial page state',
    engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] },
    violations: [], incomplete: [], passes: [{ id: 'label', title: 'Label' }],
    failedRuleCount: 0, affectedElementCount: 0, notTested: ['Interaction states not tested.'],
    durationMs: 10, metrics: { requests: 1, bytes: 100 },
  }
}

test('executes only unique selected URLs and viewports with one in flight', async () => {
  const calls: string[] = []
  let active = 0, peak = 0
  const report = await runSelectedPages(['https://example.com/', 'https://example.com/#fragment', 'https://example.com/about'], ['desktop', 'mobile'], {
    scan: async (url, options) => {
      active++; peak = Math.max(peak, active)
      calls.push(`${url}:${options?.viewport}`)
      await new Promise(resolve => setTimeout(resolve, 5))
      active--
      return page(url, options)
    },
  })
  assert.equal(calls.length, 4)
  assert.equal(peak, 1)
  assert.equal(report.summary.completed, 4)
  assert.deepEqual(report.scope.selectedUrls, ['https://example.com/', 'https://example.com/about'])
})

test('preserves failed/timeout/blocked page slots instead of silently shrinking coverage', async () => {
  const report = await runSelectedPages(['https://example.com/', 'https://example.com/fail', 'https://example.com/slow', 'https://example.com/private'], ['desktop'], {
    scan: async (url, options) => {
      if (url.endsWith('/fail')) throw new Error('Page returned 503')
      if (url.endsWith('/slow')) throw new Error('Page timed out')
      if (url.endsWith('/private')) { const error = new Error('Private target blocked'); error.name = 'NetworkPolicyError'; throw error }
      return page(url, options)
    },
  })
  assert.deepEqual(report.pages.map(item => item.status), ['completed', 'failed', 'timeout', 'blocked'])
  assert.equal(report.summary.completed, 1)
  assert.equal(report.summary.failed, 3)
  assert.equal(report.pages.length, report.scope.selectedUrls.length)
  assert.ok(report.pages.slice(1).every(item => item.notTested.some(text => text.includes('cannot be treated as resolved'))))
})

test('retains scanner partial failures and rejects scope-escaping redirects', async () => {
  const report = await runSelectedPages(['https://example.com/', 'https://example.com/blocked'], ['mobile'], {
    scan: async (url, options) => url.endsWith('/blocked')
      ? { ...page(url, options), status: 'blocked', error: 'Page blocked' }
      : { ...page(url, options), finalUrl: 'https://other.example/' },
  })
  assert.equal(report.summary.failed, 2)
  assert.match(report.pages[0].error ?? '', /Cross-origin/)
  assert.equal(report.pages[1].error, 'Page blocked')
})

test('enforces same-site selection, page limits, safe URLs and supported viewports before scanning', async () => {
  let calls = 0
  const options = { scan: async (url: string) => { calls++; return page(url) } }
  await assert.rejects(runSelectedPages([], ['desktop'], options))
  await assert.rejects(runSelectedPages(['https://example.com/', 'https://elsewhere.example/'], ['desktop'], options), /same origin/)
  await assert.rejects(runSelectedPages(['https://example.com/', 'https://example.com/about'], ['desktop'], { ...options, maxPages: 1 }), /at most 1/)
  await assert.rejects(runSelectedPages(['https://example.com/logout'], ['desktop'], options), /read-only/)
  await assert.rejects(runSelectedPages(['https://example.com/'], [], options), /viewports/)
  await assert.rejects(runSelectedPages(['https://example.com/'], ['tablet' as 'desktop'], options), /viewports/)
  assert.equal(calls, 0)
})

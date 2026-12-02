import test from 'node:test'
import assert from 'node:assert/strict'
import { authorizedWorkerRequest, hostedWorkerEnabled, processHostedJob } from './hosted-worker.ts'
import type { Repository } from './repository.ts'
import type { Job } from './store.ts'
import type { PageScan, ScanReport } from './scan-types.ts'

const page: PageScan = {
  schemaVersion: 1, url: 'https://example.com/', finalUrl: 'https://example.com/',
  scannedAt: '2026-11-29T10:00:00Z', status: 'completed', viewport: { name: 'desktop', width: 1280, height: 800 },
  state: 'initial page state', engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] },
  violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0,
  notTested: ['Other states'], durationMs: 12, metrics: { requests: 1, bytes: 100 },
}

function fixture(overrides: Partial<Job> = {}) {
  const job: Job = {
    id: 'job-1', accountId: null, siteId: null, urls: [page.url], viewports: ['desktop'],
    status: 'running', attempts: 1, leaseToken: 'lease', leaseUntil: null, reportId: null,
    error: null, createdAt: '', availableAt: '', completedPages: [], ...overrides,
  }
  const events: string[] = []
  let report: ScanReport | undefined
  const adapter = {
    async claimJob(workerId: string, now: number, leaseMs: number, preferred?: string) {
      assert.ok(workerId); assert.ok(now); assert.equal(leaseMs, 180000)
      events.push(`claim:${preferred || 'next'}`); return job
    },
    async renewLease() { events.push('renew'); return true },
    async saveJobPage(id: string, lease: string, result: PageScan) {
      assert.equal(id, job.id); assert.equal(lease, job.leaseToken)
      events.push('checkpoint'); job.completedPages!.push(result)
      return { complete: job.completedPages!.length === job.urls.length * job.viewports.length, pages: job.completedPages! }
    },
    async completeJob(id: string, lease: string, result: ScanReport) {
      assert.equal(id, job.id); assert.equal(lease, job.leaseToken)
      events.push('complete'); report = result
    },
    async failJob(id: string, lease: string, error: string, _now?: number, retryAllowed?: boolean) {
      assert.equal(retryAllowed, !!job.accountId)
      assert.equal(id, job.id); assert.equal(lease, job.leaseToken)
      events.push(`fail:${error}`)
    },
    async getSite() { return { origin: 'https://example.com', verifiedAt: '2026-11-29', verificationToken: 'verification' } },
  }
  return { job, adapter, store: adapter as unknown as Repository, events, report: () => report }
}

test('hosted dispatch is opt-in on Vercel; internal worker uses a dedicated constant-time secret check', () => {
  assert.equal(hostedWorkerEnabled({ VERCEL: '1' }), false)
  assert.equal(hostedWorkerEnabled({ LEGIBLY_SANDBOX_ENABLED: 'true' }), false)
  assert.equal(hostedWorkerEnabled({ VERCEL: '1', LEGIBLY_SANDBOX_ENABLED: 'true' }), true)
  const request = (authorization: string) => new Request('https://example.com/api/internal/worker', { headers: { authorization, origin: 'https://another.example' } })
  assert.equal(authorizedWorkerRequest(request('Bearer worker'), { WORKER_SECRET: 'worker' }), true)
  assert.equal(authorizedWorkerRequest(request('Bearer cron'), { CRON_SECRET: 'cron' }), true)
  assert.equal(authorizedWorkerRequest(request('Bearer wrong'), { WORKER_SECRET: 'worker' }), false)
  assert.equal(authorizedWorkerRequest(request('Bearer '), {}), false)
})

test('one hosted public unit awaits claim, captured evidence and final persistence for the requested job', async () => {
  const f = fixture()
  await processHostedJob(f.store, { preferredJobId: f.job.id, scan: async (url, options, context) => {
    assert.deepEqual(f.events, ['claim:job-1']); assert.equal(url, page.url)
    assert.equal(options.includeInspection, true); assert.equal(options.viewport, 'desktop'); assert.equal(context.jobId, f.job.id)
    return page
  } })
  assert.deepEqual(f.events, ['claim:job-1', 'checkpoint', 'complete'])
  assert.equal(f.report()?.summary.completed, 1)
})

test('public page inventory survives the checkpoint and report JSON transport', async () => {
  const f = fixture()
  const inspection = {
    version: 1 as const, headings: [{ level: 1, text: 'Captured page heading', selector: 'h1', html: '<h1>Captured page heading</h1>' }],
    images: [], links: [], forms: [], metadata: { title: 'Page', description: [], language: 'en', canonical: [], viewport: [], robots: [] },
    mainText: 'Captured page heading', textSource: 'main' as const, totals: { headings: 1, images: 0, links: 0, forms: 0 }, truncated: [], limitations: [],
  }
  await processHostedJob(f.store, { scan: async (_url, options) => {
    assert.equal(options.includeInspection, true)
    return JSON.parse(JSON.stringify({ ...page, inspection }))
  } })
  assert.deepEqual(f.job.completedPages?.[0].inspection, inspection)
  assert.deepEqual(JSON.parse(JSON.stringify(f.report())).pages[0].inspection, inspection)
})

test('multi-page job executes one missing viewport, checkpoints and stops without premature completion', async () => {
  const f = fixture({ urls: [page.url, 'https://example.com/other'], viewports: ['desktop', 'mobile'], completedPages: [page] })
  let runs = 0
  await processHostedJob(f.store, { scan: async (url, options) => {
    runs++; assert.equal(url, page.url); assert.equal(options.viewport, 'mobile')
    return { ...page, viewport: { name: 'mobile', width: 390, height: 844 } }
  } })
  assert.equal(runs, 1); assert.deepEqual(f.events, ['claim:next', 'checkpoint']); assert.equal(f.report(), undefined)
})

test('all checkpoints survive a completion crash and recovery needs no browser execution', async () => {
  const f = fixture({ completedPages: [page] })
  await processHostedJob(f.store, { scan: async () => { throw new Error('must not launch') } })
  assert.deepEqual(f.events, ['claim:next', 'complete']); assert.equal(f.report()?.pages.length, 1)
})

test('private scans reverify ownership before the browser and omit public page inspection', async () => {
  const denied = fixture({ accountId: 'account', siteId: 'site' })
  await processHostedJob(denied.store, { verify: async () => false, scan: async () => { throw new Error('must not launch') } })
  assert.match(denied.events.at(-1)!, /^fail:Domain ownership/)
  const f = fixture({ accountId: 'account', siteId: 'site' })
  await processHostedJob(f.store, { verify: async (origin, token) => {
    assert.equal(origin, 'https://example.com'); assert.equal(token, 'verification'); return true
  }, scan: async (_url, options) => {
    assert.equal(options.includeInspection, false); assert.equal(options.allowedOrigin, 'https://example.com'); return page
  } })
  assert.equal(f.report()?.summary.completed, 1)
})

test('an asynchronous lease renewal failure fences checkpoint and report completion', async context => {
  const f = fixture()
  const realSetInterval = globalThis.setInterval
  let heartbeat: (() => void) | undefined
  context.mock.method(globalThis, 'setInterval', (callback: () => void) => {
    heartbeat = callback; return realSetInterval(() => {}, 60000)
  })
  f.adapter.renewLease = async () => { await Promise.resolve(); return false }
  await processHostedJob(f.store, { scan: async () => { heartbeat!(); return page } })
  assert.deepEqual(f.events, ['claim:next', 'fail:The isolated scanner could not complete this check. Please try again later.'])
  assert.equal(f.report(), undefined)
})

test('unsupported checkpoint stores are rejected before claiming; browser errors enter bounded repository retry handling', async () => {
  const f = fixture()
  await assert.rejects(processHostedJob({ ...f.store, saveJobPage: undefined }), /persistent page checkpoints/)
  assert.deepEqual(f.events, [])
  await processHostedJob(f.store, { scan: async () => { throw new Error('Sandbox startup failed.') } })
  assert.deepEqual(f.events, ['claim:next', 'fail:The isolated scanner could not complete this check. Please try again later.'])
})

test('an unavailable requested job launches no sandbox and does not claim an unrelated job', async () => {
  const f = fixture()
  const store = { ...f.store, claimJob: async (_worker: string, _now?: number, _lease?: number, preferred?: string) => {
    assert.equal(preferred, 'already-claimed'); return null
  } }
  assert.equal(await processHostedJob(store, { preferredJobId: 'already-claimed', scan: async () => { throw new Error('must not launch') } }), false)
  assert.deepEqual(f.events, [])
})

test('Lighthouse request survives the public queue and durable page checkpoint without changing axe counts', async () => {
  const f = fixture({ includeLighthouse: true })
  const lighthouse = { status: 'unavailable', version: null, error: 'Timed out' } as unknown as NonNullable<PageScan['lighthouse']>
  await processHostedJob(f.store, { scan: async (_url, options) => {
    assert.equal(options.includeLighthouse, true)
    return { ...page, lighthouse }
  } })
  assert.deepEqual(f.job.completedPages?.[0].lighthouse, lighthouse)
  assert.deepEqual(f.report()?.pages[0].lighthouse, lighthouse)
  assert.equal(f.report()?.summary.completed, 1)
  assert.equal(f.report()?.summary.failedRules, 0)
})

test('old jobs and standalone inventory scans do not implicitly gain a Lighthouse run', async () => {
  for (const includeLighthouse of [undefined, false]) {
    const f = fixture({ includeLighthouse })
    await processHostedJob(f.store, { scan: async (_url, options) => {
      assert.equal(options.includeLighthouse, undefined)
      return page
    } })
    assert.equal(f.report()?.summary.completed, 1)
  }
})

import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Store, type Job } from './store.ts'
import { VIEWPORTS, type ScanReport } from './scan-types.ts'

const NOW = Date.parse('2026-11-29T12:00:00Z')
const DAY = 86400000
const makeAccount = (store: Store, email = 'owner@example.com') => store.createAccount(email, 'server-only-password-hash', NOW)
function reportFor(job: Job, failure = false): ScanReport {
  const finding = { id: 'label', title: 'Label controls', description: 'A form control needs a name.', impact: 'serious' as const, tags: ['wcag2a'], helpUrl: 'https://dequeuniversity.com/rules/axe/4.11/label', count: 1, nodes: [{ target: ['#name'], html: '<input id="name">', failureSummary: 'Missing label.' }], guidance: { en: 'Add a label.', sv: 'Lägg till en etikett.' } }
  return { schemaVersion: 1, createdAt: new Date(NOW).toISOString(), scope: { selectedUrls: job.urls, viewports: job.viewports, states: ['initial'], notTested: ['Interaction states'] }, groups: [], summary: { completed: job.urls.length * job.viewports.length, failed: 0, failedRules: failure ? 1 : 0, affectedElements: failure ? 1 : 0, reviewChecks: 0, passedChecks: 1 }, pages: job.urls.flatMap(url => job.viewports.map(viewport => ({ schemaVersion: 1 as const, url, finalUrl: url, scannedAt: new Date(NOW).toISOString(), status: 'completed' as const, viewport: VIEWPORTS[viewport], state: 'initial', engine: { name: 'axe-core' as const, version: '4.11.2', tags: ['wcag2a'] }, violations: failure ? [finding] : [], incomplete: [], passes: [{ id: 'image-alt', title: 'Images have alternative text.' }], failedRuleCount: failure ? 1 : 0, affectedElementCount: failure ? 1 : 0, notTested: ['Interaction states'], durationMs: 12, metrics: { requests: 1, bytes: 100 } }))) }
}
function setupSite(store: Store, email = 'owner@example.com') {
  const account = makeAccount(store, email)
  const site = store.createSite(account.id, 'https://example.com', 'Example', NOW)
  store.markSiteVerified(account.id, site.id, NOW)
  return { account, site }
}

test('account/site/session lifecycle enforces tenant isolation and expiring opaque sessions', () => {
  const store = new Store(':memory:')
  try {
    const a = makeAccount(store), b = makeAccount(store, 'other@example.com')
    const site = store.createSite(a.id, 'https://example.com', 'Example', NOW)
    assert.equal(store.getSite(b.id, site.id), null)
    assert.deepEqual(store.listSites(b.id), [])
    assert.throws(() => store.updateSite(b.id, site.id, { name: 'Hijacked' }, NOW), /not found/)
    store.deleteSite(b.id, site.id)
    assert.equal(store.getSite(a.id, site.id)?.name, 'Example')
    assert.throws(() => store.updateSite(a.id, site.id, { monitoring: true }, NOW), /Verify/)
    assert.throws(() => store.updateSite(a.id, site.id, { urls: ['https://other.example/'] }, NOW), /belong/)
    const session = store.createSession(a.id, NOW)
    assert.ok(session.length >= 43)
    assert.equal(store.getSession(session, NOW)?.id, a.id)
    assert.equal(store.getSession(session, NOW + 31 * DAY), null)
    store.revokeSession(session)
    assert.equal(store.getSession(session, NOW), null)
    const another = store.createSession(a.id, NOW)
    store.deleteAccount(a.id)
    assert.equal(store.getSession(another, NOW), null)
    assert.equal(store.getSite(a.id, site.id), null)
  } finally { store.close() }
})

test('selected page and monthly execution budgets are enforced transactionally', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    const urls = Array.from({ length: 25 }, (_, i) => `https://example.com/page-${i}`)
    store.updateSite(account.id, site.id, { urls }, NOW)
    assert.throws(() => store.updateSite(account.id, site.id, { urls: [...urls, 'https://example.com/extra'] }, NOW), /limit/)
    const first = store.enqueueSiteScan(account.id, site.id, { now: NOW, scheduledKey: 'test-0' })
    for (let i = 1; i < 7; i++) store.enqueueSiteScan(account.id, site.id, { now: NOW, scheduledKey: `test-${i}` })
    assert.deepEqual(store.usageFor(account.id, NOW), { used: 350, limit: 350 })
    assert.throws(() => store.enqueueSiteScan(account.id, site.id, { now: NOW, scheduledKey: 'over-budget' }), /allowance/)
    assert.equal(store.listJobs(account.id).length, 7)
    assert.equal(store.enqueueSiteScan(account.id, site.id, { now: NOW, scheduledKey: 'test-0' }).id, first.id)
  } finally { store.close() }
})

test('manual rescan limits and preview expiration do not become unbounded access', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    store.enqueueSiteScan(account.id, site.id, { now: NOW }) // first baseline
    store.enqueueSiteScan(account.id, site.id, { now: NOW }) // additional rescan 1
    store.enqueueSiteScan(account.id, site.id, { now: NOW }) // additional rescan 2
    assert.throws(() => store.enqueueSiteScan(account.id, site.id, { now: NOW }), /allowance/)
    assert.equal(store.usageFor(account.id, NOW).used, 6)
    assert.throws(() => store.enqueueSiteScan(account.id, site.id, { now: NOW + 15 * DAY, scheduledKey: 'expired' }), /preview/)
  } finally { store.close() }
})

test('queue lease recovery survives store restart, rejects stale completion and bounds retries', () => {
  const dir = mkdtempSync(join(tmpdir(), 'legibly-store-'))
  const filename = join(dir, 'test.sqlite')
  let store = new Store(filename)
  try {
    const { account, site } = setupSite(store)
    const queued = store.enqueueSiteScan(account.id, site.id, { now: NOW })
    const first = store.claimJob('first-worker', NOW, 1000)!
    assert.equal(first.id, queued.id)
    assert.equal(first.attempts, 1)
    store.close(); store = new Store(filename)
    const second = store.claimJob('replacement-worker', NOW + 1001, 1000)!
    assert.equal(second.attempts, 2)
    assert.notEqual(first.leaseToken, second.leaseToken)
    assert.throws(() => store.completeJob(first.id, first.leaseToken!, reportFor(first), NOW + 1002), /lease/)
    assert.equal(store.failJob(first.id, first.leaseToken!, 'stale', NOW + 1002), false)
    assert.equal(store.failJob(second.id, second.leaseToken!, 'temporary failure', NOW + 1002), true)
    const third = store.claimJob('third-worker', NOW + 12000, 1000)!
    assert.equal(third.attempts, 3)
    store.failJob(third.id, third.leaseToken!, 'last failure', NOW + 12001)
    assert.equal(store.getJob(account.id, third.id)?.status, 'failed')
    assert.equal(store.claimJob('fourth-worker', NOW + 30000), null)
    assert.equal(store.usageFor(account.id, NOW).used, 6)
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }) }
})

test('reports stay private; shares expire/revoke and site deletion cascades', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    const other = makeAccount(store, 'other@example.com')
    store.enqueueSiteScan(account.id, site.id, { now: NOW })
    const job = store.claimJob('worker', NOW)!
    const saved = store.completeJob(job.id, job.leaseToken!, reportFor(job), NOW)
    assert.equal(store.getReport(other.id, saved.id, NOW), null)
    assert.deepEqual(store.listReports(other.id, site.id, NOW), [])
    assert.throws(() => store.createShare(other.id, saved.id, NOW), /not found/)
    const share = store.createShare(account.id, saved.id, NOW, DAY)
    assert.equal(store.readShare(share.token, NOW)?.id, saved.id)
    assert.equal(store.readShare(share.token, NOW + DAY), null)
    store.revokeShares(other.id, saved.id)
    assert.ok(store.readShare(share.token, NOW))
    store.revokeShares(account.id, saved.id)
    assert.equal(store.readShare(share.token, NOW), null)
    const another = store.createShare(account.id, saved.id, NOW)
    store.deleteSite(account.id, site.id)
    assert.equal(store.getJob(account.id, job.id), null)
    assert.equal(store.getReport(account.id, saved.id, NOW), null)
    assert.equal(store.readShare(another.token, NOW), null)
  } finally { store.close() }
})

test('public report access needs its opaque token; rate limits persist and reset by window', () => {
  const store = new Store(':memory:')
  try {
    const first = store.enqueuePublicScan('client', 'https://example.com', 'desktop', { now: NOW })
    assert.equal(store.getPublicJob(first.job.id, 'wrong', NOW), null)
    store.enqueuePublicScan('client', 'https://example.com', 'mobile', { now: NOW + 1 })
    store.enqueuePublicScan('client', 'https://example.com', 'desktop', { now: NOW + 2 })
    assert.throws(() => store.enqueuePublicScan('client', 'https://example.com', 'desktop', { now: NOW }), /allowance/)
    const job = store.claimJob('worker', NOW)!
    const saved = store.completeJob(job.id, job.leaseToken!, reportFor(job), NOW)
    assert.ok(store.getPublicJob(first.job.id, first.token, NOW)?.report)
    assert.equal(store.getPublicJob(first.job.id, first.token, NOW + DAY), null)
    assert.equal(store.getReport('someone', saved.id, NOW), null)
    store.pruneExpired(NOW + 2 * DAY)
    assert.equal(store.getPublicJob(first.job.id, first.token, NOW), null)
    assert.doesNotThrow(() => store.enqueuePublicScan('client', 'https://example.com', 'desktop', { now: NOW + 2 * DAY }))
  } finally { store.close() }
})

test('deployment free budget cannot be bypassed by changing client identifier', () => {
  const store = new Store(':memory:')
  try {
    for (let i = 0; i < 30; i++) store.enqueuePublicScan(`client${i}`, 'https://example.com', 'desktop', { now: NOW })
    assert.throws(() => store.enqueuePublicScan('new-client', 'https://example.com', 'desktop', { now: NOW }), /allowance/)
  } finally { store.close() }
})

test('weekly schedules deduplicate and queue automatically without a reviewer', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    store.updateSite(account.id, site.id, { monitoring: true }, NOW)
    assert.deepEqual(store.scheduleDueScans(NOW + 7 * DAY), { queued: 1, skipped: 0 })
    assert.deepEqual(store.scheduleDueScans(NOW + 7 * DAY), { queued: 0, skipped: 0 })
    assert.equal(store.listJobs(account.id).length, 1)
  } finally { store.close() }
})

test('email summaries use a durable opt-in outbox with retries and idempotency key', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    store.verifyEmail(store.createEmailVerification(account.id, NOW).token, NOW)
    store.setEmailAlerts(account.id, true)
    store.enqueueSiteScan(account.id, site.id, { now: NOW })
    const first = store.claimJob('worker', NOW)!
    store.completeJob(first.id, first.leaseToken!, reportFor(first), NOW)
    assert.equal(store.claimOutbox(NOW), null)
    store.enqueueSiteScan(account.id, site.id, { now: NOW + 1000 })
    const second = store.claimJob('worker', NOW + 1000)!
    const saved = store.completeJob(second.id, second.leaseToken!, reportFor(second, true), NOW + 1000)
    const message = store.claimOutbox(NOW + 1000)!
    assert.equal(message.idempotencyKey, `report:${saved.id}`)
    assert.equal(message.recipient, account.email)
    assert.equal(store.claimOutbox(NOW + 1001), null)
    store.finishOutbox(message.id, false, NOW + 1001)
    const retry = store.claimOutbox(NOW + 62000)!
    assert.equal(retry.id, message.id)
    assert.equal(retry.attempts, 2)
    store.finishOutbox(message.id, true, NOW + 62000)
    assert.equal(store.claimOutbox(NOW + 200000), null)
  } finally { store.close() }
})

test('generic mutation/discovery budget remains atomic and resets', () => {
  const store = new Store(':memory:')
  try {
    assert.equal(store.consumeBudget('discovery-client', 2, 3600000, NOW).remaining, 1)
    assert.equal(store.consumeBudget('discovery-client', 2, 3600000, NOW).remaining, 0)
    assert.throws(() => store.consumeBudget('discovery-client', 2, 3600000, NOW), /allowance/)
    assert.equal(store.consumeBudget('discovery-client', 2, 3600000, NOW + 3600000).remaining, 1)
  } finally { store.close() }
})

test('plan downgrades cannot execute previously selected excess websites', () => {
  const store = new Store(':memory:')
  try {
    const account = makeAccount(store)
    store.setPlan(account.id, 'agency')
    const first = store.createSite(account.id, 'https://example.com', 'One', NOW)
    const second = store.createSite(account.id, 'https://example.org', 'Two', NOW)
    store.markSiteVerified(account.id, first.id, NOW)
    store.markSiteVerified(account.id, second.id, NOW)
    const job = store.enqueueSiteScan(account.id, first.id, { now: NOW })
    store.setPlan(account.id, 'monitor')
    assert.throws(() => store.enqueueSiteScan(account.id, second.id, { now: NOW }), /current plan/)
    assert.equal(store.claimJob('worker', NOW), null)
    assert.equal(store.getJob(account.id, job.id)?.status, 'failed')
    store.deleteSite(account.id, second.id)
    assert.doesNotThrow(() => store.enqueueSiteScan(account.id, first.id, { now: NOW }))
  } finally { store.close() }
})

test('late outbox failures cannot revive sent mail and deleted reports cancel pending summaries', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    store.verifyEmail(store.createEmailVerification(account.id, NOW).token, NOW)
    store.setEmailAlerts(account.id, true)
    store.enqueueSiteScan(account.id, site.id, { now: NOW })
    const first = store.claimJob('worker', NOW)!
    store.completeJob(first.id, first.leaseToken!, reportFor(first), NOW)
    store.enqueueSiteScan(account.id, site.id, { now: NOW + 1 })
    const second = store.claimJob('worker', NOW + 1)!
    const saved = store.completeJob(second.id, second.leaseToken!, reportFor(second, true), NOW + 1)
    const message = store.claimOutbox(NOW + 1)!
    store.finishOutbox(message.id, true, NOW + 2, message.attempts)
    store.finishOutbox(message.id, false, NOW + 3, message.attempts)
    assert.equal(store.claimOutbox(NOW + 100000), null)
    const share = store.createShare(account.id, saved.id, NOW + 1)
    store.deleteReport(account.id, saved.id)
    assert.equal(store.getReport(account.id, saved.id, NOW + 1), null)
    assert.equal(store.readShare(share.token, NOW + 1), null)
  } finally { store.close() }
})

test('email summaries require verified ownership plus explicit consent; verification expires and cannot replay', () => {
  const store = new Store(':memory:')
  try {
    const account = makeAccount(store)
    assert.equal(account.emailVerified, false)
    assert.equal(account.emailAlerts, false)
    assert.throws(() => store.setEmailAlerts(account.id, true), /Verify your email/)
    const expired = store.createEmailVerification(account.id, NOW)
    assert.equal(expired.expiresAt, new Date(NOW + 3600000).toISOString())
    assert.equal(store.verifyEmail(expired.token, NOW + 3600000), null)
    const older = store.createEmailVerification(account.id, NOW + 3600001)
    const challenge = store.createEmailVerification(account.id, NOW + 3600002)
    assert.equal(store.verifyEmail(older.token, NOW + 3600002), null)
    assert.equal(store.verifyEmail('not-a-token', NOW + 3600002), null)
    const verified = store.verifyEmail(challenge.token, NOW + 3600003)
    assert.equal(verified?.emailVerified, true)
    assert.equal(verified?.emailAlerts, false)
    assert.equal(store.verifyEmail(challenge.token, NOW + 3600004), null)
    store.setEmailAlerts(account.id, true)
    assert.equal(store.getAccount(account.id)?.emailAlerts, true)
    store.setEmailAlerts(account.id, false)
    assert.equal(store.getAccount(account.id)?.emailAlerts, false)
    assert.equal(store.claimOutbox(NOW + 3600005), null)
  } finally { store.close() }
})

test('email verification migrates existing preview accounts without treating old consent as verification', () => {
  const dir = mkdtempSync(join(tmpdir(), 'legibly-migration-'))
  const filename = join(dir, 'test.sqlite')
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as { DatabaseSync: new (filename: string) => { exec(sql: string): void; close(): void } }
  const old = new DatabaseSync(filename)
  old.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,plan TEXT NOT NULL DEFAULT 'preview',trial_until TEXT NOT NULL,email_alerts INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL); INSERT INTO accounts VALUES('old','old@example.com','hash','preview','2026-12-13T12:00:00.000Z',1,'2026-11-29T12:00:00.000Z')")
  old.close()
  const store = new Store(filename)
  let raw = ''
  try {
    assert.equal(store.getAccount('old')?.emailVerified, false)
    assert.equal(store.claimOutbox(NOW), null)
    assert.throws(() => store.setEmailAlerts('old', true), /Verify your email/)
    raw = store.createEmailVerification('old', NOW).token
  } finally { store.close() }
  try {
    assert.equal(readFileSync(filename).includes(Buffer.from(raw)), false, 'raw verification capability must not be stored')
    const reopened = new Store(filename)
    try {
      assert.equal(reopened.verifyEmail(raw, NOW + 1000)?.emailVerified, true)
      assert.equal(reopened.verifyEmail(raw, NOW + 1001), null)
    } finally { reopened.close() }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('recurring affected-element count changes are retained in durable email summaries', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    store.verifyEmail(store.createEmailVerification(account.id, NOW).token, NOW)
    store.setEmailAlerts(account.id, true)
    store.enqueueSiteScan(account.id, site.id, { now: NOW })
    const first = store.claimJob('worker', NOW)!
    store.completeJob(first.id, first.leaseToken!, reportFor(first, true), NOW)
    store.enqueueSiteScan(account.id, site.id, { now: NOW + 1 })
    const second = store.claimJob('worker', NOW + 1)!
    const enlarged = reportFor(second, true)
    for (const page of enlarged.pages) { page.violations[0].count = 100; page.affectedElementCount = 100 }
    store.completeJob(second.id, second.leaseToken!, enlarged, NOW + 1)
    const message = store.claimOutbox(NOW + 1)!
    assert.ok(message)
    const payload = JSON.parse(message.payload) as { changes: { status: string; affectedElements: number; previousAffectedElements: number; affectedElementDelta: number }[] }
    assert.equal(payload.changes[0].status, 'recurring')
    assert.equal(payload.changes[0].affectedElements, 100)
    assert.equal(payload.changes[0].previousAffectedElements, 1)
    assert.equal(payload.changes[0].affectedElementDelta, 99)
  } finally { store.close() }
})

test('baseline allowance remains consumed after old reports/jobs have been pruned', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    store.setPlan(account.id, 'monitor')
    store.enqueueSiteScan(account.id, site.id, { now: NOW })
    const later = NOW + 91 * DAY
    store.pruneExpired(later)
    assert.deepEqual(store.listJobs(account.id), [])
    store.enqueueSiteScan(account.id, site.id, { now: later })
    store.enqueueSiteScan(account.id, site.id, { now: later + 1 })
    assert.throws(() => store.enqueueSiteScan(account.id, site.id, { now: later + 2 }), /allowance/)
    assert.equal(store.usageFor(account.id, later).used, 4)
  } finally { store.close() }
})

test('job completion requires exact URL/viewport coverage and explicitly accepts partial failures', () => {
  const store = new Store(':memory:')
  try {
    const { account, site } = setupSite(store)
    store.updateSite(account.id, site.id, { urls: ['https://example.com/', 'https://example.com/contact'] }, NOW)
    store.enqueueSiteScan(account.id, site.id, { now: NOW })
    const job = store.claimJob('worker', NOW)!
    const full = reportFor(job)
    for (const pages of [[], full.pages.slice(0, -1), full.pages.filter(page => page.viewport.name === 'desktop'), [full.pages[0], full.pages[0], ...full.pages.slice(2)]]) {
      assert.throws(() => store.completeJob(job.id, job.leaseToken!, { ...full, pages }, NOW), /coverage/)
      assert.equal(store.getJob(account.id, job.id)?.status, 'running')
    }
    full.pages[0] = { ...full.pages[0], status: 'failed', finalUrl: null, error: 'Page failed to load', passes: [], violations: [], incomplete: [] }
    full.summary.completed = 3
    full.summary.failed = 1
    const saved = store.completeJob(job.id, job.leaseToken!, full, NOW)
    assert.equal(saved.report.pages.length, 4)
    assert.equal(saved.report.pages[0].status, 'failed')
    assert.equal(saved.report.summary.failed, 1)
    assert.equal(store.getJob(account.id, job.id)?.status, 'completed')
  } finally { store.close() }
})


test('a public hosted failure can terminate immediately instead of waiting for an absent retry dispatcher', () => {
 const store = new Store(':memory:')
 try {
  const queued = store.enqueuePublicScan('failure-fixture', 'https://example.com/', 'desktop', { now: NOW })
  const claimed = store.claimJob('fixture', NOW)!
  assert.equal(store.failJob(claimed.id, claimed.leaseToken!, 'Safe failure', NOW + 1, false), true)
  assert.equal(store.getPublicJob(queued.job.id, queued.token, NOW + 2)?.status, 'failed')
  assert.equal(store.claimJob('retry', NOW + 20000), null)
 } finally { store.close() }
})


test('public Lighthouse opt-in survives restart and lease recovery without changing default jobs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'legibly-lighthouse-job-')), filename = join(dir, 'test.sqlite')
  let store = new Store(filename)
  try {
    const full = store.enqueuePublicScan('full', 'https://example.com/full', 'desktop', { now: NOW, includeLighthouse: true })
    const metadata = store.enqueuePublicScan('metadata', 'https://example.com/meta', 'mobile', { now: NOW })
    assert.equal(full.job.includeLighthouse, true)
    assert.equal(metadata.job.includeLighthouse, false)
    const first = store.claimJob('first', NOW, 1000, full.job.id)!
    assert.equal(first.includeLighthouse, true)
    store.close(); store = new Store(filename)
    const recovered = store.claimJob('second', NOW + 1001, 1000, full.job.id)!
    assert.equal(recovered.includeLighthouse, true)
    assert.equal(recovered.attempts, 2)
    assert.notEqual(recovered.leaseToken, first.leaseToken)
    assert.equal(store.getPublicJob(full.job.id, full.token, NOW + 1002)?.includeLighthouse, true)
    assert.equal(store.claimJob('metadata', NOW + 1002, 1000, metadata.job.id)?.includeLighthouse, false)
    const { account, site } = setupSite(store)
    assert.equal(store.enqueueSiteScan(account.id, site.id, { now: NOW, scheduledKey: 'existing-schedule' }).includeLighthouse, false)
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }) }
})

test('invalid Lighthouse flags do not spend a public scan allowance', () => {
  const store = new Store(':memory:')
  try {
    for (const value of [null, 'true', 1]) assert.throws(() => store.enqueuePublicScan('same-client', 'https://example.com/', 'desktop', { now: NOW, includeLighthouse: value as unknown as boolean }), /include Lighthouse/)
    for (let n = 0; n < 3; n++) assert.doesNotThrow(() => store.enqueuePublicScan('same-client', 'https://example.com/', 'desktop', { now: NOW, includeLighthouse: n === 0 }))
    assert.throws(() => store.enqueuePublicScan('same-client', 'https://example.com/', 'desktop', { now: NOW }), /allowance/)
  } finally { store.close() }
})

test('existing SQLite queue rows migrate to Lighthouse disabled', () => {
  const dir = mkdtempSync(join(tmpdir(), 'legibly-lighthouse-migration-')), filename = join(dir, 'test.sqlite')
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as { DatabaseSync: new (filename: string) => { exec(sql: string): void; close(): void } }
  const old = new DatabaseSync(filename)
  old.exec(readFileSync(new URL('../db/migrations/001_legibly.sql', import.meta.url), 'utf8'))
  old.exec(`INSERT INTO jobs(id,urls,viewports,status,available_at,created_at,expires_at) VALUES('legacy','["https://example.com/"]','["desktop"]','queued','2026-11-29T12:00:00.000Z','2026-11-29T12:00:00.000Z','2026-11-30T12:00:00.000Z')`)
  old.close()
  try {
    const store = new Store(filename)
    try { assert.equal(store.claimJob('worker', NOW, 1000, 'legacy')?.includeLighthouse, false) } finally { store.close() }
    const reopened = new Store(filename)
    try { assert.equal(reopened.claimJob('worker', NOW + 1001, 1000, 'legacy')?.includeLighthouse, false) } finally { reopened.close() }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

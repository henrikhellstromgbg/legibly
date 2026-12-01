import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Store } from './store.ts'
import { PostgresStore, POSTGRES_SCHEMA, POSTGRES_LIGHTHOUSE_MIGRATION, postgresParameters, validateNeonConnectionString, type PgClient, type PgPool, type PgResult } from './postgres-store.ts'
import { VIEWPORTS, type PageScan } from './scan-types.ts'

const NOW = Date.parse('2026-11-29T12:00:00Z')
const job = { id: 'job', account_id: null, site_id: null, urls: '["https://example.com/","https://example.com/about"]', viewports: '["desktop"]', status: 'running', attempts: 1, lease_token: 'worker:secret', lease_until: new Date(NOW + 120000).toISOString(), report_id: null, error: null, created_at: new Date(NOW).toISOString(), available_at: new Date(NOW).toISOString() }
const page: PageScan = { schemaVersion: 1, url: 'https://example.com/', finalUrl: 'https://example.com/', scannedAt: new Date(NOW).toISOString(), status: 'completed', viewport: VIEWPORTS.desktop, state: 'initial', engine: { name: 'axe-core', version: '4.11.2', tags: [] }, violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0, notTested: [], durationMs: 1, metrics: { requests: 1, bytes: 1 } }
function harness(respond: (sql: string, values: unknown[]) => PgResult | Promise<PgResult> = () => ({ rows: [], rowCount: 0 })) {
  const calls: { sql: string; values: unknown[]; client: number }[] = []
  let released = 0, ended = 0, serial = 0
  const query = async (client: number, sql: string, values: unknown[] = []) => { calls.push({ sql, values, client }); return respond(sql, values) }
  const pool: PgPool = { query: (sql, values) => query(0, sql, values), async connect() { const id = ++serial; return { query: (sql, values) => query(id, sql, values), release() { released++ } } satisfies PgClient }, async end() { ended++ } }
  return { store: new PostgresStore('injected-test-pool', { pool, migrate: false }), calls, released: () => released, ended: () => ended }
}

test('SQL conversion preserves quoted question marks and keeps hostile values bound', async () => {
  assert.equal(postgresParameters("SELECT '?' AS literal, ? AS value, 'it''s?' AS escaped"), "SELECT '?' AS literal, $1 AS value, 'it''s?' AS escaped")
  const h = harness(), hostile = "'; DROP TABLE accounts; --"
  await h.store.findAccountByEmail(hostile)
  assert.equal(h.calls[0].sql.includes(hostile), false)
  assert.deepEqual(h.calls[0].values, [hostile.toLowerCase()])
  await h.store.close()
})

test('dedicated Neon database configuration requires TLS and redacts rejected secrets', () => {
  assert.match(validateNeonConnectionString('postgresql://owner:secret@ep-example.neon.tech/legibly_preview'), /sslmode=require/)
  for (const url of ['postgresql://owner:TOPSECRET@localhost/legibly', 'postgresql://owner:TOPSECRET@ep-example.neon.tech/neondb', 'postgresql://owner:TOPSECRET@ep-example.neon.tech/legibly?sslmode=disable']) {
    assert.throws(() => validateNeonConnectionString(url), error => error instanceof Error && !error.message.includes('TOPSECRET'))
  }
})

test('runtime schema equals reviewable migration and includes cascading unique page checkpoints', () => {
  assert.equal(POSTGRES_SCHEMA.trim(), readFileSync(new URL('../db/migrations/001_legibly.sql', import.meta.url), 'utf8').trim())
  assert.match(POSTGRES_SCHEMA, /job_pages.*REFERENCES jobs\(id\) ON DELETE CASCADE.*PRIMARY KEY\(job_id,url,viewport\)/)
})

test('partial page checkpoint commits immutable evidence and immediately releases lease', async () => {
  const h = harness(sql => ({ rows: sql.startsWith('SELECT * FROM jobs') ? [job] : sql.startsWith('SELECT page') ? [{ page: JSON.stringify(page) }] : [], rowCount: 1 }))
  const result = await h.store.saveJobPage('job', 'worker:secret', page, NOW)
  assert.equal(result.complete, false)
  assert.deepEqual(result.pages, [page])
  assert.match(h.calls.find(c => c.sql.startsWith('INSERT INTO job_pages'))!.sql, /ON CONFLICT\(job_id,url,viewport\) DO NOTHING/)
  assert.match(h.calls.find(c => c.sql.startsWith('UPDATE jobs'))!.sql, /status='queued',attempts=0.*lease_token=NULL,lease_until=NULL/)
  assert.equal(h.calls.at(-1)!.sql, 'COMMIT')
  assert.equal(h.released(), 1)
})

test('final checkpoint retains lease for report assembly', async () => {
  const h = harness(sql => ({ rows: sql.startsWith('SELECT * FROM jobs') ? [job] : sql.startsWith('SELECT page') ? [page, { ...page, url: 'https://example.com/about' }].map(p => ({ page: JSON.stringify(p) })) : [], rowCount: 1 }))
  assert.equal((await h.store.saveJobPage('job', 'worker:secret', page, NOW)).complete, true)
  assert.equal(h.calls.some(c => c.sql.startsWith('UPDATE jobs')), false)
})

test('stale lease and wrong scope roll back without storing a page', async () => {
  for (const stale of [true, false]) {
    const h = harness(sql => ({ rows: sql.startsWith('SELECT * FROM jobs') && !stale ? [job] : [], rowCount: 0 }))
    await assert.rejects(h.store.saveJobPage('job', 'old', { ...page, url: 'https://attacker.example/' }, NOW), stale ? /lease/ : /scope/)
    assert.equal(h.calls.some(c => c.sql.startsWith('INSERT')), false)
    assert.equal(h.calls.at(-1)!.sql, 'ROLLBACK')
    assert.equal(h.released(), 1)
    assert.match(h.calls.find(c => c.sql.startsWith('SELECT * FROM jobs'))!.sql, /lease_token=\$2.*lease_until>\$3/)
  }
})

test('concurrent transactions use separate client contexts and always release on failure', async () => {
  const h = harness(async sql => { await Promise.resolve(); return { rows: sql.startsWith('SELECT * FROM jobs') ? [job] : [], rowCount: 0 } })
  await Promise.allSettled([h.store.saveJobPage('job', 'a', { ...page, url: 'invalid-a' }, NOW), h.store.saveJobPage('job', 'b', { ...page, url: 'invalid-b' }, NOW)])
  const reads = h.calls.filter(c => c.sql.startsWith('SELECT * FROM jobs'))
  assert.equal(new Set(reads.map(c => c.client)).size, 2)
  assert.equal(h.released(), 2)
  assert.equal(h.calls.filter(c => c.sql === 'ROLLBACK').length, 2)
  assert.equal(h.calls.filter(c => c.sql.includes('pg_advisory_xact_lock')).length, 2)
})

test('job claim locks rows with SKIP LOCKED and retains checkpoints', async () => {
  const h = harness(sql => ({ rows: sql.startsWith('SELECT * FROM jobs') ? [{ ...job, status: 'queued', attempts: 0 }] : sql.startsWith('SELECT page') ? [{ page: JSON.stringify(page) }] : [], rowCount: 1 }))
  const claimed = await h.store.claimJob('worker', NOW)
  assert.deepEqual(claimed?.completedPages, [page])
  assert.match(h.calls.find(c => c.sql.includes("status='queued' AND"))!.sql, /FOR UPDATE SKIP LOCKED/)
})

test('public report capability is hashed and private reads include tenant filter', async () => {
  const h = harness()
  await h.store.getPublicJob('job', 'secret-capability', NOW)
  await h.store.getReport('tenant', 'report', NOW)
  assert.equal(h.calls[0].values.includes('secret-capability'), false)
  assert.match(String(h.calls[0].values[1]), /^[a-f0-9]{64}$/)
  assert.match(h.calls[1].sql, /account_id=\$2/)
  assert.equal(h.calls[1].values[1], 'tenant')
})

// The same capability expiry clock is reused across requests, including midnight.
test('variable byte budgets reject overspend and invalid amounts without consuming allowance', async () => {
  const h = harness(sql => ({ rows: sql.startsWith('SELECT amount') ? [{ amount: 8 }] : [], rowCount: 1 }))
  await assert.rejects(h.store.consumeBudget('gateway-bytes:nonce', 10, 86400000, NOW, 3), /allowance/)
  assert.equal(h.calls.some(c => c.sql.startsWith('INSERT INTO usage')), false)
  assert.equal(h.calls.at(-1)!.sql, 'ROLLBACK')
  for (const amount of [0, -1, 0.5, 11, Infinity]) await assert.rejects(h.store.consumeBudget('bytes', 10, 86400000, NOW, amount), /Invalid/)
  assert.equal((await h.store.consumeBudget('gateway-bytes:nonce', 10, 86400000, NOW, 2)).remaining, 2)
  assert.equal(h.calls.find(c => c.sql.startsWith('INSERT INTO usage'))!.values[1], 2)
})

test('local byte budget accounts exact amounts and rejected requests leave remaining budget intact', async () => {
  const store = new Store(':memory:')
  try {
    const outcomes = await Promise.allSettled([4, 4, 4].map(amount => Promise.resolve().then(() => store.consumeBudget('bytes', 10, 86400000, NOW, amount))))
    assert.equal(outcomes.filter(result => result.status === 'fulfilled').length, 2)
    assert.equal(store.consumeBudget('bytes', 10, 86400000, NOW, 2).remaining, 0)
    assert.throws(() => store.consumeBudget('bytes', 10, 86400000, NOW, 1), /allowance/)
  } finally { store.close() }
})

test('Neon integration: real schema, concurrent byte budgets, tenant isolation and resumable evidence', { skip: !process.env.LEGIBLY_POSTGRES_TEST_URL }, async () => {
  const url = validateNeonConnectionString(process.env.LEGIBLY_POSTGRES_TEST_URL!)
  assert.match(new URL(url).pathname, /(?:preview|test)/, 'Integration tests require a dedicated preview/test database.')
  const { Pool } = await import('@neondatabase/serverless')
  const { randomUUID, createHash } = await import('node:crypto')
  const { createReport } = await import('./report.ts')
  const pool = new Pool({ connectionString: url, max: 3 })
  const store = new PostgresStore(url, { pool: pool as unknown as PgPool })
  const unique = randomUUID(), budgetKey = `integration:${unique}`
  let accountId: string | undefined
  try {
    await store.migrate()
    const account = await store.createAccount(`legibly-test-${unique}@example.invalid`, 'test-hash', NOW)
    accountId = account.id
    const site = await store.createSite(account.id, 'https://example.com', 'Integration fixture', NOW)
    await store.markSiteVerified(account.id, site.id, NOW)
    await store.updateSite(account.id, site.id, { urls: ['https://example.com/', 'https://example.com/about'], viewports: ['desktop'] }, NOW)
    assert.equal(await store.getSite('different-tenant', site.id), null)
    const queued = await store.enqueueSiteScan(account.id, site.id, { now: NOW })
    assert.equal(queued.includeLighthouse, false)
    // Round-trip the additive field without spending a shared public scan allowance.
    await pool.query('UPDATE jobs SET include_lighthouse=1 WHERE id=$1', [queued.id])
    assert.equal((await store.getJob(account.id, queued.id))?.includeLighthouse, true)
    await pool.query('UPDATE jobs SET include_lighthouse=0 WHERE id=$1', [queued.id])
    const checkpointLease = 'integration-lease'
    await pool.query("UPDATE jobs SET status='running',lease_token=$1,lease_until=$2 WHERE id=$3", [checkpointLease, new Date(NOW + 60000).toISOString(), queued.id])
    assert.equal((await store.saveJobPage(queued.id, checkpointLease, page, NOW)).complete, false)
    await assert.rejects(store.saveJobPage(queued.id, checkpointLease, page, NOW), /lease/)
    assert.equal((await store.getJob(account.id, queued.id))?.completedPages?.length, 1)
    await pool.query("UPDATE jobs SET status='running',lease_token=$1,lease_until=$2 WHERE id=$3", [checkpointLease, new Date(NOW + 60000).toISOString(), queued.id])
    const checkpoint = await store.saveJobPage(queued.id, checkpointLease, { ...page, url: 'https://example.com/about' }, NOW)
    assert.equal(checkpoint.complete, true)
    const saved = await store.completeJob(queued.id, checkpointLease, createReport(checkpoint.pages, queued.urls, queued.viewports), NOW)
    assert.equal((await store.getReport(account.id, saved.id, NOW))?.report.pages.length, 2)
    const results = await Promise.allSettled([4, 4, 4].map(amount => store.consumeBudget(budgetKey, 10, 86400000, NOW, amount)))
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 2)
    assert.equal((await store.consumeBudget(budgetKey, 10, 86400000, NOW, 2)).remaining, 0)
    await store.releaseBudget(budgetKey, 86400000, NOW, 5)
    assert.equal((await store.consumeBudget(budgetKey, 10, 86400000, NOW, 5)).remaining, 0)
    await assert.rejects(store.releaseBudget(budgetKey, 86400000, NOW, 11), /reservation/)
  } finally {
    if (accountId) await store.deleteAccount(accountId)
    const key = `limit:${createHash('sha256').update(budgetKey).digest('hex')}:${Math.floor(NOW / 86400000)}`
    await pool.query('DELETE FROM usage WHERE key=$1 OR key=$2 OR key=$3', [key, `account:${accountId}:${new Date(NOW).toISOString().slice(0, 7)}`, `rescan:${accountId}`])
    await store.close()
  }
})

test('preferred queue claim binds the exact ID without falling back to another queued job', async () => {
  const h = harness()
  assert.equal(await h.store.claimJob('worker', NOW, 120000, 'selected-job'), null)
  const selection = h.calls.find(c => c.sql.includes("status='queued' AND"))!
  assert.match(selection.sql, /AND id=\$3.*FOR UPDATE SKIP LOCKED/)
  assert.equal(selection.values[2], 'selected-job')
  const local = new Store(':memory:')
  try {
    const older = local.enqueuePublicScan('client-a', 'https://example.com/old', 'desktop', { now: NOW })
    const selected = local.enqueuePublicScan('client-b', 'https://example.com/new', 'desktop', { now: NOW + 1 })
    assert.equal(local.claimJob('worker', NOW + 2, 120000, 'missing'), null)
    assert.equal(local.claimJob('worker', NOW + 2, 120000, selected.job.id)?.id, selected.job.id)
    assert.equal(local.claimJob('worker', NOW + 2)?.id, older.job.id)
    assert.equal(local.claimJob('worker', NOW + 2, 120000, selected.job.id), null)
  } finally { local.close() }
})


test('hosted public infrastructure failures persist terminal status on the first attempt', async () => {
 const h = harness(sql => ({ rows: sql.startsWith('SELECT * FROM jobs') ? [job] : [], rowCount: 1 }))
 await h.store.failJob('job', 'worker:secret', 'Safe failure', NOW, false)
 const update = h.calls.find(call => call.sql.startsWith('UPDATE jobs SET status='))!
 assert.equal(update.values[0], 'failed')
})


test('Lighthouse job migration is reviewable and defaults existing rows to disabled', () => {
  assert.equal(POSTGRES_LIGHTHOUSE_MIGRATION.trim(), readFileSync(new URL('../db/migrations/002_lighthouse_jobs.sql', import.meta.url), 'utf8').trim())
  assert.match(POSTGRES_LIGHTHOUSE_MIGRATION, /ADD COLUMN IF NOT EXISTS include_lighthouse INTEGER NOT NULL DEFAULT 0 CHECK/)
})

test('PostgreSQL public jobs bind and return the Lighthouse choice, omitted stays disabled', async () => {
  for (const includeLighthouse of [true, false, undefined]) {
    let persisted = 0
    const h = harness((sql, values) => {
      if (sql.startsWith('INSERT INTO jobs(')) persisted = Number(values.at(-1))
      return { rows: sql.startsWith('SELECT * FROM jobs') ? [{ ...job, include_lighthouse: persisted }] : sql.startsWith('SELECT COUNT(*)') ? [{ count: 0 }] : [], rowCount: 1 }
    })
    try {
      const queued = await h.store.enqueuePublicScan('fixture-client', 'https://example.com/', 'desktop', { now: NOW, includeLighthouse })
      assert.equal(queued.job.includeLighthouse, includeLighthouse === true)
      assert.equal((await h.store.getPublicJob(queued.job.id, queued.token, NOW))?.includeLighthouse, includeLighthouse === true)
      assert.equal((await h.store.claimJob('fixture-worker', NOW, 1000, queued.job.id))?.includeLighthouse, includeLighthouse === true)
      assert.match(h.calls.find(c => c.sql.startsWith('INSERT INTO jobs('))!.sql, /include_lighthouse.*VALUES/)
    } finally { await h.store.close() }
  }
})

test('invalid PostgreSQL Lighthouse options cannot start a transaction or charge quota', async () => {
  const h = harness()
  try {
    for (const value of [null, 'true', 1]) await assert.rejects(h.store.enqueuePublicScan('fixture-client', 'https://example.com/', 'desktop', { now: NOW, includeLighthouse: value as unknown as boolean }), /include Lighthouse/)
    assert.equal(h.calls.length, 0)
  } finally { await h.store.close() }
})

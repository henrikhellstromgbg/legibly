import { PLAN_LIMITS, type Repository } from './repository.ts'
import { PostgresStore } from './postgres-store.ts'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { compareReports, type Comparison } from './monitoring.ts'
import type { PageScan, ScanReport, ViewportName } from './scan-types.ts'

type Value = string | number | null
type Row = Record<string, Value>
type Statement = { run(...values: Value[]): { changes: number | bigint }; get(...values: Value[]): Row | undefined; all(...values: Value[]): Row[] }
type Database = { exec(sql: string): void; prepare(sql: string): Statement; close(): void }
const DAY = 86400000
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const token = () => randomBytes(32).toString('base64url')
const timestamp = (now = Date.now()) => new Date(now).toISOString()
const text = (row: Row, key: string) => String(row[key] ?? '')
const integer = (row: Row, key: string) => Number(row[key] ?? 0)
export type Plan = 'preview' | 'monitor' | 'agency' | 'inactive'
export const PLANS = PLAN_LIMITS
export type Account = { id: string; email: string; plan: Plan; trialUntil: string; emailAlerts: boolean; emailVerified: boolean; createdAt: string }
export type Site = { id: string; accountId: string; origin: string; name: string; verificationToken: string; verifiedAt: string | null; urls: string[]; viewports: ViewportName[]; monitoring: boolean; nextScanAt: string; createdAt: string }
export type Job = { includeLighthouse?: boolean; completedPages?: PageScan[]; id: string; accountId: string | null; siteId: string | null; urls: string[]; viewports: ViewportName[]; status: 'queued' | 'running' | 'completed' | 'failed'; attempts: number; leaseToken: string | null; leaseUntil: string | null; reportId: string | null; error: string | null; createdAt: string; availableAt: string }
export type SavedReport = { id: string; accountId: string | null; siteId: string | null; jobId: string; report: ScanReport; comparison: Comparison; createdAt: string; expiresAt: string }
export type OutboxMessage = { id: string; accountId: string; recipient: string; payload: string; attempts: number; idempotencyKey: string }
const accountFrom = (r: Row): Account => ({ id: text(r, 'id'), email: text(r, 'email'), plan: text(r, 'plan') as Plan, trialUntil: text(r, 'trial_until'), emailAlerts: integer(r, 'email_alerts') === 1, emailVerified: Boolean(r.email_verified_at), createdAt: text(r, 'created_at') })
const siteFrom = (r: Row): Site => ({ id: text(r, 'id'), accountId: text(r, 'account_id'), origin: text(r, 'origin'), name: text(r, 'name'), verificationToken: text(r, 'verification_token'), verifiedAt: r.verified_at === null ? null : text(r, 'verified_at'), urls: JSON.parse(text(r, 'urls')), viewports: JSON.parse(text(r, 'viewports')), monitoring: integer(r, 'monitoring') === 1, nextScanAt: text(r, 'next_scan_at'), createdAt: text(r, 'created_at') })
const jobFrom = (r: Row): Job => ({ includeLighthouse: integer(r, 'include_lighthouse') === 1, id: text(r, 'id'), accountId: r.account_id === null ? null : text(r, 'account_id'), siteId: r.site_id === null ? null : text(r, 'site_id'), urls: JSON.parse(text(r, 'urls')), viewports: JSON.parse(text(r, 'viewports')), status: text(r, 'status') as Job['status'], attempts: integer(r, 'attempts'), leaseToken: r.lease_token === null ? null : text(r, 'lease_token'), leaseUntil: r.lease_until === null ? null : text(r, 'lease_until'), reportId: r.report_id === null ? null : text(r, 'report_id'), error: r.error === null ? null : text(r, 'error'), createdAt: text(r, 'created_at'), availableAt: text(r, 'available_at') })
const reportFrom = (r: Row): SavedReport => ({ id: text(r, 'id'), accountId: r.account_id === null ? null : text(r, 'account_id'), siteId: r.site_id === null ? null : text(r, 'site_id'), jobId: text(r, 'job_id'), report: JSON.parse(text(r, 'report')), comparison: JSON.parse(text(r, 'comparison')), createdAt: text(r, 'created_at'), expiresAt: text(r, 'expires_at') })

// A single persistent host/volume only: never use this store on ephemeral Vercel filesystems.
export class Store {
  private db: Database
  constructor(filename: string) {
    if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
    this.db = new DatabaseSync(filename)
    this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;')
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY);
      INSERT OR IGNORE INTO schema_version VALUES (1);
      CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,plan TEXT NOT NULL DEFAULT 'preview',trial_until TEXT NOT NULL,email_alerts INTEGER NOT NULL DEFAULT 0,email_verified_at TEXT,created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS email_verifications (token_hash TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sites (id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,origin TEXT NOT NULL,name TEXT NOT NULL,verification_token TEXT NOT NULL,verified_at TEXT,urls TEXT NOT NULL,viewports TEXT NOT NULL,monitoring INTEGER NOT NULL DEFAULT 0,next_scan_at TEXT NOT NULL,created_at TEXT NOT NULL,baseline_started_at TEXT,UNIQUE(account_id,origin));
      CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY,account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,site_id TEXT REFERENCES sites(id) ON DELETE CASCADE,public_token_hash TEXT,urls TEXT NOT NULL,viewports TEXT NOT NULL,status TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,lease_token TEXT,lease_until TEXT,available_at TEXT NOT NULL,report_id TEXT,error TEXT,created_at TEXT NOT NULL,expires_at TEXT NOT NULL,dedupe_key TEXT UNIQUE);
      CREATE INDEX IF NOT EXISTS jobs_queue ON jobs(status,available_at);
      CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY,account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,site_id TEXT REFERENCES sites(id) ON DELETE CASCADE,job_id TEXT NOT NULL UNIQUE REFERENCES jobs(id) ON DELETE CASCADE,report TEXT NOT NULL,comparison TEXT NOT NULL,created_at TEXT NOT NULL,expires_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS reports_site ON reports(site_id,created_at);
      CREATE TABLE IF NOT EXISTS shares (token_hash TEXT PRIMARY KEY,report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS usage (key TEXT PRIMARY KEY,amount INTEGER NOT NULL,expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,site_id TEXT REFERENCES sites(id) ON DELETE CASCADE,recipient TEXT NOT NULL,payload TEXT NOT NULL,idempotency_key TEXT NOT NULL UNIQUE,status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,available_at TEXT NOT NULL,lease_until TEXT);
    `)
    // Additive migration for preview databases created before email verification.
    if (!this.db.prepare('PRAGMA table_info(accounts)').all().some(column => column.name === 'email_verified_at')) {
      this.db.exec('ALTER TABLE accounts ADD COLUMN email_verified_at TEXT')
    }
    // A sticky baseline marker survives report/job retention; it is not a monthly rescan.
    if (!this.db.prepare('PRAGMA table_info(sites)').all().some(column => column.name === 'baseline_started_at')) {
      this.db.exec('ALTER TABLE sites ADD COLUMN baseline_started_at TEXT')
      this.db.exec('UPDATE sites SET baseline_started_at=(SELECT MIN(created_at) FROM jobs WHERE jobs.site_id=sites.id)')
    }
    // Old and scheduled jobs retain the original scanner mode.
    if (!this.db.prepare('PRAGMA table_info(jobs)').all().some(column => column.name === 'include_lighthouse')) {
      this.db.exec('ALTER TABLE jobs ADD COLUMN include_lighthouse INTEGER NOT NULL DEFAULT 0 CHECK(include_lighthouse IN (0,1))')
    }
    if (Number(this.db.prepare('SELECT MAX(version) version FROM schema_version').get()?.version) !== 1) throw new Error('Unsupported database schema version.')
  }
  close() { this.db.close() }
  private transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try { const value = fn(); this.db.exec('COMMIT'); return value }
    catch (error) { this.db.exec('ROLLBACK'); throw error }
  }
  createAccount(email: string, passwordHash: string, now = Date.now()): Account {
    email = typeof email === 'string' ? email.trim().toLowerCase() : ''
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error('Enter a valid email address.')
    const id = randomUUID()
    try { this.db.prepare('INSERT INTO accounts(id,email,password_hash,trial_until,created_at) VALUES(?,?,?,?,?)').run(id, email, passwordHash, timestamp(now + 14 * DAY), timestamp(now)) }
    catch (error) { if (this.findAccountByEmail(email)) throw new Error('An account with this email already exists.'); throw error }
    return this.getAccount(id)!
  }
  getAccount(id: string): Account | null { const r = this.db.prepare('SELECT * FROM accounts WHERE id=?').get(id); return r ? accountFrom(r) : null }
  findAccountByEmail(email: string): (Account & { passwordHash: string }) | null {
    const r = this.db.prepare('SELECT * FROM accounts WHERE email=?').get(typeof email === 'string' ? email.trim().toLowerCase() : '')
    return r ? { ...accountFrom(r), passwordHash: text(r, 'password_hash') } : null
  }
  setEmailAlerts(accountId: string, enabled: boolean) {
    if (enabled && !this.getAccount(accountId)?.emailVerified) throw new Error('Verify your email address before enabling summaries.')
    this.db.prepare('UPDATE accounts SET email_alerts=? WHERE id=?').run(enabled ? 1 : 0, accountId)
  }
  createEmailVerification(accountId: string, now = Date.now()): { token: string; expiresAt: string } {
    if (!this.getAccount(accountId)) throw new Error('Account not found.')
    return this.transaction(() => {
      const raw = token(), expiresAt = timestamp(now + 60 * 60 * 1000)
      this.db.prepare('DELETE FROM email_verifications WHERE account_id=?').run(accountId)
      this.db.prepare('INSERT INTO email_verifications VALUES(?,?,?)').run(hash(raw), accountId, expiresAt)
      return { token: raw, expiresAt }
    })
  }
  verifyEmail(raw: string, now = Date.now()): Account | null {
    return this.transaction(() => {
      const row = this.db.prepare('SELECT account_id FROM email_verifications WHERE token_hash=? AND expires_at>?').get(hash(raw), timestamp(now))
      if (!row) return null
      const accountId = text(row, 'account_id')
      this.db.prepare('UPDATE accounts SET email_verified_at=? WHERE id=?').run(timestamp(now), accountId)
      this.db.prepare('DELETE FROM email_verifications WHERE account_id=?').run(accountId)
      return this.getAccount(accountId)
    })
  }
  // Server-only billing reconciliation; never expose plan selection as an authenticated user mutation.
  setPlan(accountId: string, plan: Plan) { if (!(plan in PLANS)) throw new Error('Unknown plan.'); this.db.prepare('UPDATE accounts SET plan=? WHERE id=?').run(plan, accountId) }
  deleteAccount(accountId: string) { this.db.prepare('DELETE FROM accounts WHERE id=?').run(accountId) }
  createSession(accountId: string, now = Date.now()): string {
    const raw = token()
    this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(raw), accountId, timestamp(now + 30 * DAY))
    return raw
  }
  getSession(raw: string, now = Date.now()): Account | null {
    const r = this.db.prepare('SELECT a.* FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?').get(hash(raw), timestamp(now))
    return r ? accountFrom(r) : null
  }
  revokeSession(raw: string) { this.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(raw)) }
  private entitled(accountId: string, now: number): Account {
    const account = this.getAccount(accountId)
    if (!account || account.plan === 'inactive' || account.plan === 'preview' && account.trialUntil <= timestamp(now)) throw new Error('Monitoring access is inactive or the preview has ended.')
    return account
  }
  createSite(accountId: string, value: string, name = '', now = Date.now()): Site {
    const url = new URL(value)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Enter an HTTP(S) website without credentials.')
    return this.transaction(() => {
      const account = this.entitled(accountId, now)
      if (this.listSites(accountId).length >= PLANS[account.plan].sites) throw new Error('Website limit reached.')
      const id = randomUUID()
      this.db.prepare('INSERT INTO sites(id,account_id,origin,name,verification_token,urls,viewports,next_scan_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(id, accountId, url.origin, name.trim().slice(0, 100) || url.hostname, token(), JSON.stringify([url.origin + '/']), JSON.stringify(['desktop', 'mobile']), timestamp(now + 7 * DAY), timestamp(now))
      return this.getSite(accountId, id)!
    })
  }
  listSites(accountId: string): Site[] { return this.db.prepare('SELECT * FROM sites WHERE account_id=? ORDER BY created_at').all(accountId).map(siteFrom) }
  getSite(accountId: string, id: string): Site | null { const r = this.db.prepare('SELECT * FROM sites WHERE id=? AND account_id=?').get(id, accountId); return r ? siteFrom(r) : null }
  updateSite(accountId: string, id: string, input: { urls?: string[]; viewports?: ViewportName[]; monitoring?: boolean; name?: string }, now = Date.now()): Site {
    return this.transaction(() => {
      const account = this.entitled(accountId, now)
      const site = this.getSite(accountId, id)
      if (!site) throw new Error('Website not found.')
      const urls = [...new Set((input.urls ?? site.urls).map(value => {
        const url = new URL(value)
        if (url.origin !== site.origin || url.username || url.password) throw new Error('Selected pages must belong to this website.')
        url.hash = ''; return url.href
      }))]
      const otherPages = this.listSites(accountId).filter(s => s.id !== id).reduce((sum, s) => sum + s.urls.length, 0)
      if (!urls.length || urls.length + otherPages > PLANS[account.plan].pages) throw new Error('Selected-page limit reached.')
      const viewports = [...new Set(input.viewports ?? site.viewports)]
      if (!viewports.length || viewports.some(v => !['desktop', 'mobile'].includes(v))) throw new Error('Choose desktop and/or mobile.')
      const monitoring = input.monitoring ?? site.monitoring
      if (monitoring && !site.verifiedAt) throw new Error('Verify domain ownership before enabling monitoring.')
      this.db.prepare('UPDATE sites SET urls=?,viewports=?,monitoring=?,name=? WHERE id=? AND account_id=?')
        .run(JSON.stringify(urls), JSON.stringify(viewports), monitoring ? 1 : 0, input.name?.trim().slice(0, 100) || site.name, id, accountId)
      return this.getSite(accountId, id)!
    })
  }
  markSiteVerified(accountId: string, id: string, now = Date.now()): Site {
    const result = this.db.prepare('UPDATE sites SET verified_at=? WHERE id=? AND account_id=?').run(timestamp(now), id, accountId)
    if (!result.changes) throw new Error('Website not found.')
    return this.getSite(accountId, id)!
  }
  deleteSite(accountId: string, id: string) { this.db.prepare('DELETE FROM sites WHERE id=? AND account_id=?').run(id, accountId) }
  private charge(key: string, amount: number, limit: number, expiresAt: string) {
    const used = integer(this.db.prepare('SELECT amount FROM usage WHERE key=?').get(key) ?? {}, 'amount')
    if (used + amount > limit) throw new Error('Scan allowance reached. Please wait for the next allowance period.')
    this.db.prepare('INSERT INTO usage(key,amount,expires_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET amount=amount+excluded.amount').run(key, amount, expiresAt)
  }
  consumeBudget(key: string, limit: number, windowMs: number, now = Date.now(), amount = 1): { remaining: number; resetsAt: string } {
    if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(amount) || amount < 1 || amount > limit || !Number.isFinite(windowMs) || windowMs < 1000) throw new Error('Invalid rate limit.')
    const period = Math.floor(now / windowMs)
    const usageKey = `limit:${hash(key)}:${period}`
    const resetsAt = timestamp((period + 1) * windowMs)
    return this.transaction(() => {
      this.charge(usageKey, amount, limit, timestamp((period + 2) * windowMs))
      const used = integer(this.db.prepare('SELECT amount FROM usage WHERE key=?').get(usageKey)!, 'amount')
      return { remaining: limit - used, resetsAt }
    })
  }
  releaseBudget(key: string, windowMs: number, now: number, amount: number): void {
    if (!Number.isSafeInteger(amount) || amount < 1 || !Number.isFinite(windowMs) || windowMs < 1000) throw new Error('Invalid budget release.')
    const usageKey = `limit:${hash(key)}:${Math.floor(now / windowMs)}`
    const result = this.db.prepare('UPDATE usage SET amount=amount-? WHERE key=? AND amount>=?').run(amount, usageKey, amount)
    if (!result.changes) throw new Error('Budget reservation not found.')
  }
  usageFor(accountId: string, now = Date.now()): { used: number; limit: number } {
    const account = this.getAccount(accountId)
    return { used: integer(this.db.prepare('SELECT amount FROM usage WHERE key=?').get(`account:${accountId}:${timestamp(now).slice(0, 7)}`) ?? {}, 'amount'), limit: account ? PLANS[account.plan].monthlyUnits : 0 }
  }
  private chargeAccount(accountId: string, units: number, now: number) {
    const account = this.entitled(accountId, now)
    this.charge(`account:${accountId}:${timestamp(now).slice(0, 7)}`, units, PLANS[account.plan].monthlyUnits, timestamp(now + 62 * DAY))
  }
  private checkSelectedLimits(accountId: string, plan: Plan) {
    const sites = this.listSites(accountId)
    if (sites.length > PLANS[plan].sites || sites.reduce((sum, site) => sum + site.urls.length, 0) > PLANS[plan].pages) {
      throw new Error('Reduce selected pages or websites to fit the current plan before scanning.')
    }
  }
  private queueCapacity() {
    if (integer(this.db.prepare("SELECT COUNT(*) count FROM jobs WHERE status IN ('queued','running')").get()!, 'count') >= 100) throw new Error('The scan queue is full. Try again later.')
  }
  enqueueSiteScan(accountId: string, siteId: string, options: { now?: number; scheduledKey?: string } = {}): Job {
    const now = options.now ?? Date.now()
    return this.transaction(() => {
      const site = this.getSite(accountId, siteId)
      if (!site?.verifiedAt) throw new Error('Verify domain ownership before scanning selected pages.')
      if (options.scheduledKey) {
        const existing = this.db.prepare('SELECT * FROM jobs WHERE dedupe_key=?').get(`${siteId}:${options.scheduledKey}`)
        if (existing) return jobFrom(existing)
      }
      this.queueCapacity()
      this.checkSelectedLimits(accountId, this.entitled(accountId, now).plan)
      this.chargeAccount(accountId, site.urls.length * site.viewports.length, now)
      const firstScan = this.db.prepare('SELECT baseline_started_at FROM sites WHERE id=?').get(siteId)?.baseline_started_at === null
      if (!options.scheduledKey && !firstScan) this.charge(`rescan:${siteId}:${timestamp(now).slice(0, 7)}`, 1, 2, timestamp(now + 62 * DAY))
      this.db.prepare('UPDATE sites SET baseline_started_at=COALESCE(baseline_started_at,?) WHERE id=?').run(timestamp(now), siteId)
      const id = randomUUID()
      this.db.prepare('INSERT INTO jobs(id,account_id,site_id,urls,viewports,status,available_at,created_at,expires_at,dedupe_key) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .run(id, accountId, siteId, JSON.stringify(site.urls), JSON.stringify(site.viewports), 'queued', timestamp(now), timestamp(now), timestamp(now + 90 * DAY), options.scheduledKey ? `${siteId}:${options.scheduledKey}` : null)
      return this.getJob(accountId, id)!
    })
  }
  enqueuePublicScan(clientKey: string, url: string, viewport: ViewportName = 'desktop', options: { now?: number; includeLighthouse?: boolean } = {}): { job: Job; token: string } {
    const now = options.now ?? Date.now()
    if (options.includeLighthouse !== undefined && typeof options.includeLighthouse !== 'boolean') throw new Error('Choose whether to include Lighthouse.')
    if (!['desktop', 'mobile'].includes(viewport)) throw new Error('Unsupported viewport.')
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('Enter a public HTTP(S) URL.')
    return this.transaction(() => {
      this.queueCapacity()
      this.charge(`free:client:${hash(clientKey)}:${timestamp(now).slice(0, 13)}`, 1, 3, timestamp(now + DAY))
      this.charge(`free:deployment:${timestamp(now).slice(0, 10)}`, 1, 30, timestamp(now + 2 * DAY))
      const id = randomUUID(), raw = token()
      this.db.prepare('INSERT INTO jobs(id,public_token_hash,urls,viewports,status,available_at,created_at,expires_at,include_lighthouse) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(id, hash(raw), JSON.stringify([parsed.href]), JSON.stringify([viewport]), 'queued', timestamp(now), timestamp(now), timestamp(now + DAY), options.includeLighthouse === true ? 1 : 0)
      return { job: jobFrom(this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id)!), token: raw }
    })
  }
  listJobs(accountId: string): Job[] { return this.db.prepare('SELECT * FROM jobs WHERE account_id=? ORDER BY created_at DESC LIMIT 100').all(accountId).map(jobFrom) }
  getJob(accountId: string, id: string): Job | null { const r = this.db.prepare('SELECT * FROM jobs WHERE id=? AND account_id=?').get(id, accountId); return r ? jobFrom(r) : null }
  getPublicJob(id: string, raw: string, now = Date.now()): (Job & { report?: ScanReport }) | null {
    const r = this.db.prepare('SELECT * FROM jobs WHERE id=? AND account_id IS NULL AND public_token_hash=? AND expires_at>?').get(id, hash(raw), timestamp(now))
    if (!r) return null
    const job = jobFrom(r)
    const saved = job.reportId ? this.db.prepare('SELECT report FROM reports WHERE id=? AND expires_at>?').get(job.reportId, timestamp(now)) : undefined
    return { ...job, ...(saved ? { report: JSON.parse(text(saved, 'report')) as ScanReport } : {}) }
  }
  claimJob(workerId: string, now = Date.now(), leaseMs = 120000, preferredJobId?: string): Job | null {
    return this.transaction(() => {
      this.db.prepare("UPDATE jobs SET status='failed',error='Worker lease expired after retry limit.',lease_token=NULL,lease_until=NULL WHERE status='running' AND lease_until<=? AND attempts>=3").run(timestamp(now))
      this.db.prepare("UPDATE jobs SET status='queued',lease_token=NULL,lease_until=NULL WHERE status='running' AND lease_until<=? AND attempts<3").run(timestamp(now))
      const r = this.db.prepare(`SELECT * FROM jobs WHERE status='queued' AND available_at<=? AND expires_at>?${preferredJobId === undefined ? '' : ' AND id=?'} ORDER BY available_at,id LIMIT 1`).get(timestamp(now), timestamp(now), ...(preferredJobId === undefined ? [] : [preferredJobId]))
      if (!r) return null
      const job = jobFrom(r)
      if (job.accountId) {
        const site = job.siteId ? this.getSite(job.accountId, job.siteId) : null
        try {
          this.checkSelectedLimits(job.accountId, this.entitled(job.accountId, now).plan)
          if (!site?.verifiedAt) throw new Error('Domain ownership is no longer verified.')
          if (job.attempts > 0) this.chargeAccount(job.accountId, job.urls.length * job.viewports.length, now)
        } catch (error) {
          this.db.prepare("UPDATE jobs SET status='failed',error=? WHERE id=?").run(error instanceof Error ? error.message : 'Scan allowance unavailable.', job.id)
          return null
        }
      } else if (job.attempts > 0) {
        try { this.charge(`free:deployment:${timestamp(now).slice(0, 10)}`, 1, 30, timestamp(now + 2 * DAY)) }
        catch { this.db.prepare("UPDATE jobs SET status='failed',error='Free scan budget exhausted.' WHERE id=?").run(job.id); return null }
      }
      const leaseToken = `${workerId}:${token()}`
      this.db.prepare("UPDATE jobs SET status='running',attempts=attempts+1,lease_token=?,lease_until=? WHERE id=?").run(leaseToken, timestamp(now + Math.min(Math.max(leaseMs, 1000), 10 * 60 * 1000)), job.id)
      return jobFrom(this.db.prepare('SELECT * FROM jobs WHERE id=?').get(job.id)!)
    })
  }
  renewLease(id: string, leaseToken: string, now = Date.now(), leaseMs = 120000): boolean {
    return Boolean(this.db.prepare("UPDATE jobs SET lease_until=? WHERE id=? AND status='running' AND lease_token=? AND lease_until>?").run(timestamp(now + Math.min(Math.max(leaseMs, 1000), 600000)), id, leaseToken, timestamp(now)).changes)
  }
  completeJob(id: string, leaseToken: string, report: ScanReport, now = Date.now()): SavedReport {
    return this.transaction(() => {
      const r = this.db.prepare("SELECT * FROM jobs WHERE id=? AND lease_token=? AND status='running' AND lease_until>?").get(id, leaseToken, timestamp(now))
      if (!r) throw new Error('Job lease is no longer valid.')
      const job = jobFrom(r)
      const expected = new Set(job.urls.flatMap(url => job.viewports.map(viewport => JSON.stringify([url, viewport]))))
      const observed = report.pages.map(page => JSON.stringify([page.url, page.viewport.name]))
      if (observed.length !== expected.size || new Set(observed).size !== expected.size || observed.some(pair => !expected.has(pair))) {
        throw new Error('Report coverage must contain every queued URL and viewport exactly once, including failed scans.')
      }
      const reportJson = JSON.stringify(report)
      if (Buffer.byteLength(reportJson) > 5 * 1024 * 1024) throw new Error('Report exceeds the evidence size limit.')
      const history = job.siteId ? this.db.prepare('SELECT * FROM reports WHERE site_id=? AND expires_at>? ORDER BY created_at DESC LIMIT 24').all(job.siteId, timestamp(now)).map(reportFrom) : []
      const comparison = compareReports(history[0]?.report ?? null, report, history.slice(1).map(saved => saved.report))
      const reportId = randomUUID(), expiresAt = timestamp(now + (job.accountId ? 90 : 1) * DAY)
      this.db.prepare('INSERT INTO reports VALUES(?,?,?,?,?,?,?,?)').run(reportId, job.accountId, job.siteId, id, reportJson, JSON.stringify(comparison), timestamp(now), expiresAt)
      this.db.prepare("UPDATE jobs SET status='completed',report_id=?,lease_token=NULL,lease_until=NULL,error=NULL WHERE id=?").run(reportId, id)
      const account = job.accountId ? this.getAccount(job.accountId) : null
      if (account?.emailVerified && account.emailAlerts && comparison.meaningful) {
        const payload = JSON.stringify({ siteId: job.siteId, reportId, changes: comparison.changes.map(change => ({ ruleId: change.ruleId, status: change.status, url: change.url, affectedElements: change.affectedElements, previousAffectedElements: change.previousAffectedElements, affectedElementDelta: change.affectedElementDelta })), unavailable: comparison.unavailable.length })
        this.db.prepare('INSERT OR IGNORE INTO outbox(id,account_id,site_id,recipient,payload,idempotency_key,available_at) VALUES(?,?,?,?,?,?,?)').run(randomUUID(), account.id, job.siteId, account.email, payload, `report:${reportId}`, timestamp(now))
      }
      return reportFrom(this.db.prepare('SELECT * FROM reports WHERE id=?').get(reportId)!)
    })
  }
  failJob(id: string, leaseToken: string, error: string, now = Date.now(), retryAllowed = true): boolean {
    return this.transaction(() => {
      const r = this.db.prepare("SELECT * FROM jobs WHERE id=? AND lease_token=? AND status='running' AND lease_until>?").get(id, leaseToken, timestamp(now))
      if (!r) return false
      const retry = retryAllowed && integer(r, 'attempts') < 3
      this.db.prepare('UPDATE jobs SET status=?,error=?,available_at=?,lease_token=NULL,lease_until=NULL WHERE id=?').run(retry ? 'queued' : 'failed', error.slice(0, 500), timestamp(now + 5000 * integer(r, 'attempts')), id)
      return true
    })
  }
  listReports(accountId: string, siteId?: string, now = Date.now()): SavedReport[] {
    const rows = siteId ? this.db.prepare('SELECT * FROM reports WHERE account_id=? AND site_id=? AND expires_at>? ORDER BY created_at DESC LIMIT 100').all(accountId, siteId, timestamp(now)) : this.db.prepare('SELECT * FROM reports WHERE account_id=? AND expires_at>? ORDER BY created_at DESC LIMIT 100').all(accountId, timestamp(now))
    return rows.map(reportFrom)
  }
  getReport(accountId: string, id: string, now = Date.now()): SavedReport | null { const r = this.db.prepare('SELECT * FROM reports WHERE id=? AND account_id=? AND expires_at>?').get(id, accountId, timestamp(now)); return r ? reportFrom(r) : null }
  deleteReport(accountId: string, id: string): void {
    this.transaction(() => {
      this.db.prepare("DELETE FROM outbox WHERE account_id=? AND idempotency_key IN (SELECT 'report:' || id FROM reports WHERE id=? AND account_id=?)").run(accountId, id, accountId)
      this.db.prepare('DELETE FROM reports WHERE id=? AND account_id=?').run(id, accountId)
    })
  }
  createShare(accountId: string, reportId: string, now = Date.now(), lifetimeMs = 7 * DAY): { token: string; expiresAt: string } {
    const report = this.getReport(accountId, reportId, now)
    if (!report) throw new Error('Report not found.')
    const raw = token(), expiresAt = timestamp(Math.min(now + Math.min(Math.max(lifetimeMs, 1000), 7 * DAY), Date.parse(report.expiresAt)))
    this.db.prepare('INSERT INTO shares VALUES(?,?,?)').run(hash(raw), reportId, expiresAt)
    return { token: raw, expiresAt }
  }
  readShare(raw: string, now = Date.now()): SavedReport | null {
    const r = this.db.prepare('SELECT r.* FROM shares s JOIN reports r ON r.id=s.report_id WHERE s.token_hash=? AND s.expires_at>? AND r.expires_at>?').get(hash(raw), timestamp(now), timestamp(now))
    return r ? reportFrom(r) : null
  }
  revokeShares(accountId: string, reportId: string) { this.db.prepare('DELETE FROM shares WHERE report_id IN (SELECT id FROM reports WHERE id=? AND account_id=?)').run(reportId, accountId) }
  scheduleDueScans(now = Date.now()): { queued: number; skipped: number } {
    const sites = this.db.prepare('SELECT * FROM sites WHERE monitoring=1 AND verified_at IS NOT NULL AND next_scan_at<=? ORDER BY next_scan_at LIMIT 100').all(timestamp(now)).map(siteFrom)
    let queued = 0, skipped = 0
    for (const site of sites) {
      const week = Math.floor(now / (7 * DAY))
      try {
        this.enqueueSiteScan(site.accountId, site.id, { now, scheduledKey: `week:${week}` })
        this.db.prepare('UPDATE sites SET next_scan_at=? WHERE id=?').run(timestamp(now + 7 * DAY), site.id)
        queued++
      } catch { skipped++ }
    }
    return { queued, skipped }
  }
  claimOutbox(now = Date.now()): OutboxMessage | null {
    return this.transaction(() => {
      const r = this.db.prepare("SELECT o.* FROM outbox o JOIN accounts a ON a.id=o.account_id WHERE a.email_alerts=1 AND a.email_verified_at IS NOT NULL AND (o.status='pending' OR (o.status='sending' AND o.lease_until<=?)) AND o.available_at<=? AND o.attempts<3 ORDER BY o.available_at LIMIT 1").get(timestamp(now), timestamp(now))
      if (!r) return null
      this.db.prepare("UPDATE outbox SET status='sending',attempts=attempts+1,lease_until=? WHERE id=?").run(timestamp(now + 60000), text(r, 'id'))
      return { id: text(r, 'id'), accountId: text(r, 'account_id'), recipient: text(r, 'recipient'), payload: text(r, 'payload'), attempts: integer(r, 'attempts') + 1, idempotencyKey: text(r, 'idempotency_key') }
    })
  }
  finishOutbox(id: string, success: boolean, now = Date.now(), attempt?: number) {
    this.db.prepare("UPDATE outbox SET status=CASE WHEN ?=1 THEN 'sent' WHEN attempts>=3 THEN 'failed' ELSE 'pending' END,available_at=?,lease_until=NULL WHERE id=? AND status='sending' AND (? IS NULL OR attempts=?)")
      .run(success ? 1 : 0, timestamp(now + 60000), id, attempt ?? null, attempt ?? null)
  }
  pruneExpired(now = Date.now()): void {
    this.transaction(() => {
      this.db.prepare('DELETE FROM shares WHERE expires_at<=?').run(timestamp(now))
      this.db.prepare("DELETE FROM outbox WHERE idempotency_key IN (SELECT 'report:' || id FROM reports WHERE expires_at<=?)").run(timestamp(now))
      this.db.prepare('DELETE FROM reports WHERE expires_at<=?').run(timestamp(now))
      this.db.prepare('DELETE FROM jobs WHERE expires_at<=?').run(timestamp(now))
      this.db.prepare('DELETE FROM email_verifications WHERE expires_at<=?').run(timestamp(now))
      this.db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(timestamp(now))
      this.db.prepare('DELETE FROM usage WHERE expires_at<=?').run(timestamp(now))
      this.db.prepare("DELETE FROM outbox WHERE status='sent' AND available_at<?").run(timestamp(now - 30 * DAY))
    })
  }
}
let localSingleton: Store | undefined
let postgresSingleton: { url: string; store: PostgresStore } | undefined
export function getStore(): Repository {
  if (process.env.DATABASE_URL) {
    const url = process.env.DATABASE_URL
    if (!postgresSingleton || postgresSingleton.url !== url) postgresSingleton = { url, store: new PostgresStore(url) }
    return postgresSingleton.store
  }
  if (process.env.VERCEL) throw new Error('Monitoring requires DATABASE_URL for the dedicated Neon database; ephemeral Vercel storage is unsupported.')
  localSingleton ??= new Store(join(process.env.LEGIBLY_DATA_DIR || join(process.cwd(), '.data'), 'legibly.sqlite'))
  return localSingleton
}

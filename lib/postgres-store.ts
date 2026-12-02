import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { Pool } from '@neondatabase/serverless'
import { compareReports } from './monitoring.ts'
import { PLAN_LIMITS as PLANS, type Repository } from './repository.ts'
import type { Account, Job, OutboxMessage, Plan, SavedReport, Site } from './store.ts'
import type { PageScan, ScanReport, ViewportName } from './scan-types.ts'

type Value = string | number | null
type Row = Record<string, unknown>
export type PgResult = { rows: Row[]; rowCount: number | null }
export type PgRunner = { query(sql: string, values?: Value[]): Promise<PgResult> }
export type PgClient = PgRunner & { release(): void }
export type PgPool = PgRunner & { connect(): Promise<PgClient>; end(): Promise<void> }
export type PostgresStoreOptions = { pool?: PgPool; migrate?: boolean }

const DAY = 86400000
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const token = () => randomBytes(32).toString('base64url')
const timestamp = (now = Date.now()) => new Date(now).toISOString()
const text = (row: Row, key: string) => String(row[key] ?? '')
const integer = (row: Row, key: string) => Number(row[key] ?? 0)
const accountFrom = (r: Row): Account => ({ id: text(r, 'id'), email: text(r, 'email'), plan: text(r, 'plan') as Plan, trialUntil: text(r, 'trial_until'), emailAlerts: integer(r, 'email_alerts') === 1, emailVerified: Boolean(r.email_verified_at), createdAt: text(r, 'created_at') })
const siteFrom = (r: Row): Site => ({ id: text(r, 'id'), accountId: text(r, 'account_id'), origin: text(r, 'origin'), name: text(r, 'name'), verificationToken: text(r, 'verification_token'), verifiedAt: r.verified_at === null ? null : text(r, 'verified_at'), urls: JSON.parse(text(r, 'urls')), viewports: JSON.parse(text(r, 'viewports')), monitoring: integer(r, 'monitoring') === 1, nextScanAt: text(r, 'next_scan_at'), createdAt: text(r, 'created_at') })
const jobFrom = (r: Row): Job => ({ includeLighthouse: integer(r, 'include_lighthouse') === 1, id: text(r, 'id'), accountId: r.account_id === null ? null : text(r, 'account_id'), siteId: r.site_id === null ? null : text(r, 'site_id'), urls: JSON.parse(text(r, 'urls')), viewports: JSON.parse(text(r, 'viewports')), status: text(r, 'status') as Job['status'], attempts: integer(r, 'attempts'), leaseToken: r.lease_token === null ? null : text(r, 'lease_token'), leaseUntil: r.lease_until === null ? null : text(r, 'lease_until'), reportId: r.report_id === null ? null : text(r, 'report_id'), error: r.error === null ? null : text(r, 'error'), createdAt: text(r, 'created_at'), availableAt: text(r, 'available_at') })
const reportFrom = (r: Row): SavedReport => ({ id: text(r, 'id'), accountId: r.account_id === null ? null : text(r, 'account_id'), siteId: r.site_id === null ? null : text(r, 'site_id'), jobId: text(r, 'job_id'), report: JSON.parse(text(r, 'report')), comparison: JSON.parse(text(r, 'comparison')), createdAt: text(r, 'created_at'), expiresAt: text(r, 'expires_at') })

/** Validate configuration without ever including a connection string in an error. */
export function validateNeonConnectionString(value: string): string {
  let url: URL
  try { url = new URL(value) } catch { throw new Error('DATABASE_URL is invalid.') }
  const database = decodeURIComponent(url.pathname.slice(1))
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.username || !url.password ||
      !url.hostname.endsWith('.neon.tech') || url.port && url.port !== '5432' ||
      !/^legibly(?:[_-][a-z\d_-]+)?$/i.test(database)) {
    throw new Error('DATABASE_URL must identify the dedicated Legibly database on Neon.')
  }
  const sslmode = url.searchParams.get('sslmode')
  if (sslmode && !['require', 'verify-full'].includes(sslmode)) throw new Error('The Neon database requires TLS.')
  url.searchParams.set('sslmode', sslmode || 'require')
  return url.href
}

/** SQL comes only from this module; values always remain separate bind parameters. */
export function postgresParameters(statement: string): string {
  let index = 0, quoted = false, result = ''
  for (let i = 0; i < statement.length; i++) {
    const character = statement[i]
    if (character === "'") {
      result += character
      if (quoted && statement[i + 1] === "'") { result += statement[++i]; continue }
      quoted = !quoted
    } else result += character === '?' && !quoted ? `$${++index}` : character
  }
  return result
}

class PgDatabase {
  private context = new AsyncLocalStorage<PgClient>()
  private initialized: Promise<void>
  private closed = false
  private readonly connectionString: string
  private readonly options: PostgresStoreOptions
  constructor(connectionString: string, options: PostgresStoreOptions) {
    this.connectionString = connectionString
    this.options = options
    this.initialized = options.migrate === false ? Promise.resolve() : this.applySchema()
  }
  private pool(): PgPool {
    return this.options.pool ?? new Pool({ connectionString: this.connectionString, max: 1,
      connectionTimeoutMillis: 5000, idleTimeoutMillis: 1000, query_timeout: 10000,
      statement_timeout: 8000, application_name: 'legibly' }) as unknown as PgPool
  }
  private async withRunner<T>(fn: (runner: PgRunner) => Promise<T>): Promise<T> {
    if (this.closed) throw new Error('The database connection is closed.')
    await this.initialized
    const context = this.context.getStore()
    if (context) return fn(context)
    const pool = this.pool()
    try { return await fn(pool) } finally { if (!this.options.pool) await pool.end() }
  }
  private async applySchema(): Promise<void> {
    const pool = this.pool()
    let client: PgClient | undefined
    try {
      client = await pool.connect()
      await client.query('BEGIN')
      await client.query("SELECT pg_advisory_xact_lock(hashtext('legibly-schema-v1'))")
      await client.query(POSTGRES_SCHEMA)
      await client.query(POSTGRES_LIGHTHOUSE_MIGRATION)
      const result = await client.query('SELECT MAX(version) version FROM schema_version')
      if (Number(result.rows[0]?.version) !== 1) throw new Error('Unsupported database schema version.')
      await client.query('COMMIT')
    } catch (error) { if (client) await client.query('ROLLBACK').catch(() => {}); throw error }
    finally { client?.release(); if (!this.options.pool) await pool.end() }
  }
  async migrate(): Promise<void> { await this.initialized; await this.applySchema() }
  prepare(statement: string) {
    let sql = statement
    if (sql.startsWith('INSERT OR IGNORE INTO ')) sql = sql.replace('INSERT OR IGNORE INTO ', 'INSERT INTO ') + ' ON CONFLICT DO NOTHING'
    sql = sql.replace('(? IS NULL OR attempts=?)', '(?::integer IS NULL OR attempts=?)')
    sql = postgresParameters(sql)
    const query = (values: Value[]) => this.withRunner(runner => runner.query(sql, values))
    return {
      run: async (...values: Value[]) => ({ changes: (await query(values)).rowCount ?? 0 }),
      get: async (...values: Value[]) => (await query(values)).rows[0],
      all: async (...values: Value[]) => (await query(values)).rows,
    }
  }
  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    await this.initialized
    if (this.closed) throw new Error('The database connection is closed.')
    // Same serialized mutation contract as SQLite, now shared by all serverless
    // instances. No network scan or external API call runs inside this lock.
    if (this.context.getStore()) return fn()
    const pool = this.pool()
    let client: PgClient | undefined
    try {
      client = await pool.connect()
      await client.query('BEGIN')
      await client.query("SELECT pg_advisory_xact_lock(hashtext('legibly-write-v1'))")
      const value = await this.context.run(client, fn)
      await client.query('COMMIT')
      return value
    } catch (error) { if (client) await client.query('ROLLBACK').catch(() => {}); throw error }
    finally { client?.release(); if (!this.options.pool) await pool.end() }
  }
  async close(): Promise<void> { await this.initialized; this.closed = true; if (this.options.pool) await this.options.pool.end() }
}

export const POSTGRES_SCHEMA = `-- Legibly-only database. Idempotent initial PostgreSQL schema; no unrelated resources are modified.
CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY);
      INSERT INTO schema_version VALUES (1) ON CONFLICT (version) DO NOTHING;
      CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,plan TEXT NOT NULL DEFAULT 'preview',trial_until TEXT NOT NULL,email_alerts INTEGER NOT NULL DEFAULT 0,email_verified_at TEXT,created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS email_verifications (token_hash TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sites (id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,origin TEXT NOT NULL,name TEXT NOT NULL,verification_token TEXT NOT NULL,verified_at TEXT,urls TEXT NOT NULL,viewports TEXT NOT NULL,monitoring INTEGER NOT NULL DEFAULT 0,next_scan_at TEXT NOT NULL,created_at TEXT NOT NULL,baseline_started_at TEXT,UNIQUE(account_id,origin));
      CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY,account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,site_id TEXT REFERENCES sites(id) ON DELETE CASCADE,public_token_hash TEXT,urls TEXT NOT NULL,viewports TEXT NOT NULL,status TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,lease_token TEXT,lease_until TEXT,available_at TEXT NOT NULL,report_id TEXT,error TEXT,created_at TEXT NOT NULL,expires_at TEXT NOT NULL,dedupe_key TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS job_pages (job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,url TEXT NOT NULL,viewport TEXT NOT NULL,page TEXT NOT NULL,PRIMARY KEY(job_id,url,viewport));
      CREATE INDEX IF NOT EXISTS jobs_queue ON jobs(status,available_at);
      CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY,account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,site_id TEXT REFERENCES sites(id) ON DELETE CASCADE,job_id TEXT NOT NULL UNIQUE REFERENCES jobs(id) ON DELETE CASCADE,report TEXT NOT NULL,comparison TEXT NOT NULL,created_at TEXT NOT NULL,expires_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS reports_site ON reports(site_id,created_at);
      CREATE TABLE IF NOT EXISTS shares (token_hash TEXT PRIMARY KEY,report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS usage (key TEXT PRIMARY KEY,amount INTEGER NOT NULL,expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,site_id TEXT REFERENCES sites(id) ON DELETE CASCADE,recipient TEXT NOT NULL,payload TEXT NOT NULL,idempotency_key TEXT NOT NULL UNIQUE,status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,available_at TEXT NOT NULL,lease_until TEXT);
`

export const POSTGRES_LIGHTHOUSE_MIGRATION = `-- Existing and scheduled jobs retain their previous execution scope.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS include_lighthouse INTEGER NOT NULL DEFAULT 0 CHECK(include_lighthouse IN (0,1));
`

/** Hosted PostgreSQL persistence; local SQLite fixtures retain their synchronous API. */
export class PostgresStore implements Repository {
  private db: PgDatabase
  constructor(connectionString: string, options: PostgresStoreOptions = {}) {
    this.db = new PgDatabase(options.pool ? connectionString : validateNeonConnectionString(connectionString), options)
  }
  async migrate(): Promise<void> { await this.db.migrate() }
  private async transaction<T>(fn: () => Promise<T>): Promise<T> { return this.db.transaction(fn) }
async close() { await this.db.close(); }
async createAccount(email: string, passwordHash: string, now = Date.now()): Promise<Account> {
    email = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
        throw new Error('Enter a valid email address.');
    const id = randomUUID();
    try {
        await this.db.prepare('INSERT INTO accounts(id,email,password_hash,trial_until,created_at) VALUES(?,?,?,?,?)').run(id, email, passwordHash, timestamp(now + 14 * DAY), timestamp(now));
    }
    catch (error) {
        if (await this.findAccountByEmail(email))
            throw new Error('An account with this email already exists.');
        throw error;
    }
    return (await this.getAccount(id))!;
}
async getAccount(id: string): Promise<Account | null> { const r = await this.db.prepare('SELECT * FROM accounts WHERE id=?').get(id); return r ? accountFrom(r) : null; }
async findAccountByEmail(email: string): Promise<(Account & {
    passwordHash: string;
}) | null> {
    const r = await this.db.prepare('SELECT * FROM accounts WHERE email=?').get(typeof email === 'string' ? email.trim().toLowerCase() : '');
    return r ? { ...accountFrom(r), passwordHash: text(r, 'password_hash') } : null;
}
async setEmailAlerts(accountId: string, enabled: boolean) {
    if (enabled && !(await this.getAccount(accountId))?.emailVerified)
        throw new Error('Verify your email address before enabling summaries.');
    await this.db.prepare('UPDATE accounts SET email_alerts=? WHERE id=?').run(enabled ? 1 : 0, accountId);
}
async createEmailVerification(accountId: string, now = Date.now()): Promise<{
    token: string;
    expiresAt: string;
}> {
    if (!await this.getAccount(accountId))
        throw new Error('Account not found.');
    return await this.transaction(async () => {
        const raw = token(), expiresAt = timestamp(now + 60 * 60 * 1000);
        await this.db.prepare('DELETE FROM email_verifications WHERE account_id=?').run(accountId);
        await this.db.prepare('INSERT INTO email_verifications VALUES(?,?,?)').run(hash(raw), accountId, expiresAt);
        return { token: raw, expiresAt };
    });
}
async verifyEmail(raw: string, now = Date.now()): Promise<Account | null> {
    return await this.transaction(async () => {
        const row = await this.db.prepare('SELECT account_id FROM email_verifications WHERE token_hash=? AND expires_at>?').get(hash(raw), timestamp(now));
        if (!row)
            return null;
        const accountId = text(row, 'account_id');
        await this.db.prepare('UPDATE accounts SET email_verified_at=? WHERE id=?').run(timestamp(now), accountId);
        await this.db.prepare('DELETE FROM email_verifications WHERE account_id=?').run(accountId);
        return await this.getAccount(accountId);
    });
}
// Server-only billing reconciliation; never expose plan selection as an authenticated user mutation.
async setPlan(accountId: string, plan: Plan) { if (!(plan in PLANS))
    throw new Error('Unknown plan.'); await this.db.prepare('UPDATE accounts SET plan=? WHERE id=?').run(plan, accountId); }
async deleteAccount(accountId: string) { await this.db.prepare('DELETE FROM accounts WHERE id=?').run(accountId); }
async createSession(accountId: string, now = Date.now()): Promise<string> {
    const raw = token();
    await this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(raw), accountId, timestamp(now + 30 * DAY));
    return raw;
}
async getSession(raw: string, now = Date.now()): Promise<Account | null> {
    const r = await this.db.prepare('SELECT a.* FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?').get(hash(raw), timestamp(now));
    return r ? accountFrom(r) : null;
}
async revokeSession(raw: string) { await this.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(raw)); }
private async entitled(accountId: string, now: number): Promise<Account> {
    const account = await this.getAccount(accountId);
    if (!account || account.plan === 'inactive' || account.plan === 'preview' && account.trialUntil <= timestamp(now))
        throw new Error('Monitoring access is inactive or the preview has ended.');
    return account;
}
async createSite(accountId: string, value: string, name = '', now = Date.now()): Promise<Site> {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password)
        throw new Error('Enter an HTTP(S) website without credentials.');
    return await this.transaction(async () => {
        const account = await this.entitled(accountId, now);
        if ((await this.listSites(accountId)).length >= PLANS[account.plan].sites)
            throw new Error('Website limit reached.');
        const id = randomUUID();
        await this.db.prepare('INSERT INTO sites(id,account_id,origin,name,verification_token,urls,viewports,next_scan_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
            .run(id, accountId, url.origin, name.trim().slice(0, 100) || url.hostname, token(), JSON.stringify([url.origin + '/']), JSON.stringify(['desktop', 'mobile']), timestamp(now + 7 * DAY), timestamp(now));
        return (await this.getSite(accountId, id))!;
    });
}
async listSites(accountId: string): Promise<Site[]> { return (await this.db.prepare('SELECT * FROM sites WHERE account_id=? ORDER BY created_at').all(accountId)).map(siteFrom); }
async getSite(accountId: string, id: string): Promise<Site | null> { const r = await this.db.prepare('SELECT * FROM sites WHERE id=? AND account_id=?').get(id, accountId); return r ? siteFrom(r) : null; }
async updateSite(accountId: string, id: string, input: {
    urls?: string[];
    viewports?: ViewportName[];
    monitoring?: boolean;
    name?: string;
}, now = Date.now()): Promise<Site> {
    return await this.transaction(async () => {
        const account = await this.entitled(accountId, now);
        const site = await this.getSite(accountId, id);
        if (!site)
            throw new Error('Website not found.');
        const urls = [...new Set((input.urls ?? site.urls).map(value => {
                const url = new URL(value);
                if (url.origin !== site.origin || url.username || url.password)
                    throw new Error('Selected pages must belong to this website.');
                url.hash = '';
                return url.href;
            }))];
        const otherPages = (await this.listSites(accountId)).filter(s => s.id !== id).reduce((sum, s) => sum + s.urls.length, 0);
        if (!urls.length || urls.length + otherPages > PLANS[account.plan].pages)
            throw new Error('Selected-page limit reached.');
        const viewports = [...new Set(input.viewports ?? site.viewports)];
        if (!viewports.length || viewports.some(v => !['desktop', 'mobile'].includes(v)))
            throw new Error('Choose desktop and/or mobile.');
        const monitoring = input.monitoring ?? site.monitoring;
        if (monitoring && !site.verifiedAt)
            throw new Error('Verify domain ownership before enabling monitoring.');
        await this.db.prepare('UPDATE sites SET urls=?,viewports=?,monitoring=?,name=? WHERE id=? AND account_id=?')
            .run(JSON.stringify(urls), JSON.stringify(viewports), monitoring ? 1 : 0, input.name?.trim().slice(0, 100) || site.name, id, accountId);
        return (await this.getSite(accountId, id))!;
    });
}
async markSiteVerified(accountId: string, id: string, now = Date.now()): Promise<Site> {
    const result = await this.db.prepare('UPDATE sites SET verified_at=? WHERE id=? AND account_id=?').run(timestamp(now), id, accountId);
    if (!result.changes)
        throw new Error('Website not found.');
    return (await this.getSite(accountId, id))!;
}
async deleteSite(accountId: string, id: string) { await this.db.prepare('DELETE FROM sites WHERE id=? AND account_id=?').run(id, accountId); }
private async charge(key: string, amount: number, limit: number, expiresAt: string) {
    const used = integer(await this.db.prepare('SELECT amount FROM usage WHERE key=?').get(key) ?? {}, 'amount');
    if (used + amount > limit)
        throw new Error('Scan allowance reached. Please wait for the next allowance period.');
    await this.db.prepare('INSERT INTO usage(key,amount,expires_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET amount=usage.amount+excluded.amount').run(key, amount, expiresAt);
}
async consumeBudget(key: string, limit: number, windowMs: number, now = Date.now(), amount = 1): Promise<{
    remaining: number;
    resetsAt: string;
}> {
    if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(amount) || amount < 1 || amount > limit || !Number.isFinite(windowMs) || windowMs < 1000)
        throw new Error('Invalid rate limit.');
    const period = Math.floor(now / windowMs);
    const usageKey = `limit:${hash(key)}:${period}`;
    const resetsAt = timestamp((period + 1) * windowMs);
    return await this.transaction(async () => {
        await this.charge(usageKey, amount, limit, timestamp((period + 2) * windowMs));
        const used = integer((await this.db.prepare('SELECT amount FROM usage WHERE key=?').get(usageKey))!, 'amount');
        return { remaining: limit - used, resetsAt };
    });
}
async releaseBudget(key: string, windowMs: number, now: number, amount: number): Promise<void> {
    if (!Number.isSafeInteger(amount) || amount < 1 || !Number.isFinite(windowMs) || windowMs < 1000) throw new Error('Invalid budget release.');
    const usageKey = `limit:${hash(key)}:${Math.floor(now / windowMs)}`;
    const result = await this.db.prepare('UPDATE usage SET amount=amount-? WHERE key=? AND amount>=?').run(amount, usageKey, amount);
    if (!result.changes) throw new Error('Budget reservation not found.');
}
async usageFor(accountId: string, now = Date.now()): Promise<{
    used: number;
    limit: number;
}> {
    const account = await this.getAccount(accountId);
    return { used: integer(await this.db.prepare('SELECT amount FROM usage WHERE key=?').get(`account:${accountId}:${timestamp(now).slice(0, 7)}`) ?? {}, 'amount'), limit: account ? PLANS[account.plan].monthlyUnits : 0 };
}
private async chargeAccount(accountId: string, units: number, now: number) {
    const account = await this.entitled(accountId, now);
    await this.charge(`account:${accountId}:${timestamp(now).slice(0, 7)}`, units, PLANS[account.plan].monthlyUnits, timestamp(now + 62 * DAY));
}
private async checkSelectedLimits(accountId: string, plan: Plan) {
    const sites = await this.listSites(accountId);
    if (sites.length > PLANS[plan].sites || sites.reduce((sum, site) => sum + site.urls.length, 0) > PLANS[plan].pages) {
        throw new Error('Reduce selected pages or websites to fit the current plan before scanning.');
    }
}
private async queueCapacity() {
    if (integer((await this.db.prepare("SELECT COUNT(*) count FROM jobs WHERE status IN ('queued','running')").get())!, 'count') >= 100)
        throw new Error('The scan queue is full. Try again later.');
}
async enqueueSiteScan(accountId: string, siteId: string, options: {
    now?: number;
    scheduledKey?: string;
} = {}): Promise<Job> {
    const now = options.now ?? Date.now();
    return await this.transaction(async () => {
        const site = await this.getSite(accountId, siteId);
        if (!site?.verifiedAt)
            throw new Error('Verify domain ownership before scanning selected pages.');
        if (options.scheduledKey) {
            const existing = await this.db.prepare('SELECT * FROM jobs WHERE dedupe_key=?').get(`${siteId}:${options.scheduledKey}`);
            if (existing)
                return jobFrom(existing);
        }
        await this.queueCapacity();
        await this.checkSelectedLimits(accountId, (await this.entitled(accountId, now)).plan);
        await this.chargeAccount(accountId, site.urls.length * site.viewports.length, now);
        const firstScan = (await this.db.prepare('SELECT baseline_started_at FROM sites WHERE id=?').get(siteId))?.baseline_started_at === null;
        if (!options.scheduledKey && !firstScan)
            await this.charge(`rescan:${siteId}:${timestamp(now).slice(0, 7)}`, 1, 2, timestamp(now + 62 * DAY));
        await this.db.prepare('UPDATE sites SET baseline_started_at=COALESCE(baseline_started_at,?) WHERE id=?').run(timestamp(now), siteId);
        const id = randomUUID();
        await this.db.prepare('INSERT INTO jobs(id,account_id,site_id,urls,viewports,status,available_at,created_at,expires_at,dedupe_key) VALUES(?,?,?,?,?,?,?,?,?,?)')
            .run(id, accountId, siteId, JSON.stringify(site.urls), JSON.stringify(site.viewports), 'queued', timestamp(now), timestamp(now), timestamp(now + 90 * DAY), options.scheduledKey ? `${siteId}:${options.scheduledKey}` : null);
        return (await this.getJob(accountId, id))!;
    });
}
async enqueuePublicScan(clientKey: string, url: string, viewport: ViewportName = 'desktop', options: {
    now?: number;
    includeLighthouse?: boolean;
} = {}): Promise<{
    job: Job;
    token: string;
}> {
    const now = options.now ?? Date.now();
    if (options.includeLighthouse !== undefined && typeof options.includeLighthouse !== 'boolean') throw new Error('Choose whether to include Lighthouse.');
    if (!['desktop', 'mobile'].includes(viewport))
        throw new Error('Unsupported viewport.');
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password)
        throw new Error('Enter a public HTTP(S) URL.');
    return await this.transaction(async () => {
        await this.queueCapacity();
        await this.charge(`free:client:${hash(clientKey)}:${timestamp(now).slice(0, 13)}`, 1, 3, timestamp(now + DAY));
        await this.charge(`free:deployment:${timestamp(now).slice(0, 10)}`, 1, 30, timestamp(now + 2 * DAY));
        const id = randomUUID(), raw = token();
        await this.db.prepare('INSERT INTO jobs(id,public_token_hash,urls,viewports,status,available_at,created_at,expires_at,include_lighthouse) VALUES(?,?,?,?,?,?,?,?,?)')
            .run(id, hash(raw), JSON.stringify([parsed.href]), JSON.stringify([viewport]), 'queued', timestamp(now), timestamp(now), timestamp(now + DAY), options.includeLighthouse === true ? 1 : 0);
        return { job: jobFrom((await this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id))!), token: raw };
    });
}
async listJobs(accountId: string): Promise<Job[]> { return (await this.db.prepare('SELECT * FROM jobs WHERE account_id=? ORDER BY created_at DESC LIMIT 100').all(accountId)).map(jobFrom); }
private async withPages(row: Row): Promise<Job> {
    const job = jobFrom(row);
    job.completedPages = (await this.db.prepare('SELECT page FROM job_pages WHERE job_id=? ORDER BY url,viewport').all(job.id)).map(r => JSON.parse(text(r, 'page')) as PageScan);
    return job;
}
async getJob(accountId: string, id: string): Promise<Job | null> { const r = await this.db.prepare('SELECT * FROM jobs WHERE id=? AND account_id=?').get(id, accountId); return r ? this.withPages(r) : null; }
async getPublicJob(id: string, raw: string, now = Date.now()): Promise<(Job & {
    report?: ScanReport;
}) | null> {
    const r = await this.db.prepare('SELECT * FROM jobs WHERE id=? AND account_id IS NULL AND public_token_hash=? AND expires_at>?').get(id, hash(raw), timestamp(now));
    if (!r)
        return null;
    const job = await this.withPages(r);
    const saved = job.reportId ? await this.db.prepare('SELECT report FROM reports WHERE id=? AND expires_at>?').get(job.reportId, timestamp(now)) : undefined;
    return { ...job, ...(saved ? { report: JSON.parse(text(saved, 'report')) as ScanReport } : {}) };
}
async claimJob(workerId: string, now = Date.now(), leaseMs = 120000, preferredJobId?: string): Promise<Job | null> {
    return await this.transaction(async () => {
        await this.db.prepare("UPDATE jobs SET status='failed',error='Worker lease expired after retry limit.',lease_token=NULL,lease_until=NULL WHERE status='running' AND lease_until<=? AND attempts>=3").run(timestamp(now));
        await this.db.prepare("UPDATE jobs SET status='queued',lease_token=NULL,lease_until=NULL WHERE status='running' AND lease_until<=? AND attempts<3").run(timestamp(now));
        const r = await this.db.prepare(`SELECT * FROM jobs WHERE status='queued' AND available_at<=? AND expires_at>?${preferredJobId === undefined ? '' : ' AND id=?'} ORDER BY available_at,id LIMIT 1 FOR UPDATE SKIP LOCKED`).get(timestamp(now), timestamp(now), ...(preferredJobId === undefined ? [] : [preferredJobId]));
        if (!r)
            return null;
        const job = await this.withPages(r);
        const pending = (job.completedPages?.length ?? 0) < job.urls.length * job.viewports.length;
        if (job.accountId) {
            const site = job.siteId ? await this.getSite(job.accountId, job.siteId) : null;
            try {
                await this.checkSelectedLimits(job.accountId, (await this.entitled(job.accountId, now)).plan);
                if (!site?.verifiedAt)
                    throw new Error('Domain ownership is no longer verified.');
                if (job.attempts > 0 && pending)
                    await this.chargeAccount(job.accountId, 1, now);
            }
            catch (error) {
                await this.db.prepare("UPDATE jobs SET status='failed',error=? WHERE id=?").run(error instanceof Error ? error.message : 'Scan allowance unavailable.', job.id);
                return null;
            }
        }
        else if (job.attempts > 0 && pending) {
            try {
                await this.charge(`free:deployment:${timestamp(now).slice(0, 10)}`, 1, 30, timestamp(now + 2 * DAY));
            }
            catch {
                await this.db.prepare("UPDATE jobs SET status='failed',error='Free scan budget exhausted.' WHERE id=?").run(job.id);
                return null;
            }
        }
        const leaseToken = `${workerId}:${token()}`;
        await this.db.prepare("UPDATE jobs SET status='running',attempts=attempts+1,lease_token=?,lease_until=? WHERE id=?").run(leaseToken, timestamp(now + Math.min(Math.max(leaseMs, 1000), 10 * 60 * 1000)), job.id);
        return this.withPages((await this.db.prepare('SELECT * FROM jobs WHERE id=?').get(job.id))!);
    });
}
async saveJobPage(id: string, leaseToken: string, page: PageScan, now = Date.now()): Promise<{ complete: boolean; pages: PageScan[] }> {
    return this.transaction(async () => {
        const row = await this.db.prepare("SELECT * FROM jobs WHERE id=? AND lease_token=? AND status='running' AND lease_until>?").get(id, leaseToken, timestamp(now));
        if (!row) throw new Error('Job lease is no longer valid.');
        const job = jobFrom(row);
        if (!job.urls.includes(page.url) || !job.viewports.includes(page.viewport.name)) throw new Error('Page checkpoint is outside the queued scope.');
        const serialized = JSON.stringify(page);
        if (Buffer.byteLength(serialized) > 5 * 1024 * 1024) throw new Error('Page exceeds the evidence size limit.');
        // A checkpoint is immutable: recovery may repeat the same slot, never replace its evidence.
        await this.db.prepare('INSERT INTO job_pages(job_id,url,viewport,page) VALUES(?,?,?,?) ON CONFLICT(job_id,url,viewport) DO NOTHING').run(id, page.url, page.viewport.name, serialized);
        const pages = (await this.withPages(row)).completedPages!;
        const complete = pages.length === job.urls.length * job.viewports.length;
        if (!complete) await this.db.prepare("UPDATE jobs SET status='queued',attempts=0,available_at=?,lease_token=NULL,lease_until=NULL,error=NULL WHERE id=?").run(timestamp(now), id);
        return { complete, pages };
    });
}
async renewLease(id: string, leaseToken: string, now = Date.now(), leaseMs = 120000): Promise<boolean> {
    return Boolean((await this.db.prepare("UPDATE jobs SET lease_until=? WHERE id=? AND status='running' AND lease_token=? AND lease_until>?").run(timestamp(now + Math.min(Math.max(leaseMs, 1000), 600000)), id, leaseToken, timestamp(now))).changes);
}
async completeJob(id: string, leaseToken: string, report: ScanReport, now = Date.now()): Promise<SavedReport> {
    return await this.transaction(async () => {
        const r = await this.db.prepare("SELECT * FROM jobs WHERE id=? AND lease_token=? AND status='running' AND lease_until>?").get(id, leaseToken, timestamp(now));
        if (!r)
            throw new Error('Job lease is no longer valid.');
        const job = jobFrom(r);
        const expected = new Set(job.urls.flatMap(url => job.viewports.map(viewport => JSON.stringify([url, viewport]))));
        const observed = report.pages.map(page => JSON.stringify([page.url, page.viewport.name]));
        if (observed.length !== expected.size || new Set(observed).size !== expected.size || observed.some(pair => !expected.has(pair))) {
            throw new Error('Report coverage must contain every queued URL and viewport exactly once, including failed scans.');
        }
        const reportJson = JSON.stringify(report);
        if (Buffer.byteLength(reportJson) > 5 * 1024 * 1024)
            throw new Error('Report exceeds the evidence size limit.');
        const history = job.siteId ? (await this.db.prepare('SELECT * FROM reports WHERE site_id=? AND expires_at>? ORDER BY created_at DESC LIMIT 24').all(job.siteId, timestamp(now))).map(reportFrom) : [];
        const comparison = compareReports(history[0]?.report ?? null, report, history.slice(1).map(saved => saved.report));
        const reportId = randomUUID(), expiresAt = timestamp(now + (job.accountId ? 90 : 1) * DAY);
        await this.db.prepare('INSERT INTO reports VALUES(?,?,?,?,?,?,?,?)').run(reportId, job.accountId, job.siteId, id, reportJson, JSON.stringify(comparison), timestamp(now), expiresAt);
        await this.db.prepare("UPDATE jobs SET status='completed',report_id=?,lease_token=NULL,lease_until=NULL,error=NULL WHERE id=?").run(reportId, id);
        const account = job.accountId ? await this.getAccount(job.accountId) : null;
        if (account?.emailVerified && account.emailAlerts && comparison.meaningful) {
            const payload = JSON.stringify({ siteId: job.siteId, reportId, changes: comparison.changes.map(change => ({ ruleId: change.ruleId, status: change.status, url: change.url, affectedElements: change.affectedElements, previousAffectedElements: change.previousAffectedElements, affectedElementDelta: change.affectedElementDelta })), unavailable: comparison.unavailable.length });
            await this.db.prepare('INSERT OR IGNORE INTO outbox(id,account_id,site_id,recipient,payload,idempotency_key,available_at) VALUES(?,?,?,?,?,?,?)').run(randomUUID(), account.id, job.siteId, account.email, payload, `report:${reportId}`, timestamp(now));
        }
        return reportFrom((await this.db.prepare('SELECT * FROM reports WHERE id=?').get(reportId))!);
    });
}
async failJob(id: string, leaseToken: string, error: string, now = Date.now(), retryAllowed = true): Promise<boolean> {
    return await this.transaction(async () => {
        const r = await this.db.prepare("SELECT * FROM jobs WHERE id=? AND lease_token=? AND status='running' AND lease_until>?").get(id, leaseToken, timestamp(now));
        if (!r)
            return false;
        const retry = retryAllowed && integer(r, 'attempts') < 3;
        await this.db.prepare('UPDATE jobs SET status=?,error=?,available_at=?,lease_token=NULL,lease_until=NULL WHERE id=?').run(retry ? 'queued' : 'failed', error.slice(0, 500), timestamp(now + 5000 * integer(r, 'attempts')), id);
        return true;
    });
}
async listReports(accountId: string, siteId?: string, now = Date.now()): Promise<SavedReport[]> {
    const rows = siteId ? await this.db.prepare('SELECT * FROM reports WHERE account_id=? AND site_id=? AND expires_at>? ORDER BY created_at DESC LIMIT 100').all(accountId, siteId, timestamp(now)) : await this.db.prepare('SELECT * FROM reports WHERE account_id=? AND expires_at>? ORDER BY created_at DESC LIMIT 100').all(accountId, timestamp(now));
    return rows.map(reportFrom);
}
async getReport(accountId: string, id: string, now = Date.now()): Promise<SavedReport | null> { const r = await this.db.prepare('SELECT * FROM reports WHERE id=? AND account_id=? AND expires_at>?').get(id, accountId, timestamp(now)); return r ? reportFrom(r) : null; }
async deleteReport(accountId: string, id: string): Promise<void> {
    await this.transaction(async () => {
        await this.db.prepare("DELETE FROM outbox WHERE account_id=? AND idempotency_key IN (SELECT 'report:' || id FROM reports WHERE id=? AND account_id=?)").run(accountId, id, accountId);
        await this.db.prepare('DELETE FROM reports WHERE id=? AND account_id=?').run(id, accountId);
    });
}
async createShare(accountId: string, reportId: string, now = Date.now(), lifetimeMs = 7 * DAY): Promise<{
    token: string;
    expiresAt: string;
}> {
    const report = await this.getReport(accountId, reportId, now);
    if (!report)
        throw new Error('Report not found.');
    const raw = token(), expiresAt = timestamp(Math.min(now + Math.min(Math.max(lifetimeMs, 1000), 7 * DAY), Date.parse(report.expiresAt)));
    await this.db.prepare('INSERT INTO shares VALUES(?,?,?)').run(hash(raw), reportId, expiresAt);
    return { token: raw, expiresAt };
}
async readShare(raw: string, now = Date.now()): Promise<SavedReport | null> {
    const r = await this.db.prepare('SELECT r.* FROM shares s JOIN reports r ON r.id=s.report_id WHERE s.token_hash=? AND s.expires_at>? AND r.expires_at>?').get(hash(raw), timestamp(now), timestamp(now));
    return r ? reportFrom(r) : null;
}
async revokeShares(accountId: string, reportId: string) { await this.db.prepare('DELETE FROM shares WHERE report_id IN (SELECT id FROM reports WHERE id=? AND account_id=?)').run(reportId, accountId); }
async scheduleDueScans(now = Date.now()): Promise<{
    queued: number;
    skipped: number;
}> {
    const sites = (await this.db.prepare('SELECT * FROM sites WHERE monitoring=1 AND verified_at IS NOT NULL AND next_scan_at<=? ORDER BY next_scan_at LIMIT 100').all(timestamp(now))).map(siteFrom);
    let queued = 0, skipped = 0;
    for (const site of sites) {
        const week = Math.floor(now / (7 * DAY));
        try {
            await this.enqueueSiteScan(site.accountId, site.id, { now, scheduledKey: `week:${week}` });
            await this.db.prepare('UPDATE sites SET next_scan_at=? WHERE id=?').run(timestamp(now + 7 * DAY), site.id);
            queued++;
        }
        catch {
            skipped++;
        }
    }
    return { queued, skipped };
}
async claimOutbox(now = Date.now()): Promise<OutboxMessage | null> {
    return await this.transaction(async () => {
        const r = await this.db.prepare("SELECT o.* FROM outbox o JOIN accounts a ON a.id=o.account_id WHERE a.email_alerts=1 AND a.email_verified_at IS NOT NULL AND (o.status='pending' OR (o.status='sending' AND o.lease_until<=?)) AND o.available_at<=? AND o.attempts<3 ORDER BY o.available_at LIMIT 1 FOR UPDATE OF o SKIP LOCKED").get(timestamp(now), timestamp(now));
        if (!r)
            return null;
        await this.db.prepare("UPDATE outbox SET status='sending',attempts=attempts+1,lease_until=? WHERE id=?").run(timestamp(now + 60000), text(r, 'id'));
        return { id: text(r, 'id'), accountId: text(r, 'account_id'), recipient: text(r, 'recipient'), payload: text(r, 'payload'), attempts: integer(r, 'attempts') + 1, idempotencyKey: text(r, 'idempotency_key') };
    });
}
async finishOutbox(id: string, success: boolean, now = Date.now(), attempt?: number) {
    await this.db.prepare("UPDATE outbox SET status=CASE WHEN ?=1 THEN 'sent' WHEN attempts>=3 THEN 'failed' ELSE 'pending' END,available_at=?,lease_until=NULL WHERE id=? AND status='sending' AND (? IS NULL OR attempts=?)")
        .run(success ? 1 : 0, timestamp(now + 60000), id, attempt ?? null, attempt ?? null);
}
async pruneExpired(now = Date.now()): Promise<void> {
    await this.transaction(async () => {
        await this.db.prepare('DELETE FROM shares WHERE expires_at<=?').run(timestamp(now));
        await this.db.prepare("DELETE FROM outbox WHERE idempotency_key IN (SELECT 'report:' || id FROM reports WHERE expires_at<=?)").run(timestamp(now));
        await this.db.prepare('DELETE FROM reports WHERE expires_at<=?').run(timestamp(now));
        await this.db.prepare('DELETE FROM jobs WHERE expires_at<=?').run(timestamp(now));
        await this.db.prepare('DELETE FROM email_verifications WHERE expires_at<=?').run(timestamp(now));
        await this.db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(timestamp(now));
        await this.db.prepare('DELETE FROM usage WHERE expires_at<=?').run(timestamp(now));
        await this.db.prepare("DELETE FROM outbox WHERE status='sent' AND available_at<?").run(timestamp(now - 30 * DAY));
    });
}
}

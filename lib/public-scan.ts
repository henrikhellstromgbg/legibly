import type { ScanReport, ViewportName } from './scan-types.ts'

export type PublicScanAccess = { jobId: string; token: string; url?: string; viewport?: ViewportName }
export type PublicScanState = { status: 'queued' | 'running' } | { status: 'completed'; report: ScanReport } | { status: 'failed'; error: string }
type Fetcher = typeof fetch
const validJob = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value)
const validToken = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{16,128}$/.test(value)

/** Absent flags preserve the existing inventory-only request contract. */
export function publicScanLighthouseOption(value: unknown): boolean {
  if (value === undefined) return false
  if (typeof value !== 'boolean') throw new Error('Choose whether to include Lighthouse.')
  return value
}

export function normaliseScanUrl(value: string): string {
  const input = value.trim()
  if (!input || input.length > 2048) throw new Error('Enter a valid public website URL.')
  let url: URL
  try { url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`) }
  catch { throw new Error('Enter a valid public website URL.') }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) throw new Error('Enter a valid public website URL.')
  url.hash = ''
  if (url.href.length > 2048) throw new Error('Enter a valid public website URL.')
  return url.href
}

/** The access capability and customer URL stay in the fragment, never in a server query. */
export function publicReportPath(access: PublicScanAccess): string {
  if (!validJob(access.jobId) || !validToken(access.token)) throw new Error('The scan returned an unreadable access link.')
  const fragment = new URLSearchParams({ token: access.token })
  if (access.url) fragment.set('url', normaliseScanUrl(access.url))
  if (access.viewport && access.viewport !== 'desktop' && access.viewport !== 'mobile') throw new Error('Choose desktop or mobile.')
  if (access.viewport) fragment.set('viewport', access.viewport)
  return `/report/${access.jobId}#${fragment}`
}

export function readPublicScanAccess(jobId: string, fragment: string): PublicScanAccess | null {
  if (!validJob(jobId) || fragment.length > 10000) return null
  const values = new URLSearchParams(fragment.replace(/^#/, ''))
  const token = values.get('token')
  if (values.getAll('token').length !== 1 || !validToken(token)) return null
  let url: string | undefined
  try { if (values.get('url')) url = normaliseScanUrl(values.get('url')!) } catch { return null }
  const viewport = values.get('viewport')
  if (viewport && viewport !== 'desktop' && viewport !== 'mobile') return null
  return { jobId, token, ...(url ? { url } : {}), ...(viewport === 'desktop' || viewport === 'mobile' ? { viewport } : {}) }
}

function isReport(value: unknown): value is ScanReport {
  if (!value || typeof value !== 'object') return false
  const report = value as Partial<ScanReport>
  return report.schemaVersion === 1 && Array.isArray(report.pages) && Array.isArray(report.groups) && !!report.summary && !!report.scope
}
async function responseData(response: Response) {
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : `The scan request failed (${response.status}).`)
  return data
}

/** Called only from explicit submission. Polling and refresh never call this function. */
export async function startPublicScan(url: string, viewport: ViewportName, options: { signal?: AbortSignal; fetcher?: Fetcher; includeLighthouse?: boolean } = {}): Promise<PublicScanAccess> {
  const target = normaliseScanUrl(url)
  if (viewport !== 'desktop' && viewport !== 'mobile') throw new Error('Choose desktop or mobile.')
  const includeLighthouse = options.includeLighthouse === undefined ? true : publicScanLighthouseOption(options.includeLighthouse)
  const response = await (options.fetcher || fetch)('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: target, viewport, includeLighthouse }), signal: options.signal, cache: 'no-store', credentials: 'same-origin', referrerPolicy: 'no-referrer' })
  const data = await responseData(response)
  if (response.status !== 202 || !validJob(data?.jobId) || !validToken(data?.token)) throw new Error('The scan returned an unreadable access link.')
  return { jobId: data.jobId, token: data.token, url: target, viewport }
}

export async function readPublicScan(access: PublicScanAccess, options: { signal?: AbortSignal; fetcher?: Fetcher } = {}): Promise<PublicScanState> {
  if (!validJob(access.jobId) || !validToken(access.token)) throw new Error('This report access link is incomplete.')
  const response = await (options.fetcher || fetch)(`/api/scan?id=${encodeURIComponent(access.jobId)}`, { method: 'GET', headers: { Authorization: `Bearer ${access.token}` }, signal: options.signal, cache: 'no-store', credentials: 'same-origin', referrerPolicy: 'no-referrer' })
  const data = await responseData(response)
  if (data?.status === 'completed' && isReport(data.report)) return { status: 'completed', report: data.report }
  if (data?.status === 'failed') return { status: 'failed', error: typeof data.error === 'string' ? data.error : 'The scan could not be completed.' }
  if (data?.status === 'queued' || data?.status === 'running') return { status: data.status }
  throw new Error('The scan returned an unreadable result.')
}

export function waitForPublicScan(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const cancel = () => { clearTimeout(timer); reject(signal.reason) }
    const timer = setTimeout(() => { signal.removeEventListener('abort', cancel); resolve() }, milliseconds)
    if (signal.aborted) cancel()
    else signal.addEventListener('abort', cancel, { once: true })
  })
}

import { Worker } from 'node:worker_threads'
import { VIEWPORTS } from './scan-types.ts'
import type { Page, CDPSession } from 'puppeteer-core'
import type { LighthouseCategoryId, LighthouseMetricId, LighthouseResult } from './lighthouse-types.ts'

export const LIGHTHOUSE_VERSION = '13.6.0'
export const LIGHTHOUSE_TIMEOUT_MS = 20000
const categoryIds: LighthouseCategoryId[] = ['performance', 'accessibility', 'best-practices', 'seo']
const metricIds: LighthouseMetricId[] = ['first-contentful-paint', 'largest-contentful-paint', 'speed-index', 'total-blocking-time', 'cumulative-layout-shift']
const text = (value: unknown, limit = 1000): string => typeof value === 'string' ? value.slice(0, limit) : ''
const finite = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null
const score = (value: unknown): number | null => { const result = finite(value); return result !== null && result >= 0 && result <= 1 ? result : null }
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const httpUrl = (value: unknown): string | null => { try { const url = new URL(text(value, 2048)); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null } catch { return null } }

export function unavailableLighthouse(url: string, viewport: 'desktop' | 'mobile', error: string, version: string | null = null): LighthouseResult {
  return {
    status: 'unavailable', version, requestedUrl: url, finalUrl: null, fetchedAt: new Date().toISOString(), viewport,
    environment: 'isolated-gateway-lab', throttlingMethod: 'provided',
    categories: categoryIds.map(id => ({ id, score: null })),
    metrics: metricIds.map(id => ({ id, value: null, unit: id === 'cumulative-layout-shift' ? 'unitless' : 'millisecond' })),
    diagnostics: [], warnings: [], error: text(error, 500),
  }
}

/** Retain only bounded, evidence-derived fields; absence and audit errors never become zero. */
export function normalizeLighthouse(value: unknown, url: string, viewport: 'desktop' | 'mobile'): LighthouseResult {
  const lhr = object(value), categories = object(lhr.categories), audits = object(lhr.audits)
  const version = text(lhr.lighthouseVersion, 80) || null
  const warnings = (Array.isArray(lhr.runWarnings) ? lhr.runWarnings.map(value => text(value)).filter(Boolean) : [])
  for (const [id, value] of Object.entries(audits)) {
    const audit = object(value)
    if (audit.scoreDisplayMode === 'error') warnings.push(`${text(id, 120)}: ${text(audit.errorMessage) || 'This audit could not be completed.'}`)
  }
  warnings.splice(20)
  if (lhr.runtimeError != null || !Object.keys(categories).length) {
    const result = unavailableLighthouse(url, viewport, 'Lighthouse could not complete its bounded page test.', version)
    result.warnings = warnings
    result.finalUrl = httpUrl(lhr.finalDisplayedUrl) ?? httpUrl(lhr.finalUrl)
    return result
  }
  const diagnostics = Object.entries(audits).flatMap(([id, value]) => {
    const audit = object(value), auditScore = score(audit.score)
    if (metricIds.some(metric => metric === id) || auditScore === null || auditScore >= 1 || typeof audit.title !== 'string') return []
    return [{ id: text(id, 120), title: text(audit.title, 250), description: text(audit.description), score: auditScore,
      ...(typeof audit.displayValue === 'string' ? { displayValue: text(audit.displayValue, 250) } : {}) }]
  }).sort((a, b) => a.score - b.score || a.id.localeCompare(b.id)).slice(0, 12)
  const date = text(lhr.fetchTime)
  return {
    status: 'completed', version, requestedUrl: url, finalUrl: httpUrl(lhr.finalDisplayedUrl) ?? httpUrl(lhr.finalUrl),
    fetchedAt: Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : new Date().toISOString(), viewport,
    environment: 'isolated-gateway-lab', throttlingMethod: 'provided',
    categories: categoryIds.map(id => { const value = score(object(categories[id]).score); return { id, score: value === null ? null : Math.round(value * 100) } }),
    metrics: metricIds.map(id => {
      const audit = object(audits[id]), value = audit.scoreDisplayMode === 'error' ? null : finite(audit.numericValue)
      return { id, value: value !== null && value >= 0 ? value : null, unit: id === 'cumulative-layout-shift' ? 'unitless' : 'millisecond' }
    }),
    diagnostics, warnings,
  }
}

export type LighthouseWorkerInput = { browserWSEndpoint: string; targetId: string; url: string; viewport: 'desktop' | 'mobile' }
export type LighthouseNavigationOutcome = { result: LighthouseResult; started: boolean }
const workerFile = new URL('../scripts/lighthouse-worker.mjs', import.meta.url)

/** A dedicated thread makes even non-cooperative setup/audit JS genuinely terminable. */
export async function runBoundedLighthouseWorker(input: LighthouseWorkerInput, options: {
  signal?: AbortSignal
  timeoutMs?: number
  createWorker?: (input: LighthouseWorkerInput) => Worker
} = {}): Promise<LighthouseNavigationOutcome> {
  const timeoutMs = Math.min(LIGHTHOUSE_TIMEOUT_MS, Math.max(1, options.timeoutMs ?? LIGHTHOUSE_TIMEOUT_MS))
  return new Promise(resolveResult => {
    let worker: Worker | undefined, settled = false
    const finish = async (result: LighthouseResult) => {
      if (settled) return
      settled = true; clearTimeout(timer); options.signal?.removeEventListener('abort', aborted)
      await worker?.terminate().catch(() => {})
      resolveResult({ result, started: !!worker })
    }
    const unavailable = (message: string) => unavailableLighthouse(input.url, input.viewport, message)
    const aborted = () => { void finish(unavailable('Lighthouse reached its bounded execution limit.')) }
    const timer = setTimeout(aborted, timeoutMs)
    if (options.signal?.aborted) { aborted(); return }
    options.signal?.addEventListener('abort', aborted, { once: true })
    try {
      worker = options.createWorker ? options.createWorker(input) : new Worker(workerFile, {
        workerData: input, stdout: true, stderr: true, execArgv: [],
        resourceLimits: { maxOldGenerationSizeMb: 256, maxYoungGenerationSizeMb: 64 },
      })
      // SDK output is never part of the controller's single JSON evidence response.
      worker.stdout?.resume(); worker.stderr?.resume()
      worker.once('message', (message: LighthouseResult) => { void finish(message) })
      worker.once('error', () => { void finish(unavailable('Lighthouse could not complete its bounded page test.')) })
      worker.once('exit', () => { if (!settled) void finish(unavailable('Lighthouse exited without a result.')) })
    } catch { void finish(unavailable('Lighthouse is not available in this scanner environment.')) }
  })
}

/** Existing target is mandatory; neither controller nor worker may open an unguarded page. */
export async function runLighthouseNavigation(page: Page, url: string, viewport: 'desktop' | 'mobile', options: {
  signal?: AbortSignal
  timeoutMs?: number
} = {}): Promise<LighthouseNavigationOutcome> {
  const startedAt = Date.now(), limit = Math.min(LIGHTHOUSE_TIMEOUT_MS, Math.max(1, options.timeoutMs ?? LIGHTHOUSE_TIMEOUT_MS))
  let outcome: LighthouseNavigationOutcome
  let mainNavigationAttempted = false
  const markNavigation = (request: import('puppeteer-core').HTTPRequest) => { if (request.isNavigationRequest() && request.frame() === page.mainFrame() && /^https?:/.test(request.url())) mainNavigationAttempted = true }
  page.on('request', markNavigation)
  let session: Awaited<ReturnType<Page['createCDPSession']>> | undefined
  try {
    // Lighthouse's own dialog handler accepts confirmation prompts; public scans must not.
    await page.evaluateOnNewDocument(() => {
      const overrides = { confirm: () => false, prompt: () => null, alert: () => {} }
      for (const [name, value] of Object.entries(overrides)) {
        try { Object.defineProperty(window, name, { value, configurable: false, writable: false }) } catch { /* unavailable native API */ }
      }
    })
    page.on('dialog', dialog => { void dialog.dismiss().catch(() => {}) })
    session = await page.createCDPSession()
    const { targetInfo } = await session.send('Target.getTargetInfo', undefined, { timeout: Math.min(1000, limit) })
    if (options.signal?.aborted || Date.now() - startedAt >= limit) return { result: unavailableLighthouse(url, viewport, 'Lighthouse reached its bounded execution limit.'), started: false }
    outcome = await runBoundedLighthouseWorker({ browserWSEndpoint: page.browser().wsEndpoint(), targetId: targetInfo.targetId, url, viewport }, { signal: options.signal, timeoutMs: limit - (Date.now() - startedAt) })
    if (outcome.result.status === 'unavailable') {
      await session.send('Page.stopLoading', undefined, { timeout: 1000 }).catch(() => {})
      await session.send('Tracing.end', undefined, { timeout: 1000 }).catch(() => {})
    }
    return { ...outcome, started: mainNavigationAttempted }
  } catch {
    return { result: unavailableLighthouse(url, viewport, 'Lighthouse could not start on the guarded page.'), started: mainNavigationAttempted }
  } finally {
    // Full-page screenshot/BFCache gathering is disabled, but timeout cleanup also restores scope.
    page.off('request', markNavigation)
    const selected = VIEWPORTS[viewport]
    await page.setViewport({ width: selected.width, height: selected.height, isMobile: viewport === 'mobile', hasTouch: viewport === 'mobile' }).catch(() => {})
    await session?.detach().catch(() => {})
  }
}


export type CapturedMainDocument = { loaderId: string; url: string; status: number }
/** An internal/failed/new document must never inherit an earlier HTTP200 scan state. */
export async function assertLoadedPageState(page: Page, session: CDPSession, document: CapturedMainDocument | undefined, allowedOrigin?: string): Promise<void> {
  const actual = new URL(page.url())
  const frame = (await session.send('Page.getFrameTree', undefined, { timeout: 1000 })).frameTree.frame
  if (!document || !['http:', 'https:'].includes(actual.protocol) || actual.username || actual.password || document.status >= 400 || frame.loaderId !== document.loaderId || actual.origin !== new URL(document.url).origin || (allowedOrigin && actual.origin !== new URL(allowedOrigin).origin)) throw new Error('The current document does not match the successfully loaded public page.')
}

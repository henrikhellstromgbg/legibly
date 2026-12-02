import { existsSync } from 'node:fs'
import puppeteer, { type Browser, type BrowserContext, type CDPSession, type Page } from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import axe, { type AxeResults, type Result } from 'axe-core'
import { RULE_TAGS, VIEWPORTS, type Finding, type PageScan, type ScanOptions } from './scan-types.ts'
import { guidanceFor, reviewGuidance } from './report.ts'
import { NetworkPolicyError, validatePublicUrl } from './network.ts'
import { inspectPage, type PageInspection } from './page-inspection.ts'
import { runLighthouseNavigation, unavailableLighthouse, assertLoadedPageState, type CapturedMainDocument, type LighthouseNavigationOutcome } from './lighthouse.ts'
import type { LighthouseResult } from './lighthouse-types.ts'

const supportedTags = new Set(axe.getRules().flatMap(rule => rule.tags))
export const SUPPORTED_RULE_TAGS = RULE_TAGS.filter(tag => supportedTags.has(tag))
export const UNTESTED_SCOPE = [
  'Other URLs, authenticated content and personalised content',
  'Closed menus, dialogs, accordions and other interaction states',
  'Keyboard journeys, focus order, screen-reader usability and content quality',
  'Reflow and text-spacing adjustments',
  'Rules and WCAG requirements not covered by the selected automated checks',
]

export class ScanInputError extends Error {}
class ResourceBudgetError extends NetworkPolicyError {}

/** Public reports retain useful failure reasons without copying browser internals or URLs. */
export function scanFailureReason(error: unknown): { status: 'failed' | 'blocked' | 'timeout'; error: string } {
  const message = error instanceof Error ? error.message : ''
  const http = message.match(/\bHTTP ([45]\d{2})\b/)
  if (http) return { status: ['401', '403', '429'].includes(http[1]) ? 'blocked' : 'failed', error: `The page returned HTTP ${http[1]}.` }
  if (/timeout|timed out|time limit/i.test(message)) return { status: 'timeout', error: 'The page exceeded the scan time limit.' }
  if (/resource budget|byte budget|request budget|response size limit/i.test(message)) return { status: 'blocked', error: 'The page exceeded the scan resource budget.' }
  if (/public-network safety policy|outside the selected site/i.test(message)) return { status: 'blocked', error: 'The page was blocked by the public-network safety policy.' }
  if (/fetch gateway/i.test(message)) return { status: 'blocked', error: 'The page could not be loaded through the isolated fetch gateway.' }
  if (/current document|usable loaded document|failed to load successfully/i.test(message)) return { status: 'failed', error: 'The page did not finish loading a testable document.' }
  return { status: 'failed', error: 'The page could not be tested. It was unavailable, blocked or exceeded the bounded scan limits.' }
}

// Browser startup has its own bounded budget; it must not borrow from page execution.
// Local dev compilation or other browser work can exceed Puppeteer's former 8s limit.
export const RESOURCE_LIMIT_SCOPE_NOTE = 'Further network requests were blocked at the resource limit. Findings and passed checks describe only the already loaded page state; omitted resources and later content were not tested.'
export const SCAN_BROWSER_STARTUP_TIMEOUT_MS = 20000
export const SCAN_REQUEST_LIMIT = 300
export const SCAN_BYTE_LIMIT = 15 * 1024 * 1024

function egressProxy(): string | undefined {
  const configured = process.env.SCAN_EGRESS_PROXY_URL
  if (!configured) return undefined
  let url: URL
  try { url = new URL(configured) } catch { throw new Error('The scanner egress proxy is misconfigured.') }
  if (url.protocol !== 'http:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('The scanner requires a plain HTTP egress proxy without credentials or a path.')
  }
  return url.origin
}

/** The worker container must have no external route except this validated gateway. */
function requireExecutionBoundary(): string | undefined {
  const proxy = egressProxy()
  if (process.env.NODE_ENV === 'production' && (process.env.LEGIBLY_WORKER_ISOLATED !== 'true' || !proxy || !process.env.BROWSER_CDP_URL)) {
    throw new Error('Production scanning requires an isolated worker, SCAN_EGRESS_PROXY_URL and BROWSER_CDP_URL.')
  }
  return proxy
}

export async function validateScanUrl(value: string): Promise<URL> {
  try {
    // In the isolated worker named hosts are resolved/pinned by the gateway, not
    // here. This resolver only permits syntax checks; literals are still checked.
    const syntaxOnlyResolver = egressProxy() ? async () => [{ address: '8.8.8.8', family: 4 }] : undefined
    return (await validatePublicUrl(value, syntaxOnlyResolver)).url
  } catch (error) {
    if (error instanceof NetworkPolicyError) throw new ScanInputError(error.message)
    throw error
  }
}

let activeScans = 0
const waiting: { resolve: () => void; timer: ReturnType<typeof setTimeout> }[] = []

async function acquireSlot() {
  if (activeScans < 2) { activeScans++; return }
  if (waiting.length >= 8) throw new Error('The scanner is busy. Please try again shortly.')
  await new Promise<void>((resolve, reject) => {
    const entry = {
      resolve,
      timer: setTimeout(() => {
        waiting.splice(waiting.indexOf(entry), 1)
        reject(new Error('The scanner is busy. Please try again shortly.'))
      }, 5000),
    }
    waiting.push(entry)
  })
}

function releaseSlot() {
  const next = waiting.shift()
  if (next) { clearTimeout(next.timer); next.resolve() }
  else activeScans--
}

async function launchBrowser(proxy?: string): Promise<{ browser: Browser; remote: boolean }> {
  if (process.env.BROWSER_CDP_URL) {
    const endpoint = new URL(process.env.BROWSER_CDP_URL)
    if (endpoint.protocol !== 'http:' || endpoint.username || endpoint.password || endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
      throw new Error('BROWSER_CDP_URL must identify the trusted internal HTTP browser endpoint.')
    }
    const response = await fetch(new URL('/json/version', endpoint), { headers: { host: 'localhost' }, signal: AbortSignal.timeout(3000) })
    if (!response.ok) throw new Error('The isolated browser is unavailable.')
    const version = await response.json() as { webSocketDebuggerUrl?: string }
    if (!version.webSocketDebuggerUrl) throw new Error('The isolated browser did not provide its debugging endpoint.')
    const socket = new URL(version.webSocketDebuggerUrl)
    if (socket.protocol !== 'ws:') throw new Error('Unexpected isolated browser debugging protocol.')
    // Chromium may advertise localhost. The trusted configured daemon is the only destination.
    socket.hostname = endpoint.hostname
    socket.port = endpoint.port
    const browser = await puppeteer.connect({ browserWSEndpoint: socket.href, headers: { host: 'localhost' }, protocolTimeout: 10000 })
    return { browser, remote: true }
  }
  const localPath = process.env.PUPPETEER_EXECUTABLE_PATH || [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    process.env.PROGRAMFILES ? `${process.env.PROGRAMFILES}/Google/Chrome/Application/chrome.exe` : '',
  ].find(path => path && existsSync(path))
  const browser = await puppeteer.launch({
    executablePath: localPath || await chromium.executablePath(),
    args: [
      ...(localPath ? ['--disable-dev-shm-usage'] : chromium.args),
      '--disable-quic', '--disable-background-networking', '--disable-component-update',
      '--disable-sync', '--disable-features=PreconnectToSearch', '--no-first-run',
      '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--block-new-web-contents',
      ...(proxy ? [`--proxy-server=${proxy}`, '--proxy-bypass-list=<-loopback>'] : []),
    ],
    headless: true,
    timeout: SCAN_BROWSER_STARTUP_TIMEOUT_MS,
    protocolTimeout: 10000,
  })
  return { browser, remote: false }
}

export async function scanAccessibility(value: string, options: ScanOptions = {}): Promise<PageScan> {
  const proxy = requireExecutionBoundary()
  const url = await validateScanUrl(value)
  const allowedOrigin = options.allowedOrigin ? new URL(options.allowedOrigin).origin : undefined
  if (allowedOrigin && url.origin !== allowedOrigin) throw new ScanInputError('The selected page is outside the verified site.')
  await acquireSlot()
  const started = Date.now()
  const viewport = VIEWPORTS[options.viewport === 'mobile' ? 'mobile' : 'desktop']
  let browser: Browser | undefined
  let remote = false
  let context: BrowserContext | undefined
  let page: Page | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let inspection: PageInspection | undefined
  let lighthouse: LighthouseResult | undefined
  let lighthousePromise: Promise<LighthouseNavigationOutcome> | undefined
  const executionAbort = new AbortController(), lighthouseAbort = new AbortController()
  let mainResponseStatus: number | undefined
  let mainDocument: CapturedMainDocument | undefined
  let network: CDPSession | undefined
  let mainLoaded = false, budgetAfterMainLoad = false
  let checksPromise: Promise<AxeResults> | undefined
  let inspectionPromise: Promise<PageInspection> | undefined
  let executionDeadline: Promise<never> | undefined
  let executionDeadlineAt = 0
  const metrics = { requests: 0, bytes: 0 }
  const blockedResources = new Set<string>()
  const inventoryNotes = new Set<string>()
  let policyError: Error | undefined
  let rejectPolicy!: (error: Error) => void
  const policyViolation = new Promise<never>((_, reject) => { rejectPolicy = reject })
  const stopForPolicy = (message: string) => {
    if (policyError && !(policyError instanceof ResourceBudgetError)) return
    policyError = new NetworkPolicyError(message)
    lighthouseAbort.abort(policyError)
    rejectPolicy(policyError)
  }
  const stopForBudget = (message: string) => {
    if (policyError) return
    budgetAfterMainLoad = mainLoaded
    policyError = new ResourceBudgetError(message)
    lighthouseAbort.abort(policyError)
    blockedResources.add(message)
    rejectPolicy(policyError)
    void network?.send('Page.stopLoading').catch(() => {})
  }
  try {
    const session = await launchBrowser(proxy)
    const launchedBrowser = session.browser
    browser = launchedBrowser
    remote = session.remote
    const run = async () => {
      context = await launchedBrowser.createBrowserContext({
        ...(proxy ? { proxyServer: proxy, proxyBypassList: ['<-loopback>'] } : {}),
        downloadBehavior: { policy: 'deny' },
      })
      page = await context.newPage()
      await page.setViewport({ width: viewport.width, height: viewport.height, isMobile: viewport.name === 'mobile', hasTouch: viewport.name === 'mobile' })
      await page.setBypassServiceWorker(true)
      await page.evaluateOnNewDocument(() => {
        const deny = () => { throw new DOMException('Disabled in read-only accessibility scans.', 'NotAllowedError') }
        for (const name of ['WebSocket', 'WebTransport', 'RTCPeerConnection', 'webkitRTCPeerConnection', 'Worker', 'SharedWorker']) {
          try { Object.defineProperty(window, name, { value: deny, configurable: false, writable: false }) } catch { /* unavailable API */ }
        }
        try { Object.defineProperty(ServiceWorkerContainer.prototype, 'register', { value: deny, configurable: false, writable: false }) } catch { /* unavailable API */ }
        try { Object.defineProperty(window, 'open', { value: () => null, configurable: false, writable: false }) } catch { /* unavailable API */ }
        try { Object.defineProperty(navigator, 'sendBeacon', { value: () => false, configurable: false, writable: false }) } catch { /* unavailable API */ }
        try { Object.defineProperty(HTMLFormElement.prototype, 'submit', { value: deny, configurable: false, writable: false }) } catch { /* unavailable API */ }
        try { Object.defineProperty(HTMLFormElement.prototype, 'requestSubmit', { value: deny, configurable: false, writable: false }) } catch { /* unavailable API */ }
        document.addEventListener('submit', event => { event.preventDefault(); event.stopImmediatePropagation() }, true)
      })
      page.on('popup', popup => { void popup?.close().catch(() => {}) })
      page.on('dialog', dialog => { void dialog.dismiss().catch(() => {}) })
      page.on('requestfailed', () => { blockedResources.add('Some page resources failed to load; affected content was not fully tested.') })
      page.on('response', response => {
        if (response.request().isNavigationRequest() && response.frame() === page?.mainFrame()) mainResponseStatus = response.status()
        if (response.status() >= 400) blockedResources.add('Some page resources returned an error; affected content was not fully tested.')
      })
      page.on('domcontentloaded', () => { if (mainResponseStatus !== undefined && mainResponseStatus < 400) mainLoaded = true })
      network = await page.createCDPSession()
      await network.send('Network.enable')
      const mainFrameId = (await network.send('Page.getFrameTree')).frameTree.frame.id
      page.on('framenavigated', frame => { if (frame === page?.mainFrame() && !/^https?:/.test(frame.url())) mainLoaded = false })
      const received = new Map<string, number>()
      const countBytes = (requestId: string, bytes: number, final = false) => {
        const previous = received.get(requestId) ?? 0
        const next = final ? Math.max(previous, bytes) : previous + bytes
        metrics.bytes += next - previous
        received.set(requestId, next)
        if (metrics.bytes > SCAN_BYTE_LIMIT) {
          stopForBudget('The page exceeded the 15 MiB scan byte budget.')
        }
      }
      network.on('Network.dataReceived', event => countBytes(event.requestId, Math.max(event.dataLength, event.encodedDataLength)))
      network.on('Network.loadingFinished', event => countBytes(event.requestId, event.encodedDataLength, true))
      network.on('Network.responseReceived', event => {
        if (event.type === 'Document' && event.frameId === mainFrameId) mainDocument = { loaderId: event.loaderId, url: event.response.url, status: event.response.status }
        const length = Object.entries(event.response.headers).find(([name]) => name.toLowerCase() === 'content-length')?.[1]
        if (Number(length) > SCAN_BYTE_LIMIT) stopForBudget('The page exceeded the 15 MiB scan byte budget.')
      })
      await page.setRequestInterception(true)
      const origins = new Map<string, Promise<URL>>()
      page.on('request', request => {
        metrics.requests++
        if (request.isNavigationRequest() && request.frame() === page?.mainFrame()) { mainLoaded = false; mainResponseStatus = undefined; mainDocument = undefined }
        void (async () => {
          if (metrics.requests > SCAN_REQUEST_LIMIT) stopForBudget(`The page exceeded the ${SCAN_REQUEST_LIMIT} request scan budget.`)
          if (policyError || !['GET', 'HEAD'].includes(request.method()) || request.resourceType() === 'media') {
            blockedResources.add('Requests using mutation methods, media resources or exhausted budgets were blocked.')
            await request.abort(); return
          }
          const target = new URL(request.url())
          if (allowedOrigin && request.isNavigationRequest() && request.frame() === page?.mainFrame() && target.origin !== allowedOrigin) {
            stopForPolicy('Navigation outside the selected site was blocked before loading.')
            await request.abort(); return
          }
          if (['data:', 'blob:'].includes(target.protocol) && ['image', 'font', 'stylesheet'].includes(request.resourceType())) {
            await request.continue(); return
          }
          if (!['http:', 'https:'].includes(target.protocol)) throw new NetworkPolicyError('Non-HTTP resource blocked.')
          let checked = origins.get(target.origin)
          if (!checked) { checked = validateScanUrl(request.url()); origins.set(target.origin, checked) }
          await checked
          if (policyError) { await request.abort(); return }
          await request.continue()
        })().catch(() => {
          blockedResources.add('Resources blocked by the public-network policy were not tested.')
          if (!request.isInterceptResolutionHandled()) void request.abort().catch(() => {})
        })
      })
      let navigatedByLighthouse = false
      if (options.includeLighthouse) {
        lighthousePromise = runLighthouseNavigation(page, url.href, viewport.name, { signal: AbortSignal.any([executionAbort.signal, lighthouseAbort.signal]) })
        const outcome = await lighthousePromise
        lighthouse = outcome.result
        navigatedByLighthouse = outcome.started
        if (lighthouse.status === 'unavailable') inventoryNotes.add('Lighthouse did not complete; its category scores and lab metrics are unavailable.')
      }
      if (!navigatedByLighthouse) {
        const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 25000 })
        if (!response || response.status() >= 400) throw new Error(`The page could not be loaded${response ? ` (HTTP ${response.status()})` : ''}.`)
        mainLoaded = true
      } else {
        if (mainResponseStatus === undefined || mainResponseStatus >= 400 || !mainLoaded) throw new Error('The page could not be loaded successfully during Lighthouse navigation.')
        if (lighthouse?.status === 'unavailable' && !await page.evaluate(() => !!document.body?.innerText?.trim() && document.body.childElementCount > 0)) throw new Error('The page did not expose a usable loaded document.')
      }
      if (policyError) throw policyError
      await page.waitForNetworkIdle({ idleTime: 500, timeout: 3000 }).catch(() => { blockedResources.add('Some page requests had not settled before testing; affected content may not have been tested.') })
      if (policyError) throw policyError
      if (options.includeLighthouse) await assertLoadedPageState(page, network, mainDocument, allowedOrigin)
      checksPromise = runPageChecks(page)
      const checks = await checksPromise
      if (policyError) throw policyError
      if (options.includeInspection !== false) {
        try { inspectionPromise = inspectPage(page); inspection = await inspectionPromise } catch { inventoryNotes.add('Page inventories could not be captured; they are not covered by this report.') }
      } else { inventoryNotes.add('Detailed page inventories were not captured in this bounded monitoring run.') }
      return checks
    }
    executionDeadlineAt = Date.now() + 30000
    executionDeadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => { executionAbort.abort(new Error('The scan timed out.')); reject(new Error('The scan timed out.')) }, 30000)
    })
    const result: AxeResults = await Promise.race([run(), policyViolation, executionDeadline])
    const summary = summarizeResults(result, { url: url.href, finalUrl: page?.url(), viewport: viewport.name, durationMs: Date.now() - started, metrics })
    summary.inspection = inspection
    if (lighthouse) summary.lighthouse = lighthouse
    summary.coverage = blockedResources.size ? 'partial' : 'complete'
    summary.notTested.push(...blockedResources, ...inventoryNotes)
    return summary
  } catch (error) {
    let failure = error
    // A successfully loaded public document remains useful when later resources
    // exhaust the budget. Never salvage failed navigation or a security boundary.
    if (error instanceof ResourceBudgetError && budgetAfterMainLoad && mainLoaded && page && executionDeadline && Date.now() < executionDeadlineAt) {
      const capturedPage = page
      try {
        return await Promise.race([(async () => {
          if (lighthousePromise) lighthouse = (await lighthousePromise).result
          await network?.send('Page.stopLoading')
          const usable = await capturedPage.evaluate(() => document.readyState !== 'loading' && !!document.body?.innerText?.trim() && document.body.childElementCount > 0)
          if (!usable || !mainLoaded || !(policyError instanceof ResourceBudgetError)) throw policyError || error
          if (options.includeLighthouse && network) await assertLoadedPageState(capturedPage, network, mainDocument, allowedOrigin)
          const checks = await (checksPromise || runPageChecks(capturedPage))
          if (options.includeInspection !== false) {
            try { inspection = await (inspectionPromise || inspectPage(capturedPage)) } catch { inventoryNotes.add('Page inventories could not be captured; they are not covered by this report.') }
          } else inventoryNotes.add('Detailed page inventories were not captured in this bounded monitoring run.')
          if (!mainLoaded || !(policyError instanceof ResourceBudgetError)) throw policyError || error
          const summary = summarizeResults(checks, { url: url.href, finalUrl: capturedPage.url(), viewport: viewport.name, durationMs: Date.now() - started, metrics })
          summary.inspection = inspection
          if (lighthouse) summary.lighthouse = lighthouse
          summary.coverage = 'partial'
          summary.notTested.push(...blockedResources, ...inventoryNotes, RESOURCE_LIMIT_SCOPE_NOTE)
          return summary
        })(), executionDeadline])
      } catch (recoveryError) { failure = recoveryError }
    }
    const message = failure instanceof Error ? failure.message : 'The scan could not be completed.'
    const status = /timeout|timed out/i.test(message) ? 'timeout' : /blocked|budget|ERR_BLOCKED|ERR_FAILED/i.test(message) ? 'blocked' : 'failed'
    return {
      ...(options.includeLighthouse ? { lighthouse: unavailableLighthouse(url.href, viewport.name, 'The page did not complete scanning; no Lighthouse result is available.', lighthouse?.version) } : {}),
      schemaVersion: 1, url: url.href, finalUrl: page?.url() && page.url() !== 'about:blank' ? page.url() : null,
      scannedAt: new Date().toISOString(), status, error: message,
      viewport, state: 'initial page state',
      engine: { name: 'axe-core', version: axe.version, tags: SUPPORTED_RULE_TAGS },
      violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0,
      notTested: ['This page did not complete scanning; no accessibility result is available.', ...UNTESTED_SCOPE],
      durationMs: Date.now() - started, metrics,
    }
  } finally {
    executionAbort.abort(new Error('The scan is closing.'))
    clearTimeout(timer)
    if (browser) {
      let closeTimer: ReturnType<typeof setTimeout> | undefined
      const forceClose = () => {
        if (!remote) { try { browser?.process()?.kill('SIGKILL') } catch { /* already exited */ } }
        void browser?.disconnect().catch(() => {})
      }
      await Promise.race([
        (async () => {
          await context?.close()
          if (remote) await browser.disconnect()
          else await browser.close()
        })().catch(forceClose),
        new Promise<void>(resolve => {
          closeTimer = setTimeout(() => { forceClose(); resolve() }, 3000)
        }),
      ])
      clearTimeout(closeTimer)
    }
    releaseSlot()
  }
}

// Production and fixtures use exactly the same selected axe rule set.
export async function runPageChecks(page: Page): Promise<AxeResults> {
  await page.evaluate(axe.source)
  return page.evaluate(async tags => {
    const engine = (window as unknown as { axe: typeof axe }).axe
    return engine.run(document, { runOnly: { type: 'tag', values: tags } })
  }, SUPPORTED_RULE_TAGS)
}

type SummaryContext = { url?: string; finalUrl?: string; viewport?: ScanOptions['viewport']; durationMs?: number; metrics?: PageScan['metrics'] }

export function summarizeResults(result: AxeResults, context: SummaryContext = {}): PageScan {
  const finding = (item: Result): Finding => ({
    id: item.id, title: item.help, description: item.description, impact: item.impact ?? null,
    helpUrl: item.helpUrl, tags: item.tags, count: item.nodes.length,
    // Evidence is bounded; the full affected-element count is retained separately.
    nodes: item.nodes.slice(0, 10).map(node => ({
      html: node.html.slice(0, 4000),
      target: node.target.map(target => Array.isArray(target) ? target.join(' ') : target),
      failureSummary: node.failureSummary || [...node.any, ...node.all, ...node.none].map(check => check.message).filter(Boolean).join('\n'),
    })),
    guidance: guidanceFor(item.id),
  })
  const violations = result.violations.map(finding)
  return {
    schemaVersion: 1,
    url: context.url ?? result.url, finalUrl: context.finalUrl ?? result.url,
    scannedAt: result.timestamp, status: 'completed',
    viewport: VIEWPORTS[context.viewport ?? 'desktop'], state: 'initial page state',
    engine: { name: 'axe-core', version: result.testEngine.version, tags: SUPPORTED_RULE_TAGS },
    violations, incomplete: result.incomplete.map(item => reviewGuidance(finding(item))),
    passes: result.passes.map(item => ({ id: item.id, title: item.help })),
    failedRuleCount: violations.length,
    affectedElementCount: violations.reduce((sum, item) => sum + item.count, 0),
    notTested: [...UNTESTED_SCOPE], durationMs: context.durationMs ?? 0,
    metrics: context.metrics ?? { requests: 0, bytes: 0 },
  }
}

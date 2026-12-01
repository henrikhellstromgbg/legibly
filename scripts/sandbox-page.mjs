// Trusted runner uploaded into a prepared VM. No database or control-plane credentials.
import { readFile } from 'node:fs/promises'
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import axe from 'axe-core'
import { runPageChecks, summarizeResults, scanFailureReason, UNTESTED_SCOPE, SUPPORTED_RULE_TAGS, RESOURCE_LIMIT_SCOPE_NOTE, SCAN_REQUEST_LIMIT } from '../lib/scanner.ts'
import { inspectPage } from '../lib/page-inspection.ts'
import { VIEWPORTS } from '../lib/scan-types.ts'
import { runLighthouseNavigation, unavailableLighthouse, assertLoadedPageState } from '../lib/lighthouse.ts'

const input = JSON.parse(await readFile('/vercel/sandbox/scan-input.json', 'utf8'))
const viewport = VIEWPORTS[input.options.viewport ?? 'desktop']
const started = Date.now(), metrics = { requests: 0, bytes: 0 }, blocked = new Set()
let browser, page, report, fatal, network, resourceBudget, lighthouse, mainResponseStatus, mainDocument, mainRequestFailure
const executionAbort = new AbortController(), lighthouseAbort = new AbortController()
let mainLoaded = false, budgetAfterMainLoad = false
const stopForBudget = message => {
  if (resourceBudget || fatal) return
  resourceBudget = message; budgetAfterMainLoad = mainLoaded; blocked.add(message)
  lighthouseAbort.abort(new Error(message))
  void network?.send('Page.stopLoading').catch(() => {})
}
const usableLoadedState = async () => mainLoaded && await page.evaluate(() => document.readyState !== 'loading' && !!document.body?.innerText?.trim() && document.body.childElementCount > 0)
const deadline = setTimeout(() => { executionAbort.abort(new Error('The scan timed out.')); void browser?.close(); process.exitCode = 1 }, 70000)
try {
  const args = chromium.args.filter(flag => !['--allow-running-insecure-content', '--disable-web-security', '--disable-site-isolation-trials'].includes(flag))
  browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...args, '--disable-quic', '--disable-background-networking', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'], headless: true })
  // This VM and browser are fresh for one unit. Single-process serverless Chromium
  // cannot open incognito targets reliably; the default context has no customer state.
  page = await browser.newPage()
  await page.setViewport({ width: viewport.width, height: viewport.height, isMobile: viewport.name === 'mobile', hasTouch: viewport.name === 'mobile' })
  await page.setBypassServiceWorker(true)
  await page.setCacheEnabled(false)
  network = await page.createCDPSession()
  await network.send('Network.enable')
  const mainFrameId = (await network.send('Page.getFrameTree')).frameTree.frame.id
  network.on('Network.responseReceived', event => {
    if (event.type === 'Document' && event.frameId === mainFrameId) mainDocument = { loaderId: event.loaderId, url: event.response.url, status: event.response.status }
  })
  page.on('framenavigated', frame => { if (frame === page.mainFrame() && !/^https?:/.test(frame.url())) mainLoaded = false })
  await page.setRequestInterception(true)
  page.on('requestfailed', () => blocked.add('Some page resources failed to load; affected content was not fully tested.'))
  page.on('response', response => {
    if (response.request().isNavigationRequest() && response.frame() === page.mainFrame()) mainResponseStatus = response.status()
    if (response.status() >= 400) blocked.add('Some page resources returned HTTP errors; affected content was not fully tested.')
  })
  page.on('domcontentloaded', () => { if (mainResponseStatus !== undefined && mainResponseStatus < 400) mainLoaded = true })
  page.on('request', request => {
    void (async () => {
      metrics.requests++
      const target = new URL(request.url())
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) { mainLoaded = false; mainResponseStatus = undefined; mainDocument = undefined; mainRequestFailure = undefined }
      if (resourceBudget || fatal) throw new Error('The remaining requests were stopped.')
      if (metrics.requests > SCAN_REQUEST_LIMIT || metrics.bytes >= 15 * 1024 * 1024) { stopForBudget('The page exceeded the scan resource budget.'); throw new Error(resourceBudget) }
      if (!['GET', 'HEAD'].includes(request.method()) || request.resourceType() === 'media') throw new Error('Mutation or media request blocked.')
      if (input.options.allowedOrigin && request.isNavigationRequest() && request.frame() === page.mainFrame() && target.origin !== new URL(input.options.allowedOrigin).origin) { fatal = 'Navigation outside the selected site was blocked.'; lighthouseAbort.abort(new Error(fatal)); throw new Error(fatal) }
      if (['data:', 'blob:'].includes(target.protocol) && ['image', 'font', 'stylesheet'].includes(request.resourceType())) { await request.continue(); return }
      if (!['http:', 'https:'].includes(target.protocol)) throw new Error('Non-HTTP target blocked.')
      const response = await fetch(input.gateway, { method: 'POST', headers: { authorization: `Bearer ${input.capability}`, 'content-type': 'application/json' }, body: JSON.stringify({ url: request.url(), method: request.method() }), redirect: 'error', signal: AbortSignal.timeout(12000) })
      if (!response.ok) {
        const failure = await response.json().catch(() => null)
        const reasons = { timeout: 'The page exceeded the scan time limit.', 'resource-limit': 'The page exceeded the scan resource budget.', 'network-policy': 'The page was blocked by the public-network safety policy.' }
        throw new Error(reasons[failure?.code] ?? 'Resource unavailable or blocked by the fetch gateway.')
      }
      const envelope = await response.json(), body = Buffer.from(envelope.bodyBase64, 'base64')
      metrics.bytes += body.length
      if (metrics.bytes > 15 * 1024 * 1024) { stopForBudget('The page exceeded the scan byte budget.'); throw new Error(resourceBudget) }
      if (resourceBudget || fatal) throw new Error('The remaining requests were stopped.')
      await request.respond({ status: envelope.status, headers: envelope.headers, body })
    })().catch(error => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) mainRequestFailure = scanFailureReason(error)
      blocked.add('Some resources were unavailable, exceeded limits or were blocked by the read-only public-network policy; affected content was not fully tested.')
      if (!request.isInterceptResolutionHandled()) void request.abort().catch(() => {})
    })
  })
  let navigatedByLighthouse = false
  if (input.options.includeLighthouse) {
    const outcome = await runLighthouseNavigation(page, input.url, viewport.name, { signal: AbortSignal.any([executionAbort.signal, lighthouseAbort.signal]) })
    lighthouse = outcome.result
    navigatedByLighthouse = outcome.started
  }
  if (!navigatedByLighthouse) {
    const response = await page.goto(input.url, { waitUntil: 'domcontentloaded', timeout: 25000 })
    if (!response || response.status() >= 400) throw new Error(response ? `The page returned HTTP ${response.status()}.` : 'The page failed to load successfully.')
    mainLoaded = true
  } else {
    if (mainResponseStatus === undefined || mainResponseStatus >= 400 || !mainLoaded) throw new Error(mainResponseStatus >= 400 ? `The page returned HTTP ${mainResponseStatus}.` : 'The page failed to load successfully during Lighthouse navigation.')
    if (lighthouse?.status === 'unavailable' && !await usableLoadedState()) throw new Error('The page did not expose a usable loaded document.')
  }
  if (resourceBudget && !budgetAfterMainLoad) throw new Error(resourceBudget)
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 3000 }).catch(() => { blocked.add('The page did not become idle within the settling limit; late-loading content may not have been tested.') })
  if (resourceBudget && (!budgetAfterMainLoad || !await usableLoadedState())) throw new Error(resourceBudget)
  if (input.options.includeLighthouse) await assertLoadedPageState(page, network, mainDocument, input.options.allowedOrigin)
  const results = await runPageChecks(page)
  if (resourceBudget && (!budgetAfterMainLoad || !await usableLoadedState())) throw new Error(resourceBudget)
  if (fatal) throw new Error(fatal)
  report = summarizeResults(results, { url: input.url, finalUrl: page.url(), viewport: viewport.name, durationMs: Date.now() - started, metrics })
  if (lighthouse) report.lighthouse = lighthouse
  if (lighthouse?.status === 'unavailable') report.notTested.push('Lighthouse did not complete; its category scores and lab metrics are unavailable.')
  if (input.options.includeInspection !== false) {
    try { report.inspection = await inspectPage(page) } catch { blocked.add('Detailed page inventories could not be captured.') }
  } else blocked.add('Detailed page inventories were not captured in this bounded run.')
  if (resourceBudget) {
    if (!budgetAfterMainLoad || !await usableLoadedState()) throw new Error(resourceBudget)
    blocked.add(RESOURCE_LIMIT_SCOPE_NOTE)
  }
  if (fatal) throw new Error(fatal)
  report.coverage = blocked.size ? 'partial' : 'complete'
  report.notTested.push(...blocked)
} catch (error) {
  const failure = fatal || resourceBudget ? scanFailureReason(new Error(fatal ?? resourceBudget)) : mainRequestFailure ?? scanFailureReason(error)
  report = { ...(input.options.includeLighthouse ? { lighthouse: unavailableLighthouse(input.url, viewport.name, 'The page did not complete scanning; no Lighthouse result is available.', lighthouse?.version) } : {}), schemaVersion: 1, url: input.url, finalUrl: page && /^https?:/.test(page.url()) ? page.url() : null, scannedAt: new Date().toISOString(), ...failure, viewport, state: 'initial page state', engine: { name: 'axe-core', version: axe.version, tags: SUPPORTED_RULE_TAGS }, violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0, notTested: [...UNTESTED_SCOPE, 'This page failed to load or complete testing.', ...blocked], durationMs: Date.now() - started, metrics }
} finally {
  executionAbort.abort(new Error('The scan is closing.'))
  clearTimeout(deadline)
  await browser?.close()
}
const output = JSON.stringify(report)
if (Buffer.byteLength(output) > 5 * 1024 * 1024) throw new Error('Evidence output exceeds limit.')
process.stdout.write(output)

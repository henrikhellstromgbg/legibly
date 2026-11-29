import { lookup } from 'node:dns/promises'
import { existsSync } from 'node:fs'
import { isIP } from 'node:net'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import axe, { type AxeResults, type Result } from 'axe-core'
import { RULE_TAGS, VIEWPORTS, type Finding, type PageScan, type ScanOptions } from './scan-types.ts'
import { guidanceFor, reviewGuidance } from './report.ts'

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

function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number)
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 0 || b === 168)) ||
      (a === 198 && (b === 18 || b === 19)))
  }
  // Only globally routed IPv6; excludes loopback, mapped IPv4, ULA and link-local.
  return isIP(address) === 6 && /^[23]/i.test(address) && !/^2001:db8:/i.test(address)
}

export async function validateScanUrl(value: string): Promise<URL> {
  let url: URL
  try { url = new URL(value) } catch { throw new ScanInputError('Enter a valid website URL.') }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new ScanInputError('Enter a public HTTP or HTTPS website URL without credentials.')
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '')
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const addresses = isIP(hostname) ? [{ address: hostname }] : await Promise.race([
      lookup(hostname, { all: true }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ScanInputError('Could not resolve this website.')), 3000)
      }),
    ])
    if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
      throw new ScanInputError('Only public websites can be scanned.')
    }
  } catch (error) {
    if (error instanceof ScanInputError) throw error
    throw new ScanInputError('Could not resolve this website. Check the URL and try again.')
  } finally {
    clearTimeout(timer)
  }
  return url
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

async function launchBrowser() {
  const localPath = process.env.PUPPETEER_EXECUTABLE_PATH || [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    process.env.PROGRAMFILES ? `${process.env.PROGRAMFILES}/Google/Chrome/Application/chrome.exe` : '',
  ].find(path => path && existsSync(path))
  return puppeteer.launch({
    executablePath: localPath || await chromium.executablePath(),
    args: localPath ? ['--disable-dev-shm-usage'] : chromium.args,
    headless: true,
    timeout: 8000,
    protocolTimeout: 10000,
  })
}

export async function scanAccessibility(value: string, options: ScanOptions = {}): Promise<PageScan> {
  const url = await validateScanUrl(value)
  await acquireSlot()
  const started = Date.now()
  const viewport = VIEWPORTS[options.viewport === 'mobile' ? 'mobile' : 'desktop']
  let browser: Browser | undefined
  let page: Page | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const metrics = { requests: 0, bytes: 0 }
  try {
    const launchedBrowser = await launchBrowser()
    browser = launchedBrowser
    const run = async () => {
      page = await launchedBrowser.newPage()
      await page.setViewport({ width: viewport.width, height: viewport.height, isMobile: viewport.name === 'mobile', hasTouch: viewport.name === 'mobile' })
      await page.setBypassServiceWorker(true)
      const network = await page.createCDPSession()
      await network.send('Network.enable')
      network.on('Network.loadingFinished', event => { metrics.bytes += event.encodedDataLength })
      await page.setRequestInterception(true)
      const origins = new Map<string, Promise<URL>>()
      page.on('request', request => {
        metrics.requests++
        void (async () => {
          if (!['GET', 'HEAD'].includes(request.method()) || request.resourceType() === 'media') {
            await request.abort(); return
          }
          if (/^(data|blob):/.test(request.url())) { await request.continue(); return }
          const target = new URL(request.url())
          let checked = origins.get(target.origin)
          if (!checked) { checked = validateScanUrl(request.url()); origins.set(target.origin, checked) }
          await checked
          await request.continue()
        })().catch(() => {
          if (!request.isInterceptResolutionHandled()) void request.abort().catch(() => {})
        })
      })
      const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 25000 })
      if (!response || response.status() >= 400) throw new Error(`The page could not be loaded${response ? ` (HTTP ${response.status()})` : ''}.`)
      await page.waitForNetworkIdle({ idleTime: 500, timeout: 3000 }).catch(() => {})
      return runPageChecks(page)
    }
    const result: AxeResults = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('The scan timed out.')), 30000)
      }),
    ])
    return summarizeResults(result, { url: url.href, finalUrl: page?.url(), viewport: viewport.name, durationMs: Date.now() - started, metrics })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The scan could not be completed.'
    const status = /timeout|timed out/i.test(message) ? 'timeout' : /blocked|ERR_BLOCKED|ERR_FAILED/i.test(message) ? 'blocked' : 'failed'
    return {
      schemaVersion: 1, url: url.href, finalUrl: page?.url() && page.url() !== 'about:blank' ? page.url() : null,
      scannedAt: new Date().toISOString(), status, error: message,
      viewport, state: 'initial page state',
      engine: { name: 'axe-core', version: axe.version, tags: SUPPORTED_RULE_TAGS },
      violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0,
      notTested: ['This page did not complete scanning; no accessibility result is available.', ...UNTESTED_SCOPE],
      durationMs: Date.now() - started, metrics,
    }
  } finally {
    clearTimeout(timer)
    if (browser) {
      let closeTimer: ReturnType<typeof setTimeout> | undefined
      const forceClose = () => {
        try { browser?.process()?.kill('SIGKILL') } catch { /* already exited */ }
        void browser?.disconnect().catch(() => {})
      }
      await Promise.race([
        browser.close().catch(forceClose),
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

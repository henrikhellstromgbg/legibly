import { lookup } from 'node:dns/promises'
import { existsSync } from 'node:fs'
import { isIP } from 'node:net'
import puppeteer, { type Browser } from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import axe, { type AxeResults } from 'axe-core'

export interface AxeResult {
  violations: {
    id: string
    impact: 'critical' | 'serious' | 'moderate' | 'minor'
    description: string
    help: string
    helpUrl: string
    count: number
    nodes: { html: string; target: string[]; failureSummary: string }[]
  }[]
  violationCount: number
  criticalCount: number
  seriousCount: number
  moderateCount: number
  minorCount: number
  passedCount: number
  incompleteCount: number
}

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

export async function scanAccessibility(value: string): Promise<AxeResult> {
  const url = await validateScanUrl(value)
  await acquireSlot()
  let browser: Browser | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const launchedBrowser = await launchBrowser()
    browser = launchedBrowser
    const run = async () => {
      const page = await launchedBrowser.newPage()
      await page.setViewport({ width: 1280, height: 800 })
      await page.setRequestInterception(true)
      const origins = new Map<string, Promise<URL>>()
      page.on('request', request => {
        void (async () => {
          // Images and fonts contribute to accessibility checks; keep those loaded.
          if (request.resourceType() === 'media') { await request.abort(); return }
          if (/^(data|blob):/.test(request.url())) { await request.continue(); return }
          const target = new URL(request.url())
          const key = target.origin
          let checked = origins.get(key)
          if (!checked) { checked = validateScanUrl(request.url()); origins.set(key, checked) }
          await checked
          await request.continue()
        })().catch(() => {
          if (!request.isInterceptResolutionHandled()) void request.abort().catch(() => {})
        })
      })
      const response = await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 25000 })
      if (!response || response.status() >= 400) throw new Error('The website could not be loaded for scanning.')
      await page.waitForNetworkIdle({ idleTime: 500, timeout: 3000 }).catch(() => {})
      await page.evaluate(axe.source)
      return page.evaluate(async () => {
        const engine = (window as unknown as { axe: typeof axe }).axe
        return engine.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        })
      })
    }
    const result: AxeResults = await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('The scan timed out. Please try again.')), 30000)
      }),
    ])
    const violations = result.violations.map(violation => ({
      id: violation.id,
      impact: violation.impact || 'minor' as const,
      description: violation.description,
      help: violation.help,
      helpUrl: violation.helpUrl,
      count: violation.nodes.length,
      nodes: violation.nodes.slice(0, 3).map(node => ({
        html: node.html,
        target: node.target.map(target => Array.isArray(target) ? target.join(' ') : target),
        failureSummary: node.failureSummary || '',
      })),
    }))
    return {
      violations,
      violationCount: violations.length,
      criticalCount: violations.filter(v => v.impact === 'critical').length,
      seriousCount: violations.filter(v => v.impact === 'serious').length,
      moderateCount: violations.filter(v => v.impact === 'moderate').length,
      minorCount: violations.filter(v => v.impact === 'minor').length,
      passedCount: result.passes.length,
      incompleteCount: result.incomplete.length,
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
          closeTimer = setTimeout(() => {
            forceClose()
            resolve()
          }, 3000)
        }),
      ])
      clearTimeout(closeTimer)
    }
    releaseSlot()
  }
}

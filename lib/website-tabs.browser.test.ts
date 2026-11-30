import assert from 'node:assert/strict'
import test from 'node:test'
import puppeteer, { type Page } from 'puppeteer-core'
import { ANALYTICS_CONSENT_COOKIE } from './analytics.ts'
import { createReport } from './report.ts'
import { VIEWPORTS, type PageScan } from './scan-types.ts'
import type { PageInspection } from './page-inspection.ts'

const origin = process.env.LEGIBLY_UI_TEST_ORIGIN
const inventory: PageInspection = {
  version: 1, headings: [{ level: 1, text: 'Original captured heading', selector: 'h1', html: '<h1>Original captured heading</h1>' }],
  images: [], links: [{ selector: '#help', html: '<a id="help" href="/help">Help</a>', name: 'Help', nameSource: 'browser', description: '', hidden: false, href: 'https://example.com/help', text: 'Help', axIndex: 0 }], forms: [],
  metadata: { title: 'Captured page', description: [], language: 'en', canonical: [], viewport: [], robots: [] },
  mainText: 'Original captured heading. Read the clear text.', textSource: 'main', totals: { headings: 1, images: 0, links: 1, forms: 0 }, truncated: [], limitations: [],
}
const pageScan: PageScan = {
  schemaVersion: 1, url: 'https://example.com/article?private=fixture', finalUrl: 'https://example.com/article?private=fixture', scannedAt: '2026-11-30T12:00:00Z', status: 'completed',
  viewport: VIEWPORTS.desktop, state: 'initial page state', engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] }, inspection: inventory,
  violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0, notTested: ['Other states'], durationMs: 1, metrics: { requests: 1, bytes: 1 },
}
const report = createReport([pageScan])
const routes = ['heading-outline', 'image-alternatives', 'link-text', 'form-labels', 'page-metadata', 'page-readability', 'broken-links']

async function openReadabilityView(page: Page) {
  const radio = '.audit-tool-picker [role=radio][data-value="page-readability"]'
  await page.waitForSelector('.lg-scan-audit-tools', { visible: true })
  assert.equal(await page.$('.lg-scan-audit-tools [data-slot=collapsible-trigger]'), null)
  await page.waitForSelector(radio, { visible: true })
  await page.locator(radio).click()
  await page.waitForFunction(selector => document.querySelector(selector)?.getAttribute('aria-checked') === 'true', {}, radio)
}

test('seven website landings share a report and hand the URL to the scanner only in memory', { skip: !origin }, async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
  try {
    for (const lang of ['sv', 'en']) for (const width of [390, 1280]) {
      const context = await browser.createBrowserContext(), page = await context.newPage()
      await context.setCookie({ name: ANALYTICS_CONSENT_COOKIE, value: 'denied', domain: new URL(origin!).hostname, path: '/', sameSite: 'Lax' })
      let starts = 0, linkChecks = 0
      const documentUrls: string[] = []
      await page.setViewport({ width, height: 844 })
      await page.setRequestInterception(true)
      page.on('request', request => {
        const target = new URL(request.url())
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documentUrls.push(request.url())
        if (target.origin === new URL(origin!).origin && target.pathname === '/api/scan') {
          if (request.method() === 'POST') starts++
          void request.respond({ status: request.method() === 'POST' ? 202 : 200, contentType: 'application/json', body: JSON.stringify(request.method() === 'POST' ? { jobId: 'tabs-fixture', token: 'fixture-token-never-used-outside-test' } : { status: 'completed', report }) })
        } else if (target.origin === new URL(origin!).origin && target.pathname === '/api/links') {
          linkChecks++
          void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ checkedAt: '2026-11-30T12:00:00Z', results: [] }) })
        } else {
          const headers = { ...request.headers() }
          if (target.origin === new URL(origin!).origin && process.env.LEGIBLY_UI_TEST_BYPASS) headers['x-vercel-protection-bypass'] = process.env.LEGIBLY_UI_TEST_BYPASS
          void request.continue({ headers })
        }
      })
      await page.goto(`${origin}/tools/heading-outline?lang=${lang}`, { waitUntil: 'networkidle0' })
      await page.waitForSelector('#website-url')
      await page.type('#website-url', pageScan.url)
      await Promise.all([
        page.waitForResponse(response => new URL(response.url()).pathname === '/api/scan' && response.request().method() === 'POST'),
        page.locator('.tool-website form button:not([type])').click(),
      ])
      await page.waitForSelector('.tool-website table')
      for (const route of routes) {
        await page.click(`.website-tool-tabs a[href="/tools/${route}"]`)
        await page.waitForFunction(path => location.pathname === path && document.querySelector('.website-tool-tabs a[aria-current="page"]')?.getAttribute('href') === path, {}, `/tools/${route}`)
        await page.waitForSelector('.tool-website .report-metadata')
        assert.equal(await page.$eval('#website-url', node => (node as HTMLInputElement).value), pageScan.url)
        assert.equal(starts, 1, 'tab navigation must not create a new scan')
        assert.equal(linkChecks, 0, 'link checking is an explicit separate action')
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
        assert.equal(await page.$('.tool-website [data-slot=accordion-trigger], .tool-website [data-slot=collapsible-trigger]'), null)
        assert.ok(await page.$eval('.tool-website .tool-method', node => node.getClientRects().length > 0))
      }
      await page.locator('.tool-website [role=checkbox]').click()
      await page.waitForFunction(() => document.querySelector('.tool-website [role=checkbox]')?.getAttribute('aria-checked') === 'true')
      await page.evaluate(label => {
        const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === label)
        if (!button) throw new Error('Missing link-check action')
        button.click()
      }, lang === 'sv' ? 'Kontrollera valda länkar' : 'Check selected links')
      await page.waitForFunction(() => !document.querySelector('.tool-website form')?.getAttribute('aria-busy') || document.querySelector('.tool-website form')?.getAttribute('aria-busy') === 'false')
      assert.equal(linkChecks, 1)
      await page.click('.tool-website a[href="/"]')
      await page.waitForSelector('.lg-scan-launch input')
      assert.equal(await page.$eval('.lg-scan-launch input', node => (node as HTMLInputElement).value), pageScan.url)
      assert.equal(new URL(page.url()).search, '')
      assert.equal(new URL(page.url()).hash, '')
      assert.equal(starts, 1, 'opening the full scanner only prefills its form')
      assert.ok(documentUrls.every(value => !value.includes('private=fixture')), 'captured targets never enter a public document URL')
      await context.close()
    }
  } finally { await browser.close() }
})

test('starting a new scan clears the old cache and pending route tabs cannot abandon its polling', { skip: !origin }, async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
  try {
    for (const lang of ['sv', 'en']) {
      const context = await browser.createBrowserContext(), page = await context.newPage()
      await context.setCookie({ name: ANALYTICS_CONSENT_COOKIE, value: 'denied', domain: new URL(origin!).hostname, path: '/', sameSite: 'Lax' })
      let starts = 0, failSecond = false
      await page.setRequestInterception(true)
      page.on('request', request => {
        const target = new URL(request.url())
        if (target.origin === new URL(origin!).origin && target.pathname === '/api/scan') {
          if (request.method() === 'POST') {
            starts++
            void request.respond({ status: 202, contentType: 'application/json', body: JSON.stringify({ jobId: `cache-fixture-${starts}`, token: 'fixture-token-never-used-outside-test' }) })
          } else {
            const state = starts === 1 ? { status: 'completed', report } : failSecond ? { status: 'failed', error: 'Synthetic scan failure' } : { status: 'queued' }
            void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(state) })
          }
        } else {
          const headers = { ...request.headers() }
          if (target.origin === new URL(origin!).origin && process.env.LEGIBLY_UI_TEST_BYPASS) headers['x-vercel-protection-bypass'] = process.env.LEGIBLY_UI_TEST_BYPASS
          void request.continue({ headers })
        }
      })
      await page.goto(`${origin}/tools/heading-outline?lang=${lang}`, { waitUntil: 'networkidle0' })
      await page.waitForSelector('#website-url')
      await page.type('#website-url', pageScan.url)
      await Promise.all([
        page.waitForResponse(response => new URL(response.url()).pathname === '/api/scan' && response.request().method() === 'POST'),
        page.locator('.tool-website form button:not([type])').click(),
      ])
      await page.waitForSelector('.tool-website table')
      await page.locator('#website-url').fill('https://example.com/second')
      await Promise.all([
        page.waitForResponse(response => new URL(response.url()).pathname === '/api/scan' && response.request().method() === 'POST'),
        page.locator('.tool-website form button:not([type])').click(),
      ])
      await page.waitForSelector('.website-tool-tabs a[aria-disabled=true]')
      assert.equal(await page.$('.tool-website table'), null)
      const tab = '.website-tool-tabs a[href="/tools/image-alternatives"]'
      await page.click(tab)
      assert.equal(new URL(page.url()).pathname, '/tools/heading-outline')
      await page.focus(tab); await page.keyboard.press('Enter')
      assert.equal(new URL(page.url()).pathname, '/tools/heading-outline')
      assert.equal(starts, 2, 'blocked tab attempts never start another scan')
      assert.match(await page.$eval('.tool-website [role=status]', node => node.textContent || ''), lang === 'sv' ? /Vänta eller töm vyn/ : /Wait, or clear this view/)
      failSecond = true
      await page.waitForSelector('.scan-form-error')
      await page.waitForFunction(() => !document.querySelector('.website-tool-tabs a[aria-disabled=true]'))
      await page.click(tab)
      await page.waitForFunction(() => location.pathname === '/tools/image-alternatives')
      assert.equal(await page.$('.tool-website .report-metadata'), null, 'failed B must not restore saved A on the next route')
      assert.equal(await page.$eval('.tool-website', node => node.textContent?.includes('Original captured heading')), false)
      assert.equal(starts, 2)
      await context.close()
    }
  } finally { await browser.close() }
})

test('a provided private report with empty extracted text never borrows text from the previous cached report', { skip: !origin }, async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
  try {
    for (const lang of ['sv', 'en']) {
      const context = await browser.createBrowserContext(), page = await context.newPage()
      await context.setCookie({ name: ANALYTICS_CONSENT_COOKIE, value: 'denied', domain: new URL(origin!).hostname, path: '/', sameSite: 'Lax' })
      const tokenA = 'fixture-access-token-aaaaaaaa', tokenB = 'fixture-access-token-bbbbbbbb'
      const emptyReport = createReport([{ ...pageScan, url: 'https://example.com/empty', finalUrl: 'https://example.com/empty', inspection: { ...inventory, mainText: '' } }])
      let starts = 0
      await page.setRequestInterception(true)
      page.on('request', request => {
        const target = new URL(request.url())
        if (target.origin === new URL(origin!).origin && target.pathname === '/api/scan') {
          if (request.method() === 'POST') starts++
          const selected = request.headers().authorization === `Bearer ${tokenB}` ? emptyReport : report
          void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'completed', report: selected }) })
        } else {
          const headers = { ...request.headers() }
          if (target.origin === new URL(origin!).origin && process.env.LEGIBLY_UI_TEST_BYPASS) headers['x-vercel-protection-bypass'] = process.env.LEGIBLY_UI_TEST_BYPASS
          void request.continue({ headers })
        }
      })
      await page.goto(`${origin}/report/memory-fixture?lang=${lang}#${new URLSearchParams({ token: tokenA, url: pageScan.url, viewport: 'desktop' })}`, { waitUntil: 'networkidle0' })
      await openReadabilityView(page)
      await page.waitForFunction(expected => document.querySelector<HTMLTextAreaElement>('.tool-website textarea')?.value === expected, {}, inventory.mainText)
      await page.evaluate(fragment => { location.hash = fragment }, new URLSearchParams({ token: tokenB, url: 'https://example.com/empty', viewport: 'desktop' }).toString())
      await page.waitForFunction(() => document.querySelector('.lg-report-intro h1')?.textContent?.includes('example.com/empty'))
      await openReadabilityView(page)
      await page.waitForFunction(() => document.querySelector('.tool-website .report-metadata')?.textContent?.includes('https://example.com/empty'))
      await page.waitForSelector('.tool-website textarea')
      assert.equal(await page.$eval('.tool-website textarea', node => (node as HTMLTextAreaElement).value), '')
      assert.equal(starts, 0, 'opening another existing report never starts a scan')
      await context.close()
    }
  } finally { await browser.close() }
})

test('the website example fills only this host’s demo URL and never starts a scan', { skip: !origin }, async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
  try {
    for (const lang of ['sv', 'en']) {
      const context = await browser.createBrowserContext(), page = await context.newPage()
      await context.setCookie({ name: ANALYTICS_CONSENT_COOKIE, value: 'denied', domain: new URL(origin!).hostname, path: '/', sameSite: 'Lax' })
      let starts = 0
      await page.setRequestInterception(true)
      page.on('request', request => {
        const target = new URL(request.url())
        if (target.origin === new URL(origin!).origin && target.pathname === '/api/scan') {
          if (request.method() === 'POST') starts++
          void request.abort()
        } else {
          const headers = { ...request.headers() }
          if (target.origin === new URL(origin!).origin && process.env.LEGIBLY_UI_TEST_BYPASS) headers['x-vercel-protection-bypass'] = process.env.LEGIBLY_UI_TEST_BYPASS
          void request.continue({ headers })
        }
      })
      await page.goto(`${origin}/tools/heading-outline?lang=${lang}`, { waitUntil: 'networkidle0' })
      await page.waitForSelector('#website-url')
      assert.equal(await page.$('.tool-website form [role=status]'), null, 'demo notice is not shown before choosing the example')
      await page.evaluate(label => {
        const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === label)
        if (!button) throw new Error('Missing example action')
        button.click()
      }, lang === 'sv' ? 'Prova med en exempelsida' : 'Try an example page')
      await page.waitForFunction(expected => document.querySelector<HTMLInputElement>('#website-url')?.value === expected, {}, `${new URL(origin!).origin}/exempel/demosida`)
      await page.waitForNetworkIdle({ idleTime: 100, timeout: 1000 })
      assert.equal(await page.$eval('#website-url', node => (node as HTMLInputElement).value), `${new URL(origin!).origin}/exempel/demosida`)
      const isPublic = new URL(origin!).protocol === 'https:' && ['legibly.se', 'legibly.eu'].includes(new URL(origin!).hostname)
      if (isPublic) assert.equal(await page.$('.tool-website form [role=status]'), null)
      else assert.match(await page.$eval('.tool-website form [role=status]', node => node.textContent || ''), lang === 'sv' ? /offentligt publicerad/ : /once it is public/)
      assert.equal(starts, 0)
      await context.close()
    }
  } finally { await browser.close() }
})

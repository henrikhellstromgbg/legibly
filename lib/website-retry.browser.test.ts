import assert from 'node:assert/strict'
import test from 'node:test'
import puppeteer from 'puppeteer-core'
import { createReport } from './report.ts'
import { VIEWPORTS, type PageScan } from './scan-types.ts'
import type { PageInspection } from './page-inspection.ts'

const origin = process.env.LEGIBLY_UI_TEST_ORIGIN
const inspection: PageInspection = {
  version: 1, headings: [{ level: 1, text: 'Captured heading after retry', selector: 'h1', html: '<h1>Captured heading after retry</h1>' }],
  images: [], links: [], forms: [], metadata: { title: 'Retry fixture', description: [], language: 'en', canonical: [], viewport: [], robots: [] },
  mainText: 'Captured heading after retry', textSource: 'main', totals: { headings: 1, images: 0, links: 0, forms: 0 }, truncated: [], limitations: [],
}
const pageScan: PageScan = {
  schemaVersion: 1, url: 'https://example.com/original', finalUrl: 'https://example.com/original', scannedAt: '2026-11-30T12:00:00Z',
  status: 'completed', viewport: VIEWPORTS.desktop, state: 'initial page state', engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] },
  violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0, notTested: ['Page inventory was unavailable'], durationMs: 1, metrics: { requests: 1, bytes: 1 },
}

test('missing page inventory shows a real retry and preserves the captured URL instead of claiming an empty heading list', { skip: !origin }, async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
  try {
    for (const lang of ['sv', 'en']) {
      const context = await browser.createBrowserContext(), page = await context.newPage(), submitted: string[] = []
      await page.setRequestInterception(true)
      page.on('request', request => {
        const url = new URL(request.url())
        if (url.origin === new URL(origin!).origin && url.pathname === '/api/scan') {
          if (request.method() === 'POST') {
            submitted.push(JSON.parse(request.postData()!).url)
            void request.respond({ status: 202, contentType: 'application/json', body: JSON.stringify({ jobId: `retry-fixture-${submitted.length}`, token: 'fixture-token-never-used-outside-test' }) })
          } else {
            const report = createReport([{ ...pageScan, ...(submitted.length === 2 ? { inspection } : {}) }])
            void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'completed', report }) })
          }
        } else {
          const headers = { ...request.headers() }
          if (url.origin === new URL(origin!).origin && process.env.LEGIBLY_UI_TEST_BYPASS) headers['x-vercel-protection-bypass'] = process.env.LEGIBLY_UI_TEST_BYPASS
          void request.continue({ headers })
        }
      })
      await page.goto(`${origin}/tools/heading-outline?lang=${lang}`, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('#website-url')
      await page.type('#website-url', pageScan.url)
      await page.click('.tool-website form button:not([type])')
      await page.waitForSelector('.report-notice [role=alert]')
      assert.match(await page.$eval('.report-notice [role=alert]', node => node.textContent || ''), lang === 'sv' ? /kunde inte läsas/ : /could not be read/)
      assert.equal(await page.$('table'), null, 'missing inventory is not an empty successful inventory')
      assert.ok(await page.$eval('.report-metadata', (node, label) => node.textContent?.includes(label), lang === 'sv' ? 'Testmotor' : 'Engine'))
      await page.locator('#website-url').fill('https://example.com/edited')
      await page.evaluate(label => {
        const retry = [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === label)
        if (!retry) throw new Error('Missing retry action')
        retry.click()
      }, lang === 'sv' ? 'Kör igen' : 'Try again')
      await page.waitForSelector('table')
      assert.match(await page.$eval('table', node => node.textContent || ''), /Captured heading after retry/)
      assert.deepEqual(submitted, [pageScan.url, pageScan.url], 'only the explicit retry starts another scan, of the captured page')
      assert.equal(await page.$('.report-notice [role=alert]'), null)
      await context.close()
    }
  } finally { await browser.close() }
})

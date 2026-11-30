import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import puppeteer from 'puppeteer-core'
import { ANALYTICS_CONSENT_COOKIE } from './analytics.ts'

/** Requires a Vercel preview, or a local server with LEGIBLY_PREVIEW_CONSENT_UI=true. */
const origin = process.env.LEGIBLY_UI_TEST_ORIGIN

test('preview consent UI honors choices without loading Google and stays absent from private routes', { skip: !origin }, async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
  try {
    for (const lang of ['sv', 'en']) for (const width of [390, 1280]) {
      const context = await browser.createBrowserContext(), page = await context.newPage()
      const googleRequests: string[] = []
      await page.setViewport({ width, height: 844 })
      await page.setRequestInterception(true)
      page.on('request', request => {
        const target = new URL(request.url())
        if (/(?:^|\.)(?:googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net)$/.test(target.hostname)) {
          googleRequests.push(target.hostname)
          void request.abort()
        } else if (target.origin === new URL(origin!).origin && target.pathname === '/api/scan' && request.method() === 'GET') {
          void request.respond({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'Synthetic missing report' }) })
        } else {
          const headers = { ...request.headers() }
          if (target.origin === new URL(origin!).origin && process.env.LEGIBLY_UI_TEST_BYPASS) headers['x-vercel-protection-bypass'] = process.env.LEGIBLY_UI_TEST_BYPASS
          void request.continue({ headers })
        }
      })
      const open = async (path: string) => page.goto(`${origin}${path}`, { waitUntil: 'networkidle0' })
      const click = async (text: string) => page.evaluate(text => {
        const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === text)
        if (!button) throw new Error('Expected consent action is missing')
        button.click()
      }, text)
      await open(`/tools/word-counter?lang=${lang}`)
      await page.waitForSelector('#legibly-analytics-consent', { visible: true })
      assert.match(await page.$eval('#legibly-analytics-consent', node => node.textContent || ''), lang === 'sv' ? /Förhandsvisning: ingen besöksdata skickas/ : /Preview: no visitor data is sent/)
      assert.equal(googleRequests.length, 0)
      const geometry = await page.evaluate(() => {
        const banner = document.querySelector('#legibly-analytics-consent')!, spacer = banner.previousElementSibling!
        return { banner: banner.getBoundingClientRect().height, spacer: spacer.getBoundingClientRect().height, width: banner.getBoundingClientRect().width, overflow: document.documentElement.scrollWidth > innerWidth }
      })
      assert.ok(geometry.spacer >= geometry.banner, 'preview banner also reserves room for page controls')
      assert.equal(geometry.overflow, false)
      assert.equal(await page.$eval('.legibly-consent-actions button:first-child', node => getComputedStyle(node).backgroundColor), 'rgb(0, 0, 0)')
      assert.ok(geometry.width <= 440, 'notice stays compact on desktop')
      assert.ok(geometry.banner <= 180, 'notice uses a short text and action row')
      if (process.env.LEGIBLY_COOKIE_SCREENSHOTS === '1') { fs.mkdirSync('docs/tool-layout/screenshots', { recursive: true }); await page.screenshot({ path: `docs/tool-layout/screenshots/cookie-${lang}-${width}.png` }) }
      await click(lang === 'sv' ? 'Avvisa analys' : 'Reject analytics')
      await page.waitForSelector('#legibly-analytics-consent', { hidden: true })
      assert.equal((await context.cookies()).find(cookie => cookie.name === ANALYTICS_CONSENT_COOKIE)?.value, 'denied')
      assert.equal(await page.$$eval('button[aria-controls="legibly-analytics-consent"]', nodes => nodes.length), 0, 'closed settings never reference a missing panel')
      await page.reload({ waitUntil: 'networkidle0' })
      assert.equal(await page.$('#legibly-analytics-consent'), null)
      await click(lang === 'sv' ? 'Analysinställningar' : 'Analytics settings')
      await page.waitForSelector('#legibly-analytics-consent', { visible: true })
      await click(lang === 'sv' ? 'Tillåt analys' : 'Accept analytics')
      await page.waitForSelector('#legibly-analytics-consent', { hidden: true })
      assert.equal((await context.cookies()).find(cookie => cookie.name === ANALYTICS_CONSENT_COOKIE)?.value, 'granted')
      await page.reload({ waitUntil: 'networkidle0' })
      assert.equal(await page.$('#legibly-analytics-consent'), null)
      assert.equal(await page.$('#legibly-google-analytics'), null)
      assert.equal(googleRequests.length, 0, 'accepting in preview still never loads the Google library or collectors')
      assert.ok(await page.$('button[aria-expanded="false"]'), 'settings remain available after a remembered choice')
      for (const path of ['/report/consent-fixture#token=fixture-access-token', '/dashboard', '/exempel/demosida', '/api/scan']) {
        await open(path)
        assert.equal(await page.$('#legibly-analytics-consent'), null)
        assert.equal(await page.$$eval('button', nodes => nodes.some(node => /Analysinställningar|Analytics settings/.test(node.textContent || ''))), false)
        assert.equal(await page.$('#legibly-google-analytics'), null)
      }
      assert.equal(googleRequests.length, 0)
      await context.close()
    }
  } finally { await browser.close() }
})

/** Isolated browser consent/privacy smoke check. Collector requests never leave the browser.
 * Start production server with analytics gates enabled, then:
 * LEGIBLY_ANALYTICS_TEST_ORIGIN=http://127.0.0.1:3077 node scripts/verify-analytics.mjs
 * Add LEGIBLY_ANALYTICS_REAL_LIBRARY=true to download the real Google library
 * and verify its actual collection payloads, with collector requests intercepted.
 */
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import http from 'node:http'

const origin = process.env.LEGIBLY_ANALYTICS_TEST_ORIGIN
if (!origin || !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(origin)) throw Error('Provide a local production server using LEGIBLY_ANALYTICS_TEST_ORIGIN.')
const browser = await puppeteer.launch({ headless: true, executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
try {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  const googleRequests = [], collections = [], failures = []
  const collectedEvents = () => collections.flatMap(item => { const query = Object.fromEntries(new URL(item.url).searchParams); return (item.body ? item.body.split('\n') : ['']).map(line => ({ ...query, ...Object.fromEntries(new URLSearchParams(line)) })) })
  const realGoogleLibrary = process.env.LEGIBLY_ANALYTICS_REAL_LIBRARY === 'true'
  page.on('pageerror', error => failures.push(error.message))
  await page.setRequestInterception(true)
  page.on('request', async request => {
    try {
      const url = new URL(request.url())
      if (/(?:^|\.)(?:google-analytics\.com|googletagmanager\.com)$/.test(url.hostname)) {
        if (realGoogleLibrary && url.hostname === 'www.googletagmanager.com' && url.pathname.startsWith('/gtag/')) { googleRequests.push(request.url()); await request.continue(); return }
        if (realGoogleLibrary) { collections.push({ url: request.url(), body: request.postData() || '' }); await request.respond({ status: 204, body: '' }); return }
        googleRequests.push(request.url())
        await request.respond({ status: 200, contentType: 'application/javascript', body: '/* Intentionally mocked: no real tracking data sent. */' })
      } else if (url.origin === 'https://legibly.se') {
        const headers = { ...request.headers(), host: 'legibly.se', 'x-forwarded-proto': 'https' }
        delete headers['accept-encoding']
        const response = await new Promise((resolve, reject) => {
          const outgoing = http.request(`${origin}${url.pathname}${url.search}`, { method: request.method(), headers }, incoming => {
            const chunks = []
            incoming.on('data', chunk => chunks.push(chunk))
            incoming.on('end', () => resolve({ status: incoming.statusCode, headers: incoming.headers, body: Buffer.concat(chunks) }))
            incoming.on('error', reject)
          })
          outgoing.on('error', reject)
          outgoing.end(request.postData())
        })
        const outputHeaders = { ...response.headers }
        delete outputHeaders['content-length']; delete outputHeaders['transfer-encoding']
        await request.respond({ status: response.status, headers: outputHeaders, body: response.body })
      } else if (url.protocol === 'data:' || url.protocol === 'blob:') await request.continue()
      else await request.abort()
    } catch (error) { failures.push(error.message); if (!request.isInterceptResolutionHandled()) await request.abort() }
  })
  await page.setViewport({ width: 390, height: 844 })
  await page.goto('https://legibly.se/?url=https://customer.test/private&email=owner@example.test#secret', { waitUntil: 'networkidle0' })
  await page.waitForSelector('#legibly-analytics-consent')
  assert.equal(googleRequests.length, 0, 'No Google request before consent')
  assert.equal(await page.evaluate(() => typeof window.gtag), 'undefined')
  const clickText = async text => { await page.evaluate(text => { const button = [...document.querySelectorAll('button')].find(item => item.textContent === text); if (!button) throw Error(`Missing button ${text}`); button.click() }, text) }
  await clickText('Avvisa analys')
  assert.equal(googleRequests.length, 0, 'Reject sends nothing')
  assert.equal((await context.cookies()).find(cookie => cookie.name === 'legibly_analytics_consent_v1')?.value, 'denied')
  await page.reload({ waitUntil: 'networkidle0' })
  assert.equal(await page.$('#legibly-analytics-consent'), null, 'Reject persists without banner')
  await clickText('Analysinställningar')
  await clickText('Tillåt analys')
  await page.waitForFunction(() => (window.dataLayer || []).some(args => args[0] === 'event' && args[1] === 'page_view'))
  assert.equal(googleRequests.length, 1, 'Google loader requested once after consent')
  if (realGoogleLibrary) {
    const deadline = Date.now() + 15000
    while (!collectedEvents().some(event => event.en === 'tool_open') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100))
    assert.equal(collectedEvents().filter(event => event.en === 'page_view').length, 1, 'Real library sends exactly one initial page view')
    assert.equal(collectedEvents().filter(event => event.en === 'tool_open').length, 1)
  }
  if (realGoogleLibrary) {
    assert.doesNotMatch(JSON.stringify(collections), /customer\.test|owner(?:@|%40)example|secret|private_probe|do-not-collect/i)
    const count = collections.length
    await page.evaluate(() => history.pushState(null, '', '/share/private-probe?private_probe=do-not-collect'))
    await page.waitForFunction(() => Object.keys(window).some(key => key.startsWith('ga-disable-') && window[key] === true))
    // Allow the Google history listener to run, while intercepting every collector request.
    await new Promise(resolve => setTimeout(resolve, 1200))
    assert.equal(collections.length, count, 'Private history transition sends no event')
    assert.doesNotMatch(JSON.stringify(collections), /private-probe|private_probe|do-not-collect/i)
    assert.deepEqual(failures, [])
    console.log('PASS: actual Google library; one initial page_view, sanitised payload, no pre-consent requests, no private-history event. All collectors intercepted before transmission.')
  } else {
  const initial = await page.evaluate(() => (window.dataLayer || []).map(args => Array.from(args)))
  assert.equal(initial.filter(args => args[0] === 'event' && args[1] === 'page_view').length, 1)
  assert.doesNotMatch(JSON.stringify(initial), /customer\.test|owner@example|#secret|\?url=/)
  assert.equal(initial.find(args => args[0] === 'event' && args[1] === 'page_view')[2].page_location, 'https://legibly.se/')
  await page.evaluate(() => document.querySelector('a[href="/tools"]').click())
  await page.waitForFunction(() => location.pathname === '/tools' && (window.dataLayer || []).filter(args => args[0] === 'event' && args[1] === 'page_view').length === 2)
  const final = await page.evaluate(() => (window.dataLayer || []).map(args => Array.from(args)))
  assert.equal(final.filter(args => args[0] === 'event' && args[1] === 'page_view').length, 2, 'SPA navigation counted exactly once')
  // Completed calculations only: opening default examples is not a tool success.
  const events = () => page.evaluate(() => (window.dataLayer || []).filter(args => args[0] === 'event').map(args => [args[1], args[2]]))
  await page.goto('https://legibly.se/tools/colour-converter', { waitUntil: 'networkidle0' })
  assert.equal((await events()).filter(event => event[0] === 'tool_success').length, 0)
  const replaceInput = async (selector, text) => { const input = await page.$(selector); await input.click({ clickCount: 3 }); await input.press('Backspace'); await input.type(text) }
  await replaceInput('main input[type="text"]', 'private-colour-input')
  await page.click('main button[type="submit"]')
  await page.waitForFunction(() => (window.dataLayer || []).some(args => args[1] === 'tool_error' && args[2].tool_id === 19))
  assert.equal((await events()).filter(event => event[0] === 'tool_success').length, 0, 'Invalid calculation is not success')
  await replaceInput('main input[type="text"]', '#123456')
  await page.click('main button[type="submit"]')
  await page.waitForFunction(() => (window.dataLayer || []).some(args => args[1] === 'tool_success' && args[2].tool_id === 19))
  assert.doesNotMatch(JSON.stringify(await events()), /private-colour-input|#123456/)
  await page.goto('https://legibly.se/tools/contrast', { waitUntil: 'networkidle0' })
  assert.equal((await events()).filter(event => event[0] === 'tool_success').length, 0, 'Default contrast example is not success')
  await replaceInput('main input[type="text"]', '#123456')
  await page.waitForFunction(() => (window.dataLayer || []).some(args => args[1] === 'tool_success' && args[2].tool_id === 15))
  await page.goto('https://legibly.se/tools/text-spacing', { waitUntil: 'networkidle0' })
  await clickText('Prova WCAG-avstånden')
  await page.waitForFunction(() => (window.dataLayer || []).some(args => args[1] === 'tool_success' && args[2].tool_id === 30))
  await page.goto('https://legibly.se/tools/accessibility-information', { waitUntil: 'networkidle0' })
  await page.click('main button[type="submit"]')
  await page.waitForFunction(() => (window.dataLayer || []).some(args => args[1] === 'tool_error' && args[2].tool_id === 32))
  assert.equal((await events()).filter(event => event[0] === 'tool_success').length, 0, 'Incomplete draft is not success')
  const textareas = await page.$$('main textarea')
  await textareas[0].type('Private Example Organisation')
  await textareas[1].type('Private example website scope')
  await textareas[2].type('private-contact@example.test')
  await page.click('main button[type="submit"]')
  await page.waitForFunction(() => (window.dataLayer || []).some(args => args[1] === 'tool_success' && args[2].tool_id === 32))
  assert.doesNotMatch(JSON.stringify(await events()), /Private Example|private-contact|private example website/i)
  await clickText('Analysinställningar')
  const geometry = await page.evaluate(() => { const banner = document.querySelector('#legibly-analytics-consent'); return { height: banner.getBoundingClientRect().height, spacer: banner.previousElementSibling.getBoundingClientRect().height, overflow: document.documentElement.scrollWidth > innerWidth } })
  assert.ok(geometry.spacer >= geometry.height, 'Mobile banner has enough reserved space')
  assert.equal(geometry.overflow, false, 'No mobile horizontal overflow')
  const loadersBeforeWithdrawal = googleRequests.length
  await clickText('Avvisa analys')
  await page.waitForFunction(() => typeof window.gtag === 'undefined')
  assert.equal((await context.cookies()).find(cookie => cookie.name === 'legibly_analytics_consent_v1')?.value, 'denied')
  assert.equal(googleRequests.length, loadersBeforeWithdrawal, 'Withdrawal reload does not load Google')
  assert.deepEqual(failures, [], 'No browser errors')
  console.log('Mock Google library used.')
  console.log('PASS: mobile consent, reject persistence, acceptance, query stripping, one SPA view, banner space, colour/document success/error triggers and withdrawal; Google network intercepted.')
  }
  await context.close()
} finally { await browser.close() }

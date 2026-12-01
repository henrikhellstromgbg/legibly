import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { runLighthouseNavigation, assertLoadedPageState, type CapturedMainDocument } from './lighthouse.ts'
import { runPageChecks, summarizeResults } from './scanner.ts'

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Lighthouse fixture</title><meta name="description" content="A deterministic local Lighthouse fixture with useful text."><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#fff;color:#111;font:18px Arial;margin:24px}button{width:48px;height:48px}</style></head><body><main><h1>A useful fixture page</h1><p>This page has readable text and an intentionally unnamed control.</p><button></button><input onpaste="fetch('/paste-side-effect')"></main><script>if(confirm('Proceed?'))fetch('/confirmed-side-effect');if(prompt('Value?')!==null)fetch('/prompt-side-effect');fetch('http://127.0.0.1/private').catch(()=>{});fetch('/mutate',{method:'POST',body:'blocked'}).catch(()=>{})</script></body></html>`
const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

test('real Lighthouse uses the guarded page once and preserves read-only and private-network denial plus axe evidence', { timeout: 45000 }, async () => {
  const originalDirectory = process.cwd(), directory = mkdtempSync(join(tmpdir(), 'legibly-lh-navigation-cwd-'))
  const browser = await puppeteer.launch({ executablePath, headless: true })
  process.chdir(directory)
  try {
    const page = await browser.newPage(), requests: { url: string; method: string; allowed: boolean; navigation: boolean; type: string }[] = []
    await page.setViewport({ width: 1280, height: 800 })
    await page.setRequestInterception(true)
    page.on('request', request => {
      const target = new URL(request.url()), allowed = target.hostname === 'lighthouse-fixture.example' && ['GET', 'HEAD'].includes(request.method())
      requests.push({ url: target.href, method: request.method(), allowed, navigation: request.isNavigationRequest() && request.frame() === page.mainFrame(), type: request.resourceType() })
      if (!allowed) { void request.abort(); return }
      void request.respond({ status: 200, contentType: target.pathname === '/robots.txt' ? 'text/plain' : 'text/html', body: target.pathname === '/robots.txt' ? 'User-agent: *\nAllow: /' : html })
    })
    const pagesBefore = (await browser.pages()).length
    const outcome = await runLighthouseNavigation(page, 'https://lighthouse-fixture.example/', 'desktop')
    assert.equal(outcome.result.status, 'completed', JSON.stringify(outcome.result))
    assert.equal(outcome.result.version, '13.6.0')
    assert.ok(outcome.result.categories.every(category => category.score !== null))
    assert.equal(outcome.result.categories.find(category => category.id === 'seo')?.score, 100, 'unreachable native robots fetch must not reduce the otherwise valid fixture SEO score')
    const omitted = ['robots-txt', 'is-crawlable', 'cache-insight', 'modern-http-insight', 'document-latency-insight']
    assert.ok(outcome.result.diagnostics.every(diagnostic => !omitted.includes(diagnostic.id)))
    assert.ok(outcome.result.warnings.some(warning => warning.includes('Robots.txt and crawler permission were not tested')))
    assert.ok(outcome.result.warnings.some(warning => warning.includes('Origin cache headers')))

    assert.ok(outcome.result.metrics.find(metric => metric.id === 'first-contentful-paint')!.value! > 0)
    assert.equal((await browser.pages()).length, pagesBefore, 'Lighthouse must not create an unguarded page')
    assert.equal(requests.filter(request => request.url === 'https://lighthouse-fixture.example/' && request.navigation).length, 1, JSON.stringify(requests))
    assert.ok(requests.some(request => request.url === 'http://127.0.0.1/private' && !request.allowed))
    assert.ok(requests.some(request => request.method === 'POST' && !request.allowed))
    assert.ok(!requests.some(request => request.allowed && (request.method === 'POST' || request.url.startsWith('http://127.'))))
    for (const path of ['/paste-side-effect','/confirmed-side-effect','/prompt-side-effect']) assert.ok(!requests.some(request => new URL(request.url).pathname === path), path)
    const axe = summarizeResults(await runPageChecks(page), { url: 'https://lighthouse-fixture.example/', viewport: 'desktop' })
    assert.ok(axe.violations.some(finding => finding.id === 'button-name'), 'Lighthouse never dismisses deterministic axe findings')
    assert.equal(axe.status, 'completed')
  } finally { process.chdir(originalDirectory); await browser.close(); rmSync(directory, { recursive: true, force: true }) }
})

test('real mobile Lighthouse keeps the selected viewport and returns mobile metrics', { timeout: 35000 }, async () => {
  const browser = await puppeteer.launch({ executablePath, headless: true })
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    await page.setRequestInterception(true)
    page.on('request', request => {
      if (!['GET', 'HEAD'].includes(request.method()) || new URL(request.url()).hostname !== 'lighthouse-fixture.example') { void request.abort(); return }
      void request.respond({ status: 200, contentType: request.url().endsWith('/robots.txt') ? 'text/plain' : 'text/html', body: request.url().endsWith('/robots.txt') ? 'User-agent: *\nAllow: /' : html })
    })
    const { result } = await runLighthouseNavigation(page, 'https://lighthouse-fixture.example/mobile', 'mobile')
    assert.equal(result.status, 'completed', JSON.stringify(result)); assert.equal(result.viewport, 'mobile')
    assert.equal(await page.evaluate(() => innerWidth), 390)
    assert.ok(result.categories.every(category => category.score !== null))
    assert.ok(result.metrics.some(metric => metric.id === 'largest-contentful-paint' && metric.value !== null))
  } finally { await browser.close() }
})

test('real Lighthouse HTTP failure is unavailable rather than a passing performance result', { timeout: 35000 }, async () => {
  const browser = await puppeteer.launch({ executablePath, headless: true })
  try {
    const page = await browser.newPage()
    await page.setRequestInterception(true)
    page.on('request', request => void request.respond({ status: 503, contentType: 'text/html', body: '<html><body>Unavailable</body></html>' }))
    const { result } = await runLighthouseNavigation(page, 'https://lighthouse-fixture.example/failed', 'mobile')
    assert.equal(result.status, 'unavailable'); assert.ok(result.categories.every(category => category.score === null))
  } finally { await browser.close() }
})


test('current internal or failed navigation cannot reuse an earlier HTTP200 document', async () => {
  const browser = await puppeteer.launch({ executablePath, headless: true })
  try {
    const page = await browser.newPage(), session = await page.createCDPSession()
    await session.send('Network.enable')
    let document: CapturedMainDocument | undefined
    session.on('Network.responseReceived', event => { if (event.type === 'Document') document = { loaderId: event.loaderId, url: event.response.url, status: event.response.status } })
    await page.setRequestInterception(true)
    page.on('request', request => void request.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><html lang="en"><head><title>State fixture</title></head><body><h1>Loaded state</h1></body></html>' }))
    await page.goto('https://lighthouse-fixture.example/state', { waitUntil: 'domcontentloaded' })
    await assertLoadedPageState(page, session, document)
    const earlier = document
    await page.goto('about:blank')
    await assert.rejects(assertLoadedPageState(page, session, earlier), /does not match/)
  } finally { await browser.close() }
})

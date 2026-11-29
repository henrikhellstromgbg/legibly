import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import puppeteer, { type Browser } from 'puppeteer-core'
import { inspectPage } from './page-inspection.ts'
let browser: Browser
before(async () => { browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true }) })
after(async () => { await browser?.close() })
const fixture = (body: string, head = '') => `<!doctype html><html lang="sv"><head><base href="https://fixture.example/"><title>Exempelsida</title><meta name="description" content="Ett konkret exempel"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="canonical" href="https://fixture.example/article">${head}</head><body><nav>Navigationstext</nav><main>${body}</main><footer>Sidfotstext</footer></body></html>`
test('captures real document order, image purposes and browser names without values or page mutations', async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(fixture('<h1>Test</h1><h3>Avsnitt</h3><p>Här finns viktig artikeltext.</p><a id="named" href="/next" aria-label="Nästa artikel">Läs mer</a><a id="empty" href="/empty"></a><img id="missing" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="><img id="decoration" alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="><label for="email">E-post</label><input id="email" value="private@example.com" aria-describedby="description" required><p id="description">Använd din arbetsadress</p><input id="secret" type="password" value="never-capture"><textarea id="note">Private draft text</textarea><div hidden><h2>Hidden</h2><a href="/hidden">Hidden link</a></div>'))
    const beforeHtml = await page.content()
    const result = await inspectPage(page)
    assert.deepEqual(result.headings.map(heading => heading.level), [1, 3])
    assert.equal(result.images[0].alt, null); assert.equal(result.images[1].alt, '')
    assert.equal(result.links.find(link => link.selector === '#named')?.name, 'Nästa artikel')
    assert.equal(result.links.find(link => link.selector === '#named')?.nameSource, 'browser')
    assert.equal(result.links.find(link => link.selector === '#empty')?.name, '')
    const email = result.forms.find(control => control.selector === '#email')!
    assert.equal(email.name, 'E-post'); assert.equal(email.description, 'Använd din arbetsadress'); assert.equal(email.required, true)
    assert.ok(!JSON.stringify(result.forms).includes('private@example.com'))
    assert.ok(!JSON.stringify(result.forms).includes('never-capture'))
    assert.ok(!JSON.stringify(result.forms).includes('Private draft text'))
    assert.ok(!result.links.some(link => link.href.endsWith('/hidden')))
    assert.equal(result.metadata.title, 'Exempelsida'); assert.equal(result.metadata.language, 'sv')
    assert.deepEqual(result.metadata.canonical, ['https://fixture.example/article'])
    assert.ok(result.mainText.includes('viktig artikeltext'))
    assert.ok(!result.mainText.includes('Navigationstext')); assert.ok(!result.mainText.includes('Sidfotstext'))
    assert.equal(await page.content(), beforeHtml)
  } finally { await page.close() }
})
test('inventories are explicitly bounded and never open closed UI or submit a form', async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(fixture(`<h1>Page</h1><form onsubmit="window.submitted=true;return false"><button>Submit</button></form><details><summary>Open</summary><h2>Closed heading</h2></details>${Array.from({ length: 330 }, (_, index) => `<a href="/p${index}">Page ${index}</a>`).join('')}<p>${'word '.repeat(24000)}</p>`))
    const result = await inspectPage(page)
    assert.ok(result.links.length + result.forms.length <= 300)
    assert.ok(result.truncated.some(value => value.includes('300')))
    assert.equal(result.mainText.length, 100000)
    assert.ok(result.truncated.some(value => value.includes('100000')))
    assert.ok(!result.headings.some(heading => heading.text === 'Closed heading'))
    assert.equal(await page.evaluate(() => Boolean((window as unknown as { submitted?: boolean }).submitted)), false)
    assert.ok(result.limitations.some(value => value.includes('Iframe')))
  } finally { await page.close() }
})
test('mobile-only elements are captured only in the tested viewport and iframe/shadow descendants are excluded', async () => {
  const page = await browser.newPage()
  try {
    await page.setViewport({ width: 1280, height: 800 })
    await page.setContent(fixture('<style>.mobile{display:none}@media(max-width:500px){.mobile{display:block}}</style><h1>Page</h1><a class="mobile" href="/mobile">Mobil länk</a><div id="host"></div><iframe srcdoc="<h2>Frame heading</h2>"></iframe>'))
    await page.$eval('#host', host => { host.attachShadow({ mode: 'open' }).innerHTML = '<h2>Shadow heading</h2>' })
    assert.ok(!(await inspectPage(page)).links.some(link => link.text === 'Mobil länk'))
    await page.setViewport({ width: 390, height: 844 })
    const mobile = await inspectPage(page)
    assert.ok(mobile.links.some(link => link.text === 'Mobil länk'))
    assert.deepEqual(mobile.headings.map(heading => heading.text), ['Page'])
  } finally { await page.close() }
})

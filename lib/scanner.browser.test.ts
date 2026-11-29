import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { VIEWPORTS, type ViewportName } from './scan-types.ts'
import puppeteer, { type Browser } from 'puppeteer-core'

const { runPageChecks, summarizeResults } = await import(new URL('./scanner.ts', import.meta.url).href) as typeof import('./scanner')
let browser: Browser
before(async () => {
  browser = await puppeteer.launch({
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
  })
})
after(async () => { await browser?.close() })

const fixture = (body: string, styles = '') => `<!doctype html><html lang="en"><head><title>Scanner fixture</title><style>body{background:#fff;color:#111;font:16px Arial}button{min-width:44px;min-height:44px}${styles}</style></head><body><main><h1>Fixture page</h1>${body}</main></body></html>`

async function scan(html: string, viewport: ViewportName = 'desktop') {
  const page = await browser.newPage()
  try {
    await page.setViewport({ width: VIEWPORTS[viewport].width, height: VIEWPORTS[viewport].height })
    await page.setContent(html)
    return summarizeResults(await runPageChecks(page), { url: 'https://fixture.example/', viewport })
  } finally { await page.close() }
}

test('finds real label and alternative-text failures with element evidence', async () => {
  const result = await scan(fixture('<input id="email"><button></button><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==">'))
  for (const id of ['label', 'button-name', 'image-alt']) {
    const issue = result.violations.find(v => v.id === id)
    assert.ok(issue, id)
    assert.ok(issue.nodes[0].html)
    assert.ok(issue.nodes[0].target.length)
    assert.ok(issue.nodes[0].failureSummary)
    assert.ok(issue.tags.some(tag => tag.startsWith('wcag')))
  }
})

test('correcting fixture markup removes those failures', async () => {
  const result = await scan(fixture('<label for="email">Email</label><input id="email"><button>Send</button><img alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==">'))
  assert.deepEqual(result.violations, [])
  assert.ok(result.passes.length > 0)
  assert.ok(result.engine.version)
  assert.ok(Number.isFinite(Date.parse(result.scannedAt)))
})

test('checks rendered contrast instead of treating text presence as a pass', async () => {
  const result = await scan(fixture('<p style="color:#ddd">Text with poor contrast</p>'))
  assert.ok(result.violations.some(v => v.id === 'color-contrast'))
})

test('counts affected elements separately from failed rules', async () => {
  const result = await scan(fixture('<button></button><button></button><button></button><button></button>'))
  const issue = result.violations.find(v => v.id === 'button-name')
  assert.equal(issue?.count, 4)
  assert.equal(issue?.nodes.length, 4)
  assert.equal(result.failedRuleCount, result.violations.length)
})

test('includes WCAG 2.2 target-size checks', async () => {
  const result = await scan(fixture('<button aria-label="First"></button><button aria-label="Second"></button>', 'button{width:10px;height:10px;min-width:0;min-height:0;padding:0;margin:0;border:0;vertical-align:top}'))
  assert.ok(result.violations.some(v => v.id === 'target-size'), result.violations.map(v => v.id).join(','))
})

test('exposes unresolved checks without silently counting them as passes', async () => {
  const result = await scan(fixture('<p style="background-image:linear-gradient(#000,#fff);color:#666">Gradient background needs review</p>'))
  assert.ok(result.incomplete.some(item => item.id === 'color-contrast'))
  assert.equal(result.incomplete.length, result.incomplete.length)
  assert.ok(!result.violations.some(item => item.id === 'color-contrast'))
})

test('detects issues only after a hidden state is opened', async () => {
  const page = await browser.newPage()
  try {
    await page.setContent(fixture('<div id="panel" hidden><button></button></div>'))
    assert.ok(!(await runPageChecks(page)).violations.some(v => v.id === 'button-name'))
    await page.$eval('#panel', element => { (element as HTMLElement).hidden = false })
    assert.ok((await runPageChecks(page)).violations.some(v => v.id === 'button-name'))
  } finally { await page.close() }
})


test('reports invalid ARIA values as deterministic failures with evidence', async () => {
  const result = await scan(fixture('<button aria-expanded="banana">Open menu</button>'))
  const issue = result.violations.find(item => item.id === 'aria-valid-attr-value')
  assert.ok(issue)
  assert.match(issue.nodes[0].html, /aria-expanded/)
  assert.ok(issue.guidance.en)
  assert.ok(issue.guidance.sv)
})

test('detects a mobile-only control without claiming desktop covered it', async () => {
  const html = fixture('<button class="mobile-only"></button>', '.mobile-only{display:none}@media(max-width:500px){.mobile-only{display:block}}')
  const desktop = await scan(html)
  const mobile = await scan(html, 'mobile')
  assert.ok(!desktop.violations.some(item => item.id === 'button-name'))
  assert.ok(mobile.violations.some(item => item.id === 'button-name'))
  assert.equal(mobile.viewport.name, 'mobile')
  assert.equal(mobile.viewport.width, 390)
})

test('reports scope, separate observations and metadata without a compliance verdict', async () => {
  const result = await scan(fixture('<label for="name">Name</label><input id="name">'))
  assert.equal(result.status, 'completed')
  assert.ok(result.notTested.some(item => item.includes('Keyboard')))
  assert.ok(result.engine.tags.includes('wcag22aa'))
  assert.ok(!result.engine.tags.includes('wcag22a'))
  assert.ok(result.passes.some(item => item.id === 'label'))
  assert.ok(!result.incomplete.some(item => item.id === 'label'))
  assert.equal(result.finalUrl, 'about:blank')
  assert.equal(result.state, 'initial page state')
  assert.equal('risk' in result, false)
  assert.equal('a11yScore' in result, false)
})

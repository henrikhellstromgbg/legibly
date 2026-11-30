import assert from 'node:assert/strict'
import test from 'node:test'
import puppeteer from 'puppeteer-core'
import axe from 'axe-core'
import { runPageChecks, summarizeResults } from './scanner.ts'
import { inspectPage } from './page-inspection.ts'
import { createReport } from './report.ts'

const origin = process.env.LEGIBLY_UI_TEST_ORIGIN

test('homepage prioritises scanning and audit tools reuse one captured report in both languages and viewports', { skip: !origin }, async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
  try {
    const fixture = await browser.newPage()
    await fixture.setViewport({ width: 1280, height: 800 })
    await fixture.setContent('<!doctype html><html lang="en"><head><title>Audit fixture</title><meta name="viewport" content="width=device-width"></head><body><main><h1>Original heading</h1><p>Clear text from the captured page.</p><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" alt="Example"><a href="https://example.com/help">Help with this service</a><label for="name">Your name</label><input id="name"></main></body></html>')
    const pageScan = summarizeResults(await runPageChecks(fixture), { url: 'https://example.com/', viewport: 'desktop' })
    pageScan.inspection = await inspectPage(fixture)
    const report = createReport([pageScan], [pageScan.url], ['desktop'])
    await fixture.close()
    for (const lang of ['sv', 'en']) for (const width of [390, 1280]) {
      const page = await browser.newPage()
      let starts = 0, linkChecks = 0
      await page.setViewport({ width, height: 844 })
      await page.setRequestInterception(true)
      page.on('request', request => {
        const url = new URL(request.url())
        if (url.origin === new URL(origin!).origin && url.pathname === '/api/scan') {
          if (request.method() === 'POST') starts++
          void request.respond({ status: request.method() === 'POST' ? 202 : 200, contentType: 'application/json', body: JSON.stringify(request.method() === 'POST' ? { jobId: 'fixture', token: 'fixture-token' } : { status: 'completed', report }) })
        } else if (url.pathname === '/api/links') {
          linkChecks++
          void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ checkedAt: new Date().toISOString(), results: [] }) })
        } else {
          const headers = { ...request.headers() }
          if (url.origin === new URL(origin!).origin && process.env.LEGIBLY_UI_TEST_BYPASS) headers['x-vercel-protection-bypass'] = process.env.LEGIBLY_UI_TEST_BYPASS
          void request.continue({ headers })
        }
      })
      const response = await page.goto(`${origin}/?lang=${lang}`, { waitUntil: 'networkidle0' })
      assert.equal(response?.status(), 200)
      assert.match(await page.$eval('h1', node => node.textContent || ''), lang === 'sv' ? /Hitta tillgänglighetsproblem/ : /Find accessibility issues/)
      assert.equal(await page.$('.tool-cards'), null, 'the catalogue must not replace the primary scanner')
      await page.type('#website-url', 'https://example.com/')
      await page.click('form button:not([type])')
      await page.waitForSelector('.audit-tool-picker')
      const views = await page.$$eval('.audit-tool-picker input', inputs => inputs.map(input => (input as HTMLInputElement).value))
      assert.equal(views.length, 9)
      for (const view of views) {
        await page.click(`.audit-tool-picker input[value="${view}"]`)
        await page.waitForFunction(value => !!document.querySelector<HTMLInputElement>(`.audit-tool-picker input[value="${value}"]`)?.checked, {}, view)
        if (view === 'page-readability') {
          assert.match(await page.$eval('textarea', node => (node as HTMLTextAreaElement).value), /Clear text from the captured page/)
          await page.select('select', 'en')
          await page.evaluate(label => { const button = [...document.querySelectorAll('button')].find(node => node.textContent === label); if (!button) throw Error('Missing analysis action'); button.click() }, lang === 'sv' ? 'Analysera den redigerade texten lokalt' : 'Analyse the edited text locally')
          await page.waitForFunction(() => document.body.textContent?.includes('Flesch Reading Ease'))
        }
        if (view === 'heading-outline') assert.match(await page.$eval('table', node => node.textContent || ''), /Original heading/)
        if (view === 'contrast') await page.waitForSelector('input[spellcheck="false"]')
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${lang}/${width}/${view} overflow`)
      }
      await page.focus('.audit-tool-picker input[value="heading-outline"]')
      await page.keyboard.press('ArrowDown')
      await page.waitForFunction(() => !!document.querySelector<HTMLInputElement>('.audit-tool-picker input[value="image-alternatives"]')?.checked)
      assert.equal(starts, 1, 'view switches must not start new scans')
      assert.equal(linkChecks, 0, 'link checks require an explicit action')
      await page.click('.audit-tool-picker input[value="broken-links"]')
      await page.click('input[type="checkbox"]')
      const checkLabel = lang === 'sv' ? 'Kontrollera valda länkar' : 'Check selected links'
      await page.evaluate(label => { const button = [...document.querySelectorAll('button')].find(node => node.textContent === label); if (!button) throw Error('Missing link action'); button.click() }, checkLabel)
      await page.waitForFunction(() => ![...document.querySelectorAll('button')].some(button => button.disabled && /selected links|valda länkar/.test(button.textContent || '')))
      assert.equal(linkChecks, 1)
      await page.click('.audit-tool-picker input[value="accessibility-scan"]')
      await page.addScriptTag({ content: axe.source })
      const violations = await page.evaluate(async () => (await (window as unknown as { axe: typeof axe }).axe.run()).violations.map(item => item.id))
      assert.deepEqual(violations, [], `${lang}/${width} accessibility`)
      await page.close()
    }
  } finally { await browser.close() }
})

test('text languages preserve Unicode input, show fallback and never apply an unrelated readability formula', { skip: !origin }, async () => {
 const browser = await puppeteer.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
 try {
  const page = await browser.newPage()
  await page.setViewport({width:390,height:844})
  const errors: string[] = [], leaks: string[] = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('request', request => { if ((request.postData() || '').includes('مرحبا بالعالم')) leaks.push(request.url()) })
  await page.setRequestInterception(true)
  page.on('request', request => { const headers = { ...request.headers() }; if (new URL(request.url()).origin === new URL(origin!).origin && process.env.LEGIBLY_UI_TEST_BYPASS) headers['x-vercel-protection-bypass'] = process.env.LEGIBLY_UI_TEST_BYPASS; void request.continue({ headers }) })
  await page.goto(`${origin}/tools/word-counter?lang=en`,{waitUntil:'networkidle0'})
  await page.waitForFunction(()=>document.querySelectorAll('.tool-control-row select option').length>100)
  await page.select('.tool-control-row select','ar')
  await page.type('textarea','مرحبا بالعالم')
  await page.waitForFunction(()=>[...document.querySelectorAll('dt')].some(node=>node.textContent==='Words'&&node.nextElementSibling?.textContent==='2'))
  assert.equal(await page.$eval('textarea', node=>node.getAttribute('dir')),'auto')
  const original=await page.$eval('textarea',node=>(node as HTMLTextAreaElement).value)
  await page.click('input[type=checkbox]')
  await page.click('header nav a[href="/tools"]')
  await page.waitForSelector('a[href="/tools/frequency"]')
  await page.click('a[href="/tools/frequency"]')
  await page.waitForSelector('.tool-control-row select')
  assert.equal(await page.$eval('.tool-control-row select',node=>(node as HTMLSelectElement).value),'ar')
  assert.equal(await page.$$eval('label',labels=>{const label=labels.find(node=>node.textContent?.includes('Exclude common stopwords'));return label?.querySelector('input')?.disabled}),true)
  assert.equal(await page.$eval('textarea',node=>(node as HTMLTextAreaElement).value),original)

  await page.select('.tool-control-row select','__custom')
  const languageInput=await page.$('input[maxlength="256"]')
  assert.ok(languageInput)
  await languageInput.click({clickCount:3}); await languageInput.type('bad_tag')
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(node=>node.textContent==='Use language')!.click())
  await page.waitForSelector('[role=alert]')
  assert.equal(await page.$eval('textarea',node=>(node as HTMLTextAreaElement).value),original)
  await languageInput.click({clickCount:3});await languageInput.type('tlh')
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(node=>node.textContent==='Use language')!.click())
  await page.waitForFunction(()=>document.querySelector('.report-notice')?.textContent?.includes('does not fully support'))
  for(const slug of ['compare','text-quality']){
   await page.goto(`${origin}/tools/${slug}?lang=en`,{waitUntil:'networkidle0'})
   await page.waitForFunction(()=>document.querySelectorAll('.tool-control-row select option').length>100)
   await page.select('.tool-control-row select','ar')
   await page.type('textarea','مرحبا بالعالم')
   await new Promise(resolve=>setTimeout(resolve,350))
   assert.equal(await page.$$eval('dl dt',nodes=>nodes.some(node=>/Flesch|LIX/.test(node.textContent||''))),false)
   if(slug==='text-quality')assert.match(await page.$eval('.tool-editor',node=>node.textContent||''),/Style suggestions are available for Swedish and English/)
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(leaks,[])
 }finally{await browser.close()}
})

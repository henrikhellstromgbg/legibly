import assert from 'node:assert/strict'
import fs from 'node:fs'
import puppeteer from 'puppeteer-core'
const base=process.env.LEGIBLY_REDESIGN_ORIGIN||'http://127.0.0.1:3080'
const origin=new URL(base)
if(origin.protocol!=='http:'||!['127.0.0.1','localhost'].includes(origin.hostname)||origin.origin!==base)throw new Error('Use a local review server.')
const browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome'),args:process.env.CI?['--no-sandbox']:[]})
try{
 for(const lang of ['sv','en'])for(const width of [390,1280]){
  const context=await browser.createBrowserContext(),page=await context.newPage()
  await page.setViewport({width,height:800})
  const response=await page.goto(`${base}/tools?lang=${lang}`,{waitUntil:'networkidle0'})
  assert.equal(response.status(),200)
  assert.equal(await page.$('.lg-featured-contrast'),null)
  assert.equal(await page.$('select'),null)
  assert.equal((await page.$$('.lg-tool-card')).length,32)
  await page.evaluate(()=>document.querySelectorAll('.lg-tool-mini img').forEach(img=>{img.loading='eager'}))
  await page.waitForFunction(()=>[...document.querySelectorAll('.lg-tool-mini img')].length===32&&[...document.querySelectorAll('.lg-tool-mini img')].every(img=>img.complete&&img.naturalWidth>0))
  assert.ok(await page.$$eval('.lg-tool-mini img',images=>images.every(img=>img.alt===''&&img.getAttribute('aria-hidden')==='true')))
  const buttons=await page.$$('.lg-filter-chips [role=radio]')
  assert.equal(buttons.length,5)
  await buttons[1].focus();await page.keyboard.press('Space')
  await page.waitForFunction(()=>document.querySelectorAll('.lg-tool-card').length===14)
  assert.equal(await buttons[1].evaluate(el=>el.getAttribute('aria-checked')),'true')
  await page.locator('input[type=search]').fill('does-not-match-any-tool')
  await page.waitForSelector('.lg-catalogue-empty')
  assert.equal((await page.$$('.lg-tool-card')).length,0)
  await page.click('input[type=search]')
  await page.$eval('input[type=search]', input=>input.select())
  await page.keyboard.press('Backspace')
  await page.waitForFunction(()=>document.querySelectorAll('.lg-tool-card').length===14)
  await buttons[0].click()
  await page.waitForFunction(()=>document.querySelectorAll('.lg-tool-card').length===32)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
  const violations=await page.evaluate(async()=>(await window.axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>v.id))
  assert.deepEqual(violations,[])
  fs.mkdirSync('.omx/artifacts/tool-simplification',{recursive:true})
  await page.screenshot({path:`.omx/artifacts/tool-simplification/directory-${lang}-${width}.png`,fullPage:true})
  console.log(`${lang}/${width}: 32icons, 5filters, keyboard/search, no overflow and axe passed`)
  await context.close()
 }
}finally{await browser.close()}

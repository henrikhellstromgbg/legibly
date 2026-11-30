import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { inspectPage, headingWarnings } from '../lib/page-inspection.ts'
import { lix } from '../lib/text.ts'
const base=process.env.LEGIBLY_REDESIGN_ORIGIN||'http://127.0.0.1:3080'
const origin=new URL(base)
if(origin.protocol!=='http:'||!['127.0.0.1','localhost'].includes(origin.hostname)||origin.origin!==base)throw new Error('Use a local review server.')
const browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome'),args:process.env.CI?['--no-sandbox']:[]})
try{
 for(const lang of ['sv','en']){
  const page=await browser.newPage()
  const response=await page.goto(`${base}/exempel/demosida?lang=${lang}`,{waitUntil:'networkidle0'})
  assert.equal(response.status(),200)
  assert.match(await page.$eval('meta[name=robots]',el=>el.content),/noindex/)
  assert.equal(await page.$('meta[name=description]'),null)
  assert.equal(await page.$('link[rel=canonical]'),null)
  const inspection=await inspectPage(page)
  assert.ok(inspection.images.some(image=>image.alt===null))
  assert.ok(inspection.images.some(image=>image.alt===''))
  assert.ok(inspection.forms.some(field=>!field.name))
  assert.ok(headingWarnings(inspection.headings).length)
  const passage=await page.$eval('[data-legibly-demo] h2 + p',el=>el.textContent)
  assert.equal(Number(lix(passage).score.toFixed(1)),70.5)
  const broken=await fetch(`${base}/exempel/den-har-sidan-finns-inte`)
  assert.equal(broken.status,404)
  await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
  const rules=await page.evaluate(async()=>(await window.axe.run(document.querySelector('[data-legibly-demo]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}})).violations.map(v=>v.id))
  assert.ok(rules.includes('image-alt'))
  assert.ok(rules.includes('label'))
  console.log(`${lang}: demo200/noindex/no description, real inventory issues, LIX70.5, broken404 and axe label/image-alt confirmed`)
  await page.close()
 }
}finally{await browser.close()}

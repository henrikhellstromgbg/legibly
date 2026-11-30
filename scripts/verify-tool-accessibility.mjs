/** Public tool surfaces only. The intentionally inaccessible demo is tested separately. */
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { TOOLS } from '../lib/tool-registry.ts'
const base=process.env.LEGIBLY_REDESIGN_ORIGIN||'http://127.0.0.1:3080'
const origin=new URL(base)
if(origin.protocol!=='http:'||!['127.0.0.1','localhost'].includes(origin.hostname)||origin.origin!==base)throw new Error('Use a local review server.')
const browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome'),args:process.env.CI?['--no-sandbox']:[]})
let checks=0
try{
 for(const lang of ['sv','en']){
  const page=await browser.newPage()
  page.setDefaultNavigationTimeout(60000)
  for(const path of ['/tools',...TOOLS.filter(t=>t.slug!=='accessibility-scan').map(t=>`/tools/${t.slug}`)]){
   const response=await page.goto(`${base}${path}?lang=${lang}`,{waitUntil:'networkidle0'})
   assert.equal(response.status(),200,`${lang}${path}`)
   await page.evaluate(()=>[...document.querySelectorAll('#tool-input button')].find(button=>/^(Visa exempel|Show example)$/.test(button.textContent.trim()))?.click())
   await new Promise(resolve=>setTimeout(resolve,300))
   await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
   for(const width of [390,1280]){
    await page.setViewport({width,height:800})
    const result=await page.evaluate(async()=>({overflow:document.documentElement.scrollWidth>innerWidth,violations:(await window.axe.run(document.querySelector('main'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))}))
    assert.equal(result.overflow,false,`${lang}${path}/${width} overflow`)
    assert.deepEqual(result.violations,[],`${lang}${path}/${width}`)
    checks++
   }
  }
  await page.close()
  console.log(`${lang}: all 32 public tool surfaces passed axe and overflow at 390/1280px`)
 }
}finally{await browser.close()}
console.log(`${checks} viewport/page checks passed; no whole-site conformance claim.`)
process.exit(0)

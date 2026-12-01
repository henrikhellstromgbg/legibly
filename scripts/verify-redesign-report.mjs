/** Local browser fixtures: all scan requests are intercepted; no real jobs or Google events. */
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { createReport, guidanceFor } from '../lib/report.ts'
const base=process.env.LEGIBLY_REDESIGN_ORIGIN||'http://127.0.0.1:3080'
const origin=new URL(base);if(origin.protocol!=='http:'||!['127.0.0.1','localhost'].includes(origin.hostname)||origin.origin!==base)throw new Error('Use a local production server for intercepted browser fixtures.')
const artifactDir=fileURLToPath(new URL('../.omx/artifacts/visual-ralph/legibly-redesign/',import.meta.url));fs.mkdirSync(artifactDir,{recursive:true})
const ids=['label','image-alt','color-contrast','aria-valid-attr-value','new-rule']
const page={schemaVersion:1,url:'https://example.com/contact',finalUrl:'https://example.com/contact',scannedAt:'2026-11-30T10:12:00.000Z',status:'completed',viewport:{name:'desktop',width:1280,height:800},state:'initial page state',engine:{name:'axe-core',version:'4.11.2',tags:['wcag2a','wcag22aa']},inspection:{version:1,headings:[{level:1,text:'Contact',selector:'h1',html:'<h1>Contact</h1>'}],images:[],links:[],forms:[],metadata:{title:'Contact',description:[],language:'en',canonical:[],viewport:[],robots:[]},mainText:'Example contact page text.',textSource:'main',totals:{headings:1,images:0,links:0,forms:0},truncated:[],limitations:[]},lighthouse:{status:'completed',version:'13.6.0',fetchedAt:'2026-11-30T10:12:00.000Z',requestedUrl:'https://example.com/contact',finalUrl:'https://example.com/contact',viewport:'desktop',environment:'isolated-gateway-lab',throttlingMethod:'provided',categories:[{id:'performance',score:0.98},{id:'accessibility',score:0.96},{id:'best-practices',score:1},{id:'seo',score:0.67}],metrics:[{id:'first-contentful-paint',value:1000,unit:'millisecond'}],diagnostics:[],warnings:[]},violations:ids.map((id,i)=>({id,title:{label:'Form fields have no label','image-alt':'Images are missing alt text','color-contrast':'Text contrast is too low','aria-valid-attr-value':'ARIA value is invalid','new-rule':'Additional rule evidence'}[id],description:'A captured deterministic rule needs attention.',impact:['critical','critical','serious','minor',null][i],helpUrl:'https://dequeuniversity.com/rules/axe/4.11/'+id,tags:['wcag2a'],count:i+1,nodes:[{target:['#element-'+i],html:'<input aria-label="Synthetic <script>window.UNSAFE=1</script>">',failureSummary:'Captured fixture evidence'}],guidance:guidanceFor(id)})),incomplete:[{id:'color-contrast',title:'Contrast needs review',description:'The background could not be determined.',impact:null,helpUrl:'https://dequeuniversity.com/rules/axe/4.11/color-contrast',tags:['wcag2aa'],count:1,nodes:[],guidance:guidanceFor('color-contrast')}],passes:[{id:'html-has-lang',title:'Page has a language'}],failedRuleCount:5,affectedElementCount:15,notTested:['Closed dialogs'],coverage:'partial',durationMs:100,metrics:{requests:1,bytes:200}}
const report=createReport([page,{...page,url:'https://example.com/blocked',finalUrl:null,status:'blocked',error:'Blocked fixture',lighthouse:undefined,violations:[],incomplete:[],passes:[],failedRuleCount:0,affectedElementCount:0}])
const browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
const results=[]
try{
 const context=await browser.createBrowserContext(),tab=await context.newPage();let posts=0,reads=0
 await tab.setRequestInterception(true)
 tab.on('request',async r=>{if(r.url().includes('/api/scan')){if(r.method()==='POST')posts++;else reads++;return r.respond({status:200,contentType:'application/json',body:JSON.stringify({status:'completed',report})})}return r.continue()})
 for(const width of[1280,390]){
  await tab.setViewport({width,height:1000});await tab.goto(`${base}/report/fixture-id-${width}?lang=en#token=private-capability-0123456789&url=https%3A%2F%2Fexample.com%2Fcontact&viewport=desktop`,{waitUntil:'domcontentloaded'});await tab.waitForSelector('.lg-report-issue');const radioSizes=await tab.$$eval('.lg-report-areas [role=radio]',els=>els.map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})));assert.ok(radioSizes.length>0);assert.ok(radioSizes.every(box=>box.width>=16&&box.width<=20&&Math.abs(box.width-box.height)<=1),'report radio indicators are circular and compact');await tab.evaluate(()=>document.fonts.ready)
  assert.equal(await tab.$eval('.lg-report-issues',e=>e.querySelectorAll('.lg-report-issue').length),5)
  assert.ok(await tab.$eval('.lg-report-scope',e=>e.getClientRects().length>0))
  assert.equal(await tab.$$eval('.lg-report-tiles, .lg-report-tile',els=>els.length),0)
  const reportText=await tab.$eval('.lg-report',e=>e.textContent)
  assert.doesNotMatch(reportText,/Passed checks|Checks passed in tested state|Godkända kontroller i testat läge/)
  assert.equal(await tab.$$eval('[data-lighthouse-results] [data-lighthouse-category]',els=>els.length),4)
  assert.equal(await tab.$$eval('[data-lighthouse-metric]',els=>els.length),1)
  assert.equal(await tab.$$eval('.lg-report [data-slot=collapsible-trigger], .lg-report [data-slot=accordion-trigger]',els=>els.length),0)
  await tab.screenshot({path:artifactDir+'/legibly-report-compact-'+width+'.png',fullPage:true})
  assert.match(await tab.evaluate(()=>location.hash),/token=private-capability/)
  await tab.evaluate(()=>[...document.querySelectorAll('.lg-report-areas label')].find(e=>e.textContent.startsWith('Other')).click())
  assert.equal(await tab.$$eval('.lg-report-issue',e=>e.length),2)
  await tab.evaluate(()=>[...document.querySelectorAll('.lg-report-areas label')].find(e=>e.textContent.startsWith('All')).click())
  await tab.evaluate(()=>[...document.querySelectorAll('.lg-report-tool-button')].find(e=>e.textContent==='Open contrast tool').click())
  await tab.waitForSelector('.lg-scan-audit-tools', {visible:true})
  await tab.waitForFunction(()=>document.querySelector('.lg-scan-audit-tools [role=radio][data-value=contrast]')?.getAttribute('aria-checked')==='true')
  await tab.waitForSelector('.lg-scan-audit-tools input')
  assert.equal(await tab.$eval('.lg-scan-audit-tools',e=>e.textContent.includes('https://example.com/contact')||[...e.querySelectorAll('input')].some(input=>input.value==='https://example.com/contact')),true)
  assert.equal(posts,0)
  assert.match(await tab.evaluate(()=>location.hash),/token=private-capability/)
  assert.equal(await tab.$$eval('.lg-scan-audit-tools [data-slot=collapsible-trigger], .lg-report-review [data-slot=collapsible-trigger]',els=>els.length),0)
  assert.ok(await tab.$eval('.lg-report-review',e=>e.getClientRects().length>0))
  assert.equal(await tab.evaluate(()=>window.UNSAFE),undefined)
  assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  await tab.addScriptTag({path:fileURLToPath(new URL('../node_modules/axe-core/axe.min.js',import.meta.url))})
  const violations=await tab.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))})
  results.push({width,violations});await tab.screenshot({path:artifactDir+'/legibly-report-'+width+'.png',fullPage:true})
  assert.deepEqual(violations,[])
 }
 await tab.reload({waitUntil:'domcontentloaded'});await tab.waitForSelector('.lg-report-issue');const radioSizes=await tab.$$eval('.lg-report-areas [role=radio]',els=>els.map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})));assert.ok(radioSizes.length>0);assert.ok(radioSizes.every(box=>box.width>=16&&box.width<=20&&Math.abs(box.width-box.height)<=1),'report radio indicators are circular and compact');assert.equal(posts,0);assert.ok(reads>=3)
 console.log(JSON.stringify({checks:results,posts,refresh:'read-only',evidenceEscaped:true,toolCallback:'opened captured contrast without POST',capabilityHash:'preserved'}));await context.close()
}finally{await browser.close()}
process.exit(0)

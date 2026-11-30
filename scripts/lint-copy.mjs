/** Audit actual rendered tool copy. Never submit scan forms or collect entered text. */
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import puppeteer from 'puppeteer-core'
import { TOOLS } from '../lib/tool-registry.ts'
import { lintCopy } from '../lib/copy-lint.ts'
const strict = process.argv.includes('--strict')
let base = process.env.COPY_LINT_ORIGIN
if (!base) {
 const reservation = createServer()
 reservation.listen(0, '127.0.0.1')
 await once(reservation, 'listening')
 const port = reservation.address().port
 await new Promise((resolve,reject)=>reservation.close(error=>error?reject(error):resolve()))
 base = `http://127.0.0.1:${port}`
}
const target = new URL(base)
if (target.protocol !== 'http:' || !['127.0.0.1','localhost'].includes(target.hostname) || target.origin !== base) throw new Error('Copy lint requires a local review server.')
let server, browser, serverFailure, stopping = false
function assertOwnedServer() { if(serverFailure) throw serverFailure; if(server && (server.exitCode !== null || server.signalCode !== null)) throw new Error('The copy audit server exited unexpectedly.') }
function collectCopySnapshot() {
    const root=document.querySelector('main')
    const visible=el=>!!el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[aria-hidden=true]')&&(!el.closest('details:not([open])')||!!el.closest('summary'))
    const texts=[];const help=[]
    const resultRegion=root.querySelector('[data-tool-result],.tool-result')
    const result=resultRegion?.getClientRects().length?resultRegion:[...(resultRegion?.querySelectorAll('h2,textarea')||[])].find(visible)
    const primaryForm=root.querySelector('#tool-input form')
    // Reference text below a tool is not introductory help, even before it has a result.
    const helpEnd=result?result.getBoundingClientRect().top:primaryForm&&visible(primaryForm)?primaryForm.getBoundingClientRect().bottom:null
    for(const el of root.querySelectorAll('h1,h2,h3,h4,p,li,label,button,summary,th,dt,figcaption,legend,caption')) {
     if(!visible(el)||el.closest('.lg-related-guides,[data-copy-exclude]')||el.closest('nav'))continue
     if(el.matches('li')&&el.querySelector('p,li'))continue
     const clone=el.cloneNode(true);clone.querySelectorAll('input,select,textarea,code,pre,[aria-hidden=true],[data-copy-exclude]').forEach(node=>node.remove())
     const text=clone.textContent.replace(/\s+/g,' ').trim()
     if(!text)continue
     texts.push(text)
     if(el.matches('p')&&!el.closest('.tool-result,[data-tool-result]')&&(helpEnd===null||el.getBoundingClientRect().top<helpEnd)&&!el.closest('details')&&!el.closest('.lg-tool-card'))help.push(text)
    }
    for (const select of root.querySelectorAll('select')) {
     if(!visible(select)||select.closest('[data-copy-exclude]'))continue
     for (const option of select.selectedOptions) { const text=option.textContent.replace(/\s+/g,' ').trim(); if(text)texts.push(text) }
    }
    return {visible:[...new Set(texts)],help:[...new Set(help)]}
   }
const rows=[]
try {
 if (!process.env.COPY_LINT_ORIGIN) {
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',target.port],{stdio:'ignore',env:{...process.env,LEGIBLY_URL_TOOLS_ENABLED:'true',LEGIBLY_INDEXABLE:'false'}})
  server.on('error',error=>{serverFailure=error})
  server.on('exit',()=>{if(!stopping)serverFailure=new Error('The owned copy audit server exited unexpectedly. No existing server is accepted.')})
  await once(server,'spawn')
  await new Promise((resolve,reject)=>{let tries=0;const probe=async()=>{try{assertOwnedServer()}catch(error){reject(error);return}try{const r=await fetch(base);if(r.ok){assertOwnedServer();resolve();return}}catch{}if(++tries>100){reject(new Error('Build the app before running lint:copy.'));return}setTimeout(probe,200)};void probe()})
 }
 browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH||process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome'),args:process.env.CI?['--no-sandbox']:[]})
 const page=await browser.newPage()
 await page.setViewport({width:1280,height:800})
 page.setDefaultNavigationTimeout(60000)
 // Exercise the same collector before trusting page reports: selected control copy is product copy,
 // while unselected options, explicitly hidden content and genuine user text are excluded.
 await page.setContent('<main><fieldset><legend>UTF-16</legend><label>Choice<select><option>NFC</option><option selected>BCP 47</option></select></label></fieldset><table><caption>DOM</caption></table><p data-copy-exclude>Private example text</p><section data-text-disclosure><h2>How we count</h2><div data-text-disclosure-content><p>iframe</p></div></section><p hidden>Hidden copy</p><p>Paste your text to see the result.</p><section data-tool-result style="display:contents"><h2>Result</h2></section></main>')
 const fixture=await page.evaluate(collectCopySnapshot)
 for(const text of ['UTF-16','BCP 47','DOM','iframe'])assert.ok(fixture.visible.includes(text),`Missing visible copy: ${text}`)
 for(const text of ['NFC','Hidden copy','Private example text'])assert.ok(!fixture.visible.includes(text),`Excluded content leaked: ${text}`)
 assert.ok(fixture.help.includes('Paste your text to see the result.'), 'Display-contents results retain the help budget anchor')
 assert.ok(lintCopy({path:'/fixture',locale:'en',state:'test',...fixture}).violations.includes('Visible jargon'))
 await page.setContent('<main><p>Choose a draft for your service.</p><div id="tool-input"><form><label>Your name<input></label><p>Check your answers.</p><button>Create draft</button></form><section><h2>Reference</h2><p>This reference mentions iframe and uses a deliberately long sentence so the audit can prove that every visible word is still checked.</p></section></div></main>')
 const formFixture=await page.evaluate(collectCopySnapshot)
 const reference='This reference mentions iframe and uses a deliberately long sentence so the audit can prove that every visible word is still checked.'
 assert.ok(formFixture.visible.includes(reference), 'Below-form reference copy remains fully audited')
 assert.ok(formFixture.help.includes('Choose a draft for your service.'))
 assert.ok(formFixture.help.includes('Check your answers.'))
 assert.ok(!formFixture.help.includes(reference), 'Below-form reference is outside introductory help')
 const formAudit=lintCopy({path:'/form-fixture',locale:'en',state:'test',...formFixture})
 assert.ok(formAudit.violations.includes('Visible jargon'))
 assert.ok(formAudit.violations.includes('Sentence >20 words'))
 assert.ok(formAudit.words>20, 'Reference prose still enters readability scoring')

 for (const locale of ['sv','en']) for(const path of ['/tools',...TOOLS.filter(t=>t.slug!=='accessibility-scan').map(t=>`/tools/${t.slug}`)]) {
  assertOwnedServer()
  const response=await page.goto(`${base}${path}?lang=${locale}`,{waitUntil:'networkidle0'})
  if(response.status()!==200)throw new Error(`Copy route failed: ${locale}${path} (${response.status()})`)
  if(await page.$eval('html',el=>el.lang)!==locale)throw new Error(`Wrong copy locale: ${locale}${path}`)
  for(const state of ['initial','example']) {
   if(state==='example') {
    const used=await page.evaluate(()=>{const button=[...document.querySelectorAll('#tool-input button')].find(el=>/^(Visa exempel|Prova ett exempel|Show example|Try an example)$/.test(el.textContent.trim()));if(!button)return false;button.click();return true})
    if(!used)continue
    await new Promise(resolve=>setTimeout(resolve,350))
   }
   const snapshot=await page.evaluate(collectCopySnapshot)
   rows.push(lintCopy({path,locale,state,...snapshot}))
  }
 }
 assertOwnedServer()
 const n=value=>value===null?'—':value.toFixed(1)
 const table=rows.map(r=>({page:`${r.locale}${r.path} (${r.state})`,LIX:n(r.lix),Flesch:n(r.flesch),Grade:n(r.grade),Help:r.helpWords,Issues:r.violations.join(', ')||'OK'}))
 console.table(table)
 fs.mkdirSync('reports',{recursive:true})
 fs.writeFileSync('reports/copy-lint.md',`# Tool copy lint\n\nRendered Swedish and English public tool copy in initial and available text-example states. All visible settings and method sections are included directly; no duplicate settings snapshot is created. User input, captured customer evidence, form values, code and shared navigation are excluded. Help ends at the result, or at the primary form’s bottom before a result exists. All visible reference prose still enters the full audit. Only strings with at least six words contribute to prose readability. Short labels still receive jargon checks. Every page must load successfully; no scan is submitted. Reports use the actual LIX/Flesch engines.\n\nMode: ${strict?'enforced':'report only'}.\n\n| Page/state | LIX | Flesch | Grade | Help words | Findings |\n|---|---:|---:|---:|---:|---|\n`+table.map(r=>`| ${r.page} | ${r.LIX} | ${r.Flesch} | ${r.Grade} | ${r.Help} | ${r.Issues} |`).join('\n')+'\n\n## Examples to revise\n\n'+rows.filter(r=>r.violations.length).map(r=>`### ${r.locale}${r.path} (${r.state})\n\n${r.examples.map(t=>`- ${t}`).join('\n')}`).join('\n\n')+'\n')
 fs.writeFileSync('reports/copy-lint.json',JSON.stringify(rows,null,2)+'\n')
 const failures=rows.filter(r=>r.violations.length)
 console.log(`${rows.length} page states audited; ${failures.length} need changes (${strict?'enforced':'report only'}).`)
 if(strict&&failures.length)process.exitCode=1
}finally{await browser?.close();stopping=true;server?.kill('SIGTERM');if(serverFailure)throw serverFailure}

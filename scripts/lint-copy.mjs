/** Audit actual rendered tool copy. Never submit scan forms or collect entered text. */
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import puppeteer from 'puppeteer-core'
import { TOOLS } from '../lib/tool-registry.ts'
import { lintCopy } from '../lib/copy-lint.ts'
const strict = process.argv.includes('--strict')
const base = process.env.COPY_LINT_ORIGIN || 'http://127.0.0.1:3126'
const target = new URL(base)
if (target.protocol !== 'http:' || !['127.0.0.1','localhost'].includes(target.hostname) || target.origin !== base) throw new Error('Copy lint requires a local review server.')
let server, browser
const rows=[]
try {
 if (!process.env.COPY_LINT_ORIGIN) {
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3126'],{stdio:'ignore',env:{...process.env,LEGIBLY_URL_TOOLS_ENABLED:'true',LEGIBLY_INDEXABLE:'false'}})
  await new Promise((resolve,reject)=>{server.once('error',reject);let tries=0;const probe=async()=>{try{const r=await fetch(base);if(r.ok)return resolve()}catch{}if(++tries>100)return reject(new Error('Build the app before running lint:copy.'));setTimeout(probe,200)};void probe()})
 }
 browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH||process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome'),args:process.env.CI?['--no-sandbox']:[]})
 const page=await browser.newPage()
 await page.setViewport({width:1280,height:800})
 page.setDefaultNavigationTimeout(60000)
 for (const locale of ['sv','en']) for(const path of ['/tools',...TOOLS.filter(t=>t.slug!=='accessibility-scan').map(t=>`/tools/${t.slug}`)]) {
  const response=await page.goto(`${base}${path}?lang=${locale}`,{waitUntil:'networkidle0'})
  if(response.status()!==200)throw new Error(`Copy route failed: ${locale}${path} (${response.status()})`)
  if(await page.$eval('html',el=>el.lang)!==locale)throw new Error(`Wrong copy locale: ${locale}${path}`)
  for(const state of ['empty','example']) {
   if(state==='example') {
    const used=await page.evaluate(()=>{const button=[...document.querySelectorAll('#tool-input button')].find(el=>/^(Visa exempel|Prova ett exempel|Show example|Try an example)$/.test(el.textContent.trim()));if(!button)return false;button.click();return true})
    if(!used)continue
    await new Promise(resolve=>setTimeout(resolve,350))
   }
   const snapshot=await page.evaluate(()=>{
    const root=document.querySelector('main')
    const visible=el=>!!el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[aria-hidden=true]')&&(!el.closest('details:not([open])')||!!el.closest('summary'))
    const texts=[];const help=[]
    const result=root.querySelector('[data-tool-result],.tool-result')
    for(const el of root.querySelectorAll('h1,h2,h3,h4,p,li,label,button,summary,th,dt,figcaption')) {
     if(!visible(el)||el.closest('.lg-related-guides')||el.closest('nav'))continue
     if(el.matches('li')&&el.querySelector('p,li'))continue
     const clone=el.cloneNode(true);clone.querySelectorAll('input,select,textarea,code,pre,[aria-hidden=true]').forEach(node=>node.remove())
     const text=clone.textContent.replace(/\s+/g,' ').trim()
     if(!text)continue
     texts.push(text)
     if(el.matches('p')&&!el.closest('.tool-result,[data-tool-result]')&&(!result||el.getBoundingClientRect().top<result.getBoundingClientRect().top)&&!el.closest('details')&&!el.closest('.lg-tool-card'))help.push(text)
    }
    return {visible:[...new Set(texts)],help:[...new Set(help)]}
   })
   rows.push(lintCopy({path,locale,state,...snapshot}))
  }
 }
 const n=value=>value===null?'—':value.toFixed(1)
 const table=rows.map(r=>({page:`${r.locale}${r.path} (${r.state})`,LIX:n(r.lix),Flesch:n(r.flesch),Grade:n(r.grade),Help:r.helpWords,Issues:r.violations.join(', ')||'OK'}))
 console.table(table)
 fs.mkdirSync('reports',{recursive:true})
 fs.writeFileSync('reports/copy-lint.md',`# Tool copy lint\n\nRendered Swedish and English public tool copy, initial and available text-example states. Methods remain closed and are excluded; user input, captured customer evidence, form values, code and shared navigation are excluded. Only strings with at least six words contribute to prose readability. Short labels still receive jargon checks. Every page must load successfully; no scan is submitted. Reports use the actual LIX/Flesch engines.\n\nMode: ${strict?'enforced':'report only'}.\n\n| Page/state | LIX | Flesch | Grade | Help words | Findings |\n|---|---:|---:|---:|---:|---|\n`+table.map(r=>`| ${r.page} | ${r.LIX} | ${r.Flesch} | ${r.Grade} | ${r.Help} | ${r.Issues} |`).join('\n')+'\n\n## Examples to revise\n\n'+rows.filter(r=>r.violations.length).map(r=>`### ${r.locale}${r.path} (${r.state})\n\n${r.examples.map(t=>`- ${t}`).join('\n')}`).join('\n\n')+'\n')
 fs.writeFileSync('reports/copy-lint.json',JSON.stringify(rows,null,2)+'\n')
 const failures=rows.filter(r=>r.violations.length)
 console.log(`${rows.length} page states audited; ${failures.length} need changes (${strict?'enforced':'report only'}).`)
 if(strict&&failures.length)process.exitCode=1
}finally{await browser?.close();server?.kill('SIGTERM')}

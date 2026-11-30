/** Local UI regression for all14text tools and their actual synthetic examples. Never submits a scan. */
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { durationLabel } from '../lib/text-tool-presentation.ts'
import { TOOL_EXAMPLES } from '../lib/tool-examples.ts'
import { analyzeText, readingTime, cleanText, convertCase, extractPlainText, sortLines } from '../lib/text.ts'
const base=process.env.LEGIBLY_REDESIGN_ORIGIN||'http://127.0.0.1:3080'
if(!/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(base))throw Error('Local test only')
const browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH||process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/google-chrome'),args:process.env.CI?['--no-sandbox']:[]})
const slugs=Object.keys(TOOL_EXAMPLES)
try{
 for(const lang of['sv','en'])for(const width of[390,1280]){
  const context=await browser.createBrowserContext(),page=await context.newPage();await page.setViewport({width,height:800});page.setDefaultNavigationTimeout(60000)
  const click=label=>page.evaluate(label=>{const b=[...document.querySelectorAll('#tool-input button')].find(el=>el.textContent.trim()===label);if(!b||b.disabled)throw Error('No active button: '+label);b.click()},label)
  const toggle=label=>page.evaluate(label=>{const l=[...document.querySelectorAll('#tool-input label')].find(el=>el.textContent.includes(label));const b=l?.htmlFor ? document.getElementById(l.htmlFor) : l?.querySelector('[role=checkbox]');if(!b)throw Error('No checkbox: '+label);b.click()},label)
  // Native browser input avoids Puppeteer fill’s direct-value path bypassing React for long texts.
  const fill=async text=>{await page.focus('textarea[id$="-text"]');await page.$eval('textarea[id$="-text"]',el=>el.select());await page.keyboard.sendCharacter(text);await new Promise(resolve=>setTimeout(resolve,300))}
  const result=()=>page.$eval('[data-tool-result]',el=>el.textContent)
  const waitText=text=>page.waitForFunction(text=>document.querySelector('[data-tool-result]')?.textContent.includes(text),{},text)
  const output=text=>page.waitForFunction(text=>document.querySelector('textarea[readonly]')?.value===text,{},text)
  for(const slug of slugs){
   const r=await page.goto(`${base}/tools/${slug}?lang=${lang}`,{waitUntil:'networkidle0'});assert.equal(r.status(),200)
   assert.equal(await page.$$eval('.tool-text-method[data-state="open"]',els=>els.length),0)
   await click(lang==='sv'?'Så räknar vi':'How we count')
   assert.ok(await page.$eval('.tool-text-method [data-text-disclosure-content] > ul',el=>el.children.length<=5))
   await click(lang==='sv'?'Så räknar vi':'How we count')
   if(width>=900)assert.ok(await page.$eval('[data-tool-result] > h2',el=>el.getBoundingClientRect().top<800),'result is visible on initial desktop frame')
   if(await page.$('.tool-transform-options')) { assert.equal(await page.$eval('.tool-transform-options',el=>el.dataset.state==='open'),width>=900); if(width<900)await page.click('.tool-transform-options > [data-text-disclosure-trigger]') }
   const sample=TOOL_EXAMPLES[slug][lang]
   await click(lang==='sv'?'Visa exempel':'Show example')
   await page.waitForFunction(text=>document.querySelector('textarea[id$="-text"]')?.value===text,{},sample.initial)
   assert.equal(await page.$eval('textarea[id$="-text"]',el=>el.lang),sample.language)
   await new Promise(resolve=>setTimeout(resolve,300))
   assert.ok(await page.evaluate(label=>[...document.querySelectorAll('p[role=status]')].some(el=>el.textContent===label&&el.classList.contains('tool-text-sr-only')),lang==='sv'?'Exempel inlagt.':'Example added.'))
   if(slug==='word-counter')await waitText(String(lang==='sv'?34:40))
   if(slug==='character-counter')await waitText(String(lang==='sv'?110:120))
   if(slug==='reading-time')await waitText(lang==='sv'?'1 min 38 s':'1 min 44 s')
   if(slug==='speaking-time')await waitText(lang==='sv'?'57 s':'1 min')
   if(slug==='lix')await waitText(lang==='sv'?'70,5':'70.5')
   if(slug==='readability')await waitText(lang==='sv'?'21,9':'21.9')
   if(slug==='compare'){
    assert.equal(await page.$eval('textarea[id$="-other"]',el=>el.value),sample.compareAfter)
    await waitText(lang==='sv'?'70,5':'21.9')
    await waitText(lang==='sv'?'38':'67.7')
   }
   if(slug==='text-quality')assert.ok(await page.$$eval('[data-tool-result] > section',els=>els.length>=5))
   if(slug==='frequency')assert.equal(await page.$eval('tbody th',el=>el.textContent),lang==='sv'?'hållbar':'reusable')
   if(slug==='case-converter'){
    await output(convertCase(sample.initial,'sentence',sample.language,true))
    await click(lang==='sv'?'Visa exempel i versaler':'Show uppercase example')
    await page.waitForFunction(text=>document.querySelector('textarea[id$="-text"]')?.value===text,{},sample.uppercaseCase)
    await output(convertCase(sample.uppercaseCase,'sentence',sample.language,true))
   }
   if(slug==='text-cleaner')await output(cleanText(sample.initial,{collapseSpaces:true,trimLineEdges:true,replaceNbsp:true,removeZeroWidth:true,maxBlankLines:1}))
   if(slug==='duplicate-lines'){await output('anna@example.com\nkim@example.com\nsam@example.com \nlo@example.com');await waitText(lang==='sv'?'8 rader blev 4:':'8 lines became 4:')}
   if(slug==='line-sorter')await output(sortLines(sample.initial,{locale:sample.language,empty:'remove',caseSensitive:false}))
   if(slug==='plain-text')await output(extractPlainText(sample.initial,'html'))
   if(slug==='word-counter'){await fill('The text is short. We read it.');await waitText('7');assert.ok((await result()).includes(lang==='sv'?'Lästid':'Reading time'))}
   if(slug==='character-counter'){await fill('å🙂');await waitText('2');assert.equal(await page.$$eval('[role=progressbar]',els=>els.length),3)}
   if(slug==='reading-time'||slug==='speaking-time'){await fill('word '.repeat(220));await waitText(slug==='reading-time'?'1 min 6 s':'1 min 42 s');assert.ok(await page.$('fieldset [role=radiogroup]'))
    const expectedPace=slug==='reading-time'?250:160
    await page.evaluate(value=>document.querySelector(`[role=radio][value="${value}"]`).click(),String(expectedPace))
    await waitText(durationLabel(readingTime('word '.repeat(220),expectedPace,'en')*60,lang))
    assert.equal(await page.$eval('input[type=number]',el=>el.value),String(expectedPace))
    await page.focus(`[role=radio][value="${expectedPace}"]`)
    await page.keyboard.press('ArrowLeft')
    const previousPace=slug==='reading-time'?200:140
    await page.waitForFunction(value=>document.querySelector('input[type=number]')?.value===value,{},String(previousPace))
    await page.locator('input[type=number]').fill('177')
    await waitText(durationLabel(readingTime('word '.repeat(220),177,'en')*60,lang))
    assert.equal(await page.$$eval('[role=radiogroup] [role=radio][aria-checked=true]',els=>els.length),0)}
   if(slug==='lix'){await fill('Eleverna läser en berättelse. Sedan pratar de om texten.');await waitText(lang==='sv'?'26,7':'26.7');assert.ok(await page.$('.tool-lix-scale i'));assert.ok((await result()).includes(lang==='sv'?'Lätt':'Easy'));assert.ok(await page.$('a[href="/tools/compare"]'))}
   if(slug==='readability'){await fill('We explain the simple text. Then we review each sentence.');await waitText(lang==='sv'?'83,3':'83.3');await fill('simple '.repeat(7)+'word '.repeat(13)+'.');await waitText('13–14');await fill('The cat sat on the mat.');await waitText(lang==='sv'?'Under den':'Below the');assert.ok(!(await result()).includes('13–14'))}
   if(slug==='text-quality'){await fill(lang==='sv'?'Vi vill att att texten ska läsas  med omsorg. Texten hanteras av en person. '+('ord '.repeat(35))+'.':'We want to to help the reader  with the text. The text is handled by a person. '+('word '.repeat(35))+'.');await waitText(lang==='sv'?'Dubbla ord':'Duplicate words');assert.ok((await result()).includes(lang==='sv'?'Möjlig passiv':'Possible passive'));await page.evaluate(label=>[...document.querySelectorAll('[data-text-disclosure-trigger]')].find(el=>el.textContent===label)?.click(),lang==='sv'?'Visa träffarna i texten':'Show matches in the text');assert.ok(await page.$('.tool-text-marked mark'))}
   if(slug==='frequency'){await fill(lang==='sv'?'blå och röd blå och röd blå':'blue and red blue and red blue');await page.waitForSelector('tbody tr');assert.equal(await page.$$eval('tbody th',(els,word)=>els.some(el=>el.textContent===word),lang==='sv'?'och':'and'),false);assert.ok(await page.$('.tool-frequency-bar'));assert.equal(await page.$eval('.tool-text-settings [role=checkbox]',el=>el.getAttribute('aria-checked')==='true'),true)}
   if(slug==='compare'){await fill('The old text.');await page.locator('textarea[id$="-other"]').fill('The new text.');await page.waitForSelector('ins');assert.ok(await page.$('.tool-score-change'));const columns=await page.$eval('.tool-text-compare-inputs',el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);assert.equal(columns,width>=900?2:1)}
   if(slug==='case-converter'){await fill('VIKTIGT: VÅR KUNDTJÄNST HAR STÄNGT. SKICKA SMS INOM EU.');await output('Viktigt: vår kundtjänst har stängt. Skicka SMS inom EU.');assert.equal(await page.$$eval('fieldset [role=radio]',els=>els.length),4)}
   if(slug==='text-cleaner'){await fill(' A  text\u00a0with\u200bspace.\n\n\nNext 👩‍💻.');await output('A text withspace.\n\nNext 👩‍💻.');assert.ok((await result()).includes(lang==='sv'?'ändringar':'changes'));await page.evaluate(prefix=>[...document.querySelectorAll('#tool-input button')].find(el=>el.textContent.startsWith(prefix))?.click(),lang==='sv'?'Visa osynliga':'Show invisible');assert.ok(await page.$('.tool-text-marked mark'));assert.ok(await page.$eval('.tool-text-marked',el=>el.textContent.includes('[U+200B]')))}
   if(slug==='duplicate-lines'){await fill('anna@example.com\nkim@example.com\nAnna@example.com\nsam@example.com \n\nkim@example.com\nlo@example.com\nsam@example.com');await output('anna@example.com\nkim@example.com\nsam@example.com \nlo@example.com');await waitText(lang==='sv'?'8 rader blev 4:':'8 lines became 4:');assert.ok((await result()).includes(lang==='sv'?'3 dubbletter och 1 tom rad':'3 duplicates and 1 blank line'));assert.ok(await page.$('a[href="/tools/line-sorter"]'))}
   if(slug==='line-sorter'){await fill('line10\n\nline2\nline2');await output('line2\nline2\nline10');await toggle(lang==='sv'?'Ta bort dubbletter':'Remove duplicates');await output('line2\nline10');assert.equal(await page.$$eval('select option[value="keep"]',els=>els.length),0)}
   if(slug==='plain-text'){await fill('<ul><li>First</li><li>Second</li></ul><p><a href="/contact">Contact</a></p><script>window.__bad=true</script>');await output('- First\n- Second\n\nContact');await toggle(lang==='sv'?'Behåll länkadresser':'Keep link addresses');await output('- First\n- Second\n\nContact (/contact)');assert.equal(await page.evaluate(()=>window.__bad),undefined)}
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${lang}/${width}/${slug} overflow`)
   assert.equal(analyzeText(sample.initial,sample.language).words>0,true)
   console.log(`${lang}/${width}/${slug}: example and interactions passed`)
  }
  await context.close()
 }
}finally{await browser.close()}
// Completed assertions must not wait for idle Node25 transport handles. Errors never reach this branch.
process.exit(0)

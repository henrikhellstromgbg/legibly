/** Capture the public redesign pages; report states come from the intercepted fixture scripts. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root=fileURLToPath(new URL('..',import.meta.url)),out=root+'/.omx/artifacts/visual-ralph/legibly-redesign';
fs.mkdirSync(out,{recursive:true});
const base=process.env.LEGIBLY_REDESIGN_ORIGIN||'http://127.0.0.1:3080';
const origin=new URL(base);if(origin.protocol!=='http:'||!['localhost','127.0.0.1'].includes(origin.hostname)||origin.origin!==base)throw Error('Use a local production server for screenshots.');const browser=await puppeteer.launch({headless:true,executablePath:process.env.PUPPETEER_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{const page=await browser.newPage();for(const width of[1280,390]){await page.setViewport({width,height:900});for(const[name,path]of[['home','/'],['pricing','/pricing'],['tools','/tools'],['guides','/guides']]){await page.goto(base+path+'?lang=en',{waitUntil:'domcontentloaded',timeout:60000});await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:out+'/'+name+'-'+width+'.png',fullPage:true});const x=await page.evaluate(()=>({font:getComputedStyle(document.body).fontFamily,overflow:document.documentElement.scrollWidth>innerWidth,h1:document.querySelector('h1')?.textContent}));console.log(JSON.stringify({name,width,...x}));}}
}finally{await browser.close();}process.exit(0);

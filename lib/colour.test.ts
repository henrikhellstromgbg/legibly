import test from 'node:test'
import assert from 'node:assert/strict'
import {parseColour,formatHex,formatRgb,formatHsl,contrastPair,contrastRatio,composite,isLargeText,suggestContrast,checkPalette,buildPalette} from './colour.ts'
const near=(actual:number,expected:number,tolerance=1e-8)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`)
test('HEX shorthand and alpha retain explicit channel values',()=>{
 assert.deepEqual(parseColour('#abc'),{r:170,g:187,b:204,a:1})
 assert.deepEqual(parseColour('#0000'),{r:0,g:0,b:0,a:0})
 near(parseColour('#abcdef80').a,128/255)
 assert.equal(formatHex('#ABCDEF'),'#abcdef')
 assert.equal(formatHex('rgba(0, 0, 0, 0.5)'),'#00000080')
})
test('RGB numeric, percentage and space/slash syntaxes are parsed without browser DOM',()=>{
 assert.deepEqual(parseColour('rgb(100% 0% 0% / 25%)'),{r:255,g:0,b:0,a:0.25})
 assert.deepEqual(parseColour('rgba(10,20,30,.5)'),{r:10,g:20,b:30,a:0.5})
 assert.deepEqual(parseColour('rgb(0 128 255)'),{r:0,g:128,b:255,a:1})
})
test('HSL hue wraps and known primaries round trip',()=>{
 for(const [input,hex] of [['hsl(0 100% 50%)','#ff0000'],['hsl(120deg,100%,50%)','#00ff00'],['hsl(-120 100% 50%)','#0000ff'],['hsl(720 0% 100%)','#ffffff']])assert.equal(formatHex(input),hex)
 const c=parseColour('hsl(215 80% 40% / .8)'),back=parseColour(formatHsl(c))
 near(c.r,back.r,0.001);near(c.g,back.g,0.001);near(c.b,back.b,0.001);near(c.a,back.a)
 assert.equal(formatRgb('#ff0000'),'rgb(255 0 0)')
})
test('unsupported, empty, oversized and out-of-range colour input fails explicitly',()=>{
 for(const input of ['', 'red','var(--colour)','oklch(50% .1 20)','rgb(300 0 0)','rgb(-1 0 0)','rgba(0,0,0,2)','hsl(20 101% 30%)','hsl(20 50 30%)','rgb(10%, 0, 0)','rgb(1 2 3 / .5 / .5)','#12345','a'.repeat(161)])assert.throws(()=>parseColour(input),Error,input)
})
test('WCAG reference contrast and threshold comparisons use unrounded ratios',()=>{
 assert.equal(contrastRatio('#000000','#ffffff'),21)
 assert.equal(contrastRatio('#ffffff','#ffffff'),1)
 assert.equal(contrastPair('#777777','#ffffff').aa,false)
 assert.equal(contrastPair('#767676','#ffffff').aa,true)
 near(contrastRatio('#005fcc','#ffffff'),5.984934612252126,1e-9)
 assert.equal(contrastPair('#777777','#ffffff').aaaLarge,false)
})
test('alpha composes background over opaque canvas then foreground over result',()=>{
 const result=contrastPair('rgb(0 0 0 / .5)','rgb(255 255 255 / .5)','#000000')
 assert.deepEqual(result.background,{r:127.5,g:127.5,b:127.5,a:1})
 assert.deepEqual(result.foreground,{r:63.75,g:63.75,b:63.75,a:1})
 near(result.ratio,contrastRatio({r:63.75,g:63.75,b:63.75,a:1},{r:127.5,g:127.5,b:127.5,a:1}))
 assert.throws(()=>contrastPair('#000','#fff','#fff8'),/opaque/)
 assert.deepEqual(composite(parseColour('transparent'),parseColour('transparent')),{r:0,g:0,b:0,a:0})
})
test('large-text threshold follows 18pt or 14pt bold converted to CSS pixels',()=>{
 assert.equal(isLargeText(24,400),true);assert.equal(isLargeText(23.99,400),false)
 assert.equal(isLargeText(56/3,700),true);assert.equal(isLargeText(18.66,700),false)
 assert.equal(isLargeText(20,600),false);assert.throws(()=>isLargeText(NaN,700))
})
test('contrast fixer preserves the locked colour and rechecks its emitted 8bit candidate',()=>{
 for(const target of [3,4.5,7]){
  const result=suggestContrast({foreground:'#999999',background:'#ffffff',target})!
  assert.ok(result);assert.equal(result.background,'#ffffff');assert.ok(contrastRatio(result.foreground,result.background)>=target)
  near(result.ratio,contrastRatio(result.foreground,result.background))
 }
 const background=suggestContrast({foreground:'#ffffff',background:'#999999',lock:'foreground',target:7})!
 assert.equal(background.foreground,'#ffffff');assert.ok(background.ratio>=7)
})
test('fixed transparent foreground can be impossible and invalid targets fail',()=>{
 assert.equal(suggestContrast({foreground:'rgba(0,0,0,0)',background:'#fff',target:3}),null)
 assert.throws(()=>suggestContrast({foreground:'#000',background:'#fff',target:22}))
})
test('palette checker bounds input and checks every pair',()=>{
 const result=checkPalette(['#fff','#000','#777'])
 assert.equal(result.pairs.length,3);assert.equal(result.pairs[0].ratio,21)
 assert.throws(()=>checkPalette(['#fff']));assert.throws(()=>checkPalette(Array(13).fill('#fff')))
 assert.throws(()=>checkPalette(['#0008','#fff']),/opaque/)
})
test('role palette export preserves brand and independently meets all declared pair requirements',()=>{
 for(const brand of ['#005fcc','#ffff00','#ffffff','#000000','#d83038']){
  const result=buildPalette(brand)
  assert.equal(result.colours.accent,brand)
  for(const check of result.checks){assert.ok(check.ratio>=check.required,JSON.stringify({brand,check}));near(check.ratio,contrastRatio(result.colours[check.foreground as keyof typeof result.colours],result.colours[check.background as keyof typeof result.colours]))}
  assert.match(result.css,/--accent:/);assert.equal(JSON.parse(result.json).colours.accent,brand)
 }
})

test('tool examples show mixed thresholds, a real orange fix and dark text on the green brand',()=>{
 const grey=contrastPair('#8A8A8A','#FFFFFF')
 assert.ok(grey.ratio>=3&&grey.ratio<4.5)
 assert.equal(grey.aa,false);assert.equal(grey.aaLarge,true)
 const orange=contrastPair('#F28C28','#FFFFFF')
 assert.ok(orange.ratio<3)
 const fixed=suggestContrast({foreground:'#F28C28',background:'#FFFFFF',target:4.5})!
 assert.ok(fixed);assert.ok(contrastRatio(fixed.foreground,fixed.background)>=4.5)
 const palette=checkPalette(['#FFFFFF','#171717','#005FCC','#F5A623','#E8F0FF'])
 assert.equal(palette.pairs.length,10)
 assert.ok(palette.pairs.some(pair=>pair.aa));assert.ok(palette.pairs.some(pair=>!pair.aa))
 assert.ok(contrastRatio('#F5A623','#FFFFFF')<3)
 const green=buildPalette('#2EC27E')
 assert.equal(green.colours.onAccent,'#000000')
 assert.ok(contrastRatio('#000000','#2EC27E')>=4.5)
 assert.ok(contrastRatio('#ffffff','#2EC27E')<4.5)
 assert.equal(formatHex('rgb(0 95 204 / 80%)'),'#005fcccc')
})

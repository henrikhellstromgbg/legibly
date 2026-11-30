import test from 'node:test'
import assert from 'node:assert/strict'
import {diffText} from './text-diff.ts'
const rebuild=(parts:ReturnType<typeof diffText>,side:'before'|'after')=>parts.filter(part=>part.type!==(side==='before'?'added':'removed')).map(part=>part.text).join('')
test('word diff reconstructs both original inputs with punctuation and whitespace intact',()=>{
 const before='Hej, gamla värld!\nÅmål.',after='Hej, nya värld!\nÖrebro.'
 const result=diffText(before,after)
 assert.equal(rebuild(result,'before'),before)
 assert.equal(rebuild(result,'after'),after)
 assert.ok(result.some(part=>part.type==='added'&&part.text.includes('nya')))
 assert.ok(result.some(part=>part.type==='removed'&&part.text.includes('gamla')))
})
test('empty/add/remove/equal cases do not invent changes',()=>{
 assert.deepEqual(diffText('',''),[])
 assert.deepEqual(diffText('same','same'),[{type:'equal',text:'same'}])
 assert.deepEqual(diffText('','new'),[{type:'added',text:'new'}])
 assert.deepEqual(diffText('old',''),[{type:'removed',text:'old'}])
})
test('line diff preserves trailing newline and CR characters exactly',()=>{
 const a='one\r\ntwo\n',b='one\r\nthree\n'
 const result=diffText(a,b,'line')
 assert.equal(rebuild(result,'before'),a);assert.equal(rebuild(result,'after'),b)
})
test('large changed comparisons stop before unbounded LCS work; common prefixes remain inexpensive',()=>{
 assert.throws(()=>diffText('alpha '.repeat(600),'beta '.repeat(600)),RangeError)
 const prefix='common '.repeat(3000),result=diffText(prefix+'before',prefix+'after')
 assert.equal(rebuild(result,'before'),prefix+'before')
 assert.equal(rebuild(result,'after'),prefix+'after')
})
test('UTF-16 input budget applies even to otherwise equal large strings',()=>{
 assert.throws(()=>diffText('x'.repeat(50001),'x'.repeat(50001)),RangeError)
})

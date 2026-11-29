import test from 'node:test'
import assert from 'node:assert/strict'
import {readLimitedJson,RequestBodyError} from './request-body.ts'
test('chunked untrusted body is cancelled as soon as byte budget is exceeded',async()=>{
 let pulled=0,cancelled=false
 const stream=new ReadableStream({pull(controller){pulled++;controller.enqueue(new Uint8Array(9000));if(pulled>100)controller.close()},cancel(){cancelled=true}})
 const request=new Request('http://localhost',{method:'POST',body:stream,duplex:'half'} as RequestInit)
 await assert.rejects(readLimitedJson(request),e=>e instanceof RequestBodyError&&e.status===413)
 assert.equal(cancelled,true);assert.ok(pulled<5)
})
test('valid JSON objects accepted; malformed, arrays and oversized declared bodies rejected',async()=>{
 assert.deepEqual(await readLimitedJson(new Request('http://localhost',{method:'POST',body:'{"ok":true}'})),{ok:true})
 for(const body of ['{','[]','null'])await assert.rejects(readLimitedJson(new Request('http://localhost',{method:'POST',body})),RequestBodyError)
 await assert.rejects(readLimitedJson(new Request('http://localhost',{method:'POST',body:'{}',headers:{'Content-Length':'999999'}})),e=>e instanceof RequestBodyError&&e.status===413)
})

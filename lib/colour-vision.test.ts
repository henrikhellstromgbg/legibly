import test from 'node:test'
import assert from 'node:assert/strict'
import {simulateColour,inspectImageHeader,checkImageDimensions,IMAGE_LIMITS,type VisionType} from './colour-vision.ts'
test('Brettel simulation matches independent compiled libDaltonLens C reference within quantisation',()=>{
 // Reference produced by compiling upstream public-domain libDaltonLens.c, full severity,
 // primary RGB pixels. C truncates its float conversion; this port rounds to nearest byte.
 const expected:Record<VisionType,number[][]>={protan:[[107,92,12],[255,237,0],[0,55,255]],deutan:[[164,139,0],[241,208,46],[0,86,254]],tritan:[[255,0,77],[120,233,255],[0,98,136]]}
 const colours=[{r:255,g:0,b:0,a:0.5},{r:0,g:255,b:0,a:0.75},{r:0,g:0,b:255,a:0.25}]
 for(const type of Object.keys(expected) as VisionType[])colours.forEach((colour,i)=>{const result=simulateColour(colour,type);[result.r,result.g,result.b].forEach((value,c)=>assert.ok(Math.abs(value-expected[type][i][c])<=1,`${type} primary${i} channel${c}`));assert.equal(result.a,colour.a)})
})
test('zero severity preserves source, neutrals stay neutral and invalid parameters fail',()=>{
 assert.deepEqual(simulateColour({r:17,g:128,b:230,a:0.3},'protan',0),{r:17,g:128,b:230,a:0.3})
 for(const type of ['protan','deutan','tritan'] as const){assert.deepEqual(simulateColour({r:0,g:0,b:0,a:1},type),{r:0,g:0,b:0,a:1});const grey=simulateColour({r:127,g:127,b:127,a:1},type);assert.ok(Math.max(grey.r,grey.g,grey.b)-Math.min(grey.r,grey.g,grey.b)<=1)}
 assert.throws(()=>simulateColour({r:0,g:0,b:0,a:1},'wrong' as VisionType));assert.throws(()=>simulateColour({r:0,g:0,b:0,a:1},'protan',1.1))
})
const png=(width:number,height:number)=>{const a=new Uint8Array(24);a.set([137,80,78,71,13,10,26,10]);new DataView(a.buffer).setUint32(8,13);a.set([73,72,68,82],12);new DataView(a.buffer).setUint32(16,width);new DataView(a.buffer).setUint32(20,height);return a}
test('image headers reject decompression dimensions and size before browser decoding',()=>{
 assert.deepEqual(inspectImageHeader(png(2000,1000)),{type:'image/png',width:2000,height:1000,outputWidth:1024,outputHeight:512})
 for(const [w,h] of [[0,1],[5000,10],[3000,2000],[0xffffffff,0xffffffff]])assert.throws(()=>inspectImageHeader(png(w,h)))
 assert.throws(()=>inspectImageHeader(new Uint8Array(IMAGE_LIMITS.bytes+1)))
 assert.throws(()=>inspectImageHeader(new TextEncoder().encode('<svg onload="alert(1)">')))
})
test('JPEG SOF dimensions supported; malformed and unsupported files rejected',()=>{
 const jpg=new Uint8Array([0xff,0xd8,0xff,0xc0,0,8,8,1,0,2,0,1])
 assert.deepEqual(inspectImageHeader(jpg),{type:'image/jpeg',width:512,height:256,outputWidth:512,outputHeight:256})
 assert.throws(()=>inspectImageHeader(jpg.slice(0,8)))
 assert.throws(()=>checkImageDimensions(1.5,10));assert.throws(()=>checkImageDimensions(Infinity,10))
})

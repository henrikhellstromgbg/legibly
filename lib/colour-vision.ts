import { linearChannel, type Colour } from './colour.ts'
export type VisionType = 'protan' | 'deutan' | 'tritan'
// Public-domain libDaltonLens Brettel1997 coefficients; see licenses/colour-vision-attribution.md.
const matrices: Record<VisionType, { first: number[]; second: number[]; normal: number[] }> = {
 protan: { first: [0.14980,1.19548,-0.34528,0.10764,0.84864,0.04372,0.00384,-0.00540,1.00156], second: [0.14570,1.16172,-0.30742,0.10816,0.85291,0.03892,0.00386,-0.00524,1.00139], normal: [0.00048,0.00393,-0.00441] },
 deutan: { first: [0.36477,0.86381,-0.22858,0.26294,0.64245,0.09462,-0.02006,0.02728,0.99278], second: [0.37298,0.88166,-0.25464,0.25954,0.63506,0.10540,-0.01980,0.02784,0.99196], normal: [-0.00281,-0.00611,0.00892] },
 tritan: { first: [1.01277,0.13548,-0.14826,-0.01243,0.86812,0.14431,0.07589,0.80500,0.11911], second: [0.93678,0.18979,-0.12657,0.06154,0.81526,0.12320,-0.37562,1.12767,0.24796], normal: [0.03901,-0.02788,-0.01113] },
}
const encode = (linear: number) => {
 const value = Math.min(1,Math.max(0,linear))
 return Math.round(255*(value <= 0.0031308 ? value*12.92 : 1.055*value**(1/2.4)-0.055))
}
export function simulateColour(colour:Colour,type:VisionType,severity=1):Colour {
 if(!matrices[type]||!Number.isFinite(severity)||severity<0||severity>1)throw new Error('Choose a supported simulation and severity from 0 to 1.')
 if(![colour.r,colour.g,colour.b,colour.a].every(Number.isFinite)||[colour.r,colour.g,colour.b].some(n=>n<0||n>255)||colour.a<0||colour.a>1)throw new Error('Invalid colour.')
 const rgb=[colour.r,colour.g,colour.b].map(linearChannel),parameters=matrices[type]
 const m=rgb.reduce((sum,value,i)=>sum+value*parameters.normal[i],0)>=0?parameters.first:parameters.second
 const output=[0,1,2].map(row=>encode((m[row*3]*rgb[0]+m[row*3+1]*rgb[1]+m[row*3+2]*rgb[2])*severity+rgb[row]*(1-severity)))
 return{r:output[0],g:output[1],b:output[2],a:colour.a}
}
export const IMAGE_LIMITS={bytes:5*1024*1024,dimension:4096,pixels:4_000_000,outputDimension:1024} as const
export function checkImageDimensions(width:number,height:number){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>IMAGE_LIMITS.dimension||height>IMAGE_LIMITS.dimension||width*height>IMAGE_LIMITS.pixels)throw new Error('Use an image no larger than 4096px per side and 4 million pixels.')
 const scale=Math.min(1,IMAGE_LIMITS.outputDimension/Math.max(width,height))
 return{width,height,outputWidth:Math.max(1,Math.round(width*scale)),outputHeight:Math.max(1,Math.round(height*scale))}
}
export function inspectImageHeader(bytes:Uint8Array){
 if(bytes.byteLength>IMAGE_LIMITS.bytes)throw new Error('Use a PNG or JPEG image no larger than 5MB.')
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 if(bytes.length>=24&&[137,80,78,71,13,10,26,10].every((value,i)=>bytes[i]===value)){
  if(view.getUint32(8)!==13||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')throw new Error('Invalid PNG header.')
  return{type:'image/png',...checkImageDimensions(view.getUint32(16),view.getUint32(20))}
 }
 if(bytes.length>=4&&bytes[0]===0xff&&bytes[1]===0xd8){
  let offset=2
  while(offset+3<bytes.length){
   if(bytes[offset]!==0xff)throw new Error('Invalid JPEG header.')
   while(bytes[offset]===0xff)offset++
   const marker=bytes[offset++]
   if(marker===0xd9||marker===0xda)break
   if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue
   if(offset+2>bytes.length)break
   const length=view.getUint16(offset)
   if(length<2||offset+length>bytes.length)throw new Error('Invalid JPEG segment.')
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
    if(length<8)throw new Error('Invalid JPEG dimensions.')
    return{type:'image/jpeg',...checkImageDimensions(view.getUint16(offset+5),view.getUint16(offset+3))}
   }
   offset+=length
  }
 }
 throw new Error('Only valid PNG and JPEG files are supported. SVG and other formats are not accepted.')
}

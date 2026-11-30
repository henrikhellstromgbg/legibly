import { resolveTxt } from 'node:dns/promises'
import { timingSafeEqual } from 'node:crypto'
export async function verifyDomain(origin:string,token:string,resolver:typeof resolveTxt=resolveTxt):Promise<boolean> {
 const host=new URL(origin).hostname
 if(!/^[a-z\d.-]+$/i.test(host)||token.length<32) return false
 let timer:ReturnType<typeof setTimeout>|undefined
 try {
 const records=await Promise.race([resolver(`_legibly.${host}`),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('DNS verification timed out.')),3000)})])
 return records.some(parts=>{const value=Buffer.from(parts.join(''));const expected=Buffer.from(token);return value.length===expected.length&&timingSafeEqual(value,expected)})
 }catch{return false}finally{clearTimeout(timer)}
}

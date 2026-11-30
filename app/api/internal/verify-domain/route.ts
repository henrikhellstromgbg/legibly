import {timingSafeEqual} from 'node:crypto'
import {api,body,HttpError,json} from '@/lib/http'
import {verifyDomain} from '@/lib/verification'
import {validatePublicUrl} from '@/lib/network'
export const runtime='nodejs'
export async function POST(request:Request){return api(async()=>{
 const secret=process.env.WORKER_VERIFICATION_SECRET||'',candidate=(request.headers.get('authorization')||'').replace(/^Bearer /,'')
 if(secret.length<32||candidate.length!==secret.length||!timingSafeEqual(Buffer.from(secret),Buffer.from(candidate)))throw new HttpError(404,'Not found.')
 const input=await body(request)
 if(typeof input.origin!=='string'||typeof input.token!=='string'||input.token.length>100)throw new HttpError(400,'Invalid verification request.')
 const target=await validatePublicUrl(input.origin)
 return json({verified:await verifyDomain(target.url.origin,input.token)})
})}

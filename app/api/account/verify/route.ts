import { api,body,HttpError,json } from '@/lib/http'
import { getStore } from '@/lib/store'
import { assertSameOrigin } from '@/lib/auth'
export const runtime='nodejs'
export async function POST(request:Request){return api(async()=>{
 try{assertSameOrigin(request)}catch{throw new HttpError(403,'A same-origin request is required.')}
 const input=await body(request),store=getStore()
 await store.consumeBudget('email-token:deployment',60,60000)
 if(typeof input.token!=='string'||input.token.length>100||!await store.verifyEmail(input.token))throw new HttpError(400,'This verification link is invalid or expired. Request a new link.')
 return json({ok:true})
})}

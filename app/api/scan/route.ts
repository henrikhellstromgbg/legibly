import { getStore } from '@/lib/store'
import { api,body,HttpError,json } from '@/lib/http'
import { assertSameOrigin } from '@/lib/auth'
import { validatePublicUrl } from '@/lib/network'
export const runtime='nodejs'
export const maxDuration=10
export async function POST(request:Request){return api(async()=>{
 try{assertSameOrigin(request)}catch{throw new HttpError(403,'A same-origin request is required.')}
 const store=getStore()
 const client=process.env.LEGIBLY_TRUST_PROXY==='true'?request.headers.get('x-real-ip')||'shared':'shared'
 store.consumeBudget('public-request:deployment',60,60000)
 store.consumeBudget(`public-request:${client}`,10,60000)
 const input=await body(request)
 if(typeof input.url!=='string'||input.url.length>2048)throw new HttpError(400,'Enter a website URL.')
 if(input.viewport!==undefined&&!['desktop','mobile'].includes(String(input.viewport)))throw new HttpError(400,'Choose desktop or mobile.')
 const target=await validatePublicUrl(input.url)
 // Forwarding headers are untrusted by default. A trusted ingress must OVERWRITE x-real-ip.
 const queued=store.enqueuePublicScan(client,target.url.href,input.viewport==='mobile'?'mobile':'desktop')
 return json({jobId:queued.job.id,token:queued.token,status:'queued'},202)
})}
export async function GET(request:Request){return api(async()=>{
 const params=new URL(request.url).searchParams,id=params.get('id'),token=(request.headers.get('authorization')||'').replace(/^Bearer /,'')
 if(!id||!token||id.length>64||token.length>128)throw new HttpError(404,'Scan not found.')
 const job=getStore().getPublicJob(id,token)
 if(!job)throw new HttpError(404,'Scan not found or expired.')
 return json({status:job.status,...(job.report?{report:job.report}:{}),...(job.error?{error:job.error}:{})})
})}

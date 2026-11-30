import { api,HttpError,json,user,type IdContext } from '@/lib/http'
import { getStore } from '@/lib/store'
import { verifyDomain } from '@/lib/verification'
import { after } from 'next/server'
import { hostedWorkerEnabled, processHostedJob } from '@/lib/hosted-worker'
export const runtime='nodejs'
export const maxDuration=180
export async function POST(request:Request,context:IdContext){return api(async()=>{
 const account=await user(request),{id}=await context.params,store=getStore(),site=await store.getSite(account.id,id)
 if(!site?.verifiedAt)throw new HttpError(403,'Verify domain ownership first.')
 if(!await verifyDomain(site.origin,site.verificationToken))throw new HttpError(403,'The domain verification token is no longer present.')
 const job=await store.enqueueSiteScan(account.id,id)
 if(hostedWorkerEnabled())after(async()=>{await processHostedJob(store,{preferredJobId:job.id})})
 return json({jobId:job.id},202)
})}

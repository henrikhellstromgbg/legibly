import { api,HttpError,json,user,type IdContext } from '@/lib/http'
import { getStore } from '@/lib/store'
import { verifyDomain } from '@/lib/verification'
export const runtime='nodejs'
export async function POST(request:Request,context:IdContext){return api(async()=>{
 const account=await user(request),{id}=await context.params,store=getStore(),site=store.getSite(account.id,id)
 if(!site?.verifiedAt)throw new HttpError(403,'Verify domain ownership first.')
 if(!await verifyDomain(site.origin,site.verificationToken))throw new HttpError(403,'The domain verification token is no longer present.')
 return json({jobId:store.enqueueSiteScan(account.id,id).id},202)
})}

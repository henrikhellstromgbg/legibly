import { api,HttpError,json,user,type IdContext } from '@/lib/http'
import { getStore } from '@/lib/store'
import { verifyDomain } from '@/lib/verification'
export const runtime='nodejs'
export async function POST(request:Request,context:IdContext){return api(async()=>{
 const account=await user(request),{id}=await context.params,store=getStore(),site=await store.getSite(account.id,id)
 if(!site)throw new HttpError(404,'Website not found.')
 await store.consumeBudget(`verify:${account.id}`,10,3600000)
 if(!await verifyDomain(site.origin,site.verificationToken))throw new HttpError(422,'The DNS TXT token was not found. Check the record and try again after DNS propagation.')
 return json({site:await store.markSiteVerified(account.id,id)})
})}

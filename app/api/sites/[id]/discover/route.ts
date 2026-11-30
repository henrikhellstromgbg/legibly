import { api,HttpError,json,user,type IdContext } from '@/lib/http'
import { getStore,PLANS } from '@/lib/store'
import { discoverPages } from '@/lib/crawl'
export const runtime='nodejs'
export const maxDuration=30
export async function POST(request:Request,context:IdContext){return api(async()=>{
 const account=await user(request),{id}=await context.params,store=getStore(),site=await store.getSite(account.id,id)
 if(!site)throw new HttpError(404,'Website not found.')
 if(!site.verifiedAt)throw new HttpError(403,'Verify domain ownership before discovering pages.')
 if(!await import('@/lib/verification').then(m=>m.verifyDomain(site.origin,site.verificationToken)))throw new HttpError(403,'The domain verification token is no longer present.')
 await store.consumeBudget(`discover:${account.id}`,3,3600000)
 return json(await discoverPages(site.origin,{maxPages:PLANS[account.plan].pages}))
})}

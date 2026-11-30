import { api,body,HttpError,json,user,type IdContext } from '@/lib/http'
import { getStore } from '@/lib/store'
import type { ViewportName } from '@/lib/scan-types'
import { canonicalPageUrl } from '@/lib/crawl'
export const runtime='nodejs'
export async function PATCH(request:Request,context:IdContext) {return api(async()=>{
 const account=await user(request),{id}=await context.params,store=getStore(),input=await body(request)
 if(!await store.getSite(account.id,id))throw new HttpError(404,'Website not found.')
 if(input.selectedUrls!==undefined&&(!Array.isArray(input.selectedUrls)||input.selectedUrls.some(v=>typeof v!=='string')))throw new HttpError(400,'Choose website pages.')
 if(input.viewports!==undefined&&(!Array.isArray(input.viewports)||input.viewports.some(v=>!['desktop','mobile'].includes(String(v)))))throw new HttpError(400,'Choose desktop and/or mobile.')
 if(input.scheduleEnabled!==undefined&&typeof input.scheduleEnabled!=='boolean')throw new HttpError(400,'Choose a schedule setting.')
 if(input.notifications!==undefined&&typeof input.notifications!=='boolean')throw new HttpError(400,'Choose an email setting.')
 const site=await store.updateSite(account.id,id,{urls:(input.selectedUrls as string[]|undefined)?.map(v=>canonicalPageUrl(v)),viewports:input.viewports as ViewportName[]|undefined,monitoring:input.scheduleEnabled as boolean|undefined})
 if(typeof input.notifications==='boolean')await store.setEmailAlerts(account.id,input.notifications)
 return json({site:{...site,selectedUrls:site.urls,scheduleEnabled:site.monitoring,notifications:(await store.getAccount(account.id))?.emailAlerts}})
})}
export async function DELETE(request:Request,context:IdContext) {return api(async()=>{
 const account=await user(request),{id}=await context.params
 await getStore().deleteSite(account.id,id);return json({ok:true})
})}

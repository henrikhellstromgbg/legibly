import { api,body,HttpError,json,user,type IdContext } from '@/lib/http'
import { getStore } from '@/lib/store'
export const runtime='nodejs'
export async function POST(request:Request,context:IdContext){return api(async()=>{
 const account=await user(request),{id}=await context.params,input=await body(request),store=getStore()
 if(!await store.getReport(account.id,id))throw new HttpError(404,'Report not found.')
 if(input.action==='revoke'){await store.revokeShares(account.id,id);return json({ok:true})}
 if(input.action!=='create')throw new HttpError(400,'Choose create or revoke.')
 const share=await store.createShare(account.id,id)
 return json({url:new URL(`/share/${share.token}`,process.env.LEGIBLY_ORIGIN||new URL(request.url).origin).href,expiresAt:share.expiresAt})
})}

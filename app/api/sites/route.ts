import { api,body,HttpError,json,user } from '@/lib/http'
import { getStore } from '@/lib/store'
import { validatePublicUrl } from '@/lib/network'
export const runtime='nodejs'
export async function POST(request:Request) {return api(async()=>{
 const account=await user(request),input=await body(request)
 if(typeof input.url!=='string')throw new HttpError(400,'Enter a website URL.')
 const target=await validatePublicUrl(input.url)
 return json({site:await getStore().createSite(account.id,target.url.href) },201)
})}

import { api,HttpError,json,user } from '@/lib/http'
import { getStore } from '@/lib/store'
import {configuredSender,emailConfigured,requestEmailVerification} from '@/lib/notifications'
export const runtime='nodejs'
export async function POST(request:Request){return api(async()=>{
 const account=await user(request),store=getStore()
 if(!emailConfigured())throw new HttpError(503,'Email delivery is not configured in this preview. No email has been sent.')
 await store.consumeBudget(`email-verification:${account.id}`,3,3600000)
 await requestEmailVerification(store,account.id,process.env.LEGIBLY_ORIGIN!,configuredSender())
 return json({ok:true})
})}

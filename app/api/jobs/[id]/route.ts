import { api,HttpError,json,user,type IdContext } from '@/lib/http'
import { getStore } from '@/lib/store'
export const runtime='nodejs'
export async function GET(_request:Request,context:IdContext){return api(async()=>{
 const account=await user(),{id}=await context.params,job=await getStore().getJob(account.id,id)
 if(!job)throw new HttpError(404,'Scan not found.')
 return json({id:job.id,status:job.status,reportId:job.reportId,error:job.error})
})}

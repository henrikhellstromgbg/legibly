import { api,HttpError,json,user,type IdContext } from '@/lib/http'
import { getStore } from '@/lib/store'
export const runtime='nodejs'
export async function GET(_request:Request,context:IdContext){return api(async()=>{
 const account=await user(),{id}=await context.params,saved=await getStore().getReport(account.id,id)
 if(!saved)throw new HttpError(404,'Report not found.')
 return json({report:saved.report,changes:saved.comparison})
})}

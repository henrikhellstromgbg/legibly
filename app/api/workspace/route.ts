import { api,json,user } from '@/lib/http'
import { getStore } from '@/lib/store'
export const runtime='nodejs'
export async function GET() {return api(async()=>{
 const account=await user(),store=getStore()
 return json({account:{...account,trialEndsAt:account.trialUntil,usage:store.usageFor(account.id)},sites:store.listSites(account.id).map(s=>({...s,selectedUrls:s.urls,scheduleEnabled:s.monitoring,notifications:account.emailAlerts})),reports:store.listReports(account.id).map(r=>({id:r.id,siteId:r.siteId,createdAt:r.createdAt,summary:r.report.summary})),jobs:store.listJobs(account.id).map(j=>({id:j.id,siteId:j.siteId,status:j.status,reportId:j.reportId,error:j.error})),preview:true})
})}

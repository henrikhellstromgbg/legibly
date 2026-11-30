import { api,json,user } from '@/lib/http'
import { getStore } from '@/lib/store'
export const runtime='nodejs'
export async function GET() {return api(async()=>{
 const account=await user(),store=getStore()
 const [usage,sites,reports,jobs]=await Promise.all([store.usageFor(account.id),store.listSites(account.id),store.listReports(account.id),store.listJobs(account.id)])
 return json({account:{...account,trialEndsAt:account.trialUntil,usage},sites:sites.map(s=>({...s,selectedUrls:s.urls,scheduleEnabled:s.monitoring,notifications:account.emailAlerts})),reports:reports.map(r=>({id:r.id,siteId:r.siteId,createdAt:r.createdAt,summary:r.report.summary})),jobs:jobs.map(j=>({id:j.id,siteId:j.siteId,status:j.status,reportId:j.reportId,error:j.error})),preview:true})
})}

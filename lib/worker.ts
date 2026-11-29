import type { Store } from './store.ts'
import type { ScanReport } from './scan-types.ts'
import { verifyDomain } from './verification.ts'
import { runSelectedPages } from './batch.ts'
import { scanAccessibility } from './scanner.ts'
import { createReport } from './report.ts'
export async function processNextJob(store:Store,options:{workerId?:string;run?:typeof runSelectedPages;verify?:typeof verifyDomain}={}):Promise<boolean>{
 const job=store.claimJob(options.workerId||`worker-${process.pid}`)
 if(!job?.leaseToken)return false
 const lease=job.leaseToken
 let leaseValid=true
 const heartbeat=setInterval(()=>{try{leaseValid=store.renewLease(job.id,lease)}catch{leaseValid=false}},20000)
 try{
  if(job.accountId&&job.siteId){
   const site=store.getSite(job.accountId,job.siteId)
   if(!site||!await(options.verify||verifyDomain)(site.origin,site.verificationToken))throw new Error('Domain ownership must be verified again before monitoring.')
  }
  const run=options.run||(job.accountId ? runSelectedPages : async(urls,viewports)=>createReport([await scanAccessibility(urls[0],{viewport:viewports[0]})],urls,viewports))
  const report:ScanReport=await run(job.urls,job.viewports,{maxPages:100,scan:async(url,scanOptions)=>{
   if(!leaseValid)throw new Error('Worker lease was lost.')
   return scanAccessibility(url,scanOptions)
  }})
  if(!leaseValid)throw new Error('Worker lease was lost.')
  store.completeJob(job.id,lease,report)
  console.log(JSON.stringify({event:'scan-complete',units:report.pages.length,completed:report.summary.completed,failed:report.summary.failed,wallMs:report.pages.reduce((sum,page)=>sum+page.durationMs,0),bytes:report.pages.reduce((sum,page)=>sum+page.metrics.bytes,0),requests:report.pages.reduce((sum,page)=>sum+page.metrics.requests,0),workerMaxRssKiB:process.resourceUsage().maxRSS}))
 }catch(error){store.failJob(job.id,lease,error instanceof Error?error.message:'Scan failed.')}finally{clearInterval(heartbeat)}
 return true
}

import { getStore } from '../lib/store.ts'
import { processNextJob } from '../lib/worker.ts'
if(process.env.NODE_ENV==='production'&&(!process.env.SCAN_EGRESS_PROXY_URL||process.env.LEGIBLY_WORKER_ISOLATED!=='true'))throw new Error('Production workers require isolated networking and a pinned egress gateway.')
const store=getStore()
let stopping=false
process.on('SIGTERM',()=>{stopping=true});process.on('SIGINT',()=>{stopping=true})
console.log('Legibly worker started; durable queue, no arbitrary interaction recipes.')
while(!stopping){
 await store.pruneExpired()
 await store.scheduleDueScans()
 const worked=await processNextJob(store,{verify:process.env.WORKER_VERIFICATION_URL?async(origin,token)=>{const response=await fetch(process.env.WORKER_VERIFICATION_URL!,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${process.env.WORKER_VERIFICATION_SECRET||''}`},body:JSON.stringify({origin,token}),signal:AbortSignal.timeout(5000)});return response.ok&&(await response.json()).verified===true}:undefined})
 if(!worked)await new Promise(resolve=>setTimeout(resolve,1000))
 if(process.argv.includes('--once'))break
}
await store.close()

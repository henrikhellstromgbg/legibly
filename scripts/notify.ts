import {getStore} from '../lib/store.ts'
import {configuredSender,deliverNextSummary,emailConfigured} from '../lib/notifications.ts'
if(process.argv.includes('--dry-run')){console.log('Dry run: no email sent. Summaries remain in the private durable outbox.')}else{
 if(!emailConfigured())throw new Error('Email delivery is not configured; no email sent.')
 const store=getStore(),send=configuredSender();let stopping=false
 process.on('SIGTERM',()=>{stopping=true});process.on('SIGINT',()=>{stopping=true})
 while(!stopping){const sent=await deliverNextSummary(store,send);if(process.argv.includes('--once'))break;if(!sent)await new Promise(resolve=>setTimeout(resolve,1000))}
 await store.close()
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {Store} from './store.ts'
import {emailConfigured,requestEmailVerification,deliverNextSummary} from './notifications.ts'
import {createReport} from './report.ts'
import type {PageScan} from './scan-types.ts'
const page:PageScan={schemaVersion:1,url:'https://example.com/',finalUrl:'https://example.com/',scannedAt:'2026-11-29T00:00:00Z',status:'completed',viewport:{name:'desktop',width:1280,height:800},state:'initial page state',engine:{name:'axe-core',version:'4.11.2',tags:['wcag2a']},violations:[],incomplete:[],passes:[],failedRuleCount:0,affectedElementCount:0,notTested:['Other states'],durationMs:1,metrics:{requests:1,bytes:1}}
test('email remains disabled by default and verification is explicit, token-limited and independent from summary opt-in',async()=>{
 assert.equal(emailConfigured({}),false)
 const store=new Store(':memory:')
 try{
 const account=store.createAccount('owner@example.com','test')
 let link=''
 await requestEmailVerification(store,account.id,'https://legibly.se',async message=>{assert.equal(message.to,account.email);link=message.text.match(/https:\/\/[^\s]+/)![0];assert.match(message.idempotencyKey,/^verify:/)})
 assert.equal(store.getAccount(account.id)?.emailVerified,false)
 const raw=new URL(link).searchParams.get('token')!
 assert.equal(store.verifyEmail(raw)?.emailVerified,true)
 assert.equal(store.verifyEmail(raw),null)
 assert.equal(store.getAccount(account.id)?.emailAlerts,false)
 }finally{store.close()}
})
test('meaningful summaries use stable provider idempotency and delivery ack; no repeated send',async()=>{
 const store=new Store(':memory:')
 try{
 const account=store.createAccount('owner@example.com','test'),site=store.createSite(account.id,page.url)
 store.markSiteVerified(account.id,site.id);store.verifyEmail(store.createEmailVerification(account.id).token);store.setEmailAlerts(account.id,true)
 store.updateSite(account.id,site.id,{viewports:['desktop']})
 for(let i=0;i<2;i++){
  store.enqueueSiteScan(account.id,site.id)
  const job=store.claimJob('test')!
  const changed=i?{...page,violations:[{id:'label',title:'Label',description:'Label missing',impact:'serious' as const,helpUrl:'https://example.com',tags:['wcag2a'],count:1,nodes:[],guidance:{en:'Add label',sv:'Lägg till etikett'}}],failedRuleCount:1,affectedElementCount:1}:page
  store.completeJob(job.id,job.leaseToken!,createReport([changed]))
 }
 let sent=0
 const sender=async(message:{text:string;idempotencyKey:string})=>{sent++;assert.match(message.text,/label: new/);assert.match(message.idempotencyKey,/^report:/)}
 assert.equal(await deliverNextSummary(store,sender),true)
 assert.equal(await deliverNextSummary(store,sender),false)
 assert.equal(sent,1)
 }finally{store.close()}
})

test('email verification awaits an asynchronous repository and never sends an unresolved account', async () => {
 const store=new Store(':memory:')
 const repository=new Proxy(store,{get(target,property){const value=Reflect.get(target,property,target);return typeof value==='function'?(...args:unknown[])=>Promise.resolve().then(()=>Reflect.apply(value,target,args)):value}}) as unknown as import('./repository.ts').Repository
 try{
  const account=await repository.createAccount('async-owner@example.com','test')
  let link=''
  await requestEmailVerification(repository,account.id,'https://legibly.se',async message=>{assert.equal(message.to,account.email);link=message.text.match(/https:\/\/[^\s]+/)![0]})
  assert.equal((await repository.verifyEmail(new URL(link).searchParams.get('token')!))?.emailVerified,true)
  assert.equal(await deliverNextSummary(repository,async()=>assert.fail('Empty asynchronous outbox must not send')),false)
 }finally{store.close()}
})

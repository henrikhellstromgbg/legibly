import test from 'node:test'
import assert from 'node:assert/strict'
import {Store} from './store.ts'
import {processNextJob} from './worker.ts'
import {createReport} from './report.ts'
import type {PageScan} from './scan-types.ts'
const page:PageScan={schemaVersion:1,url:'https://example.com/',finalUrl:'https://example.com/',scannedAt:new Date().toISOString(),status:'completed',viewport:{name:'desktop',width:1280,height:800},state:'initial page state',engine:{name:'axe-core',version:'4.11.2',tags:['wcag2a']},violations:[],incomplete:[],passes:[],failedRuleCount:0,affectedElementCount:0,notTested:['Other states'],durationMs:12,metrics:{requests:1,bytes:100}}
test('public job is processed, persisted and readable only by its capability',async()=>{
 const store=new Store(':memory:')
 try{
 const queued=store.enqueuePublicScan('test','https://example.com/')
 assert.equal(await processNextJob(store,{run:async(urls,views)=>{assert.deepEqual(urls,[page.url]);assert.deepEqual(views,['desktop']);return createReport([page])}}),true)
 assert.equal(store.getPublicJob(queued.job.id,'wrong'),null)
 assert.equal(store.getPublicJob(queued.job.id,queued.token)?.report?.summary.completed,1)
 assert.equal(await processNextJob(store),false)
 }finally{store.close()}
})
test('worker verifies domain on each private run and retries transient failure without reporting success',async()=>{
 const store=new Store(':memory:')
 try{
 const account=store.createAccount('test@example.com','not-used'),site=store.createSite(account.id,'https://example.com/')
 store.markSiteVerified(account.id,site.id)
 const queued=store.enqueueSiteScan(account.id,site.id)
 let ran=false
 await processNextJob(store,{verify:async()=>false,run:async()=>{ran=true;return createReport([page])}})
 assert.equal(ran,false);assert.equal(store.getJob(account.id,queued.id)?.status,'queued');assert.equal(store.listReports(account.id).length,0)
 }finally{store.close()}
})

test('worker awaits asynchronous queue claims and report persistence', async () => {
  const store = new Store(':memory:')
  const repository = new Proxy(store, {
    get(target, property) {
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? (...args: unknown[]) => Promise.resolve().then(() => Reflect.apply(value, target, args)) : value
    },
  }) as unknown as import('./repository.ts').Repository
  try {
    const queued = await repository.enqueuePublicScan('async-test', page.url)
    assert.equal(await processNextJob(repository, { run: async () => createReport([page]) }), true)
    assert.equal((await repository.getPublicJob(queued.job.id, queued.token))?.report?.summary.completed, 1)
    assert.equal(await processNextJob(repository), false)
  } finally { store.close() }
})

test('lost asynchronous heartbeat fences completion and queues no further browser work', async context => {
  const store = new Store(':memory:')
  const realSetInterval = globalThis.setInterval
  let heartbeat: (() => void) | undefined
  context.mock.method(globalThis, 'setInterval', (callback: () => void) => {
    heartbeat = callback
    return realSetInterval(() => {}, 60000)
  })
  const repository = new Proxy(store, {
    get(target, property) {
      if (property === 'renewLease') return async () => false
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? (...args: unknown[]) => Promise.resolve().then(() => Reflect.apply(value, target, args)) : value
    },
  }) as unknown as import('./repository.ts').Repository
  try {
    const queued = await repository.enqueuePublicScan('lease-test', page.url)
    let runs = 0
    await processNextJob(repository, { run: async () => { runs++; assert.ok(heartbeat); heartbeat(); return createReport([page]) } })
    assert.equal(runs, 1)
    const result = await repository.getPublicJob(queued.job.id, queued.token)
    assert.equal(result?.status, 'queued')
    assert.match(result?.error || '', /lease was lost/)
    assert.equal(result?.report, undefined)
  } finally { store.close() }
})

import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Worker } from 'node:worker_threads'
import { normalizeLighthouse, runBoundedLighthouseWorker, unavailableLighthouse } from './lighthouse.ts'

const input = { lighthouseVersion: '13.6.0', fetchTime: '2026-12-01T10:00:00Z', finalDisplayedUrl: 'https://example.com/final', categories: { performance: { score: 0.81 }, accessibility: { score: null }, seo: { score: 0 } }, audits: { 'first-contentful-paint': { numericValue: 123.4 }, 'largest-contentful-paint': { numericValue: null }, 'total-blocking-time': { numericValue: 0 }, 'cumulative-layout-shift': { numericValue: 0.03 }, error: { title: 'Unknown', score: null, scoreDisplayMode: 'error' }, issue: { title: 'Fix title', description: 'Captured explanation', score: 0, displayValue: '1 finding' } }, runWarnings: ['Lab warning'] }
test('normalizes independent category scores and lab metrics without inventing unknown values', () => {
  const result = normalizeLighthouse(input, 'https://example.com/', 'desktop')
  assert.equal(result.status, 'completed'); assert.equal(result.finalUrl, 'https://example.com/final')
  assert.deepEqual(result.categories.map(item => item.score), [81, null, null, 0])
  assert.deepEqual(result.metrics.map(item => item.value), [123.4, null, null, 0, 0.03])
  assert.equal(result.environment, 'isolated-gateway-lab'); assert.equal(result.throttlingMethod, 'provided')
  assert.deepEqual(result.warnings, ['Lab warning', 'error: This audit could not be completed.']); assert.deepEqual(result.diagnostics.map(item => item.id), ['issue'])
})
test('runtime errors and missing output remain unavailable, even when partial categories contain scores', () => {
  for (const raw of [null, {}, { ...input, runtimeError: { code: 'NO_FCP', message: 'No paint' } }]) {
    const result = normalizeLighthouse(raw, 'https://example.com/', 'mobile')
    assert.equal(result.status, 'unavailable'); assert.ok(result.categories.every(item => item.score === null)); assert.ok(result.metrics.every(item => item.value === null))
  }
})
test('bounds untrusted diagnostics and warnings; invalid metric/category values remain null', () => {
  const audits = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`item-${i}`, { title: 't'.repeat(500), description: 'd'.repeat(2000), score: 0 }]))
  const result = normalizeLighthouse({ ...input, categories: { performance: { score: 1.1 } }, audits, runWarnings: Array(50).fill('w'.repeat(2000)) }, 'https://example.com/', 'desktop')
  assert.equal(result.diagnostics.length, 12); assert.equal(result.warnings.length, 20)
  assert.ok(result.diagnostics.every(item => item.title.length === 250 && item.description.length === 1000)); assert.ok(result.warnings.every(item => item.length === 1000))
  assert.ok(result.categories.every(item => item.score === null)); assert.ok(result.metrics.every(item => item.value === null))
})
const workerInput = { browserWSEndpoint: 'ws://unused.invalid/', targetId: 'target', url: 'https://example.com/', viewport: 'desktop' as const }
test('hard timeout terminates non-cooperative audit JavaScript rather than leaving background work', async () => {
  let worker: Worker | undefined
  const startedAt = Date.now()
  const outcome = await runBoundedLighthouseWorker(workerInput, { timeoutMs: 100, createWorker: () => {
    worker = new Worker('while(true){}', { eval: true }); return worker
  } })
  assert.equal(outcome.result.status, 'unavailable'); assert.ok(outcome.result.categories.every(category => category.score === null))
  assert.ok(Date.now() - startedAt < 1000); assert.equal(worker?.threadId, -1)
})
test('external cancellation terminates the worker, while engine startup failure remains explicit', async () => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 50)
  try {
    const outcome = await runBoundedLighthouseWorker(workerInput, { signal: controller.signal, createWorker: () => new Worker('setInterval(()=>{},1000)', { eval: true }) })
    assert.equal(outcome.result.status, 'unavailable'); assert.match(outcome.result.error!, /limit/)
  } finally { clearTimeout(timer) }
  const outcome = await runBoundedLighthouseWorker(workerInput, { createWorker: () => { throw new Error('module missing') } })
  assert.equal(outcome.started, false); assert.equal(outcome.result.version, null)
  assert.equal(unavailableLighthouse('https://example.com/', 'mobile', 'x'.repeat(1000)).error?.length, 500)
})


test('file workers do not inherit incompatible parent input-type flags', () => {
  const directory = mkdtempSync(join(tmpdir(), 'legibly-lh-worker-argv-'))
  try {
    mkdirSync(join(directory, 'scripts'))
    writeFileSync(join(directory, 'scripts/lighthouse-worker.mjs'), "import {parentPort} from 'node:worker_threads'; parentPort.postMessage({status:'completed',categories:[],metrics:[],warnings:[]})")
    const source = new URL('./lighthouse.ts', import.meta.url).href
    const script = `import {runBoundedLighthouseWorker} from ${JSON.stringify(source)}; const result=await runBoundedLighthouseWorker({browserWSEndpoint:'ws://127.0.0.1:1',targetId:'fixture',url:'https://example.com/',viewport:'desktop'},{timeoutMs:2000}); if(result.result.status!=='completed')process.exitCode=1;`
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: directory, timeout: 5000, encoding: 'utf8' })
    assert.equal(result.status, 0, 'trusted file worker must start under module-string CLI parents')
  } finally { rmSync(directory, { recursive: true, force: true }) }
})

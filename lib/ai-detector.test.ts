import assert from 'node:assert/strict'
import test from 'node:test'
import { DetectorError, DETECTOR_ENDPOINT, DETECTOR_LIMITS, detectAiText, detectorConfig, normaliseDetectorResult, reserveDetectorUsage, validateDetectorInput, type DetectorConfig, type DetectorInput } from './ai-detector.ts'

const config: DetectorConfig = { apiKey: 'private-test-key', modelVersion: '2026-10-07-base', dailyRequests: 10, dailyWordBudget: 50000 }
const text = 'Example '.repeat(100).trim()
const input: DetectorInput = { text, language: 'en', consent: true }
const provider = { documents: [{ predicted_class: 'mixed', class_probabilities: { human: 0.2, ai: 0.1, mixed: 0.7 }, text, result_message: 'An untrusted provider message' }], version: config.modelVersion }
const usage = validateDetectorInput(input).usage
const enabled = { AI_DETECTOR_ENABLED: 'true', AI_DETECTOR_TERMS_CONFIRMED: 'true', AI_DETECTOR_EVALUATION_CONFIRMED: 'true', GPTZERO_API_KEY: config.apiKey, GPTZERO_MODEL_VERSION: config.modelVersion, AI_DETECTOR_MAX_DAILY_REQUESTS: '10', AI_DETECTOR_MAX_DAILY_WORDS: '50000' }

test('detector defaults off and requires all terms/evaluation/credentials/budget gates', () => {
  assert.throws(() => detectorConfig({}), DetectorError)
  assert.deepEqual(detectorConfig(enabled), config)
  for (const key of Object.keys(enabled)) {
    assert.throws(() => detectorConfig({ ...enabled, [key]: undefined }), key)
  }
  for (const value of ['0', '-1', '101', '2.5', 'Infinity']) assert.throws(() => detectorConfig({ ...enabled, AI_DETECTOR_MAX_DAILY_REQUESTS: value }))
  assert.throws(() => detectorConfig({ ...enabled, AI_DETECTOR_MAX_DAILY_WORDS: '4999' }))
})

test('each request needs explicit consent, evaluated language and bounded text', () => {
  assert.equal(validateDetectorInput(input).usage.words, 100)
  for (const consent of [false, 'true', null, undefined]) assert.throws(() => validateDetectorInput({ ...input, consent }), DetectorError)
  for (const language of ['sv', 'de', '', null]) assert.throws(() => validateDetectorInput({ ...input, language }), /English only/)
  for (const value of ['', 'hello', 'word '.repeat(1001), 'x'.repeat(5001)]) assert.throws(() => validateDetectorInput({ ...input, text: value }), DetectorError)
})

test('durable allowance is reserved before transport and quota rejection sends nothing', async () => {
  const keys: string[] = []
  const store = { consumeBudget(key: string, limit: number) { keys.push(key); assert.ok(limit > 0); return { remaining: limit - 1, resetsAt: '2026-11-30T00:00:00Z' } } }
  await reserveDetectorUsage(store, 'account-1', config)
  assert.deepEqual(keys, ['ai:gptzero:deployment:attempts', 'ai:gptzero:deployment:reserved-5000-words', 'ai:gptzero:account:account-1:attempts'])
  let calls = 0
  await assert.rejects(detectAiText(input, config, { reserve: () => reserveDetectorUsage({ consumeBudget() { throw new Error('Budget exhausted') } }, 'account-1', config), transport: async () => { calls++; return Response.json(provider) } }), error => error instanceof DetectorError && error.status === 429)
  assert.equal(calls, 0)
})

test('provider request contains only consented text/model and server key; result strips raw text and provider prose', async () => {
  let reserved = false
  const result = await detectAiText(input, config, {
    reserve: value => { reserved = true; assert.equal(value.reservedWordBudget, 5000) },
    transport: async (url, request) => {
      assert.equal(reserved, true)
      assert.equal(url, DETECTOR_ENDPOINT)
      assert.equal(request.method, 'POST')
      assert.equal(request.redirect, 'error')
      assert.equal(new Headers(request.headers).get('x-api-key'), config.apiKey)
      assert.deepEqual(JSON.parse(String(request.body)), { document: text, modelVersion: config.modelVersion })
      return Response.json(provider)
    }, now: Date.parse('2026-11-29T10:00:00Z'),
  })
  assert.equal(result.kind, 'provider-estimate')
  assert.equal(result.predictedClass, 'mixed')
  assert.deepEqual(result.classScores, provider.documents[0].class_probabilities)
  assert.equal(result.assessedAt, '2026-11-29T10:00:00.000Z')
  assert.ok(result.limitations.some(value => value.includes('not percentages')))
  assert.ok(!JSON.stringify(result).includes(text))
  assert.ok(!JSON.stringify(result).includes(config.apiKey))
  assert.ok(!JSON.stringify(result).includes('untrusted provider message'))
})

test('classification/score/model changes fail closed without making an authorship assertion', () => {
  for (const value of [null, {}, { ...provider, documents: [] }, { ...provider, documents: [provider.documents[0], provider.documents[0]] }, { ...provider, version: 'new-model' },
    { ...provider, documents: [{ ...provider.documents[0], predicted_class: 'proven-ai' }] },
    { ...provider, documents: [{ ...provider.documents[0], class_probabilities: { human: 1, ai: 1, mixed: 1 } }] },
    { ...provider, documents: [{ ...provider.documents[0], class_probabilities: { human: '0.2', ai: 0.1, mixed: 0.7 } }] },
  ]) assert.throws(() => normaliseDetectorResult(value, config, usage), DetectorError)
})

test('paid POST is never automatically retried on rate limits, provider errors or network uncertainty', async () => {
  for (const status of [401, 429, 500, 503]) {
    let calls = 0
    await assert.rejects(detectAiText(input, config, { reserve() {}, transport: async () => { calls++; return new Response('private provider diagnostic', { status }) } }), error => error instanceof DetectorError && error.status === (status === 429 ? 429 : 502) && !error.message.includes('private provider diagnostic'))
    assert.equal(calls, 1)
  }
  await assert.rejects(detectAiText(input, config, { reserve() {}, transport: async () => { throw new Error('private-test-key pasted text') } }), error => error instanceof DetectorError && !error.message.includes('private-test-key'))
})

test('request deadline is bounded and cancellation yields a useful non-retried uncertainty response', async () => {
  let calls = 0
  const keepAlive = setTimeout(() => {}, 1000)
  try {
    await assert.rejects(detectAiText(input, config, {
      reserve() {}, timeoutMs: 10,
      transport: async (_url, request) => {
        calls++
        return new Promise<Response>((_, reject) => request.signal!.addEventListener('abort', () => reject(request.signal!.reason), { once: true }))
      },
    }), error => error instanceof DetectorError && error.status === 504)
    assert.equal(calls, 1)
  } finally { clearTimeout(keepAlive) }
})

test('oversized declared and streaming provider responses stop at byte budget', async () => {
  await assert.rejects(detectAiText(input, config, { reserve() {}, transport: async () => new Response('{}', { headers: { 'Content-Length': String(DETECTOR_LIMITS.responseBytes + 1) } }) }), /response exceeded/)
  let cancelled = false, pulls = 0
  await assert.rejects(detectAiText(input, config, { reserve() {}, transport: async () => new Response(new ReadableStream({ pull(controller) { pulls++; controller.enqueue(new Uint8Array(100000)) }, cancel() { cancelled = true } })) }), /response exceeded/)
  assert.equal(cancelled, true)
  assert.ok(pulls < 6)
})

test('asynchronous quota reservation finishes before a provider request, including rejection', async () => {
 const order:string[]=[]
 await detectAiText(input,config,{reserve:async()=>{await reserveDetectorUsage({async consumeBudget(key){await Promise.resolve();order.push(key);return{remaining:1,resetsAt:'2026-11-30T00:00:00Z'}}},'async-account',config)},transport:async()=>{assert.equal(order.length,3);order.push('transport');return Response.json(provider)}})
 assert.equal(order.at(-1),'transport')
 let called=false
 await assert.rejects(detectAiText(input,config,{reserve:()=>reserveDetectorUsage({async consumeBudget(){await Promise.resolve();throw new Error('exhausted')}},'async-account',config),transport:async()=>{called=true;return Response.json(provider)}}),error=>error instanceof DetectorError&&error.status===429)
 assert.equal(called,false)
})

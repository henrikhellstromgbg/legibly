import assert from 'node:assert/strict'
import test from 'node:test'
import { CATEGORIES, TOOLS } from './tool-registry.ts'
import {
  canonicalInterfaceLocale, googleInterfaceTarget, interfaceTranslationConfig, InterfaceTranslationError,
  INTERFACE_CATALOGUE_VERSION, INTERFACE_TRANSLATION_ENDPOINT, INTERFACE_TRANSLATION_LIMITS,
  localInterfaceMessages, PUBLIC_UI_CATALOGUE, reserveInterfaceTranslationUsage, translatePublicInterface,
  validateInterfaceTranslationInput, type InterfaceTranslationConfig,
} from './interface-translation.ts'

const config: InterfaceTranslationConfig = { apiKey: 'server-only-test-credential', allowedTargetLocales: ['fr', 'ar', 'zh-Hant'], maxDailyRequests: 5, maxDailyCharacters: 10000 }
const input = { targetLocale: 'fr', messageIds: ['nav.tools', 'scanner.pageCount'] }
const reply = (messages: unknown[] = [{ translatedText: 'Tous les outils', model: 'nmt' }, { translatedText: '{count} pages testées', model: 'nmt' }]) => Response.json({ data: { translations: messages } })
const env = {
  LEGIBLY_INTERFACE_TRANSLATION_ENABLED: 'true', LEGIBLY_INTERFACE_TRANSLATION_TERMS_CONFIRMED: 'true', LEGIBLY_INTERFACE_TRANSLATION_ATTRIBUTION_READY: 'true',
  GOOGLE_CLOUD_TRANSLATION_API_KEY: 'private-test-key', LEGIBLY_INTERFACE_TRANSLATION_TARGETS: 'fr,ar,zh-Hant',
  LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_REQUESTS: '5', LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_CHARACTERS: '10000',
}

test('fixed public catalogue covers all32 registry tool names/descriptions and categories in both originals', () => {
  assert.equal(TOOLS.length, 32)
  for (const tool of TOOLS) for (const locale of ['sv', 'en'] as const) {
    assert.equal(PUBLIC_UI_CATALOGUE[`tool.${tool.slug}.title`][locale], tool.title[locale])
    assert.equal(PUBLIC_UI_CATALOGUE[`tool.${tool.slug}.description`][locale], tool.description[locale])
  }
  for (const [id, category] of Object.entries(CATEGORIES)) assert.deepEqual(PUBLIC_UI_CATALOGUE[`category.${id}`], category)
  assert.match(INTERFACE_CATALOGUE_VERSION, /^[a-f\d]{64}$/)
  assert.equal(Object.isFrozen(PUBLIC_UI_CATALOGUE['nav.tools']), true)
  assert.ok(validateInterfaceTranslationInput({ targetLocale: 'fr', messageIds: Object.keys(PUBLIC_UI_CATALOGUE) }).usage.sourceCharacters < INTERFACE_TRANSLATION_LIMITS.maxSourceCharacters)
})

test('requested and effective locale distinguish real originals from explicit English fallback', () => {
  assert.equal(canonicalInterfaceLocale('zh-hant'), 'zh-Hant')
  const swedish = localInterfaceMessages('sv-SE')
  assert.equal(swedish.requestedLocale, 'sv-SE'); assert.equal(swedish.effectiveLocale, 'sv'); assert.equal(swedish.fallback, false)
  assert.equal(swedish.messages['nav.tools'], 'Alla verktyg')
  const fallback = localInterfaceMessages('ar')
  assert.equal(fallback.requestedLocale, 'ar'); assert.equal(fallback.effectiveLocale, 'en'); assert.equal(fallback.fallback, true)
  assert.equal(fallback.coverage, 'partial'); assert.equal(fallback.kind, 'local-public-ui')
  assert.match(fallback.explanation, /English original/)
})

test('finite documented NMT targets do not pretend to cover unknown languages or unsupported variants', () => {
  assert.deepEqual(googleInterfaceTarget('zh-hant'), { requestedLocale: 'zh-Hant', effectiveLocale: 'zh-Hant', providerTarget: 'zh-TW' })
  assert.equal(googleInterfaceTarget('is').providerTarget, 'is')
  assert.equal(googleInterfaceTarget('sw').providerTarget, 'sw')
  for (const target of ['tlh', 'se', 'fr-BE']) assert.throws(() => googleInterfaceTarget(target), InterfaceTranslationError)
  for (const invalid of ['en_US', ' https://example.com', '', '<html>', 'fr\n']) assert.throws(() => canonicalInterfaceLocale(invalid), InterfaceTranslationError)
})

test('disabled/terms/attribution/credentials/target/budget gates fail closed without echoing values', () => {
  assert.throws(() => interfaceTranslationConfig({}), error => error instanceof InterfaceTranslationError && error.status === 503)
  assert.equal(interfaceTranslationConfig(env).apiKey, env.GOOGLE_CLOUD_TRANSLATION_API_KEY)
  for (const key of ['LEGIBLY_INTERFACE_TRANSLATION_ENABLED', 'LEGIBLY_INTERFACE_TRANSLATION_TERMS_CONFIRMED', 'LEGIBLY_INTERFACE_TRANSLATION_ATTRIBUTION_READY', 'GOOGLE_CLOUD_TRANSLATION_API_KEY', 'LEGIBLY_INTERFACE_TRANSLATION_TARGETS', 'LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_REQUESTS', 'LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_CHARACTERS']) {
    assert.throws(() => interfaceTranslationConfig({ ...env, [key]: '' }), error => error instanceof InterfaceTranslationError && !error.message.includes('private-test-key'))
  }
  for (const patch of [{ LEGIBLY_INTERFACE_TRANSLATION_TARGETS: 'tlh' }, { LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_REQUESTS: '0' }, { LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_CHARACTERS: '1000001' }]) assert.throws(() => interfaceTranslationConfig({ ...env, ...patch }), InterfaceTranslationError)
})

test('unknown IDs, prototype names, arbitrary private input and duplicate batches are rejected before reserve/fetch', async () => {
  for (const value of [null, {}, { ...input, text: 'PRIVATE' }, { ...input, url: 'https://private.example/path?token=SECRET' }, { ...input, html: '<input value="PRIVATE">' }, { ...input, messageIds: ['__proto__'] }, { ...input, messageIds: ['constructor'] }, { ...input, messageIds: ['nav.tools', 'nav.tools'] }, { ...input, messageIds: [] }, { ...input, messageIds: Array(129).fill('nav.tools') }]) {
    await assert.rejects(translatePublicInterface(value, config, { reserve: () => assert.fail('must not reserve'), transport: async () => assert.fail('must not fetch') }), InterfaceTranslationError)
  }
})

test('only catalogue text reaches a fixed plain-text NMT endpoint after usage reservation; attribution and partial coverage remain explicit', async () => {
  const events: string[] = []
  const result = await translatePublicInterface(input, config, {
    reserve: usage => { events.push('reserve'); assert.equal(usage.messages, 2); assert.equal(usage.sourceCharacters, 29); assert.equal(usage.catalogueVersion, INTERFACE_CATALOGUE_VERSION) },
    transport: async (url, init) => {
      events.push('fetch'); assert.equal(url, INTERFACE_TRANSLATION_ENDPOINT); assert.equal(url.includes(config.apiKey), false)
      assert.equal(init.method, 'POST'); assert.equal(init.redirect, 'error'); assert.equal(init.cache, 'no-store')
      assert.equal(new Headers(init.headers).get('x-goog-api-key'), config.apiKey)
      assert.deepEqual(JSON.parse(String(init.body)), { q: ['All tools', '{count} pages tested'], source: 'en', target: 'fr', format: 'text', model: 'nmt' })
      return reply()
    },
  })
  assert.deepEqual(events, ['reserve', 'fetch'])
  assert.equal(result.requestedLocale, 'fr'); assert.equal(result.effectiveLocale, 'fr'); assert.equal(result.coverage, 'partial')
  assert.equal(result.messages['scanner.pageCount'], '{count} pages testées')
  assert.match(result.attribution.label, /Google Translate/)
  assert.equal(JSON.stringify(result).includes(config.apiKey), false)
})

test('local originals and disallowed targets do not consume paid translation allowance', async () => {
  for (const targetLocale of ['en', 'sv', 'de']) await assert.rejects(translatePublicInterface({ ...input, targetLocale }, { ...config, allowedTargetLocales: ['en', 'sv', 'fr'] }, { reserve: () => assert.fail(), transport: async () => assert.fail() }), error => error instanceof InterfaceTranslationError && error.status === 422)
})

test('durable global request and actual source-character budgets reserve before transmission and exhaustion prevents fetch', async () => {
  const calls: unknown[][] = []
  const usage = validateInterfaceTranslationInput(input).usage
  await reserveInterfaceTranslationUsage({ consumeBudget: (...args) => { calls.push(args) } }, config, usage, 100000)
  assert.equal(calls.length, 2); assert.equal(calls[0][1], 5); assert.equal(calls[1][1], 10000); assert.equal(calls[1][4], usage.sourceCharacters)
  await assert.rejects(translatePublicInterface(input, config, { reserve: value => reserveInterfaceTranslationUsage({ consumeBudget: () => { throw Error('quota') } }, config, value), transport: async () => assert.fail('must not fetch') }), error => error instanceof InterfaceTranslationError && error.status === 429)
})

test('malformed counts/models, empty text, HTML and changed placeholders never become interface messages', async () => {
  const cases: unknown[][] = [[], [{ translatedText: 'Un seul message', model: 'nmt' }], [{ translatedText: 'Tous', model: 'translation-llm' }, { translatedText: '{count} pages', model: 'nmt' }], [{ translatedText: '', model: 'nmt' }, { translatedText: '{count} pages', model: 'nmt' }], [{ translatedText: '&lt;script&gt;alert(1)&lt;/script&gt;', model: 'nmt' }, { translatedText: '{count} pages', model: 'nmt' }], [{ translatedText: 'Tous', model: 'nmt' }, { translatedText: '{nombre} pages', model: 'nmt' }]]
  for (const messages of cases) await assert.rejects(translatePublicInterface(input, config, { reserve: () => {}, transport: async () => reply(messages) }), error => error instanceof InterfaceTranslationError && error.status === 502)
  const entities = await translatePublicInterface({ targetLocale: 'fr', messageIds: ['nav.tools'] }, config, { reserve: () => {}, transport: async () => reply([{ translatedText: 'L&#39;outil &amp; aide', model: 'nmt' }]) })
  assert.equal(entities.messages['nav.tools'], "L'outil & aide")
})

test('response size and stream bounds are enforced without trusting Content-Length', async () => {
  for (const response of [new Response('x', { headers: { 'content-length': String(INTERFACE_TRANSLATION_LIMITS.responseBytes + 1) } }), new Response('x'.repeat(INTERFACE_TRANSLATION_LIMITS.responseBytes + 1)), new Response('not json'), reply([{ translatedText: 'x'.repeat(INTERFACE_TRANSLATION_LIMITS.maxResultCharacters + 1), model: 'nmt' }, { translatedText: '{count} pages', model: 'nmt' }])]) await assert.rejects(translatePublicInterface(input, config, { reserve: () => {}, transport: async () => response }), error => error instanceof InterfaceTranslationError && error.status === 502)
})

test('provider HTTP/transport failures are not retried and never echo provider details or credentials', async () => {
  for (const status of [429, 500]) {
    let attempts = 0
    await assert.rejects(translatePublicInterface(input, config, { reserve: () => {}, transport: async () => { attempts++; return new Response(config.apiKey, { status }) } }), error => error instanceof InterfaceTranslationError && !error.message.includes(config.apiKey) && error.status === (status === 429 ? 429 : 502))
    assert.equal(attempts, 1)
  }
  await assert.rejects(translatePublicInterface(input, config, { reserve: () => {}, transport: async () => { throw Error('PRIVATE '+config.apiKey) } }), error => error instanceof InterfaceTranslationError && !error.message.includes(config.apiKey))
  const controller = new AbortController(); controller.abort()
  await assert.rejects(translatePublicInterface(input, config, { signal: controller.signal, reserve: () => assert.fail(), transport: async () => assert.fail() }), error => error instanceof InterfaceTranslationError && error.status === 504)
})


test('translation and response-body timeouts are bounded with no automatic retry', async () => {
 let attempts = 0
 await assert.rejects(translatePublicInterface(input, config, {
  timeoutMs: 5, reserve: () => {}, transport: async (_url, init) => {
   attempts++
   return await new Promise<Response>((resolve, reject) => {
    const timer = setTimeout(() => resolve(reply()), 100)
    init.signal!.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')) }, { once: true })
   })
  },
 }), error => error instanceof InterfaceTranslationError && error.status === 504)
 assert.equal(attempts, 1)
 const hold = setTimeout(() => {}, 200)
 try {
  await assert.rejects(translatePublicInterface(input, config, { timeoutMs: 5, reserve: () => {}, transport: async () => new Response(new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode('{')) } })) }), error => error instanceof InterfaceTranslationError && error.status === 504)
 } finally { clearTimeout(hold) }
})

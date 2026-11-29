/** Server-only preparation. It never accepts pasted text, URLs, HTML or customer evidence. */
import { createHash } from 'node:crypto'
import { CATEGORIES, TOOLS } from './tool-registry.ts'

export type LocalInterfaceLocale = 'sv' | 'en'
type Message = Readonly<Record<LocalInterfaceLocale, string>>
const core: Record<string, Message> = {
  'nav.brand': { en: 'Legibly', sv: 'Legibly' },
  'nav.tools': { en: 'All tools', sv: 'Alla verktyg' },
  'nav.guides': { en: 'Guides', sv: 'Guider' },
  'nav.language': { en: 'Interface language', sv: 'Gränssnittets språk' },
  'nav.skipScanner': { en: 'Skip to scanner', sv: 'Till skanningen' },
  'home.title': { en: 'Find accessibility issues on your website', sv: 'Hitta tillgänglighetsproblem på din webbplats' },
  'home.description': { en: 'Scan a page for common accessibility problems. See what needs attention and get guidance on how to fix it.', sv: 'Skanna en sida efter vanliga tillgänglighetsproblem. Se vad som behöver åtgärdas och få vägledning om hur du kan rätta till det.' },
  'home.introduction': { en: 'Start with a free page scan, without an account or email. Then investigate headings, image alternatives, forms, links and text in the same audit.', sv: 'Börja med en gratis sidskanning, utan konto eller e-post. Undersök sedan rubriker, bildalternativ, formulär, länkar och text i samma granskning.' },
  'home.toolsTitle': { en: 'Tools when you need them', sv: 'Verktyg när du behöver dem' },
  'home.toolsDescription': { en: 'Website tools work with your audit. You can also use text and colour tools separately; local text and images stay in your browser.', sv: 'Webbplatsverktygen arbetar med din granskning. Du kan också använda text- och färgverktygen separat; lokal text och bilder stannar i din webbläsare.' },
  'home.exploreTools': { en: 'Explore all tools', sv: 'Utforska alla verktyg' },
  'home.readGuides': { en: 'Read practical guides', sv: 'Läs praktiska guider' },
  'home.scopeNotice': { en: 'An automated scan tests a limited page state. Results support fixes and further review; they do not certify full accessibility or legal compliance.', sv: 'En automatisk skanning testar ett avgränsat sidtillstånd. Resultatet är ett underlag för åtgärder och vidare granskning, inte ett intyg om full tillgänglighet eller juridisk efterlevnad.' },
  'scanner.url': { en: 'Page URL', sv: 'Sidans webbadress' },
  'scanner.viewport': { en: 'Viewport', sv: 'Skärmstorlek' },
  'scanner.desktop': { en: 'Desktop', sv: 'Dator' },
  'scanner.mobile': { en: 'Mobile', sv: 'Mobil' },
  'scanner.start': { en: 'Check the page', sv: 'Kontrollera sidan' },
  'scanner.running': { en: 'Checking the page…', sv: 'Kontrollerar sidan…' },
  'scanner.queued': { en: 'Waiting for the background worker…', sv: 'Väntar på bakgrundsprocessen…' },
  'scanner.clear': { en: 'Clear', sv: 'Rensa' },
  'scanner.idle': { en: 'Enter a public page to begin.', sv: 'Ange en offentlig sida för att börja.' },
  'scanner.results': { en: 'Results', sv: 'Resultat' },
  'scanner.scope': { en: 'Tested scope', sv: 'Testad avgränsning' },
  'scanner.review': { en: 'Checks requiring review', sv: 'Kontroller som behöver granskas' },
  'scanner.passed': { en: 'Checks passed in tested state', sv: 'Godkända kontroller i testat läge' },
  'scanner.violations': { en: 'Automatically detected violations', sv: 'Automatiskt upptäckta överträdelser' },
  'scanner.download': { en: 'Download JSON', sv: 'Ladda ned JSON' },
  'scanner.privacy': { en: 'The URL is sent only when you start a check. No email is required. The report is stored privately for a limited time.', sv: 'URL skickas först när du startar kontrollen. Det krävs ingen e-post. Rapporten sparas privat under en begränsad tid.' },
  'scanner.readOnly': { en: 'No menus are opened, buttons clicked or forms submitted. Iframe contents and shadow DOM are excluded from inventories.', sv: 'Inga menyer öppnas, knappar klickas eller formulär skickas. Iframe-innehåll och skugg-DOM ingår inte i inventeringarna.' },
  'scanner.pageCount': { en: '{count} pages tested', sv: '{count} sidor testade' },
  'interface.originalFallback': { en: 'This interface translation is unavailable. Showing the English original.', sv: 'Den här gränssnittsöversättningen är inte tillgänglig. Det engelska originalet visas.' },
}

/** Existing tool definitions remain the source of truth; no private runtime values enter this catalogue. */
export const PUBLIC_UI_CATALOGUE: Readonly<Record<string, Message>> = Object.freeze(Object.fromEntries([
  ...Object.entries(core),
  ...Object.entries(CATEGORIES).map(([id, value]) => [`category.${id}`, Object.freeze({ en: value.en, sv: value.sv })] as const),
  ...TOOLS.flatMap(tool => [
    [`tool.${tool.slug}.title`, Object.freeze({ en: tool.title.en, sv: tool.title.sv })] as const,
    [`tool.${tool.slug}.description`, Object.freeze({ en: tool.description.en, sv: tool.description.sv })] as const,
  ]),
].map(([id, message]) => [id, Object.freeze(message)])))
export const INTERFACE_CATALOGUE_VERSION = createHash('sha256').update(JSON.stringify(PUBLIC_UI_CATALOGUE)).digest('hex')
export const INTERFACE_TRANSLATION_LIMITS = { maxMessages: 128, maxSourceCharacters: 16000, maxResultCharacters: 2048, responseBytes: 256 * 1024, timeoutMs: 12000 } as const
export const INTERFACE_TRANSLATION_ENDPOINT = 'https://translation.googleapis.com/language/translate/v2'
const DAY = 86400000

export class InterfaceTranslationError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.name = 'InterfaceTranslationError'; this.status = status }
}
export function canonicalInterfaceLocale(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 100 || value !== value.trim()) throw new InterfaceTranslationError(400, 'Choose a valid BCP47 interface language.')
  try { return Intl.getCanonicalLocales(value)[0] } catch { throw new InterfaceTranslationError(400, 'Choose a valid BCP47 interface language.') }
}

export function localInterfaceMessages(requested: string) {
  const requestedLocale = canonicalInterfaceLocale(requested)
  const language = new Intl.Locale(requestedLocale).language
  const effectiveLocale: LocalInterfaceLocale = language === 'sv' ? 'sv' : 'en'
  const fallback = language !== 'sv' && language !== 'en'
  return {
    kind: 'local-public-ui' as const, requestedLocale, effectiveLocale, fallback,
    catalogueVersion: INTERFACE_CATALOGUE_VERSION,
    coverage: 'partial' as const,
    explanation: fallback ? 'No published translation is available for this interface language; the English original is shown.' : 'Local Swedish and English source messages are available for this catalogue; other page copy is not covered by this catalogue.',
    messages: Object.fromEntries(Object.entries(PUBLIC_UI_CATALOGUE).map(([id, message]) => [id, message[effectiveLocale]])),
  }
}

/** NMT table snapshot checked 2026-11-29: https://cloud.google.com/translate/docs/languages#nmt .
 * This finite provider snapshot is not a list of all human languages. Refresh before activation.
 */
const documentedProviderCodes = 'ab ace ach af sq alz am ar hy as awa ay az ban bm ba eu btx bts bbc be bem bn bew bho bik bs br bg bua yue ca ceb ny zh-CN zh zh-TW cv co crh hr cs da din dv doi dov nl dz en eo et ee fj fil tl fi fr fr-FR fr-CA fy ff gaa gl lg ka de el gn gu ht cnh ha haw iw he hil hi hmn hu hrx is ig ilo id ga it ja jw jv kn pam kk km cgg rw ktu gom ko kri ku ckb ky lo ltg la lv lij li ln lt lmo luo lb mk mai mak mg ms ms-Arab ml mt mi mr chm mni-Mtei min lus mn my nr new ne nso no nus oc om pag pap ps fa pl pt pt-PT pt-BR pa pa-Arab qu rom ro rn ru sm sg sa gd sr st crs shn sn scn szl sd si sk sl so es su sw ss sv tg ta tt te tet th ti ts tn tr tk ak uk ur ug uz vi cy xh yi yo yua zu'.split(' ')
const providerCodes = new Map(documentedProviderCodes.map(code => [Intl.getCanonicalLocales(code)[0], code]))
providerCodes.set('zh-Hans', 'zh-CN')
providerCodes.set('zh-Hant', 'zh-TW')
export function googleInterfaceTarget(requested: string): { requestedLocale: string; effectiveLocale: string; providerTarget: string } {
  const requestedLocale = canonicalInterfaceLocale(requested)
  const providerTarget = providerCodes.get(requestedLocale)
  if (!providerTarget) throw new InterfaceTranslationError(422, 'This exact interface language is outside the prepared provider coverage. Use the original interface instead.')
  return { requestedLocale, effectiveLocale: requestedLocale, providerTarget }
}
export type InterfaceTranslationConfig = {
  apiKey: string
  allowedTargetLocales: readonly string[]
  maxDailyRequests: number
  maxDailyCharacters: number
}
export function interfaceTranslationConfig(env: Record<string, string | undefined> = process.env): InterfaceTranslationConfig {
  if (typeof window !== 'undefined') throw new InterfaceTranslationError(503, 'Interface translation requires a server-only configuration.')
  if (env.LEGIBLY_INTERFACE_TRANSLATION_ENABLED !== 'true' || env.LEGIBLY_INTERFACE_TRANSLATION_TERMS_CONFIRMED !== 'true' || env.LEGIBLY_INTERFACE_TRANSLATION_ATTRIBUTION_READY !== 'true') throw new InterfaceTranslationError(503, 'Interface translation is not enabled. Provider access, terms, attribution and usage budgets must be prepared first.')
  const apiKey = env.GOOGLE_CLOUD_TRANSLATION_API_KEY
  const maxDailyRequests = Number(env.LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_REQUESTS)
  const maxDailyCharacters = Number(env.LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_CHARACTERS)
  const targets = env.LEGIBLY_INTERFACE_TRANSLATION_TARGETS?.split(',') ?? []
  if (!apiKey || apiKey.length > 500 || /\s/.test(apiKey) || !targets.length || targets.length > 300 || !Number.isSafeInteger(maxDailyRequests) || maxDailyRequests < 1 || maxDailyRequests > 1000 || !Number.isSafeInteger(maxDailyCharacters) || maxDailyCharacters < 1 || maxDailyCharacters > 1000000) throw new InterfaceTranslationError(503, 'Interface translation requires a private API key, explicit supported targets and bounded daily request/character allowances.')
  let allowedTargetLocales: string[]
  try { allowedTargetLocales = [...new Set(targets.map(target => googleInterfaceTarget(target.trim()).effectiveLocale))] }
  catch { throw new InterfaceTranslationError(503, 'Configured translation targets are outside the prepared provider coverage.') }
  return { apiKey, allowedTargetLocales, maxDailyRequests, maxDailyCharacters }
}
export type InterfaceTranslationInput = { targetLocale: string; messageIds: string[] }
export type InterfaceTranslationUsage = { requests: 1; sourceCharacters: number; messages: number; catalogueVersion: string }
export function validateInterfaceTranslationInput(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !['targetLocale', 'messageIds'].includes(key))) throw new InterfaceTranslationError(400, 'Only an interface language and known public message IDs may be submitted.')
  const input = value as Record<string, unknown>
  const target = googleInterfaceTarget(canonicalInterfaceLocale(input.targetLocale))
  if (!Array.isArray(input.messageIds) || !input.messageIds.length || input.messageIds.length > INTERFACE_TRANSLATION_LIMITS.maxMessages || input.messageIds.some(id => typeof id !== 'string' || !Object.hasOwn(PUBLIC_UI_CATALOGUE, id)) || new Set(input.messageIds).size !== input.messageIds.length) throw new InterfaceTranslationError(400, 'Choose a bounded, unique list of known public interface message IDs.')
  const messageIds = input.messageIds as string[]
  const texts = messageIds.map(id => PUBLIC_UI_CATALOGUE[id].en)
  const sourceCharacters = texts.reduce((sum, text) => sum + [...text].length, 0)
  if (sourceCharacters > INTERFACE_TRANSLATION_LIMITS.maxSourceCharacters) throw new InterfaceTranslationError(400, 'The public interface batch exceeds its character limit.')
  return { input: { targetLocale: target.requestedLocale, messageIds }, target, texts, usage: { requests: 1 as const, sourceCharacters, messages: messageIds.length, catalogueVersion: INTERFACE_CATALOGUE_VERSION } }
}
export type InterfaceTranslationBudgetStore = { consumeBudget: (key: string, limit: number, windowMs: number, now?: number, amount?: number) => unknown | Promise<unknown> }
export async function reserveInterfaceTranslationUsage(store: InterfaceTranslationBudgetStore, config: InterfaceTranslationConfig, usage: InterfaceTranslationUsage, now = Date.now()) {
  if (!Number.isSafeInteger(usage.sourceCharacters) || usage.sourceCharacters < 1 || usage.sourceCharacters > INTERFACE_TRANSLATION_LIMITS.maxSourceCharacters) throw new InterfaceTranslationError(400, 'Invalid public interface translation allowance.')
  try {
    await store.consumeBudget('interface:google-nmt:requests', config.maxDailyRequests, DAY, now)
    await store.consumeBudget('interface:google-nmt:characters', config.maxDailyCharacters, DAY, now, usage.sourceCharacters)
  } catch { throw new InterfaceTranslationError(429, 'The interface translation allowance has been reached. No provider request was sent.') }
}

function placeholders(value: string) { return (value.match(/\{[a-zA-Z][a-zA-Z0-9_]*\}/g) ?? []).sort() }
function decodeText(value: string) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt);/gi, (original, entity: string) => {
    const named: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' }
    if (!entity.startsWith('#')) return named[entity.toLowerCase()] ?? original
    const point = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1))
    return point >= 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : original
  })
}
async function limitedJson(response: Response, signal: AbortSignal): Promise<unknown> {
  if (Number(response.headers.get('content-length')) > INTERFACE_TRANSLATION_LIMITS.responseBytes) throw new InterfaceTranslationError(502, 'The translation response exceeded its limit.')
  const reader = response.body?.getReader()
  if (!reader) throw new InterfaceTranslationError(502, 'The translation provider returned an empty response.')
  const chunks: Uint8Array[] = []; let size = 0
  const abort = () => { void reader.cancel().catch(() => {}) }
  signal.addEventListener('abort', abort, { once: true })
  try {
    while (true) {
      signal.throwIfAborted()
      const part = await reader.read(); signal.throwIfAborted(); if (part.done) break
      size += part.value.byteLength
      if (size > INTERFACE_TRANSLATION_LIMITS.responseBytes) { await reader.cancel(); throw new InterfaceTranslationError(502, 'The translation response exceeded its limit.') }
      chunks.push(part.value)
    }
  } finally { signal.removeEventListener('abort', abort); reader.releaseLock() }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new InterfaceTranslationError(502, 'The translation provider returned an unreadable response.') }
}

export async function translatePublicInterface(value: unknown, config: InterfaceTranslationConfig, options: {
  reserve: (usage: InterfaceTranslationUsage) => unknown | Promise<unknown>
  transport?: (url: string, init: RequestInit) => Promise<Response>
  signal?: AbortSignal
  timeoutMs?: number
}) {
  if (typeof window !== 'undefined') throw new InterfaceTranslationError(503, 'Interface translation requires a server-only configuration.')
  const validated = validateInterfaceTranslationInput(value)
  if (['sv', 'en'].includes(new Intl.Locale(validated.target.effectiveLocale).language)) throw new InterfaceTranslationError(422, 'Local Swedish and English messages already exist. Use the local interface catalogue instead.')
  if (!config.allowedTargetLocales.includes(validated.target.effectiveLocale)) throw new InterfaceTranslationError(422, 'This interface language is not enabled. The original interface remains available.')
  if (options.signal?.aborted) throw new InterfaceTranslationError(504, 'Interface translation was cancelled. No provider request was sent.')
  await options.reserve(validated.usage)
  if (options.signal?.aborted) throw new InterfaceTranslationError(504, 'Interface translation was cancelled before the provider request.')
  const timeout = Math.min(Math.max(options.timeoutMs ?? INTERFACE_TRANSLATION_LIMITS.timeoutMs, 1), INTERFACE_TRANSLATION_LIMITS.timeoutMs)
  const signal = options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout)
  try {
    const response = await (options.transport ?? fetch)(INTERFACE_TRANSLATION_ENDPOINT, {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', 'x-goog-api-key': config.apiKey },
      body: JSON.stringify({ q: validated.texts, source: 'en', target: validated.target.providerTarget, format: 'text', model: 'nmt' }),
      redirect: 'error', cache: 'no-store', signal,
    })
    if (!response.ok) throw new InterfaceTranslationError(response.status === 429 ? 429 : 502, 'The translation provider could not complete the request. No automatic retry was made.')
    const raw = await limitedJson(response, signal) as { data?: { translations?: unknown[] } }
    const translations = raw?.data?.translations
    if (!Array.isArray(translations) || translations.length !== validated.input.messageIds.length) throw new InterfaceTranslationError(502, 'The translation provider returned an unexpected message count.')
    const messages = Object.fromEntries(translations.map((entry, index) => {
      const item = entry as { translatedText?: unknown; model?: unknown }
      if (!item || typeof item !== 'object' || typeof item.translatedText !== 'string' || item.model !== 'nmt') throw new InterfaceTranslationError(502, 'The translation provider returned an unexpected message or model.')
      const translated = decodeText(item.translatedText).trim()
      if (!translated || translated.length > INTERFACE_TRANSLATION_LIMITS.maxResultCharacters || /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(translated) || JSON.stringify(placeholders(translated)) !== JSON.stringify(placeholders(validated.texts[index]))) throw new InterfaceTranslationError(502, 'The translated message did not preserve safe text and required placeholders.')
      return [validated.input.messageIds[index], translated]
    }))
    return {
      kind: 'machine-translated-public-ui' as const, provider: 'google-cloud-translation-basic' as const, model: 'nmt' as const,
      requestedLocale: validated.target.requestedLocale, effectiveLocale: validated.target.effectiveLocale,
      sourceLocale: 'en' as const, catalogueVersion: INTERFACE_CATALOGUE_VERSION, coverage: 'partial' as const,
      messages, usage: validated.usage,
      attribution: { label: 'Machine translated by Google Translate', requirementsUrl: 'https://cloud.google.com/translate/attribution', markupRequirementsUrl: 'https://cloud.google.com/translate/markup' },
      limitations: ['Only the requested public interface messages were translated. This is not a complete page or guide translation.', 'Machine translation is not expert review. Preserve the original and verify material legal, accessibility and numerical claims before publishing a translated page.'],
    }
  } catch (error) {
    if (error instanceof InterfaceTranslationError) throw error
    if (signal.aborted) throw new InterfaceTranslationError(504, 'Interface translation timed out or was cancelled. It may consume provider allowance and was not retried.')
    throw new InterfaceTranslationError(502, 'The interface translation request failed. No source text or credential details are included in this error.')
  }
}

/** Optional external detector: no text is sent unless every configuration gate and user consent pass. */
export const DETECTOR_ENDPOINT = 'https://api.gptzero.me/v2/predict/text'
export const DETECTOR_LIMITS = { minWords: 100, maxWords: 1000, maxCharacters: 5000, responseBytes: 256 * 1024, timeoutMs: 12000 } as const
const DAY = 86400000
export class DetectorError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}
export type DetectorConfig = { apiKey: string; modelVersion: string; dailyRequests: number; dailyWordBudget: number }
export type DetectorInput = { text: string; language: 'en'; consent: true }
export type DetectorUsage = { words: number; characters: number; requests: 1; reservedWordBudget: number }
export type DetectorResult = {
  kind: 'provider-estimate'
  provider: 'gptzero'
  predictedClass: 'human' | 'ai' | 'mixed'
  classScores: { human: number; ai: number; mixed: number }
  modelVersion: string
  assessedAt: string
  usage: DetectorUsage
  limitations: string[]
}
export type DetectorTransport = (url: string, init: RequestInit) => Promise<Response>
export type DetectorBudgetStore = { consumeBudget(key: string, limit: number, windowMs: number, now?: number): { remaining: number; resetsAt: string } | Promise<{ remaining: number; resetsAt: string }> }

export function detectorConfig(env: Record<string, string | undefined> = process.env): DetectorConfig {
  if (env.AI_DETECTOR_ENABLED !== 'true' || env.AI_DETECTOR_TERMS_CONFIRMED !== 'true' || env.AI_DETECTOR_EVALUATION_CONFIRMED !== 'true') {
    throw new DetectorError(503, 'AI detection is not available. Provider access, permitted commercial use and evaluation must be configured first.')
  }
  const dailyRequests = Number(env.AI_DETECTOR_MAX_DAILY_REQUESTS)
  const dailyWordBudget = Number(env.AI_DETECTOR_MAX_DAILY_WORDS)
  if (!env.GPTZERO_API_KEY || !env.GPTZERO_MODEL_VERSION || !/^[a-z\d_.-]{3,100}$/i.test(env.GPTZERO_MODEL_VERSION) ||
      !Number.isSafeInteger(dailyRequests) || dailyRequests < 1 || dailyRequests > 100 ||
      !Number.isSafeInteger(dailyWordBudget) || dailyWordBudget < DETECTOR_LIMITS.maxCharacters || dailyWordBudget > 500000) {
    throw new DetectorError(503, 'The detector requires a server API key, evaluated model version and explicit daily request/word budgets.')
  }
  return { apiKey: env.GPTZERO_API_KEY, modelVersion: env.GPTZERO_MODEL_VERSION, dailyRequests, dailyWordBudget }
}

export function validateDetectorInput(value: Record<string, unknown>): { input: DetectorInput; usage: DetectorUsage } {
  if (value.consent !== true) throw new DetectorError(400, 'Explicit consent to send this text to GPTZero is required for this request.')
  // The prepared GPTZero integration is restricted to English until Legibly has language-specific evaluation evidence.
  if (value.language !== 'en') throw new DetectorError(422, 'This prepared integration supports English only. Swedish performance has not been independently evaluated for Legibly.')
  if (typeof value.text !== 'string' || value.text.length > DETECTOR_LIMITS.maxCharacters) throw new DetectorError(400, `Enter at most ${DETECTOR_LIMITS.maxCharacters} characters.`)
  const text = value.text.trim()
  const words = [...new Intl.Segmenter('en', { granularity: 'word' }).segment(text)].filter(part => part.isWordLike).length
  if (words < DETECTOR_LIMITS.minWords || words > DETECTOR_LIMITS.maxWords) throw new DetectorError(400, `Use ${DETECTOR_LIMITS.minWords} to ${DETECTOR_LIMITS.maxWords} words. Short text is not supported.`)
  return { input: { text, language: 'en', consent: true }, usage: { words, characters: text.length, requests: 1, reservedWordBudget: DETECTOR_LIMITS.maxCharacters } }
}

/** Durable counters reserve worst-case words before a paid POST. Failures do not refund this conservative allowance. */
export async function reserveDetectorUsage(store: DetectorBudgetStore, accountId: string, config: DetectorConfig, now = Date.now()) {
  if (!accountId || accountId.length > 100) throw new DetectorError(400, 'An authenticated account is required.')
  try {
    await store.consumeBudget('ai:gptzero:deployment:attempts', config.dailyRequests, DAY, now)
    // At most one word per input character is a conservative upper bound independent of provider tokenisation.
    await store.consumeBudget('ai:gptzero:deployment:reserved-5000-words', Math.floor(config.dailyWordBudget / DETECTOR_LIMITS.maxCharacters), DAY, now)
    await store.consumeBudget(`ai:gptzero:account:${accountId}:attempts`, 2, DAY, now)
  } catch { throw new DetectorError(429, 'The detector allowance has been reached. No provider request was sent.') }
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new DetectorError(502, 'The provider returned an unreadable result.')
  return value as Record<string, unknown>
}
async function limitedJson(response: Response): Promise<unknown> {
  if (Number(response.headers.get('content-length')) > DETECTOR_LIMITS.responseBytes) throw new DetectorError(502, 'The provider response exceeded its limit.')
  const reader = response.body?.getReader()
  if (!reader) throw new DetectorError(502, 'The provider returned an empty response.')
  let size = 0
  const chunks: Uint8Array[] = []
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > DETECTOR_LIMITS.responseBytes) { await reader.cancel(); throw new DetectorError(502, 'The provider response exceeded its limit.') }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new DetectorError(502, 'The provider returned an unreadable result.') }
}
export function normaliseDetectorResult(value: unknown, config: DetectorConfig, usage: DetectorUsage, now = Date.now()): DetectorResult {
  const data = record(value)
  if (!Array.isArray(data.documents) || data.documents.length !== 1) throw new DetectorError(502, 'The provider returned an unexpected document count.')
  const document = record(data.documents[0]), scores = record(document.class_probabilities)
  if (!['human', 'ai', 'mixed'].includes(String(document.predicted_class))) throw new DetectorError(502, 'The provider returned an unknown classification.')
  if (['human', 'ai', 'mixed'].some(key => typeof scores[key] !== 'number')) throw new DetectorError(502, 'The provider returned invalid class scores.')
  const classScores = { human: scores.human as number, ai: scores.ai as number, mixed: scores.mixed as number }
  if (Object.values(classScores).some(score => !Number.isFinite(score) || score < 0 || score > 1) ||
      Math.abs(classScores.human + classScores.ai + classScores.mixed - 1) > 0.02) throw new DetectorError(502, 'The provider returned invalid class scores.')
  if (data.version !== config.modelVersion) throw new DetectorError(502, 'The provider model changed. Re-evaluation is required before displaying this estimate.')
  return {
    kind: 'provider-estimate', provider: 'gptzero', predictedClass: document.predicted_class as DetectorResult['predictedClass'], classScores,
    modelVersion: config.modelVersion, assessedAt: new Date(now).toISOString(), usage,
    limitations: [
      'These are provider model class scores, not independently validated probabilities of authorship and not percentages of words written by AI.',
      'A result cannot prove who wrote the text. Human text can be flagged and generated text can be missed.',
      'Short, edited, translated, specialised and non-native writing may behave differently from evaluation examples. Do not use the estimate as an accusation or a sole consequential decision.',
      'This integration has no claim of independently demonstrated Swedish reliability. Writing-quality suggestions are a separate deterministic tool.',
    ],
  }
}

export async function detectAiText(input: DetectorInput, config: DetectorConfig, options: {
  transport?: DetectorTransport; reserve: (usage: DetectorUsage) => void | Promise<void>; signal?: AbortSignal; timeoutMs?: number; now?: number
}): Promise<DetectorResult> {
  const validated = validateDetectorInput(input)
  await options.reserve(validated.usage)
  const timeout = Math.min(Math.max(options.timeoutMs ?? DETECTOR_LIMITS.timeoutMs, 1), DETECTOR_LIMITS.timeoutMs)
  const signal = options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout)
  try {
    // No automatic retry: a timed-out paid POST may have been processed and the API documents no idempotency guarantee.
    const response = await (options.transport ?? fetch)(DETECTOR_ENDPOINT, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-api-key': config.apiKey },
      body: JSON.stringify({ document: validated.input.text, modelVersion: config.modelVersion }), signal,
      redirect: 'error', cache: 'no-store',
    })
    if (!response.ok) throw new DetectorError(response.status === 429 ? 429 : 502, response.status === 429 ? 'The provider allowance or rate limit was reached. No automatic retry was made.' : 'The provider could not complete the assessment. No automatic retry was made.')
    return normaliseDetectorResult(await limitedJson(response), config, validated.usage, options.now)
  } catch (error) {
    if (error instanceof DetectorError) throw error
    if (signal.aborted) throw new DetectorError(504, 'The assessment timed out or was cancelled. It may still consume provider allowance; it was not retried.')
    throw new DetectorError(502, 'The provider request failed. No text or credential details have been included in this error.')
  }
}

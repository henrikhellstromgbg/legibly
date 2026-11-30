/** Prepared first-party aggregate events. No collector, storage, cookies or network is installed. */
export const MEASURED_ARTICLES = ['flesch-readability', 'lix-meaning', 'calculate-lix', 'improve-readability', 'counting-rules', 'reading-speaking-time', 'contrast-requirements', 'fix-contrast', 'palette-contrast', 'automated-scan-scope', 'check-accessibility', 'wcag-versions', 'ai-authorship', 'eaa-scope'] as const
type ArticleId = typeof MEASURED_ARTICLES[number]
type Locale = 'sv' | 'en'
type ToolEvent = { event: 'tool_open' | 'tool_start' | 'tool_success' | 'return_use'; locale: Locale; toolId: number }
type ErrorEvent = { event: 'tool_error'; locale: Locale; toolId: number; code: 'invalid_input' | 'unavailable' | 'timeout' | 'blocked' }
type ArticleEvent = { event: 'article_to_tool'; locale: Locale; toolId: number; articleId: ArticleId }
type InterestEvent = { event: 'monitoring_interest'; locale: Locale; plan: 'monitor' | 'agency' }
export type AggregateMetric = ToolEvent | ErrorEvent | ArticleEvent | InterestEvent

/** Reject unknown keys, including text, URLs, paths, identities and free-form errors. */
export function prepareMetric(input: unknown): AggregateMetric | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const value = input as Record<string, unknown>
  if (value.locale !== 'sv' && value.locale !== 'en') return null
  const base = ['event', 'locale']
  if (value.event === 'monitoring_interest') {
    if (value.plan !== 'monitor' && value.plan !== 'agency') return null
    if (Object.keys(value).some(key => ![...base, 'plan'].includes(key))) return null
    return { event: value.event, locale: value.locale, plan: value.plan }
  }
  if (!Number.isInteger(value.toolId) || Number(value.toolId) < 1 || Number(value.toolId) > 32) return null
  const toolId = Number(value.toolId)
  if (value.event === 'tool_open' || value.event === 'tool_start' || value.event === 'tool_success' || value.event === 'return_use') {
    if (Object.keys(value).some(key => ![...base, 'toolId'].includes(key))) return null
    return { event: value.event, locale: value.locale, toolId }
  }
  if (value.event === 'tool_error') {
    if (typeof value.code !== 'string' || !['invalid_input', 'unavailable', 'timeout', 'blocked'].includes(value.code) || Object.keys(value).some(key => ![...base, 'toolId', 'code'].includes(key))) return null
    return { event: value.event, locale: value.locale, toolId, code: value.code as ErrorEvent['code'] }
  }
  if (value.event === 'article_to_tool') {
    if (!MEASURED_ARTICLES.includes(value.articleId as ArticleId) || Object.keys(value).some(key => ![...base, 'toolId', 'articleId'].includes(key))) return null
    return { event: value.event, locale: value.locale, toolId, articleId: value.articleId as ArticleId }
  }
  return null
}

/** An explicit future adapter and opt-in are both required; default calls do nothing. */
export function measurement(options: { enabled?: boolean; consent?: boolean; sink?: (event: AggregateMetric) => void } = {}) {
  return (input: unknown): boolean => {
    if (!options.enabled || !options.consent || !options.sink) return false
    const event = prepareMetric(input)
    if (!event) return false
    try { options.sink(event); return true } catch { return false }
  }
}

import type { LighthouseCategoryId, LighthouseMetricId, LighthouseResult } from '../lighthouse-types'

type Language = 'sv' | 'en'

export const lighthouseCopy = {
  sv: {
    title: 'Lighthouse',
    labNote: 'Legiblys gateway påverkar laddningstiderna. Resultaten gäller denna labbkörning, inte besöksdata eller PageSpeed.',
    accessibilityNote: 'Tillgänglighetspoängen gäller automatiska tester, inte full tillgänglighet. Detaljerade axe-fynd visas separat.',
    unavailable: 'Lighthouse kunde inte slutföras. Axe-resultaten påverkas inte.',
    unknown: 'Ej tillgängligt',
    requested: 'Begärd adress',
    engine: 'Testmotor',
    date: 'Testad',
    viewport: 'Skärmstorlek',
    desktop: 'Dator',
    mobile: 'Mobil',
    scores: 'Poäng (0–100)',
    metrics: 'Labbmått',
    diagnostics: 'Att förbättra enligt Lighthouse',
    warnings: 'Begränsningar i testet',
    seconds: 's',
  },
  en: {
    title: 'Lighthouse',
    labNote: 'Legibly’s gateway affects loading times. These are isolated lab results, not visitor data or PageSpeed scores.',
    accessibilityNote: 'The accessibility score covers automated tests, not full accessibility. Detailed axe findings appear separately.',
    unavailable: 'Lighthouse could not complete. Axe results are unaffected.',
    unknown: 'Unavailable',
    requested: 'Requested URL',
    engine: 'Engine',
    date: 'Tested',
    viewport: 'Viewport',
    desktop: 'Desktop',
    mobile: 'Mobile',
    scores: 'Scores (0–100)',
    metrics: 'Lab metrics',
    diagnostics: 'Lighthouse improvement suggestions',
    warnings: 'Test limitations',
    seconds: 's',
  },
} as const

export const lighthouseCategoryLabels: Record<LighthouseCategoryId, Record<Language, string>> = {
  performance: { sv: 'Prestanda', en: 'Performance' },
  accessibility: { sv: 'Tillgänglighet', en: 'Accessibility' },
  'best-practices': { sv: 'God praxis', en: 'Best practices' },
  seo: { sv: 'Sökmotoroptimering', en: 'Search engine optimisation' },
}

export const lighthouseMetricLabels: Record<LighthouseMetricId, Record<Language, string>> = {
  'first-contentful-paint': { sv: 'Första innehållet visas', en: 'First contentful paint' },
  'largest-contentful-paint': { sv: 'Största innehållet visas', en: 'Largest contentful paint' },
  'speed-index': { sv: 'Visuell laddning', en: 'Speed Index' },
  'total-blocking-time': { sv: 'Blockering av huvudtråden', en: 'Total blocking time' },
  'cumulative-layout-shift': { sv: 'Layoutförskjutningar', en: 'Cumulative layout shift' },
}


export function lighthouseDateLabel(value: string, lang: Language) {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? lighthouseCopy[lang].unknown
    : `${new Intl.DateTimeFormat(lang === 'sv' ? 'sv-SE' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(date)} UTC`
}

export function lighthouseScoreLabel(value: number | null, lang: Language) {
  return value !== null && Number.isFinite(value) && value >= 0 && value <= 100
    ? new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value)
    : '—'
}

export function lighthouseMetricLabel(metric: LighthouseResult['metrics'][number], lang: Language) {
  if (metric.value === null || !Number.isFinite(metric.value) || metric.value < 0) return '—'
  const value = metric.unit === 'millisecond' ? metric.value / 1000 : metric.value
  const number = new Intl.NumberFormat(lang, { maximumFractionDigits: metric.unit === 'millisecond' ? 2 : 3 }).format(value)
  return metric.unit === 'millisecond' ? `${number} ${lighthouseCopy[lang].seconds}` : number
}

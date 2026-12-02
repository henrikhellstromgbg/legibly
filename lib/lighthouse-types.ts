export type LighthouseCategoryId = 'performance' | 'accessibility' | 'best-practices' | 'seo'
export type LighthouseMetricId = 'first-contentful-paint' | 'largest-contentful-paint' | 'speed-index' | 'total-blocking-time' | 'cumulative-layout-shift'
export type LighthouseResult = {
  status: 'completed' | 'unavailable'
  version: string | null
  fetchedAt: string
  requestedUrl: string
  finalUrl: string | null
  viewport: 'desktop' | 'mobile'
  environment: 'isolated-gateway-lab'
  throttlingMethod: 'provided'
  categories: { id: LighthouseCategoryId; score: number | null }[]
  metrics: { id: LighthouseMetricId; value: number | null; unit: 'millisecond' | 'unitless' }[]
  diagnostics: { id: string; title: string; description: string; score: number | null; displayValue?: string }[]
  warnings: string[]
  error?: string
}

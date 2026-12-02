import type { LighthouseResult } from './lighthouse-types.ts'
import type { PageInspection } from './page-inspection.ts'
export type ViewportName = 'desktop' | 'mobile'
export type Impact = 'critical' | 'serious' | 'moderate' | 'minor'
export type Evidence = { target: string[]; html: string; failureSummary: string }
export type Finding = {
  id: string; title: string; description: string; impact: Impact | null
  helpUrl: string; tags: string[]; count: number; nodes: Evidence[]
  guidance: { en: string; sv: string }
}
export type PageScan = {
  schemaVersion: 1
  inspection?: PageInspection
  lighthouse?: LighthouseResult
  url: string; finalUrl: string | null; scannedAt: string
  status: 'completed' | 'failed' | 'blocked' | 'timeout'
  /** Resource completeness, separate from the deliberately limited automated check scope. */
  coverage?: 'complete' | 'partial'
  error?: string
  viewport: { name: ViewportName; width: number; height: number }
  state: string
  engine: { name: 'axe-core'; version: string; tags: string[] }
  violations: Finding[]; incomplete: Finding[]; passes: { id: string; title: string }[]
  failedRuleCount: number; affectedElementCount: number
  notTested: string[]
  durationMs: number
  metrics: { requests: number; bytes: number }
}
export type FindingGroup = {
  key: string; ruleId: string; title: string; impact: Impact | null; guidance: { en: string; sv: string }
  helpUrl: string; tags: string[]; affectedElements: number
  occurrences: { url: string; viewport: ViewportName; state: string; nodes: Evidence[]; count: number }[]
}
export type ScanReport = {
  schemaVersion: 1; createdAt: string
  scope: { selectedUrls: string[]; viewports: ViewportName[]; states: string[]; notTested: string[] }
  pages: PageScan[]; groups: FindingGroup[]
  summary: { completed: number; failed: number; failedRules: number; affectedElements: number; reviewChecks: number; passedChecks: number }
}
export type ScanOptions = { viewport?: ViewportName; allowedOrigin?: string; includeInspection?: boolean; includeLighthouse?: boolean }
export const VIEWPORTS = { desktop: { name: 'desktop' as const, width: 1280, height: 800 }, mobile: { name: 'mobile' as const, width: 390, height: 844 } }
export const RULE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']

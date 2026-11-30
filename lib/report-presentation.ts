import type { FindingGroup, Impact, ScanReport } from './scan-types.ts'

export const REPORT_AREAS = ['forms', 'images', 'text', 'links', 'headings', 'other'] as const
export type ReportArea = typeof REPORT_AREAS[number]
export type ReportFilter = 'all' | ReportArea
export type ReportLocale = 'sv' | 'en'

export const REPORT_AREA_LABELS: Record<ReportArea, Record<ReportLocale, string>> = {
  forms: { sv: 'Formulär', en: 'Forms' }, images: { sv: 'Bilder', en: 'Images' },
  text: { sv: 'Text', en: 'Text' }, links: { sv: 'Länkar', en: 'Links' },
  headings: { sv: 'Rubriker', en: 'Headings' }, other: { sv: 'Övrigt och ARIA', en: 'Other and ARIA' },
}

/** Every rule gets one area, including rules the interface has not seen before. */
export function reportArea(ruleId: string): ReportArea {
  if (/^(?:label(?:-|$)|select-name$|input-|button-name$|form-field-|autocomplete-valid$|fieldset|aria-input-field-name$|aria-toggle-field-name$)/.test(ruleId)) return 'forms'
  if (/(?:image|img|svg|object)-alt$/.test(ruleId) || ruleId === 'image-redundant-alt') return 'images'
  if (/heading/.test(ruleId)) return 'headings'
  if (/^(?:link-|identical-links|skip-link)/.test(ruleId)) return 'links'
  if (/(?:contrast|lang)/.test(ruleId) || ['document-title', 'meta-refresh', 'meta-viewport'].includes(ruleId)) return 'text'
  return 'other'
}

export function reportAreaCounts(groups: readonly FindingGroup[]): Record<ReportFilter, number> {
  const counts: Record<ReportFilter, number> = { all: groups.length, forms: 0, images: 0, text: 0, links: 0, headings: 0, other: 0 }
  for (const group of groups) counts[reportArea(group.ruleId)]++
  return counts
}

/** Severity counts describe grouped failed rules, never unique elements or a compliance score. */
export function reportSeverityCounts(groups: readonly FindingGroup[]): Record<Impact | 'unknown', number> {
  const counts = { critical: 0, serious: 0, moderate: 0, minor: 0, unknown: 0 }
  for (const group of groups) counts[group.impact || 'unknown']++
  return counts
}

const guideSlugs = {
  contrast: { sv: 'forbattra-kontrast-med-varumarkesfarg', en: 'fix-low-contrast-with-brand-colours' },
  workflow: { sv: 'sa-kontrollerar-du-webbplatsens-tillganglighet', en: 'how-to-check-website-accessibility' },
  scope: { sv: 'vad-en-automatisk-tillganglighetsskanning-kan-testa', en: 'what-automated-accessibility-scans-can-check' },
} as const

export function reportGuidePath(ruleId: string, locale: ReportLocale): string {
  const key = ruleId.includes('contrast') ? 'contrast' : reportArea(ruleId) === 'other' ? 'scope' : 'workflow'
  return `/${locale === 'sv' ? 'guider' : 'guides'}/${guideSlugs[key][locale]}`
}

export function reportToolPath(ruleId: string): string | null {
  if (ruleId.includes('contrast')) return '/tools/contrast'
  const area = reportArea(ruleId)
  const slugs: Partial<Record<ReportArea, string>> = { forms: 'form-labels', images: 'image-alternatives', links: 'link-text', headings: 'heading-outline' }
  return slugs[area] ? `/tools/${slugs[area]}` : null
}

export function reportFindingDescription(report: ScanReport, group: FindingGroup): string | null {
  for (const page of report.pages) {
    const finding = page.violations.find(finding => finding.id === group.ruleId)
    if (finding) return finding.description
  }
  return null
}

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

/** Translate our own scan metadata, preserving unknown technical evidence verbatim. */
export function reportScopeText(value: string, locale: ReportLocale): string {
  if (locale === 'en') return value
  const httpStatus = /^The page returned HTTP ([1-5]\d{2})\.$/.exec(value)
  if (httpStatus) return `Sidan svarade med HTTP ${httpStatus[1]}.`
  const translations: Record<string, string> = {
    'Other URLs, authenticated content and personalised content': 'Andra adresser, inloggat och personanpassat innehåll',
    'Closed menus, dialogs, accordions and other interaction states': 'Stängda menyer, dialogrutor, dragspel och andra interaktionstillstånd',
    'Keyboard journeys, focus order, screen-reader usability and content quality': 'Tangentbordsnavigering, fokusordning, användning med skärmläsare och innehållets kvalitet',
    'Reflow and text-spacing adjustments': 'Omflöde och justeringar av textavstånd',
    'Rules and WCAG requirements not covered by the selected automated checks': 'Regler och WCAG-krav utanför de valda automatiska kontrollerna',
    'This page did not complete scanning; no accessibility result is available.': 'Skanningen slutfördes inte. Inget tillgänglighetsresultat finns för sidan.',
    'This page failed to load or complete testing.': 'Sidan kunde inte läsas in eller testas färdigt.',
    'Some page resources failed to load; affected content was not fully tested.': 'Vissa sidresurser kunde inte läsas in. Berört innehåll testades inte fullständigt.',
    'The page could not be tested. It was unavailable, blocked or exceeded the bounded scan limits.': 'Sidan var otillgänglig, blockerad eller överskred skanningens gränser.',
    'The page exceeded the scan time limit.': 'Sidan överskred skanningens tidsgräns.',
    'The page exceeded the scan resource budget.': 'Sidan överskred skanningens resursgräns.',
    'The page was blocked by the public-network safety policy.': 'Sidan blockerades av säkerhetspolicyn för offentliga nätverksadresser.',
    'The page could not be loaded through the isolated fetch gateway.': 'Sidan kunde inte läsas in genom den isolerade nätverksgatewayen.',
    'The page did not finish loading a testable document.': 'Sidan läste inte färdigt något dokument som kunde testas.',
    'The scan timed out.': 'Skanningens tidsgräns överskreds.',
    'The scan could not be completed.': 'Skanningen kunde inte slutföras.',
    'Page inventories could not be captured; they are not covered by this report.': 'Sidans innehåll kunde inte fångas för verktygen och ingår inte i rapporten.',
    'Detailed page inventories were not captured in this bounded monitoring run.': 'Detaljerat sidinnehåll fångades inte i denna begränsade övervakningskörning.',
    'Further network requests were blocked at the resource limit. Findings and passed checks describe only the already loaded page state; omitted resources and later content were not tested.': 'Fler nätverksanrop blockerades vid resursgränsen. Fynd och godkända kontroller gäller bara det innehåll som redan hade lästs in.',
    'Lighthouse did not complete; its category scores and lab metrics are unavailable.': 'Lighthouse slutfördes inte. Poäng och labbmätvärden saknas.',
    'Some page resources returned an error; affected content was not fully tested.': 'Vissa sidresurser svarade med fel. Berört innehåll testades inte fullständigt.',
    'Some page resources returned HTTP errors; affected content was not fully tested.': 'Vissa sidresurser svarade med HTTP-fel. Berört innehåll testades inte fullständigt.',
    'Some resources were unavailable, exceeded limits or were blocked by the read-only public-network policy; affected content was not fully tested.': 'Vissa resurser var otillgängliga, överskred gränser eller blockerades av säkerhetspolicyn. Berört innehåll testades inte fullständigt.',
    'Requests using mutation methods, media resources or exhausted budgets were blocked.': 'Anrop som ändrar innehåll, hämtar media eller överskrider resursgränsen blockerades.',
    'Resources blocked by the public-network policy were not tested.': 'Resurser som blockerades av nätverkets säkerhetspolicy testades inte.',
    'Some page requests had not settled before testing; affected content may not have been tested.': 'Vissa nätverksanrop pågick fortfarande vid testet. Berört innehåll kanske inte testades.',
    'The page did not become idle within the settling limit; late-loading content may not have been tested.': 'Sidan fortsatte att läsa in resurser. Sent inläst innehåll kanske inte testades.',
    'Detailed page inventories could not be captured.': 'Detaljerat sidinnehåll kunde inte fångas för verktygen.',
    'Detailed page inventories were not captured in this bounded run.': 'Detaljerat sidinnehåll fångades inte i denna begränsade körning.',
    'Back/forward-cache navigation was not tested in this read-only scan.': 'Navigering med bakåt-/framåtcachen testades inte i denna skrivskyddade skanning.',
    'Full-page screenshot gathering was disabled to preserve the selected viewport and state.': 'Helskärmbilder samlades inte in för att bevara vald skärmstorlek och sidtillstånd.',
    'Synthetic paste/input interaction checks were not tested in this read-only scan.': 'Inmatning och inklistring testades inte i denna skrivskyddade skanning.',
    'Robots.txt and crawler permission were not tested because their native Lighthouse fetch cannot use the isolated gateway.': 'Robots.txt och tillåtelse för sökrobotar testades inte. Dessa Lighthouse-kontroller stöder inte den isolerade gatewayen.',
    'Origin cache headers, HTTP protocol and server-response latency recommendations were not tested through the gateway.': 'Webbserverns cachehuvuden, HTTP-protokoll och svarstid kunde inte bedömas genom gatewayen.',
    'Lighthouse could not complete its bounded page test.': 'Lighthouse kunde inte slutföra testet inom skanningens gränser.',
    'Lighthouse reached its bounded execution limit.': 'Lighthouse nådde skanningens tids- eller resursgräns.',
    'Lighthouse could not start on the guarded page.': 'Lighthouse kunde inte starta på den skyddade sidan.',
    'Lighthouse exited without a result.': 'Lighthouse avslutades utan resultat.',
    'Lighthouse is not available in this scanner environment.': 'Lighthouse är inte tillgängligt i denna skanningsmiljö.',
    'The page did not complete scanning; no Lighthouse result is available.': 'Skanningen slutfördes inte. Inget Lighthouse-resultat finns för sidan.',
    'This page and viewport did not complete. Its findings cannot be treated as resolved.': 'Testet av sidan och skärmstorleken slutfördes inte. Tidigare fynd kan inte räknas som åtgärdade.',
  }
  return translations[value] || value
}

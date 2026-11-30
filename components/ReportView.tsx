'use client'

import { Disclosure, DisclosureSummary } from '@/components/ui/disclosure'
import { Button } from '@/components/ui/button'

import Link from 'next/link'
import { useId, useRef, useState } from 'react'
import type { Evidence, Finding, FindingGroup, Impact, ScanReport } from '@/lib/scan-types'
import { REPORT_AREAS, REPORT_AREA_LABELS, reportArea, reportAreaCounts, reportFindingDescription, reportGuidePath, reportSeverityCounts, reportToolPath, type ReportFilter } from '@/lib/report-presentation'
import './report-redesign.css'

type Language = 'sv' | 'en'
type ReportProps = { report: ScanReport; lang?: Language; onRescan?: () => void; rescanPending?: boolean; onToolOpen?: (slug: string) => void; onShare?: () => void; shareNotice?: string }
const words = {
  sv: {
    title: 'Tillgänglighetsrapport', rescan: 'Skanna igen', scanning: 'Startar ny skanning…', download: 'Ladda ned JSON',
    scanned: 'Skannad', desktop: 'Dator', mobile: 'Mobil', all: 'Alla fynd', areas: 'Filtrera fynd efter område',
    findings: 'Automatiskt upptäckta överträdelser', grouped: 'Antalen gäller grupperade regelfynd. Alla berörda element finns i underlaget.',
    severity: 'Allvarlighetsgrad från testmotorn', affected: 'berörda element', visible: 'regelfynd visas', noArea: 'Inga automatiskt upptäckta överträdelser i det här området.',
    noFindings: 'Inga automatiska överträdelser hittades i de genomförda testerna.', noneCompleted: 'Inget sidtest kunde slutföras. Det finns inget underlag för att bedöma tillgängligheten.',
    limitations: 'Resultatet gäller bara testade sidor, skärmstorlekar och tillstånd. Det intygar inte full tillgänglighet eller juridisk efterlevnad.',
    guide: 'Så åtgärdar du det', tool: 'Öppna relevant verktyg', contrast: 'Öppna kontrastverktyget', guidance: 'Förslag till åtgärd',
    show: 'Visa fångat element', showNote: 'Detta är underlaget från skanningen, inte en livevy av webbplatsen. Inga kontroller öppnas eller klickas.',
    reference: 'Regelreferens', tags: 'Regelgrupper', occurrences: 'Förekomster', selector: 'Selektor', snippet: 'HTML vid skanning', reason: 'Kontrollens underlag',
    details: 'Testad omfattning och kontroller', selected: 'Valda sidor', completed: 'Genomförda sidtester', failed: 'Ej genomförda sidtester',
    rules: 'Regler med överträdelser', elements: 'Berörda element', review: 'Behöver granskas', passed: 'Godkända kontroller',
    reviewIntro: 'Motorn kunde inte avgöra dessa kontroller. De är varken godkända eller bekräftade överträdelser.',
    passedIntro: 'Dessa automatiska kontroller godkändes i det testade tillståndet. Andra krav kan fortfarande vara otestade.',
    original: 'Begärd adress', final: 'Slutadress', viewport: 'Skärmstorlek', state: 'Testat tillstånd', engine: 'Testmotor',
    initial: 'Sidans ursprungliga tillstånd, utan interaktion', untested: 'Inte testat', failedPage: 'Sidan kunde inte testas', blocked: 'Blockerad', timeout: 'Tidsgräns överskreds',
    failureNotice: 'Misslyckade och blockerade tester ger inget besked om sidans tillgänglighet.', partial: 'Delvis täckning: vissa resurser kunde inte läsas. Ett försvunnet fynd är inte bevis på att det åtgärdats.',
    countNote: 'Samma element kan förekomma i flera regler eller skärmstorlekar. Det är inte ett antal unika problem på hela webbplatsen.',
    engineLanguage: 'Regelnamn och tekniskt underlag visas på testmotorns språk.', shared: 'Dela bara rapporten med personer som får ta del av sidans underlag.',
    exportTitle: 'Ett underlag att arbeta vidare med', exportNote: 'Alla fångade fynd och element är tillgängliga här. Ladda ned JSON för din utvecklare. Betalda rapportformat är ännu inte tillgängliga.', plans: 'Se planerade rapporter',
    unknown: 'Ej angivet', coverage: 'Resurstäckning', complete: 'Fullständig inom den testade avgränsningen', partialLabel: 'Delvis', date: 'Rapportdatum', pages: 'sidor',
  },
  en: {
    title: 'Accessibility report', rescan: 'Rescan', scanning: 'Starting new scan…', download: 'Download JSON',
    scanned: 'Scanned', desktop: 'Desktop', mobile: 'Mobile', all: 'All issues', areas: 'Filter issues by area',
    findings: 'Automatically detected violations', grouped: 'Counts describe grouped failed rules. Every affected element remains in the evidence.',
    severity: 'Severity reported by the test engine', affected: 'affected elements', visible: 'grouped findings shown', noArea: 'No automatically detected violations in this area.',
    noFindings: 'No automated violations found in the completed tests.', noneCompleted: 'No page test completed. There is no evidence to assess accessibility.',
    limitations: 'Results apply only to the pages, viewports and states tested. They do not certify full accessibility or legal compliance.',
    guide: 'How to fix', tool: 'Open related tool', contrast: 'Open contrast tool', guidance: 'Fix guidance',
    show: 'Show captured element', showNote: 'This is evidence captured during the scan, not a live view of the website. No controls are opened or clicked.',
    reference: 'Rule reference', tags: 'Rule groups', occurrences: 'Occurrences', selector: 'Selector', snippet: 'HTML captured during the scan', reason: 'Check evidence',
    details: 'Tested scope and checks', selected: 'Selected pages', completed: 'Completed page tests', failed: 'Page tests not completed',
    rules: 'Rules with violations', elements: 'Affected elements', review: 'Requires review', passed: 'Passed checks',
    reviewIntro: 'The engine could not determine these checks. They are neither passes nor confirmed violations.',
    passedIntro: 'These automated checks passed in the tested state. Other requirements may remain untested.',
    original: 'Requested URL', final: 'Final URL', viewport: 'Viewport', state: 'Tested state', engine: 'Engine',
    initial: 'Initial page state, without interaction', untested: 'Not tested', failedPage: 'Page could not be tested', blocked: 'Blocked', timeout: 'Timed out',
    failureNotice: 'Failed or blocked tests provide no conclusion about the page’s accessibility.', partial: 'Partial coverage: some resources could not be read. A disappearing finding is not evidence that it was fixed.',
    countNote: 'An element can appear under several rules or viewports. This is not a count of unique issues across the whole website.',
    engineLanguage: 'Rule names and technical evidence use the test engine’s language.', shared: 'Only share this report with people authorised to see the page evidence.',
    exportTitle: 'Evidence to work with', exportNote: 'Every captured finding and element is available here. Download JSON for your developer. Paid report formats are not available yet.', plans: 'View planned reports',
    unknown: 'Not specified', coverage: 'Resource coverage', complete: 'Complete within the tested scope', partialLabel: 'Partial', date: 'Report date', pages: 'pages',
  },
}
const impactLabels: Record<Impact | 'unknown', Record<Language, string>> = {
  critical: { sv: 'Kritisk', en: 'Critical' }, serious: { sv: 'Allvarlig', en: 'Serious' }, moderate: { sv: 'Måttlig', en: 'Moderate' }, minor: { sv: 'Mindre', en: 'Minor' }, unknown: { sv: 'Ej graderad', en: 'Not rated' },
}

function dateLabel(value: string, language: Language) {
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : `${new Intl.DateTimeFormat(language === 'sv' ? 'sv-SE' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(date)} UTC`
}
function displayUrl(value: string) {
  try { const url = new URL(value); return `${url.host}${url.pathname === '/' ? '' : url.pathname}` } catch { return value }
}
function UrlHeading({ value }: { value: string }) {
  let url: URL | null
  try { url = new URL(value) } catch { url = null }
  return url ? <><mark className="lg-highlight">{url.host}</mark>{url.pathname === '/' ? '' : url.pathname}</> : <>{value}</>
}
function EvidenceList({ nodes, lang }: { nodes: Evidence[]; lang: Language }) {
  const t = words[lang]
  return <div className="lg-report-evidence-list">{nodes.map((node, index) => <div className="lg-report-evidence" key={`${node.target.join('|')}-${index}`}>
    <p className="lg-report-label">{t.selector}</p><pre tabIndex={0}><code>{node.target.join(' → ') || t.unknown}</code></pre>
    <p className="lg-report-label">{t.snippet}</p><pre tabIndex={0}><code>{node.html}</code></pre>
    {node.failureSummary && <><p className="lg-report-label">{t.reason}</p><p className="lg-report-technical">{node.failureSummary}</p></>}
  </div>)}</div>
}
function ReviewCheck({ finding, lang }: { finding: Finding; lang: Language }) {
  const t = words[lang]
  return <Disclosure unstyled className="lg-report-check"><DisclosureSummary unstyled>{finding.title} <span>({finding.count} {t.affected})</span></DisclosureSummary><div className="lg-report-check-body"><p>{finding.description}</p><p><strong>{t.guidance}:</strong> {finding.guidance[lang]}</p><a href={finding.helpUrl} target="_blank" rel="noopener noreferrer">{t.reference}: {finding.id}</a><EvidenceList nodes={finding.nodes} lang={lang} /></div></Disclosure>
}
function IssueCard({ group, report, lang, onToolOpen }: { group: FindingGroup; report: ScanReport; lang: Language; onToolOpen?: (slug: string) => void }) {
  const t = words[lang], area = reportArea(group.ruleId), impact = group.impact || 'unknown'
  const tool = reportToolPath(group.ruleId), description = reportFindingDescription(report, group)
  const firstNode = group.occurrences.flatMap(occurrence => occurrence.nodes)[0]
  return <article className="lg-report-issue">
    <div className="lg-report-issue-meta"><span className={`lg-report-pill lg-report-impact-${impact}`}>{impactLabels[impact][lang]}</span><span>{REPORT_AREA_LABELS[area][lang]} · {group.affectedElements} {t.affected}</span></div>
    <h3>{group.title}</h3>
    {description && <p className="lg-report-description">{description}</p>}
    {firstNode && <pre className="lg-report-snippet" tabIndex={0}><code>{firstNode.html}</code></pre>}
    <div className="lg-report-issue-links"><Link href={reportGuidePath(group.ruleId, lang)}>{t.guide}</Link>{tool && (onToolOpen ? <Button variant="unstyled" type="button" className="lg-report-tool-button" onClick={() => onToolOpen(tool.slice('/tools/'.length))}>{group.ruleId.includes('contrast') ? t.contrast : t.tool}</Button> : <Link href={tool}>{group.ruleId.includes('contrast') ? t.contrast : t.tool}</Link>)}</div>
    <Disclosure unstyled className="lg-report-captured"><DisclosureSummary unstyled>{t.show}</DisclosureSummary><div className="lg-report-check-body"><p>{t.showNote}</p><p><strong>{t.guidance}:</strong> {group.guidance[lang]}</p><p><a href={group.helpUrl} target="_blank" rel="noopener noreferrer">{t.reference}: {group.ruleId}</a></p><p><strong>{t.tags}:</strong> {group.tags.join(', ')}</p>
      {group.occurrences.map((occurrence, index) => <section className="lg-report-occurrence" key={`${occurrence.url}-${occurrence.viewport}-${occurrence.state}-${index}`}><h4>{occurrence.url}</h4><p>{t[occurrence.viewport]} · {occurrence.state === 'initial page state' ? t.initial : occurrence.state} · {occurrence.count} {t.affected}</p><EvidenceList nodes={occurrence.nodes} lang={lang} /></section>)}
    </div></Disclosure>
  </article>
}

export default function ReportView({ report, lang = 'sv', onRescan, rescanPending = false, onToolOpen, onShare, shareNotice }: ReportProps) {
  const t = words[lang], uid = useId(), [filter, setFilter] = useState<ReportFilter>('all')
  const scopeDetails = useRef<HTMLDetailsElement>(null)
  const areas = reportAreaCounts(report.groups), severity = reportSeverityCounts(report.groups)
  const filtered = report.groups.filter(group => filter === 'all' || reportArea(group.ruleId) === filter)
  const first = report.pages[0], primaryUrl = first?.finalUrl || report.scope.selectedUrls[0] || ''
  const impactTiles: (Impact | 'unknown')[] = ['critical', 'serious', 'moderate', ...(severity.minor ? ['minor' as const] : []), ...(severity.unknown ? ['unknown' as const] : [])]
  function showScope() {
    const details = scopeDetails.current
    if (!details) return
    details.open = true
    requestAnimationFrame(() => { details.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true }); details.scrollIntoView({ block: 'start', behavior: 'auto' }) })
  }
  function downloadReport() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob), link = document.createElement('a')
    link.href = url; link.download = `legibly-report-${report.createdAt.slice(0, 10)}.json`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <article className="lg-report" lang={lang}>
    <header className="lg-report-intro"><div><h1>{primaryUrl ? <UrlHeading value={primaryUrl} /> : t.title}</h1><p>{report.pages.length === 1 && first ? `${t[first.viewport.name]} ${first.viewport.width} × ${first.viewport.height} · ` : `${report.scope.selectedUrls.length} ${t.pages} · `}{t.scanned} <time dateTime={report.createdAt}>{dateLabel(report.createdAt, lang)}</time></p><p className="lg-report-small">{[...new Set(report.pages.map(page => `${page.engine.name} ${page.engine.version}`))].join(', ')} · {[...new Set(report.pages.map(page => page.state === 'initial page state' ? t.initial : page.state))].join(', ')}</p></div><div className="lg-report-actions">{onShare && <Button variant="unstyled" type="button" className="lg-report-button lg-report-button-secondary" onClick={onShare}>{lang==='sv'?'Kopiera rapportlänk':'Copy report link'}</Button>}{onRescan && <Button variant="unstyled" type="button" className="lg-report-button lg-report-button-secondary" onClick={onRescan} disabled={rescanPending}>{rescanPending ? t.scanning : t.rescan}</Button>}<Button variant="unstyled" type="button" className="lg-report-button" onClick={downloadReport}>{t.download}</Button></div></header>
    <p className="lg-report-scope-notice">{t.limitations}</p>{onShare && <p className="lg-report-small lg-report-muted">{lang==='sv'?'Den som har länken kan läsa rapporten. Fria rapporter upphör 24 timmar efter start.':'Anyone with this link can read the report. Free reports expire 24 hours after start.'}</p>}{shareNotice && <p role="status" className="lg-report-small">{shareNotice}</p>}
    {report.summary.completed === 0 && <p className="lg-report-notice" role="status">{t.noneCompleted}</p>}
    {report.pages.some(page => page.coverage === 'partial') && <p className="lg-report-notice">{t.partial}</p>}
    <section className="lg-report-tiles" aria-label={t.severity}>{impactTiles.map(impact => <div className={`lg-report-tile lg-report-tile-${impact}`} key={impact}><p>{impactLabels[impact][lang]}</p><strong>{report.summary.completed ? severity[impact] : t.untested}</strong></div>)}<div className="lg-report-tile lg-report-tile-passed"><p>{t.passed}</p><strong>{report.summary.completed ? report.summary.passedChecks : t.untested}</strong></div></section>
    <p className="lg-report-small lg-report-muted">{t.grouped}</p>
    {(report.summary.reviewChecks > 0 || report.summary.failed > 0) && <p className="lg-report-facts lg-report-small">{report.summary.reviewChecks > 0 && <Button variant="unstyled" type="button" className="lg-report-scope-trigger" onClick={showScope}>{t.review}: {report.summary.reviewChecks}</Button>}{report.summary.failed > 0 && <Button variant="unstyled" type="button" className="lg-report-scope-trigger" onClick={showScope}>{t.failed}: {report.summary.failed}</Button>}</p>}
    <div className="lg-report-layout"><nav className="lg-report-areas" aria-label={t.areas}><ul>{(['all', ...REPORT_AREAS] as const).map(area => <li key={area}><Button variant="unstyled" type="button" aria-pressed={filter === area} onClick={() => setFilter(area)}><span>{area === 'all' ? t.all : REPORT_AREA_LABELS[area][lang]}</span><span>{areas[area]}</span></Button></li>)}</ul></nav>
      <section className="lg-report-issues" aria-labelledby={`${uid}-findings`}><h2 id={`${uid}-findings`} className="lg-report-section-heading">{t.findings}</h2><p className="lg-report-small lg-report-muted" role="status">{filtered.length} {t.visible}</p>
        {report.summary.completed === 0 ? <p className="lg-report-notice">{t.failureNotice}</p> : !report.groups.length ? <p className="lg-report-notice">{t.noFindings} {t.limitations}</p> : !filtered.length ? <p className="lg-report-notice">{t.noArea}</p> : filtered.map(group => <IssueCard key={group.key} group={group} report={report} lang={lang} onToolOpen={onToolOpen} />)}
        <aside className="lg-report-export"><h3>{t.exportTitle}</h3><p>{t.exportNote}</p><Link href="/pricing">{t.plans}</Link></aside>
      </section>
    </div>
    <Disclosure unstyled className="lg-report-scope" ref={scopeDetails} id={`${uid}-scope`}><DisclosureSummary unstyled><h2>{t.details}</h2></DisclosureSummary><div className="lg-report-scope-body"><p className="lg-report-muted">{t.countNote} {t.engineLanguage}</p><dl className="lg-report-summary"><div><dt>{t.completed}</dt><dd>{report.summary.completed}</dd></div><div><dt>{t.failed}</dt><dd>{report.summary.failed}</dd></div><div><dt>{t.rules}</dt><dd>{report.summary.failedRules}</dd></div><div><dt>{t.elements}</dt><dd>{report.summary.affectedElements}</dd></div><div><dt>{t.review}</dt><dd>{report.summary.reviewChecks}</dd></div></dl>
      <Disclosure unstyled className="lg-report-check"><DisclosureSummary unstyled>{t.selected} ({report.scope.selectedUrls.length})</DisclosureSummary><div className="lg-report-check-body"><p><strong>{t.viewport}:</strong> {report.scope.viewports.map(viewport => t[viewport]).join(', ')}</p><p><strong>{t.state}:</strong> {report.scope.states.map(state => state === 'initial page state' ? t.initial : state).join(', ')}</p><ul>{report.scope.selectedUrls.map(url => <li key={url}><code>{url}</code></li>)}</ul></div></Disclosure>
      {report.scope.notTested.length > 0 && <Disclosure unstyled className="lg-report-check"><DisclosureSummary unstyled>{t.untested}</DisclosureSummary><div className="lg-report-check-body"><ul>{report.scope.notTested.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></div></Disclosure>}
      {report.pages.map((page, index) => <section className="lg-report-page" key={`${page.url}-${page.viewport.name}-${page.state}-${index}`}><h3>{displayUrl(page.url)}</h3><dl className="lg-report-metadata"><div><dt>{t.original}</dt><dd>{page.url}</dd></div><div><dt>{t.final}</dt><dd>{page.finalUrl || t.unknown}</dd></div><div><dt>{t.scanned}</dt><dd><time dateTime={page.scannedAt}>{dateLabel(page.scannedAt, lang)}</time></dd></div><div><dt>{t.viewport}</dt><dd>{t[page.viewport.name]} · {page.viewport.width} × {page.viewport.height} px</dd></div><div><dt>{t.state}</dt><dd>{page.state === 'initial page state' ? t.initial : page.state}</dd></div><div><dt>{t.engine}</dt><dd>{page.engine.name} {page.engine.version}</dd></div><div><dt>{t.tags}</dt><dd>{page.engine.tags.join(', ')}</dd></div><div><dt>{t.coverage}</dt><dd>{page.coverage === 'complete' ? t.complete : page.coverage === 'partial' ? t.partialLabel : t.unknown}</dd></div></dl>
        {page.status !== 'completed' ? <div className="lg-report-notice" role="status"><strong>{page.status === 'timeout' ? t.timeout : page.status === 'blocked' ? t.blocked : t.failedPage}</strong><p>{page.error || t.failureNotice}</p></div> : <><p className="lg-report-counts">{page.failedRuleCount} {t.rules.toLowerCase()} · {page.affectedElementCount} {t.affected}</p><section className="lg-report-review"><h4>{t.review} ({page.incomplete.length})</h4><p>{t.reviewIntro}</p>{page.incomplete.map(finding => <ReviewCheck key={finding.id} finding={finding} lang={lang} />)}</section><Disclosure unstyled className="lg-report-check"><DisclosureSummary unstyled>{t.passed} ({page.passes.length})</DisclosureSummary><div className="lg-report-check-body"><p>{t.passedIntro}</p><ul>{page.passes.map(check => <li key={check.id}><strong>{check.id}</strong>: {check.title}</li>)}</ul></div></Disclosure></>}
        {page.notTested.length > 0 && <Disclosure unstyled className="lg-report-check"><DisclosureSummary unstyled>{t.untested}</DisclosureSummary><div className="lg-report-check-body"><ul>{page.notTested.map((item, itemIndex) => <li key={`${item}-${itemIndex}`}>{item}</li>)}</ul></div></Disclosure>}
      </section>)}
      <p className="lg-report-small lg-report-muted">{t.shared}</p>
    </div></Disclosure>
  </article>
}

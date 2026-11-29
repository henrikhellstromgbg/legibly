'use client'

import type { Evidence, Finding, ScanReport } from '@/lib/scan-types'

type Language = 'sv' | 'en'

const messages = {
  sv: {
    title: 'Resultat från tillgänglighetsskanning', download: 'Ladda ned JSON-rapport',
    date: 'Rapportdatum', scope: 'Vad som testades', selected: 'Valda sidor',
    completed: 'Genomförda sidtester', failed: 'Ej genomförda sidtester', rules: 'Regler med överträdelser',
    elements: 'Berörda element', review: 'Kontroller som behöver granskas', passed: 'Godkända kontroller i testat läge',
    findings: 'Automatiskt upptäckta överträdelser', noFindings: 'Inga automatiska överträdelser hittades i de genomförda testerna.',
    limitations: 'Resultatet gäller bara de sidor, skärmstorlekar och lägen som testades. Det innebär inte att webbplatsen är fullt tillgänglig eller uppfyller lagen.',
    noneCompleted: 'Inget sidtest kunde slutföras. Det finns inget underlag för att bedöma tillgängligheten.',
    grouped: 'Fynd av samma regel visas tillsammans. Varje förekomst finns kvar som underlag.',
    occurrences: 'Förekomster', guidance: 'Så kan du åtgärda det', reference: 'Regel och vägledning',
    evidence: 'Elementunderlag', selector: 'Selektor', snippet: 'HTML vid skanning', reason: 'Kontrollens underlag',
    pageChecks: 'Resultat per sida och skärmstorlek', original: 'Begärd adress', final: 'Slutlig adress', scanned: 'Testdatum',
    viewport: 'Skärmstorlek', state: 'Testat läge', engine: 'Testmotor', tags: 'Automatiska regelgrupper',
    initial: 'Sidans ursprungliga läge, utan interaktion', desktop: 'Dator', mobile: 'Mobil',
    untested: 'Inte testat', reviewIntro: 'Motorn kunde inte avgöra dessa kontroller. De räknas varken som godkända eller som bekräftade överträdelser.',
    passedIntro: 'Dessa automatiska regler godkändes för det undersökta innehållet. Otestade tillgänglighetskrav kan fortfarande finnas.',
    pageFailed: 'Sidan kunde inte testas', blocked: 'Blockerad', timeout: 'Tidsgräns överskreds',
    failureNotice: 'Misslyckade eller blockerade tester ger inget besked om problemen på sidan.',
    affected: 'berörda element', countNote: 'Samma element kan ingå i flera regler eller skärmstorlekar. Antalet är inte ett antal unika problem på hela webbplatsen.',
    engineLanguage: 'Regelnamn och tekniskt underlag visas på testmotorns språk.',
    sharedEvidence: 'Spara eller dela endast rapporten med personer som får ta del av sidornas underlag.',
  },
  en: {
    title: 'Accessibility scan results', download: 'Download JSON report',
    date: 'Report date', scope: 'What was tested', selected: 'Selected pages',
    completed: 'Completed page tests', failed: 'Page tests not completed', rules: 'Rules with violations',
    elements: 'Affected elements', review: 'Checks requiring review', passed: 'Checks passed in tested state',
    findings: 'Automatically detected violations', noFindings: 'No automated violations found in the completed tests.',
    limitations: 'Results apply only to the pages, viewports and states tested. They do not mean the website is fully accessible or legally compliant.',
    noneCompleted: 'No page test completed. There is no evidence to assess accessibility.',
    grouped: 'Findings from the same rule are grouped together. Every occurrence remains available as evidence.',
    occurrences: 'Occurrences', guidance: 'How to address this', reference: 'Rule and guidance',
    evidence: 'Element evidence', selector: 'Selector', snippet: 'HTML captured during the scan', reason: 'Check evidence',
    pageChecks: 'Results by page and viewport', original: 'Requested URL', final: 'Final URL', scanned: 'Test date',
    viewport: 'Viewport', state: 'Tested state', engine: 'Engine', tags: 'Automated rule groups',
    initial: 'Initial page state, without interaction', desktop: 'Desktop', mobile: 'Mobile',
    untested: 'Not tested', reviewIntro: 'The engine could not determine these checks. They are neither passes nor confirmed violations.',
    passedIntro: 'These automated rules passed for the content examined. Untested accessibility requirements may still apply.',
    pageFailed: 'Page could not be tested', blocked: 'Blocked', timeout: 'Timed out',
    failureNotice: 'Failed or blocked tests provide no conclusion about the page’s issues.',
    affected: 'affected elements', countNote: 'An element can appear under several rules or viewports. This is not a count of unique issues across the whole website.',
    engineLanguage: 'Rule names and technical evidence use the test engine’s language.',
    sharedEvidence: 'Only save or share this report with people authorised to see the page evidence.',
  },
}

function dateLabel(value: string, language: Language) {
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : `${new Intl.DateTimeFormat(language === 'sv' ? 'sv-SE' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(date)} UTC`
}

function EvidenceList({ nodes, lang }: { nodes: Evidence[]; lang: Language }) {
  const t = messages[lang]
  return <div className="report-evidence-list">{nodes.map((node, index) => <div className="report-evidence" key={`${node.target.join('|')}-${index}`}>
    <p className="report-label">{t.selector}</p>
    <pre><code>{node.target.join(' → ') || '—'}</code></pre>
    <p className="report-label">{t.snippet}</p>
    <pre><code>{node.html}</code></pre>
    {node.failureSummary && <><p className="report-label">{t.reason}</p><p className="report-technical">{node.failureSummary}</p></>}
  </div>)}</div>
}

function CheckDetails({ finding, lang }: { finding: Finding; lang: Language }) {
  const t = messages[lang]
  return <details className="report-check">
    <summary><span>{finding.title}</span><span className="report-muted">{finding.count} {t.affected}</span></summary>
    <div className="report-check-body">
      <p>{finding.description}</p>
      <p><strong>{t.guidance}:</strong> {finding.guidance[lang]}</p>
      <p><a href={finding.helpUrl} target="_blank" rel="noopener noreferrer">{t.reference}: {finding.id}</a></p>
      <EvidenceList nodes={finding.nodes} lang={lang} />
    </div>
  </details>
}

export default function ReportView({ report, lang = 'sv' }: { report: ScanReport; lang?: Language }) {
  const t = messages[lang]
  const stats = [
    [t.completed, report.summary.completed], [t.failed, report.summary.failed],
    [t.rules, report.summary.failedRules], [t.elements, report.summary.affectedElements],
    [t.review, report.summary.reviewChecks], [t.passed, report.summary.passedChecks],
  ] as const
  function downloadReport() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `legibly-report-${report.createdAt.slice(0, 10)}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <article className="report-view" lang={lang}>
    <header className="report-intro">
      <p className="report-eyebrow">Legibly · {t.date}: <time dateTime={report.createdAt}>{dateLabel(report.createdAt, lang)}</time></p>
      <h1>{t.title}</h1>
      <p className="report-intro-copy">{t.limitations}</p>
      <button type="button" className="legibly-button legibly-button-secondary" onClick={downloadReport}>{t.download}</button>
      <p className="report-muted report-small">{t.sharedEvidence}</p>
    </header>

    <section aria-label={t.scope} className="report-section">
      <h2>{t.scope}</h2>
      <p><strong>{t.selected}:</strong> {report.scope.selectedUrls.length}</p>
      <ul className="report-url-list">{report.scope.selectedUrls.map(url => <li key={url}><code>{url}</code></li>)}</ul>
      <dl className="report-stats">{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p className="report-muted report-small">{t.countNote}</p>
      {report.summary.failed > 0 && <p className="report-notice">{t.failureNotice}</p>}
      {report.scope.notTested.length > 0 && <div className="report-not-tested"><h3>{t.untested}</h3><ul>{report.scope.notTested.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></div>}
    </section>

    <section className="report-section" aria-labelledby="report-findings">
      <h2 id="report-findings">{t.findings}</h2>
      {report.summary.completed === 0 ? <p className="report-notice">{t.noneCompleted}</p> : report.groups.length === 0 ? <p className="report-notice">{t.noFindings} {t.limitations}</p> : <>
        <p>{t.grouped}</p>
        <p className="report-muted report-small">{t.engineLanguage}</p>
        <div className="report-findings">{report.groups.map(group => <details className="report-finding" key={group.key}>
          <summary><span><strong>{group.title}</strong><span className="report-rule-id">{group.ruleId}</span></span><span className="report-badge">{group.affectedElements} {t.affected}</span></summary>
          <div className="report-check-body">
            <h3>{t.guidance}</h3><p>{group.guidance[lang]}</p>
            <p><a href={group.helpUrl} target="_blank" rel="noopener noreferrer">{t.reference}: {group.ruleId}</a></p>
            <p className="report-small"><strong>{t.tags}:</strong> {group.tags.join(', ')}</p>
            <h3>{t.occurrences}</h3>
            {group.occurrences.map((occurrence, index) => <section className="report-occurrence" key={`${occurrence.url}-${occurrence.viewport}-${occurrence.state}-${index}`}>
              <h4>{occurrence.url}</h4>
              <p className="report-muted">{t[occurrence.viewport]} · {occurrence.state === 'initial page state' ? t.initial : occurrence.state} · {occurrence.count} {t.affected}</p>
              <EvidenceList nodes={occurrence.nodes} lang={lang} />
            </section>)}
          </div>
        </details>)}</div>
      </>}
    </section>

    <section className="report-section" aria-labelledby="report-pages">
      <h2 id="report-pages">{t.pageChecks}</h2>
      {report.pages.map((page, index) => <section className="report-page" key={`${page.url}-${page.viewport.name}-${page.state}-${index}`}>
        <h3>{page.url}</h3>
        <dl className="report-metadata">
          <div><dt>{t.original}</dt><dd>{page.url}</dd></div>
          <div><dt>{t.final}</dt><dd>{page.finalUrl || '—'}</dd></div>
          <div><dt>{t.scanned}</dt><dd><time dateTime={page.scannedAt}>{dateLabel(page.scannedAt, lang)}</time></dd></div>
          <div><dt>{t.viewport}</dt><dd>{t[page.viewport.name]} · {page.viewport.width} × {page.viewport.height} px</dd></div>
          <div><dt>{t.state}</dt><dd>{page.state === 'initial page state' ? t.initial : page.state}</dd></div>
          <div><dt>{t.engine}</dt><dd>{page.engine.name} {page.engine.version}</dd></div>
          <div><dt>{t.tags}</dt><dd>{page.engine.tags.join(', ')}</dd></div>
        </dl>
        {page.status !== 'completed' ? <div className="report-notice" role="status"><strong>{page.status === 'timeout' ? t.timeout : page.status === 'blocked' ? t.blocked : t.pageFailed}</strong><p>{page.error || t.failureNotice}</p></div> : <>
          <p className="report-page-counts">{page.failedRuleCount} {t.rules.toLowerCase()} · {page.affectedElementCount} {t.affected}</p>
          <section className="report-review"><h4>{t.review} ({page.incomplete.length})</h4><p>{t.reviewIntro}</p>{page.incomplete.map(finding => <CheckDetails key={finding.id} finding={finding} lang={lang} />)}</section>
          <details className="report-passes"><summary>{t.passed} ({page.passes.length})</summary><p>{t.passedIntro}</p><ul>{page.passes.map(check => <li key={check.id}><strong>{check.id}</strong> — {check.title}</li>)}</ul></details>
        </>}
        {page.notTested.length > 0 && <details className="report-passes"><summary>{t.untested}</summary><ul>{page.notTested.map((item, i) => <li key={`${item}-${i}`}>{item}</li>)}</ul></details>}
      </section>)}
    </section>
  </article>
}

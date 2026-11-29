'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { trackMetric } from '@/lib/analytics'
import type { FormEvent } from 'react'
import {
  CHECKLIST, DEFAULT_SPACING, DOCUMENTATION_LIMITS, DOCUMENTATION_SOURCES, EMPTY_INFORMATION,
  REFLOW_WIDTH, SPACING_RANGES, applySpacingPreset, buildChecklistReport, checklistMarkdown, generateInformationDraft,
  hasPreviewOverflow, spacingStyles,
} from '@/lib/documentation'
import type { AssessmentStatus, CheckStatus, ChecklistReport, DocumentationLocale, InformationDraft, InformationInput, InformationKind, SpacingSettings } from '@/lib/documentation'

type Props = { slug: string; lang: DocumentationLocale }
const stack = { display: 'grid', gap: 16, minWidth: 0 } as const
const row = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 } as const
const field = { display: 'grid', gap: 6, minWidth: 0 } as const
const inset = { padding: 20, border: '1px solid #ddd', borderRadius: 8, minWidth: 0 } as const
const inputStyle = { width: '100%', minHeight: 44, padding: 10, font: 'inherit', border: '1px solid #aaa', borderRadius: 6, color: '#171717', background: '#fff' } as const
const statusText: Record<CheckStatus, Record<DocumentationLocale, string>> = {
  'not-tested': { sv: 'Inte testat', en: 'Not tested' }, pass: { sv: 'Inga problem observerade', en: 'No issue observed' }, fail: { sv: 'Problem observerat', en: 'Issue observed' }, review: { sv: 'Behöver granskas', en: 'Needs review' },
}
function download(value: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([value], { type }))
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
function Sources({ sources }: { sources: { title: string; url: string }[] }) {
  return <ul style={{ paddingLeft: 24 }}>{sources.map(source => <li key={source.url}><a href={source.url} rel="noreferrer">{source.title}</a></li>)}</ul>
}
function Privacy({ lang }: { lang: DocumentationLocale }) {
  return <p className="tool-muted">{lang === 'sv' ? 'Dina uppgifter stannar i den här flikens minne. Inga uppgifter skickas, sparas automatiskt eller läggs i adressen. Export sker endast när du väljer det.' : 'Your input stays in this tab’s memory. Nothing is sent, automatically saved or placed in the URL. Export happens only when you choose it.'}</p>
}

function SpacingTool({ lang }: { lang: DocumentationLocale }) {
  const sv = lang === 'sv', id = useId()
  const sample = sv ? 'En tydlig sida hjälper fler att läsa och förstå. Prova att ändra avstånden och kontrollera att hela texten fortfarande går att nå.\n\nEtt längre stycke behöver få växa när användaren förstorar texten. Sidan ska inte dölja viktig information bara för att texten tar mer plats.' : 'A clear page helps more people read and understand. Adjust the spacing and check that the full text is still available.\n\nA longer paragraph needs room to grow when a reader enlarges the text. Important information should not disappear just because the text takes more space.'
  const [text, setText] = useState(sample), [settings, setSettings] = useState<SpacingSettings>({ ...DEFAULT_SPACING })
  const [wrap, setWrap] = useState(true), [measurement, setMeasurement] = useState({ width: 0, overflow: false })
  const [message, setMessage] = useState('')
  const preview = useRef<HTMLElement>(null)
  const styles = spacingStyles(settings)
  useEffect(() => {
    const element = preview.current
    if (!element) return
    const measure = () => setMeasurement({ width: Math.round(element.clientWidth), overflow: hasPreviewOverflow(element.clientWidth, element.scrollWidth) })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    const frame = requestAnimationFrame(measure)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [settings, text, wrap])
  const labels: Record<keyof SpacingSettings, string> = {
    fontSize: sv ? 'Textstorlek (px)' : 'Font size (px)', width: sv ? 'Önskad bredd (CSS-px)' : 'Requested width (CSS px)',
    lineHeight: sv ? 'Radhöjd (gånger textstorlek)' : 'Line height (times font size)', paragraphSpacing: sv ? 'Avstånd efter stycken (em)' : 'Spacing after paragraphs (em)',
    letterSpacing: sv ? 'Bokstavsavstånd (em)' : 'Letter spacing (em)', wordSpacing: sv ? 'Ordavstånd (em)' : 'Word spacing (em)',
  }
  return <section className="tool-panel" style={stack}>
    <label style={field} htmlFor={`${id}-text`}>{sv ? 'Text att prova' : 'Text to preview'}<textarea id={`${id}-text`} className="tool-input" style={inputStyle} rows={7} maxLength={DOCUMENTATION_LIMITS.preview} value={text} onChange={event => setText(event.target.value)} /></label>
    <p className="tool-muted">{sv ? 'Högst 20 000 tecken. Endast vanlig text; HTML körs inte.' : 'Up to 20,000 characters. Plain text only; HTML is not executed.'}</p>
    <div className="tool-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,230px),1fr))', gap: 16 }}>
      {(Object.keys(SPACING_RANGES) as (keyof SpacingSettings)[]).map(key => <label key={key} style={field} htmlFor={`${id}-${key}`}><span>{labels[key]}: <output>{settings[key]}</output></span><input id={`${id}-${key}`} type="range" min={SPACING_RANGES[key].min} max={SPACING_RANGES[key].max} step={SPACING_RANGES[key].step} value={settings[key]} onChange={event => setSettings(current => ({ ...current, [key]: Number(event.target.value) }))} /></label>)}
    </div>
    <label style={{ ...row, minHeight: 44 }}><input type="checkbox" checked={wrap} onChange={event => setWrap(event.target.checked)} />{sv ? 'Tillåt radbrytning även i långa ord' : 'Allow wrapping inside long words'}</label>
    <div className="tool-buttons" style={row}><button type="button" className="legibly-button" onClick={() => { setSettings(current => applySpacingPreset(current)); trackMetric({ event: 'tool_success', locale: lang, toolId: 30 }); setMessage(sv ? 'De fyra WCAG-avstånden har valts. Textstorlek och bredd har inte ändrats.' : 'The four WCAG spacing values are selected. Font size and width were not changed.') }}>{sv ? 'Prova WCAG-avstånden' : 'Apply WCAG spacing'}</button><button type="button" className="legibly-button legibly-button-secondary" onClick={() => { setSettings(current => ({ ...current, width: REFLOW_WIDTH })); trackMetric({ event: 'tool_success', locale: lang, toolId: 30 }); setMessage(sv ? 'Bredden är satt till 320 CSS-pixlar. Övriga inställningar är oförändrade.' : 'Width is set to 320 CSS pixels. Other settings are unchanged.') }}>{sv ? 'Prova 320 CSS-pixlar' : 'Try 320 CSS pixels'}</button><button type="button" className="legibly-button legibly-button-secondary" onClick={() => { setSettings({ ...DEFAULT_SPACING }); setMessage(sv ? 'Inställningarna har återställts. Din text behålls.' : 'Settings reset. Your text is kept.') }}>{sv ? 'Återställ inställningar' : 'Reset settings'}</button></div>
    <p role="status">{message}</p>
    <div className="tool-result" style={inset}>
      <h2 style={{ fontSize: 22, lineHeight: 1.3 }}>{sv ? 'Lokal förhandsvisning' : 'Local preview'}</h2>
      <p className="tool-muted">{sv ? 'Faktisk bredd' : 'Actual width'}: {measurement.width || '—'} CSS px. {sv ? 'På en smal skärm begränsas bredden till det utrymme som finns.' : 'On a narrow screen the width is limited to the available space.'}</p>
      <div style={{ maxWidth: '100%', overflowX: 'auto', paddingBlock: 12 }} tabIndex={measurement.overflow ? 0 : undefined} aria-label={sv ? 'Textförhandsvisning, rulla vid behov' : 'Text preview, scroll if needed'}>
        <article ref={preview} lang={lang} style={{ width: styles.width, maxWidth: '100%', fontSize: styles.fontSize, lineHeight: styles.lineHeight, letterSpacing: styles.letterSpacing, wordSpacing: styles.wordSpacing, overflowWrap: wrap ? 'anywhere' : 'normal', minWidth: 0, color: '#171717', background: '#fff' }}>
          {text.trim() ? text.split(/\n\s*\n/).map((paragraph, index) => <p key={index} style={{ margin: 0, marginBottom: styles.paragraphMargin, font: 'inherit', letterSpacing: 'inherit', wordSpacing: 'inherit', whiteSpace: 'pre-wrap', overflowWrap: wrap ? 'anywhere' : 'normal' }}>{paragraph}</p>) : <p>{sv ? 'Skriv eller klistra in text för att se en förhandsvisning.' : 'Type or paste text to see a preview.'}</p>}
        </article>
      </div>
      <p>{measurement.overflow ? (sv ? 'Varning för vidare granskning: förhandsvisningen har sidledes överflöde. Kontrollera sammanhanget och om all text går att nå; detta är inte ett automatiskt WCAG-underkännande.' : 'Review warning: the preview has horizontal overflow. Inspect the context and access to all content; this is not an automatic WCAG failure.') : (sv ? 'Inget sidledes överflöde har mätts i just denna textförhandsvisning. Det bedömer inte din webbplats eller dess funktioner.' : 'No horizontal overflow was measured in this text preview. This does not evaluate your website or its functions.')}</p>
    </div>
    <Privacy lang={lang} />
    <section style={stack}><h2 style={{ fontSize: 24 }}>{sv ? 'Vad ska du titta efter?' : 'What should you inspect?'}</h2><ul style={{ paddingLeft: 24 }}><li>{sv ? 'Leta efter text som klipps eller överlappar och kontroller som döljs när utrymmet ökar.' : 'Look for clipped or overlapping text and controls hidden as text expands.'}</li><li>{sv ? 'Prova den riktiga sidan med ett lämpligt användarverktyg. Den här förhandsvisningen innehåller inte webbplatsens menyer, layout eller interaktioner.' : 'Test the real page with an appropriate user tool. This preview does not include the website’s menus, layout or interactions.'}</li><li>{sv ? '320 CSS-pixlar motsvarar exempelvis 1280 pixlar vid 400 procent zoom. Innehåll som behöver två dimensioner kan ha undantag.' : '320 CSS pixels is equivalent, for example, to 1280 pixels at 400 percent zoom. Content requiring two dimensions may have exceptions.'}</li></ul><p>{sv ? 'WCAG 1.4.12 kräver att innehållet kan tåla användarens ändrade avstånd, inte att dessa värden är webbplatsens standard. För språk eller skriftsystem där någon egenskap inte används gäller ett undantag.' : 'WCAG 1.4.12 concerns content tolerating user-adjusted spacing, not using these values as the website’s default. An exception applies where a language or script does not use a property.'}</p><Sources sources={[DOCUMENTATION_SOURCES.spacing, DOCUMENTATION_SOURCES.reflow]} /></section>
  </section>
}

function ChecklistTool({ lang }: { lang: DocumentationLocale }) {
  const sv = lang === 'sv', id = useId()
  const [scope, setScope] = useState(''), [reviewedOn, setReviewedOn] = useState(''), [environment, setEnvironment] = useState('')
  const [observations, setObservations] = useState(() => CHECKLIST.map(item => ({ id: item.id, status: 'not-tested' as CheckStatus, notes: '' })))
  const [report, setReport] = useState<ChecklistReport | null>(null), [error, setError] = useState(''), [message, setMessage] = useState('')
  function update(itemId: string, input: { status?: CheckStatus; notes?: string }) { setObservations(current => current.map(item => item.id === itemId ? { ...item, ...input } : item)); setMessage('') }
  function exportReport(format: 'json' | 'markdown') {
    setError('')
    try {
      const next = buildChecklistReport({ scope, reviewedOn, environment, observations }, lang)
      setReport(next)
      download(format === 'json' ? JSON.stringify(next, null, 2) : checklistMarkdown(next), `legibly-checklist.${format === 'json' ? 'json' : 'md'}`, format === 'json' ? 'application/json' : 'text/markdown;charset=utf-8')
      trackMetric({ event: 'tool_success', locale: lang, toolId: 31 })
      setMessage(sv ? 'Ditt kontrollunderlag har exporterats. Inga uppgifter skickades.' : 'Your check record was exported. No information was sent.')
    } catch (issue) { trackMetric({ event: 'tool_error', locale: lang, toolId: 31, code: 'invalid_input' }); setError(issue instanceof Error ? issue.message : (sv ? 'Kontrollera uppgifterna.' : 'Check your input.')) }
  }
  return <section className="tool-panel" style={stack}>
    <label style={field} htmlFor={`${id}-scope`}>{sv ? 'Vad ska du testa? Ange sidor, uppgift och tillstånd.' : 'What will you test? Record pages, task and states.'}<textarea id={`${id}-scope`} style={inputStyle} rows={3} maxLength={DOCUMENTATION_LIMITS.field} value={scope} onChange={event => setScope(event.target.value)} /></label>
    <div className="tool-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,230px),1fr))', gap: 16 }}><label style={field} htmlFor={`${id}-date`}>{sv ? 'Faktiskt testdatum (valfritt)' : 'Actual test date (optional)'}<input id={`${id}-date`} type="date" style={inputStyle} value={reviewedOn} onChange={event => setReviewedOn(event.target.value)} /></label><label style={field} htmlFor={`${id}-environment`}>{sv ? 'Webbläsare, hjälpmedel och miljö' : 'Browser, assistive technology and environment'}<input id={`${id}-environment`} style={inputStyle} maxLength={DOCUMENTATION_LIMITS.field} value={environment} onChange={event => setEnvironment(event.target.value)} /></label></div>
    <p>{sv ? 'En tom lista är inte ett godkänt test. Dokumentera vad du faktiskt provat och välj ”Inte testat” när underlag saknas.' : 'An empty checklist is not a passing test. Record what you actually tried and choose “Not tested” when evidence is missing.'}</p>
    {CHECKLIST.map((item, index) => <fieldset key={item.id} style={inset}><legend style={{ paddingInline: 6, fontWeight: 650 }}>{index + 1}. {item.title[lang]}</legend><div style={stack}><p className="tool-muted">{item.category[lang]}</p><p>{item.procedure[lang]}</p><label style={field} htmlFor={`${id}-${item.id}-status`}>{sv ? 'Din observation' : 'Your observation'}<select id={`${id}-${item.id}-status`} style={inputStyle} value={observations[index].status} onChange={event => update(item.id, { status: event.target.value as CheckStatus })}>{(Object.keys(statusText) as CheckStatus[]).map(status => <option key={status} value={status}>{statusText[status][lang]}</option>)}</select></label><label style={field} htmlFor={`${id}-${item.id}-notes`}>{sv ? 'Belägg och anteckningar' : 'Evidence and notes'}<textarea id={`${id}-${item.id}-notes`} style={inputStyle} rows={2} maxLength={DOCUMENTATION_LIMITS.notes} value={observations[index].notes} onChange={event => update(item.id, { notes: event.target.value })} /></label><p className="tool-muted">{item.evidence[lang]}</p></div></fieldset>)}
    <div className="tool-buttons" style={row}><button type="button" className="legibly-button" onClick={() => exportReport('markdown')}>{sv ? 'Exportera Markdown' : 'Export Markdown'}</button><button type="button" className="legibly-button legibly-button-secondary" onClick={() => exportReport('json')}>{sv ? 'Exportera JSON' : 'Export JSON'}</button><button type="button" className="legibly-button legibly-button-secondary" onClick={() => { setObservations(CHECKLIST.map(item => ({ id: item.id, status: 'not-tested', notes: '' }))); setReport(null); setMessage(sv ? 'Observationer och anteckningar har återställts.' : 'Observations and notes reset.') }}>{sv ? 'Återställ observationer' : 'Reset observations'}</button></div>
    {error && <p role="alert" style={{ color: '#a20c0c' }}>{error}</p>}<p role="status">{message}</p>
    {report && <p>{report.limitation}</p>}
    <Privacy lang={lang} />
    <section style={stack}><h2 style={{ fontSize: 24 }}>{sv ? 'En startpunkt, inte en fullständig utvärdering' : 'A starting point, not a complete evaluation'}</h2><p>{sv ? 'Checklistan vägleder dina egna tester. Olika webbplatser behöver olika uppgifter, tillstånd och hjälpmedel. Resultaten är dina observationer och avgör inte om hela webbplatsen eller verksamheten uppfyller en standard eller lag.' : 'This checklist guides your own testing. Different websites need different tasks, states and assistive technologies. Results are your observations and do not determine whether a whole website or organisation meets a standard or law.'}</p><Sources sources={[DOCUMENTATION_SOURCES.checks, DOCUMENTATION_SOURCES.spacing, DOCUMENTATION_SOURCES.reflow]} /></section>
  </section>
}

function InformationTool({ lang }: { lang: DocumentationLocale }) {
  const sv = lang === 'sv', id = useId()
  const [input, setInput] = useState<InformationInput>({ ...EMPTY_INFORMATION })
  const [draft, setDraft] = useState<InformationDraft | null>(null), [error, setError] = useState(''), [message, setMessage] = useState(''), [dirty, setDirty] = useState(false)
  function change<K extends keyof InformationInput>(key: K, value: InformationInput[K]) { setInput(current => ({ ...current, [key]: value })); setDirty(true); setMessage('') }
  function generate(event: FormEvent) {
    event.preventDefault(); setError('')
    try { setDraft(generateInformationDraft(input, lang)); trackMetric({ event: 'tool_success', locale: lang, toolId: 32 }); setDirty(false); setMessage(sv ? 'Ett utkast har skapats från dina uppgifter. Granska texten innan publicering.' : 'A draft was created from your input. Review it before publication.') }
    catch (issue) { trackMetric({ event: 'tool_error', locale: lang, toolId: 32, code: 'invalid_input' }); setError(issue instanceof Error ? issue.message : (sv ? 'Kontrollera uppgifterna.' : 'Check your input.')) }
  }
  function textField(key: keyof Omit<InformationInput, 'kind' | 'assessmentStatus' | 'assessmentConfirmed'>, label: string, rows = 3, required = false) {
    return <label key={key} style={field} htmlFor={`${id}-${key}`}>{label}{required ? (sv ? ' (behövs)' : ' (required)') : ''}<textarea id={`${id}-${key}`} style={inputStyle} rows={rows} maxLength={DOCUMENTATION_LIMITS.field} value={input[key]} onChange={event => change(key, event.target.value)} /></label>
  }
  return <section className="tool-panel" style={stack}>
    <form onSubmit={generate} style={stack} noValidate>
      <label style={field} htmlFor={`${id}-kind`}>{sv ? 'Vilken sorts dokument behöver du?' : 'Which document do you need?'}<select id={`${id}-kind`} style={inputStyle} value={input.kind} onChange={event => change('kind', event.target.value as InformationKind)}><option value="voluntary">{sv ? 'Frivillig tillgänglighetsinformation' : 'Voluntary accessibility information'}</option><option value="public-sector">{sv ? 'Svensk offentlig sektor: DOS-redogörelse' : 'Swedish public sector: DOS statement'}</option><option value="eaa-service">{sv ? 'Tjänst som omfattas av EAA: tjänsteinformation' : 'Service covered by the EAA: service information'}</option></select></label>
      <p>{input.kind === 'public-sector' ? (sv ? 'Denna mall är för svenska aktörer som omfattas av DOS-lagen. Digg kräver en tillgänglig meddelandefunktion; enbart telefon eller e-post räcker inte.' : 'This template is for Swedish organisations covered by the DOS Act. Digg requires an accessible feedback function; telephone or email alone is insufficient.') : input.kind === 'eaa-service' ? (sv ? 'Den här mallen följer svenska PTS vägledning. EAA-information gäller berörda tjänster och är inte samma dokument som offentlig sektors DOS-redogörelse. Alla företagswebbplatser omfattas inte. Kontrollera tillämpning, undantag och övergångsregler separat.' : 'This template follows Swedish PTS guidance. EAA information concerns covered services and differs from a public-sector DOS statement. Not every business website is covered. Assess applicability, exemptions and transitions separately.') : (sv ? 'Använd frivillig information för att beskriva faktiskt arbete och begränsningar. Den ersätter inte ett lagstadgat dokument när ett sådant krävs.' : 'Use voluntary information to describe actual work and limitations. It does not replace a statutory document where one is required.')}</p>
      <Sources sources={input.kind === 'public-sector' ? [DOCUMENTATION_SOURCES.publicStatement] : input.kind === 'eaa-service' ? [DOCUMENTATION_SOURCES.eaaInformation, DOCUMENTATION_SOURCES.eaaScope] : [DOCUMENTATION_SOURCES.checks]} />
      {textField('organisation', sv ? 'Organisationens namn' : 'Organisation name', 1, true)}
      {textField('scope', sv ? 'Vilka webbplatser, appar eller delar gäller texten?' : 'Which websites, apps or parts does the text cover?', 2, true)}
      {textField('contact', sv ? 'Kontakt och hjälp: ange en verklig kontaktväg' : 'Contact and help: provide a real contact route', 2, true)}
      {textField('feedbackUrl', sv ? 'HTTP(S)-adress till tillgänglig meddelandefunktion' : 'HTTP(S) URL of accessible feedback function', 1, input.kind === 'public-sector')}
      {input.kind === 'eaa-service' && <>{textField('serviceDescription', sv ? 'Beskriv tjänsten, hur den fungerar och används' : 'Describe the service, how it works and is used', 4, true)}{textField('requirements', sv ? 'Vilka krav är faktiskt tillämpliga?' : 'Which requirements actually apply?', 4, true)}{textField('howMet', sv ? 'Hur uppfyller tjänsten dessa krav? Ange underlag.' : 'How does the service meet these requirements? Supply evidence.', 4, true)}{textField('qualityAssurance', sv ? 'Hur kontrollerar ni detta? Faktiska metoder och rutiner.' : 'How is this checked? Actual methods and procedures.', 4, true)}</>}
      {textField('limitations', sv ? 'Kända begränsningar, berört innehåll och skäl' : 'Known limitations, affected content and reasons', 4)}
      {textField('alternatives', sv ? 'Vilka tillgängliga alternativ finns?' : 'Which accessible alternatives are available?', 3)}
      {input.kind !== 'voluntary' && textField('exemptions', sv ? 'Eventuella åberopade undantag, berörda krav och motivering' : 'Any claimed exceptions, affected requirements and justification', 3)}
      <label style={field} htmlFor={`${id}-reviewDate`}>{sv ? 'Datum för den faktiska bedömningen' : 'Date of actual assessment'}<input id={`${id}-reviewDate`} type="date" style={inputStyle} value={input.reviewDate} onChange={event => change('reviewDate', event.target.value)} /></label>
      {textField('method', sv ? 'Vilken granskning har faktiskt genomförts? Av vem eller med vilka metoder?' : 'What review was actually performed? By whom or with which methods?', 3, input.kind === 'public-sector')}
      {input.kind === 'public-sector' && <><label style={field} htmlFor={`${id}-updatedDate`}>{sv ? 'Datum för dokumentets faktiska översyn' : 'Date of the actual statement review'}<input id={`${id}-updatedDate`} type="date" style={inputStyle} value={input.updatedDate} onChange={event => change('updatedDate', event.target.value)} /></label><label style={field} htmlFor={`${id}-assessmentStatus`}>{sv ? 'Organisationens egen genomförda bedömning' : 'Organisation’s own completed assessment'}<select id={`${id}-assessmentStatus`} style={inputStyle} value={input.assessmentStatus} onChange={event => { change('assessmentStatus', event.target.value as AssessmentStatus); change('assessmentConfirmed', false) }}><option value="not-assessed">{sv ? 'Ingen bedömning angiven' : 'No assessment supplied'}</option><option value="partial">{sv ? 'Delvis förenlig' : 'Partially conformant'}</option><option value="not-conformant">{sv ? 'Inte förenlig' : 'Not conformant'}</option><option value="conformant">{sv ? 'Helt förenlig, enligt vår egen bedömning' : 'Fully conformant, according to our own assessment'}</option></select></label><label style={{ ...row, alignItems: 'flex-start' }}><input type="checkbox" checked={input.assessmentConfirmed} onChange={event => change('assessmentConfirmed', event.target.checked)} style={{ marginTop: 5 }} /><span>{sv ? 'Jag bekräftar att status, metod och datum kommer från organisationens genomförda bedömning. Legibly har inte verifierat dem och en automatiserad skanning räcker inte för denna slutsats.' : 'I confirm that the status, method and dates come from the organisation’s completed assessment. Legibly has not verified them and an automated scan alone is insufficient for this conclusion.'}</span></label></>}
      <p className="tool-muted">{sv ? 'Tomma frivilliga fält blir ”Inte angivet” i utkastet. De blir aldrig automatiskt ”inga brister”. Högst 4 000 tecken per textfält och 40 000 totalt.' : 'Empty optional fields become “Not supplied” in the draft. They never automatically become “no issues”. Up to 4,000 characters per field and 40,000 in total.'}</p>
      <button type="submit" className="legibly-button">{sv ? 'Skapa utkast för granskning' : 'Create draft for review'}</button>
    </form>
    {error && <p role="alert" style={{ color: '#a20c0c' }}>{error}</p>}<p role="status">{message}</p>
    {draft && <section className="tool-result" style={{ ...stack, ...inset }}><h2 style={{ fontSize: 24 }}>{sv ? 'Utkast, inte ett intyg' : 'Draft, not a certificate'}</h2>{dirty && <p>{sv ? 'Uppgifterna har ändrats. Skapa ett nytt utkast innan du exporterar den nya versionen.' : 'Input has changed. Create a new draft before exporting the new version.'}</p>}<pre tabIndex={0} aria-label={sv ? 'Textutkast' : 'Draft text'} style={{ maxWidth: '100%', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', font: 'inherit' }}>{draft.markdown}</pre><div style={row}><button type="button" className="legibly-button" disabled={dirty} onClick={() => { download(draft.markdown, 'legibly-accessibility-draft.md', 'text/markdown;charset=utf-8'); setMessage(sv ? 'Utkastet har exporterats som Markdown.' : 'Draft exported as Markdown.') }}>{sv ? 'Exportera Markdown' : 'Export Markdown'}</button><button type="button" className="legibly-button legibly-button-secondary" disabled={dirty} onClick={() => { download(JSON.stringify(draft, null, 2), 'legibly-accessibility-draft.json', 'application/json'); setMessage(sv ? 'Utkast och uppgifter har exporterats som JSON.' : 'Draft and input exported as JSON.') }}>{sv ? 'Exportera JSON' : 'Export JSON'}</button></div><ul style={{ paddingLeft: 24 }}>{draft.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></section>}
    <Privacy lang={lang} />
    <section style={stack}><h2 style={{ fontSize: 24 }}>{sv ? 'Så används utkastet' : 'How to use the draft'}</h2><p>{sv ? 'Granska tillämplighet och varje påstående mot verkligt underlag. Ordna en tillgänglig publicering och faktiska kontakt- och stödvägar. Tjänsteinformation enligt EAA behöver även hållas tillgänglig i tal och skrift och tillsammans med tjänsten; en nedladdad textfil ordnar inte detta.' : 'Review applicability and every claim against actual evidence. Arrange accessible publication and real contact and support channels. EAA service information also needs written and oral access alongside the service; downloading a text file does not provide this.'}</p><Sources sources={[DOCUMENTATION_SOURCES.publicStatement, DOCUMENTATION_SOURCES.eaaInformation, DOCUMENTATION_SOURCES.eaaScope]} /></section>
  </section>
}

export default function DocumentationTool({ slug, lang }: Props) {
  if (slug === 'text-spacing') return <SpacingTool lang={lang} />
  if (slug === 'testing-checklist') return <ChecklistTool lang={lang} />
  if (slug === 'accessibility-information') return <InformationTool lang={lang} />
  return <p>{lang === 'sv' ? 'Det här verktyget finns inte.' : 'This tool does not exist.'}</p>
}

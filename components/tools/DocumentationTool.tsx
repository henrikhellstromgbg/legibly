'use client'
import { Disclosure, DisclosureSummary } from '@/components/ui/disclosure'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Button as UIButton } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { trackMetric } from '@/lib/analytics'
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
  'not-tested': { sv: 'Inte testat', en: 'Not tested' }, pass: { sv: 'OK', en: 'OK' }, fail: { sv: 'Problem', en: 'Problem' }, review: { sv: 'Osäker', en: 'Unsure' },
}
const checklistSummary: Record<string, Record<DocumentationLocale, string>> = {
  keyboard: { sv: 'Prova sidan utan mus. Når du allt?', en: 'Use the page without a mouse. Can you reach everything?' },
  focus: { sv: 'Tabba genom sidan. Syns det var du är?', en: 'Tab through the page. Can you see where you are?' },
  structure: { sv: 'Lyssna på rubrikerna med en skärmläsare. Beskriver de sidan?', en: 'Hear the headings with a screen reader. Do they describe the page?' },
  names: { sv: 'Läs länkar, knappar och bildtexter. Framgår syftet?', en: 'Read links, buttons and image text. Is their purpose clear?' },
  forms: { sv: 'Prova formulär i en säker testmiljö. Förstår du vad du ska fylla i?', en: 'Try forms in a safe test setup. Is it clear what to enter?' },
  zoom: { sv: 'Förstora sidan och gör fönstret smalt. Går allt att nå?', en: 'Zoom in and narrow the window. Can you still reach everything?' },
  spacing: { sv: 'Öka textens avstånd. Syns all text och alla knappar?', en: 'Increase text spacing. Are all words and buttons still shown?' },
  contrast: { sv: 'Prova färgparen. Förstår du också sidan utan färg?', en: 'Check colour pairs. Does the page also make sense without colour?' },
  media: { sv: 'Prova filmer och ljud. Finns text och går rörelse att pausa?', en: 'Try video and sound. Is there text, and can you pause motion?' },
  content: { sv: 'Be en läsare prova en viktig uppgift. Är nästa steg tydligt?', en: 'Ask a reader to try a key task. Is the next step clear?' },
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
  return <p className="tool-muted">{lang === 'sv' ? 'Dina uppgifter stannar i din webbläsare.' : 'Your input stays in this browser.'}</p>
}
function Method({ lang, children, spacing = false }: { lang: DocumentationLocale; children: ReactNode; spacing?: boolean }) {
  return <Disclosure unstyled><DisclosureSummary unstyled>{lang === 'sv' ? (spacing ? 'Så testar du' : 'Så räknar vi') : (spacing ? 'How to test' : 'How this works')}</DisclosureSummary><div style={{ ...stack, paddingTop: 16 }}>{children}</div></Disclosure>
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
    fontSize: sv ? 'Textstorlek (px)' : 'Text size (px)', width: sv ? 'Bredd (px)' : 'Width (px)',
    lineHeight: sv ? 'Radavstånd' : 'Line spacing', paragraphSpacing: sv ? 'Avstånd efter stycken' : 'Space after paragraphs',
    letterSpacing: sv ? 'Bokstavsavstånd' : 'Letter spacing', wordSpacing: sv ? 'Ordavstånd' : 'Word spacing',
  }
  return <section className="tool-panel" style={stack}>
    <Label unstyled style={field} htmlFor={`${id}-text`}>{sv ? 'Din text' : 'Your text'}<Textarea unstyled id={`${id}-text`} className="tool-input" style={inputStyle} rows={5} maxLength={DOCUMENTATION_LIMITS.preview} value={text} onChange={event => setText(event.target.value)} /></Label>
    <section className="tool-result" data-tool-result style={inset}>
      <h2 style={{ fontSize: 22 }}>{sv ? 'Resultat' : 'Result'}</h2>
      <p role="status">{measurement.overflow ? (sv ? 'Texten går utanför rutan.' : 'The text extends past the box.') : (sv ? 'Ingen text klipps.' : 'No text is cut off.')}</p>
      <div style={{ maxWidth: '100%', overflowX: 'auto', paddingBlock: 12 }} tabIndex={measurement.overflow ? 0 : undefined} aria-label={sv ? 'Text att prova' : 'Text preview'}>
        <article data-copy-exclude ref={preview} lang={lang} style={{ width: styles.width, maxWidth: '100%', fontSize: styles.fontSize, lineHeight: styles.lineHeight, letterSpacing: styles.letterSpacing, wordSpacing: styles.wordSpacing, overflowWrap: wrap ? 'anywhere' : 'normal', minWidth: 0, color: '#171717', background: '#fff' }}>
          {text.trim() ? text.split(/\n\s*\n/).map((paragraph, index) => <p key={index} style={{ margin: 0, marginBottom: styles.paragraphMargin, font: 'inherit', letterSpacing: 'inherit', wordSpacing: 'inherit', whiteSpace: 'pre-wrap', overflowWrap: wrap ? 'anywhere' : 'normal' }}>{paragraph}</p>) : <p>{sv ? 'Skriv text för att se resultatet.' : 'Enter text to see the result.'}</p>}
        </article>
      </div>
    </section>
    <div className="tool-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,230px),1fr))', gap: 16 }}>
      {(Object.keys(SPACING_RANGES) as (keyof SpacingSettings)[]).map(key => <Label unstyled key={key} style={field} htmlFor={`${id}-${key}`}><span>{labels[key]}: <output>{settings[key].toLocaleString(lang)}</output></span><Input unstyled id={`${id}-${key}`} type="range" min={SPACING_RANGES[key].min} max={SPACING_RANGES[key].max} step={SPACING_RANGES[key].step} value={settings[key]} onChange={event => setSettings(current => ({ ...current, [key]: Number(event.target.value) }))} /></Label>)}
    </div>
    <Label unstyled style={{ ...row, minHeight: 44 }}><Checkbox unstyled type="checkbox" checked={wrap} onChange={event => setWrap(event.target.checked)} />{sv ? 'Bryt även långa ord' : 'Wrap long words too'}</Label>
    <div className="tool-buttons" style={row}><UIButton variant="unstyled" type="button" className="legibly-button" onClick={() => { setSettings(current => applySpacingPreset(current)); trackMetric({ event: 'tool_success', locale: lang, toolId: 30 }); setMessage(sv ? 'Avstånden har ändrats.' : 'Text spacing changed.') }}>{sv ? 'Prova WCAG-avstånd' : 'Try WCAG spacing'}</UIButton><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => { setSettings(current => ({ ...current, width: REFLOW_WIDTH })); trackMetric({ event: 'tool_success', locale: lang, toolId: 30 }); setMessage(sv ? 'Rutan är nu 320 pixlar bred.' : 'The box is now 320 pixels wide.') }}>{sv ? 'Prova smal skärm' : 'Try a narrow screen'}</UIButton><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => { setSettings({ ...DEFAULT_SPACING }); setMessage(sv ? 'Valen har återställts.' : 'Settings reset.') }}>{sv ? 'Återställ' : 'Reset'}</UIButton></div>
    <p role="status">{message}</p>
    <Privacy lang={lang} />
    <Method lang={lang} spacing>
      <ul style={{ paddingLeft: 24 }}>
        <li>{sv ? 'Leta efter text som klipps eller överlappar. Kontrollera att alla ord och knappar går att nå.' : 'Look for text that is cut off or overlaps. Check that you can reach all words and buttons.'}</li>
        <li>{sv ? 'Prova också den riktiga sidan. Den här rutan innehåller bara din text, inte sidans menyer eller funktioner.' : 'Test the real page too. This box contains only your text, not the page’s menus or features.'}</li>
        <li>{sv ? 'Smal skärm ger en bredd på 320 CSS-pixlar. Det motsvarar till exempel 1280 pixlar vid 400 procent zoom. Kartor och vissa tabeller kan behöva två dimensioner.' : 'The narrow-screen setting uses 320 CSS pixels. This is like 1280 pixels at 400 percent zoom. Maps and some tables may need two dimensions.'}</li>
        <li>{sv ? 'WCAG 1.4.12 kräver att innehåll tål ändrade avstånd, inte att sidan alltid har dessa avstånd. Undantag finns när ett språk inte använder en viss egenskap.' : 'WCAG 1.4.12 requires content to tolerate changed spacing, not use these values by default. Some language and script exceptions apply.'}</li>
        <li>{sv ? `Teknisk detalj: statusen mäter sidledes överflöde i just denna ruta. Faktisk bredd: ${measurement.width} CSS px. Högst 20 000 tecken. Ingen kod körs.` : `Technical detail: the status measures horizontal overflow in this box only. Actual width: ${measurement.width} CSS px. Up to 20,000 characters. No code is run.`}</li>
      </ul>
      <Sources sources={[DOCUMENTATION_SOURCES.spacing, DOCUMENTATION_SOURCES.reflow]} />
    </Method>
  </section>
}

function ChecklistTool({ lang }: { lang: DocumentationLocale }) {
  const sv = lang === 'sv', id = useId()
  const [scope, setScope] = useState(''), [reviewedOn, setReviewedOn] = useState(''), [environment, setEnvironment] = useState('')
  const [observations, setObservations] = useState(() => CHECKLIST.map(item => ({ id: item.id, status: 'not-tested' as CheckStatus, notes: '' })))
  const [report, setReport] = useState<ChecklistReport | null>(null), [error, setError] = useState(''), [message, setMessage] = useState('')
  const tested = observations.filter(item => item.status !== 'not-tested').length
  function update(itemId: string, input: { status?: CheckStatus; notes?: string }) { setObservations(current => current.map(item => item.id === itemId ? { ...item, ...input } : item)); setMessage('') }
  function exportReport(format: 'json' | 'markdown') {
    setError('')
    try {
      const next = buildChecklistReport({ scope, reviewedOn, environment, observations }, lang)
      setReport(next)
      download(format === 'json' ? JSON.stringify(next, null, 2) : checklistMarkdown(next), `legibly-checklist.${format === 'json' ? 'json' : 'md'}`, format === 'json' ? 'application/json' : 'text/markdown;charset=utf-8')
      trackMetric({ event: 'tool_success', locale: lang, toolId: 31 })
      setMessage(sv ? 'Din lista har exporterats.' : 'Your check record was exported.')
    } catch (issue) { trackMetric({ event: 'tool_error', locale: lang, toolId: 31, code: 'invalid_input' }); setError(issue instanceof Error ? issue.message : (sv ? 'Kontrollera uppgifterna.' : 'Check your input.')) }
  }
  return <section className="tool-panel" style={stack}>
    <div data-tool-result className="tool-result"><p role="status" id={`${id}-progress`}>{sv ? `${tested} av ${CHECKLIST.length} testade` : `${tested} of ${CHECKLIST.length} tested`}</p><progress aria-labelledby={`${id}-progress`} value={tested} max={CHECKLIST.length} style={{ width: '100%' }} /></div>
    <Label unstyled style={field} htmlFor={`${id}-scope`}>{sv ? 'Vad testar du?' : 'What are you testing?'}<Textarea unstyled id={`${id}-scope`} style={inputStyle} rows={2} maxLength={DOCUMENTATION_LIMITS.field} value={scope} onChange={event => setScope(event.target.value)} /></Label>
    <div className="tool-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,230px),1fr))', gap: 16 }}><Label unstyled style={field} htmlFor={`${id}-date`}>{sv ? 'Testdatum, valfritt' : 'Test date, optional'}<Input unstyled id={`${id}-date`} type="date" style={inputStyle} value={reviewedOn} onChange={event => setReviewedOn(event.target.value)} /></Label><Label unstyled style={field} htmlFor={`${id}-environment`}>{sv ? 'Webbläsare och hjälpmedel' : 'Browser and assistive tools'}<Input unstyled id={`${id}-environment`} style={inputStyle} maxLength={DOCUMENTATION_LIMITS.field} value={environment} onChange={event => setEnvironment(event.target.value)} /></Label></div>
    {CHECKLIST.map((item, index) => <fieldset key={item.id} style={inset}><legend style={{ paddingInline: 6, fontWeight: 650 }}>{index + 1}. {item.title[lang]}</legend><div style={stack}><p>{checklistSummary[item.id][lang]}</p><div style={row}><Label unstyled style={field} htmlFor={`${id}-${item.id}-status`}>{sv ? 'Ditt resultat' : 'Your result'}<NativeSelect unstyled id={`${id}-${item.id}-status`} style={inputStyle} value={observations[index].status} onChange={event => update(item.id, { status: event.target.value as CheckStatus })}>{(Object.keys(statusText) as CheckStatus[]).map(status => <option key={status} value={status}>{statusText[status][lang]}</option>)}</NativeSelect></Label></div><Label unstyled style={field} htmlFor={`${id}-${item.id}-notes`}>{sv ? 'Anteckningar' : 'Notes'}<Textarea unstyled id={`${id}-${item.id}-notes`} style={inputStyle} rows={2} maxLength={DOCUMENTATION_LIMITS.notes} value={observations[index].notes} onChange={event => update(item.id, { notes: event.target.value })} /></Label><Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Så gör du' : 'How to do it'}</DisclosureSummary><div style={{ ...stack, paddingTop: 12 }}><p>{item.procedure[lang]}</p><p>{item.evidence[lang]}</p></div></Disclosure></div></fieldset>)}
    <div className="tool-buttons" style={row}><UIButton variant="unstyled" type="button" className="legibly-button" onClick={() => exportReport('markdown')}>{sv ? 'Ladda ned text' : 'Download text'}</UIButton><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => exportReport('json')}>{sv ? 'Ladda ned JSON' : 'Download JSON'}</UIButton><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => { setObservations(CHECKLIST.map(item => ({ id: item.id, status: 'not-tested', notes: '' }))); setReport(null); setMessage(sv ? 'Listan har återställts.' : 'The checklist has been reset.') }}>{sv ? 'Återställ listan' : 'Reset checklist'}</UIButton></div>
    {error && <p role="alert" style={{ color: '#a20c0c' }}>{error}</p>}<p role="status">{message}</p>
    <Privacy lang={lang} />
    <Method lang={lang}>
      <p>{sv ? 'Välj Inte testat om du inte har provat punkten. OK betyder att du inte såg något problem i ditt test.' : 'Choose Not tested when you have not tried an item. OK means you saw no issue in your test.'}</p>
      <p>{sv ? 'Spara vad du testade, dina verktyg och vad du såg. En tom lista är inget godkänt test.' : 'Record what you tried, your tools and what you saw. An empty list is not a passing test.'}</p>
      <p>{report ? report.limitation : (sv ? 'Det här är dina egna tester. Listan avgör inte om hela webbplatsen följer en standard eller lag.' : 'These are your own tests. This list does not decide whether the whole site meets a standard or law.')}</p>
      <Sources sources={[DOCUMENTATION_SOURCES.checks, DOCUMENTATION_SOURCES.spacing, DOCUMENTATION_SOURCES.reflow]} />
    </Method>
  </section>
}

type Choice = '' | 'yes' | 'no' | 'unsure'
function InformationTool({ lang }: { lang: DocumentationLocale }) {
  const sv = lang === 'sv', id = useId()
  const [input, setInput] = useState<InformationInput>({ ...EMPTY_INFORMATION })
  const [draft, setDraft] = useState<InformationDraft | null>(null), [error, setError] = useState(''), [message, setMessage] = useState(''), [dirty, setDirty] = useState(false)
  const [publicAnswer, setPublicAnswer] = useState<Choice>(''), [serviceAnswer, setServiceAnswer] = useState<Choice>('')
  function change<K extends keyof InformationInput>(key: K, value: InformationInput[K]) { setInput(current => ({ ...current, [key]: value })); setDirty(true); setMessage('') }
  function answer(publicValue: Choice, serviceValue: Choice) {
    setPublicAnswer(publicValue); setServiceAnswer(serviceValue)
    if (publicValue === 'yes') change('kind', 'public-sector')
    else if (publicValue === 'no' && serviceValue === 'yes') change('kind', 'eaa-service')
    else if (publicValue === 'no' && serviceValue === 'no') change('kind', 'voluntary')
  }
  function generate(event: FormEvent) {
    event.preventDefault(); setError('')
    try { setDraft(generateInformationDraft(input, lang)); trackMetric({ event: 'tool_success', locale: lang, toolId: 32 }); setDirty(false); setMessage(sv ? 'Utkastet är klart. Läs igenom det före publicering.' : 'Your draft is ready. Read it before you publish.') }
    catch (issue) { trackMetric({ event: 'tool_error', locale: lang, toolId: 32, code: 'invalid_input' }); setError(issue instanceof Error ? issue.message : (sv ? 'Kontrollera uppgifterna.' : 'Check your input.')) }
  }
  function textField(key: keyof Omit<InformationInput, 'kind' | 'assessmentStatus' | 'assessmentConfirmed'>, label: string, rows = 3, required = false) {
    return <Label unstyled key={key} style={field} htmlFor={`${id}-${key}`}>{label}{required ? (sv ? ' (obligatoriskt)' : ' (required)') : ''}<Textarea unstyled id={`${id}-${key}`} style={inputStyle} rows={rows} maxLength={DOCUMENTATION_LIMITS.field} value={input[key]} aria-required={required} onChange={event => change(key, event.target.value)} /></Label>
  }
  const types: { value: InformationKind; title: string; help: string }[] = [
    { value: 'public-sector', title: sv ? 'Offentlig sektor' : 'Public sector', help: sv ? 'För en svensk offentlig webbplats eller app.' : 'For a Swedish public website or app.' },
    { value: 'eaa-service', title: sv ? 'Tjänst enligt EAA' : 'Service under the EAA', help: sv ? 'För en tjänst som omfattas av lagen.' : 'For a service covered by the Act.' },
    { value: 'voluntary', title: sv ? 'Frivillig information' : 'Voluntary information', help: sv ? 'Beskriv ert arbete och kända brister.' : 'Describe your work and known issues.' },
  ]
  function question(label: string, value: Choice, onChange: (value: Choice) => void, name: string) {
    return <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend style={{ marginBottom: 8 }}>{label}</legend><div style={row}>{(['yes', 'no', 'unsure'] as const).map(choice => <Label unstyled key={choice} style={{ ...row, minHeight: 44 }}><Input unstyled type="radio" name={`${id}-${name}`} value={choice} checked={value === choice} onChange={() => onChange(choice)} />{choice === 'yes' ? (sv ? 'Ja' : 'Yes') : choice === 'no' ? (sv ? 'Nej' : 'No') : (sv ? 'Osäker' : 'Unsure')}</Label>)}</div></fieldset>
  }
  return <section className="tool-panel" style={stack}>
    <form onSubmit={generate} style={stack} noValidate>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend style={{ marginBottom: 12, fontWeight: 700 }}>{sv ? 'Välj dokument' : 'Choose a document'}</legend><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))', gap: 12 }}>{types.map(type => <Label unstyled key={type.value} style={{ ...inset, ...field, cursor: 'pointer', borderColor: input.kind === type.value ? 'var(--lg-blue, #1e56b8)' : '#aaa' }}><span style={row}><Input unstyled type="radio" name={`${id}-kind`} value={type.value} checked={input.kind === type.value} onChange={() => change('kind', type.value)} /><strong>{type.title}</strong></span><span>{type.help}</span></Label>)}</div></fieldset>
      <Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Osäker? Svara på två frågor' : 'Unsure? Answer two questions'}</DisclosureSummary><div style={{ ...stack, paddingTop: 16 }}>
        {question(sv ? 'Är ni en offentlig myndighet eller ett offentligt ägt bolag?' : 'Are you a public authority or a publicly owned company?', publicAnswer, value => answer(value, serviceAnswer), 'public')}
        {question(sv ? 'Säljer ni en tjänst som omfattas av tillgänglighetslagen (EAA)?' : 'Do you sell a service covered by the European Accessibility Act (EAA)?', serviceAnswer, value => answer(publicAnswer, value), 'service')}
        <p role="status">{publicAnswer === 'unsure' || serviceAnswer === 'unsure' ? (sv ? 'Kontrollera vilka regler som gäller innan du väljer dokument.' : 'Check which rules apply before you choose a document.') : (sv ? 'Svaren hjälper dig välja mall. Kontrollera själv att rätt lag gäller.' : 'Your answers help choose a template. Check that the law applies to you.')}</p>
      </div></Disclosure>
      {textField('organisation', sv ? 'Organisationens namn' : 'Organisation name', 1, true)}
      {textField('scope', sv ? 'Vilka sidor eller appar gäller det?' : 'Which pages or apps does this cover?', 2, true)}
      {textField('contact', sv ? 'Hur kan ni kontaktas?' : 'How can people contact you?', 2, true)}
      {textField('feedbackUrl', sv ? 'Länk till formulär för synpunkter' : 'Link to your feedback form', 1, input.kind === 'public-sector')}
      {input.kind === 'eaa-service' && <>{textField('serviceDescription', sv ? 'Beskriv tjänsten och hur den används' : 'Describe the service and how to use it', 4, true)}{textField('requirements', sv ? 'Vilka krav gäller?' : 'Which rules apply?', 4, true)}{textField('howMet', sv ? 'Hur följer ni kraven?' : 'How do you meet the rules?', 4, true)}{textField('qualityAssurance', sv ? 'Hur kontrollerar ni detta?' : 'How do you check this?', 4, true)}</>}
      {textField('limitations', sv ? 'Kända brister och skäl' : 'Known issues and reasons', 4)}
      {textField('alternatives', sv ? 'Vilka andra sätt finns att få hjälp?' : 'What other ways can people get help?', 3)}
      {input.kind !== 'voluntary' && textField('exemptions', sv ? 'Undantag ni stödjer er på och varför' : 'Exceptions you rely on and why', 3)}
      <Label unstyled style={field} htmlFor={`${id}-reviewDate`}>{sv ? 'Datum för er granskning' : 'Date of your review'}{input.kind === 'public-sector' ? (sv ? ' (obligatoriskt)' : ' (required)') : ''}<Input unstyled id={`${id}-reviewDate`} type="date" style={inputStyle} aria-required={input.kind === 'public-sector'} value={input.reviewDate} onChange={event => change('reviewDate', event.target.value)} /></Label>
      {textField('method', sv ? 'Vad har ni testat, hur och av vem?' : 'What did you test, how and by whom?', 3, input.kind === 'public-sector')}
      {input.kind === 'public-sector' && <><Label unstyled style={field} htmlFor={`${id}-updatedDate`}>{sv ? 'Datum då dokumentet sågs över (obligatoriskt)' : 'Date the statement was reviewed (required)'}<Input unstyled id={`${id}-updatedDate`} type="date" style={inputStyle} aria-required value={input.updatedDate} onChange={event => change('updatedDate', event.target.value)} /></Label><Label unstyled style={field} htmlFor={`${id}-assessmentStatus`}>{sv ? 'Er egen bedömning' : 'Your own assessment'}<NativeSelect unstyled id={`${id}-assessmentStatus`} style={inputStyle} value={input.assessmentStatus} onChange={event => { change('assessmentStatus', event.target.value as AssessmentStatus); change('assessmentConfirmed', false) }}><option value="not-assessed">{sv ? 'Ingen bedömning angiven' : 'No assessment supplied'}</option><option value="partial">{sv ? 'Delvis förenlig' : 'Partly meets the rules'}</option><option value="not-conformant">{sv ? 'Inte förenlig' : 'Does not meet the rules'}</option><option value="conformant">{sv ? 'Helt förenlig enligt er bedömning' : 'Meets the rules in your assessment'}</option></NativeSelect></Label><Label unstyled style={{ ...row, alignItems: 'flex-start' }}><Checkbox unstyled type="checkbox" checked={input.assessmentConfirmed} onChange={event => change('assessmentConfirmed', event.target.checked)} style={{ marginTop: 5 }} /><span>{sv ? 'Status, metod och datum kommer från vår egen granskning.' : 'The status, method and dates come from our own review.'}</span></Label></>}
      <UIButton variant="unstyled" type="submit" className="legibly-button">{sv ? 'Skapa utkast' : 'Create draft'}</UIButton>
    </form>
    {error && <p role="alert" style={{ color: '#a20c0c' }}>{error}</p>}<p role="status">{message}</p>
    {draft && <section className="tool-result" data-tool-result style={{ ...stack, ...inset }}><h2 style={{ fontSize: 24 }}>{sv ? 'Ditt utkast' : 'Your draft'}</h2>{dirty && <p>{sv ? 'Uppgifterna har ändrats. Skapa ett nytt utkast innan du laddar ned.' : 'Your input has changed. Create a new draft before you download.'}</p>}<pre data-copy-exclude tabIndex={0} aria-label={sv ? 'Textutkast' : 'Draft text'} style={{ maxWidth: '100%', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', font: 'inherit' }}>{draft.markdown}</pre><div style={row}><UIButton variant="unstyled" type="button" className="legibly-button" disabled={dirty} onClick={() => { download(draft.markdown, 'legibly-accessibility-draft.md', 'text/markdown;charset=utf-8'); setMessage(sv ? 'Utkastet har laddats ned.' : 'Your draft was downloaded.') }}>{sv ? 'Ladda ned text' : 'Download text'}</UIButton><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={dirty} onClick={() => { download(JSON.stringify(draft, null, 2), 'legibly-accessibility-draft.json', 'application/json'); setMessage(sv ? 'Utkast och uppgifter har laddats ned.' : 'Your draft and input were downloaded.') }}>{sv ? 'Ladda ned JSON' : 'Download JSON'}</UIButton></div><Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Att kontrollera före publicering' : 'Check before you publish'}</DisclosureSummary><ul style={{ paddingLeft: 24 }}>{draft.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></Disclosure></section>}
    <Privacy lang={lang} />
    <Method lang={lang}>
      <p>{input.kind === 'public-sector' ? (sv ? 'Mallen gäller svenska aktörer som omfattas av DOS-lagen. Digg kräver ett tillgängligt formulär för synpunkter, inte bara telefon eller e-post.' : 'This template is for Swedish bodies covered by the DOS Act. Digg requires an accessible feedback function, not just phone or email.') : input.kind === 'eaa-service' ? (sv ? 'Mallen följer PTS vägledning. EAA gäller vissa tjänster, inte alla webbplatser. Kontrollera undantag, övergångsregler och vilket lands regler som gäller.' : 'This template follows Swedish PTS guidance. The EAA covers certain services, not all websites. Check exemptions, transitions and national rules.') : (sv ? 'Frivillig information beskriver ert arbete och kända brister. Den ersätter inte ett dokument som lagen kräver.' : 'Voluntary information describes your work and known issues. It does not replace a document required by law.')}</p>
      <p>{sv ? 'Granska varje påstående mot ert underlag. Legibly har inte kontrollerat er bedömning. En skanning avgör inte om lagen är uppfylld.' : 'Check each claim against your evidence. Legibly has not checked your assessment. A scan cannot decide whether the law is met.'}</p>
      <p>{sv ? 'Tomma fält blir Inte angivet, aldrig Inga brister. Högst 4 000 tecken per fält och 40 000 totalt.' : 'Empty fields become Not supplied, never No issues. Up to 4,000 characters per field and 40,000 in total.'}</p>
      <p>{sv ? 'Ordna tillgänglig publicering och riktiga kontaktvägar. EAA-information behöver finnas i tal och skrift, tillsammans med tjänsten. En textfil ordnar inte detta.' : 'Arrange accessible publication and real contact routes. EAA information needs written and oral access alongside the service. A text file does not provide these.'}</p>
      <Sources sources={[DOCUMENTATION_SOURCES.publicStatement, DOCUMENTATION_SOURCES.eaaInformation, DOCUMENTATION_SOURCES.eaaScope]} />
    </Method>
  </section>
}

export default function DocumentationTool({ slug, lang }: Props) {
  if (slug === 'text-spacing') return <SpacingTool lang={lang} />
  if (slug === 'testing-checklist') return <ChecklistTool lang={lang} />
  if (slug === 'accessibility-information') return <InformationTool lang={lang} />
  return <p>{lang === 'sv' ? 'Det här verktyget finns inte.' : 'This tool does not exist.'}</p>
}

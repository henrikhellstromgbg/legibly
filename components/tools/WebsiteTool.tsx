'use client'

import { useContext, useEffect, useRef, useState, useSyncExternalStore, useMemo, type FormEvent } from 'react'
import ReportView from '@/components/ReportView'
import dynamic from 'next/dynamic'
import AuditToolPicker from './AuditToolPicker'
import { trackMetric } from '@/lib/analytics'
import { findTool } from '@/lib/tool-registry'
import { canonicalTextLanguage, textLanguageInfo, textLanguageOptions } from '@/lib/text-languages'

import type { ScanReport, ViewportName } from '@/lib/scan-types'
import { ambiguousLink, headingWarnings } from '@/lib/page-inspection'
import type { LinkCheckBatch } from '@/lib/link-checker'
import {WebsiteContext} from './WebsiteWorkspace'

const subscribeToHydration = () => () => {}
const ColourTool = dynamic(() => import('./ColourTool'))

const words = {
  sv: { url: 'Sidans webbadress', viewport: 'Skärmstorlek', desktop: 'Dator', mobile: 'Mobil', scan: 'Kontrollera sidan', running: 'Kontrollerar sidan…', queued: 'Väntar på bakgrundsprocessen…', idle: 'Ange en offentlig sida för att börja.', error: 'Kontrollen kunde inte slutföras', initial: 'Ursprungligt sidtillstånd', scope: 'Testad avgränsning', remember: 'Återanvänd denna rapport i andra webbplatsverktyg', forget: 'Glöm rapporten', clear: 'Rensa', results: 'Resultat', load: 'URL skickas först när du startar kontrollen. Det krävs ingen e-post. Rapporten sparas privat under en begränsad tid.', noClicks: 'Inga menyer öppnas, knappar klickas eller formulär skickas. Iframe-innehåll och skugg-DOM ingår inte i inventeringarna.', reuse: 'Rapporten återanvänds från denna flik, utan en ny skanning. Uppgifter hålls endast i minnet.', download: 'Ladda ned JSON', unknown: 'Ej angivet', source: 'Namnkälla', browser: 'Webbläsarens tillgänglighetsträd', estimate: 'Attribut/text, uppskattning', unexposed: 'Inte exponerat', code: 'Visa HTML och väljare', warnings: 'Förslag att granska, inte automatiskt bekräftade fel', failures: 'Bekräftade automatiska regelfynd i detta test', noFailures: 'Inga relevanta automatiska regelfel hittades i detta test. Det är inget intyg om full tillgänglighet.', limits: 'Begränsningar', none: 'Inga poster fångades i denna vy.', date: 'Skannad', final: 'Slutadress', headings: 'Rubriker i dokumentordning', images: 'Bildalternativ', links: 'Länkarnas namn och mål', forms: 'Formulärfält och kontroller', metadata: 'Sidmetadata', text: 'Extraherad text', analyse: 'Analysera den redigerade texten lokalt', language: 'Textens språk', chooseLanguage: 'Välj språk för analys', textLimit: 'Analysen är begränsad till 50 000 tecken. Granska extraktionen; hela det tillåtna utdraget finns kvar i JSON-rapporten.', more: 'Fler poster finns än vad rapportgränsen tillåter.', notAvailable: 'Sidans innehåll kunde inte läsas. Kör kontrollen igen.', missingAlt: 'Alt-attribut saknas; granska tillgängligt namn och motorns fynd.', emptyAlt: 'Tom alt-text kan vara korrekt för en dekorativ bild. Bedöm syftet i sammanhanget.', providedAlt: 'Alt-text finns. Kvaliteten kräver bedömning.', required: 'Obligatoriskt', optional: 'Inte markerat obligatoriskt', labels: 'Synliga etiketter', name: 'Tillgängligt namn', checkLinks: 'Kontrollera valda länkar', selected: 'Valda länkar', maxLinks: 'Välj högst 20 läsbara sidlänkar. Filer, åtgärdslänkar och inloggade sidor kontrolleras inte.', linkNote: 'Vi provar HEAD och vid behov en begränsad GET. Blockering, autentisering och tidsgränser är inte bevis för trasiga länkar.', reachable: 'Svarade', failure: 'HTTP-fel', restricted: 'Åtkomstbegränsning', unavailable: 'Ingen säker slutsats', skipped: 'Inte testad', extracted: 'Textkälla', reviewText: 'Redigera texten innan du analyserar. Formulärinnehåll, sidhuvud och sidfot tas bort där de kan identifieras.', metadataNote: 'Beskrivning och canonical är framför allt metadata/SEO-frågor. Vi hittar inte på fasta teckengränser för Google. Språk och dokumenttitel har också betydelse för tillgänglighet.', stale: 'Rapporten visar det fångade tillståndet och kan ha blivit inaktuell.' },
  en: { url: 'Page URL', viewport: 'Viewport', desktop: 'Desktop', mobile: 'Mobile', scan: 'Check the page', running: 'Checking the page…', queued: 'Waiting for the background worker…', idle: 'Enter a public page to begin.', error: 'The check could not be completed', initial: 'Initial page state', scope: 'Tested scope', remember: 'Reuse this report in other website tools', forget: 'Forget report', clear: 'Clear', results: 'Results', load: 'The URL is sent only when you start a check. No email is required. The report is stored privately for a limited time.', noClicks: 'No menus are opened, buttons clicked or forms submitted. Iframe contents and shadow DOM are excluded from inventories.', reuse: 'This tab’s report is reused without another scan. Reuse data stays in memory only.', download: 'Download JSON', unknown: 'Not specified', source: 'Name source', browser: 'Browser accessibility tree', estimate: 'Attribute/text estimate', unexposed: 'Not exposed', code: 'Show HTML and selector', warnings: 'Contextual review prompts, not confirmed automated failures', failures: 'Confirmed automated rule findings in this test', noFailures: 'No relevant automated rule failures were found in this test. This does not establish full accessibility.', limits: 'Limitations', none: 'No entries were captured in this viewport.', date: 'Scanned', final: 'Final URL', headings: 'Headings in document order', images: 'Image alternatives', links: 'Link names and destinations', forms: 'Form controls', metadata: 'Page metadata', text: 'Extracted text', analyse: 'Analyse the edited text locally', language: 'Text language', chooseLanguage: 'Choose a language for analysis', textLimit: 'Analysis is limited to 50,000 characters. Inspect the extraction; the full bounded extract remains in the JSON report.', more: 'There are more entries than the report limit permits.', notAvailable: 'The page content could not be read. Run the check again.', missingAlt: 'No alt attribute; inspect the accessible name and engine findings.', emptyAlt: 'Empty alt can be correct for a decorative image. Review its purpose in context.', providedAlt: 'Alt text is present. Its quality requires judgement.', required: 'Required', optional: 'Not marked required', labels: 'Visible labels', name: 'Accessible name', checkLinks: 'Check selected links', selected: 'Selected links', maxLinks: 'Choose up to 20 read-only page links. Downloads, action links and authenticated pages are excluded.', linkNote: 'We try HEAD and a bounded GET where needed. Blocking, authentication and timeouts do not prove a broken link.', reachable: 'Responded', failure: 'HTTP failure', restricted: 'Restricted', unavailable: 'No safe conclusion', skipped: 'Not tested', extracted: 'Text source', reviewText: 'Edit the text before analysis. Form content, navigation, headers and footers are removed where identifiable.', metadataNote: 'Description and canonical are primarily metadata/SEO considerations. We do not invent fixed Google character limits. Language and document title also support accessibility.', stale: 'The report describes the captured state and may now be out of date.' },
} as const

function selectableLink(value: string) {
  try {
    const url = new URL(value)
    const path = decodeURIComponent(url.pathname)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && value.length <= 2048 && !url.port && !/\/(?:logout|log-out|signout|sign-out|unsubscribe|delete|remove|destroy|checkout|cart|basket|submit|purchase)(?:\/|$)/i.test(path) && !/\.(?:pdf|zip|png|jpe?g|gif|webp|svg|avif|mp4|mp3|css|js|json|xml|woff2?|ttf|ico)$/i.test(path) && ![...url.searchParams.keys()].some(key => /^(?:action|do|delete|remove|logout|token|nonce|password|session|auth|submit|add-to-cart)$/i.test(key))
  } catch { return false }
}
function download(value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = 'legibly-page-inspection.json'; link.click(); URL.revokeObjectURL(url)
}
async function data(response: Response) {
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error || `Request failed (${response.status}).`)
  return result
}
const panel = { borderTop: '1px solid #ddd', paddingTop: 20, marginTop: 24, minWidth: 0 } as const
const tableWrap = { maxWidth: '100%', overflowX: 'auto' } as const
const table = { width: '100%', borderCollapse: 'collapse' } as const
async function waitForPoll(signal:AbortSignal){
 await new Promise<void>((resolve,reject)=>{
  const cancel=()=>{clearTimeout(timer);reject(signal.reason)}
  const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},1500)
  if(signal.aborted)cancel();else signal.addEventListener('abort',cancel,{once:true})
 })
}
const cell = { padding: '12px 8px', textAlign: 'left', verticalAlign: 'top', borderBottom: '1px solid #ddd', overflowWrap: 'anywhere' } as const

export default function WebsiteTool({ slug: initialSlug, lang, initialReport, initialCapability, initialAuditSlug = 'accessibility-scan', hideScanForm = false }: { slug: string; lang: 'sv' | 'en'; initialReport?: ScanReport; initialCapability?: { jobId: string; token: string }; initialAuditSlug?: string; hideScanForm?: boolean }) {
  const [auditView, setAuditView] = useState(initialAuditSlug)
  const auditWorkspace = initialSlug === 'accessibility-scan'
  const slug = auditWorkspace ? auditView : initialSlug
  const t = words[lang], sv = lang === 'sv', workspace = useContext(WebsiteContext)
  const [report, setReport] = useState<ScanReport | null>(initialReport || workspace?.saved?.report || null)
  const [capability, setCapability] = useState<{ jobId: string; token: string } | null>(initialCapability || (workspace?.saved ? {jobId:workspace.saved.jobId,token:workspace.saved.token} : null))
  const [url, setUrl] = useState(initialReport?.scope.selectedUrls[0] || workspace?.saved?.report.scope.selectedUrls[0] || '')
  const [viewport, setViewport] = useState<ViewportName>(initialReport?.scope.viewports[0] || 'desktop')
  const [pending, setPending] = useState(false), [progress, setProgress] = useState(''), [error, setError] = useState('')
  const [selected, setSelected] = useState<string[]>([]), [checks, setChecks] = useState<LinkCheckBatch | null>(null)
  const [text, setText] = useState(initialReport?.pages[0]?.inspection?.mainText.slice(0,50000) || workspace?.saved?.report.pages[0]?.inspection?.mainText.slice(0,50000) || '')
  const [textLanguage, setTextLanguage] = useState(''), [reading, setReading] = useState<Record<string, unknown> | null>(null)
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false)
  const analysisLanguages = useMemo(() => hydrated ? textLanguageOptions(lang) : [{ tag: 'en', label: 'English' }, { tag: 'sv', label: 'Svenska' }], [hydrated, lang])
  const [customTextLanguage, setCustomTextLanguage] = useState(false), [languageDraft, setLanguageDraft] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => { controller.current?.abort() }, [])
  const page = report?.pages[0], inspection = page?.inspection
  const capturedLinks = inspection ? [...new Map(inspection.links.filter(link => selectableLink(link.href)).map(link => { const target = new URL(link.href); target.hash = ''; return [target.href, { ...link, href: target.href }] })).values()] : []
  const busyMessage = pending ? progress === 'links' ? (sv ? 'Kontrollerar valda länkar…' : 'Checking selected links…') : progress === 'queued' ? t.queued : t.running : ''

  function setCompletedReport(value: ScanReport) {
    setReport(value); setText(value.pages[0]?.inspection?.mainText.slice(0,50000) || ''); setSelected([]); setChecks(null); setReading(null)
    const result = value.pages[0], toolId = findTool(initialSlug)?.id || 22
    if (result?.status === 'completed') trackMetric({ event: 'tool_success', locale: lang, toolId })
    else trackMetric({ event: 'tool_error', locale: lang, toolId, code: result?.status === 'timeout' ? 'timeout' : result?.status === 'blocked' ? 'blocked' : 'unavailable' })
  }
  async function scan(event?: FormEvent, targetValue = url) {
    event?.preventDefault(); controller.current?.abort(); const current = new AbortController(); controller.current = current
    setAuditView('accessibility-scan'); setError(''); setPending(true); setProgress('queued'); setChecks(null); setReport(null); setCapability(null); setReading(null); setSelected([])
    let validated = false
    let target = targetValue.trim()
    if (!/^[a-z][a-z\d+.-]*:/i.test(target)) target = `https://${target}`
    try {
      const parsed = new URL(target)
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || target.length > 2048) throw new Error(sv ? 'Ange en giltig offentlig webbadress.' : 'Enter a valid public website URL.')
      validated = true
      const signal = AbortSignal.any([current.signal, AbortSignal.timeout(300000)])
      const queued = await data(await fetch('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: parsed.href, viewport }), signal }))
      if (queued.schemaVersion === 1 && Array.isArray(queued.pages)) { setCompletedReport(queued); setCapability(null); return }
      if (typeof queued.jobId !== 'string' || typeof queued.token !== 'string') throw new Error(sv ? 'Ogiltigt svar från skanningskön.' : 'The scan queue returned an unreadable response.')
      const cap = { jobId: queued.jobId as string, token: queued.token as string }; setCapability(cap)
      while (!signal.aborted) {
        await waitForPoll(signal)
        const state = await data(await fetch(`/api/scan?id=${encodeURIComponent(cap.jobId)}`, { cache: 'no-store', headers: { Authorization: `Bearer ${cap.token}` }, signal }))
        if (state.status === 'completed' && state.report?.schemaVersion === 1) { setCompletedReport(state.report); break }
        if (state.status === 'failed') throw new Error(state.error || t.error)
        setProgress(state.status)
      }
    } catch (failure) { if (!current.signal.aborted) { setError(failure instanceof Error ? failure.message : t.error); trackMetric({ event: 'tool_error', locale: lang, toolId: findTool(initialSlug)?.id || 22, code: !validated ? 'invalid_input' : failure instanceof DOMException && failure.name === 'TimeoutError' ? 'timeout' : 'unavailable' }) } }
    finally { if (!current.signal.aborted) setPending(false) }
  }
  async function checkSelectedLinks() {
    if (!capability || !selected.length) return
    controller.current?.abort(); const current=new AbortController(); controller.current=current
    setError(''); setPending(true); setProgress('links')
    try { const result=await data(await fetch('/api/links', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jobId:capability.jobId,token:capability.token,urls:selected }), signal: AbortSignal.any([current.signal,AbortSignal.timeout(30000)]) })); if(!current.signal.aborted)setChecks(result) }
    catch (failure) { if(!current.signal.aborted)setError(failure instanceof Error ? failure.message : t.error) }
    finally { if(!current.signal.aborted)setPending(false) }
  }
  async function analyse() {
    setError('')
    try {
      if (text.length > 50000) throw new Error(t.textLimit)
      if (!textLanguage || !text.trim()) return
      const engine = await import('@/lib/text')
      const analysis = engine.analyzeText(text, textLanguage)
      const info = textLanguageInfo(textLanguage)
      const readability = info.readability === 'lix' ? engine.lix(text) : info.readability === 'english' ? engine.englishReadability(text) : {}
      setReading({ ...analysis, ...readability, language: info.canonical, effectiveSegmentation: info.segmentation.locale, fallback: info.fallback }); trackMetric({ event: 'tool_success', locale: lang, toolId: 28 })
    } catch (failure) { setError(failure instanceof Error ? failure.message : t.error) }
  }
  function nameSource(value: string) { return value === 'browser' ? t.browser : value === 'not exposed' ? t.unexposed : t.estimate }
  const relevantRules: Record<string, string[]> = { 'image-alternatives': ['image-alt', 'input-image-alt', 'role-img-alt', 'svg-img-alt'], 'link-text': ['link-name', 'identical-links-same-purpose'], 'form-labels': ['label', 'select-name', 'button-name', 'aria-input-field-name', 'input-button-name'], 'page-metadata': ['document-title', 'html-has-lang', 'html-lang-valid'] }
  const failures = page?.violations.filter(finding => relevantRules[slug]?.includes(finding.id)) || []

  return <div className="tool-website" lang={lang}>
    {!hideScanForm && <form onSubmit={scan} className="tool-panel">
      <label className="tool-field" htmlFor="website-url">{t.url}<input id="website-url" className="input tool-input" value={url} onChange={event => setUrl(event.target.value)} placeholder="https://example.com" required maxLength={2048} autoComplete="url" /></label>
      <fieldset style={{ border: 0, padding: 0, marginTop: 16 }}><legend>{t.viewport}</legend><div className="tool-buttons" style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>{(['desktop', 'mobile'] as const).map(value => <label key={value} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44 }}><input type="radio" name="website-viewport" checked={viewport === value} onChange={() => setViewport(value)} />{t[value]} · {value === 'desktop' ? '1280 × 800' : '390 × 844'}</label>)}</div></fieldset>
      <div className="tool-buttons" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16 }}><button className="legibly-button" disabled={pending}>{pending ? t.running : t.scan}</button><button type="button" className="legibly-button legibly-button-secondary" onClick={() => { controller.current?.abort(); setPending(false); setReport(null); setCapability(null); setUrl(''); setText(''); setReading(null); workspace?.remember(null) }}>{t.clear}</button></div>
      <p className="tool-muted" style={{ marginTop: 12 }}>{t.load}</p><p className="tool-muted">{t.noClicks}</p>
    </form>}
    {busyMessage && <p role="status" style={panel}>{busyMessage}</p>}
    {error && <p role="alert" className="scan-form-error">{error}</p>}
    {!report && !pending && <p style={panel}>{t.idle}</p>}
    {report && page && <section aria-label={t.results} style={panel}>
      {auditWorkspace && page.status === 'completed' && <AuditToolPicker value={slug} onChange={value => { setAuditView(value); const tool = findTool(value); if (tool) trackMetric({ event: 'tool_open', locale: lang, toolId: tool.id }) }} lang={lang} />}
      <h2>{t.scope}</h2><dl className="report-metadata"><div><dt>URL</dt><dd style={{ overflowWrap: 'anywhere' }}>{page.url}</dd></div><div><dt>{t.final}</dt><dd style={{ overflowWrap: 'anywhere' }}>{page.finalUrl || t.unknown}</dd></div><div><dt>{t.date}</dt><dd>{new Date(page.scannedAt).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB')}</dd></div><div><dt>{t.viewport}</dt><dd>{page.viewport.width} × {page.viewport.height} · {page.state === 'initial page state' ? t.initial : page.state}</dd></div><div><dt>{sv ? 'Testmotor' : 'Engine'}</dt><dd>{page.engine.name} {page.engine.version}</dd></div></dl>
      <p className="tool-muted">{t.stale}</p>
      <div className="tool-buttons" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16 }}><button type="button" className="legibly-button legibly-button-secondary" onClick={() => download(report)}>{t.download}</button>{workspace && capability && <button type="button" className="legibly-button legibly-button-secondary" onClick={() => workspace.remember({ ...capability, report })}>{t.remember}</button>}{workspace?.saved && <button type="button" className="legibly-button legibly-button-secondary" onClick={() => workspace.remember(null)}>{t.forget}</button>}</div>
      {workspace?.saved?.report === report && <p role="status">{t.reuse}</p>}
      {page.status !== 'completed' ? <p role="alert" className="report-notice">{page.error || t.error}. {sv ? 'Inget besked om tillgänglighet kan ges.' : 'No accessibility conclusion can be drawn.'}</p> : slug === 'accessibility-scan' ? <ReportView report={report} lang={lang} /> : slug === 'contrast' ? <section style={panel}><h2>{sv ? 'Undersök ett färgpar' : 'Investigate a colour pair'}</h2><p>{sv ? 'Ange färgerna för det element du undersöker. Detta verktyg ändrar inte webbplatsen eller de fångade fynden. Skanna om sidan efter att utvecklaren har gjort en ändring.' : 'Enter the colours of the element you are investigating. This tool does not change the website or captured findings. Rescan after your developer makes a change.'}</p><ColourTool slug="contrast" lang={lang} /></section> : !inspection ? <div className="report-notice"><p role="alert">{t.notAvailable}</p><button type="button" className="legibly-button" disabled={pending} onClick={() => { void scan(undefined, page.url) }}>{sv ? 'Kör igen' : 'Try again'}</button></div> : <>
        {relevantRules[slug] && <div style={panel}><h3>{t.failures}</h3>{failures.length ? <ul>{failures.map(finding => <li key={finding.id}><a href={finding.helpUrl}>{finding.id}</a>: {finding.count} · {finding.guidance[lang]}</li>)}</ul> : <p>{t.noFailures}</p>}</div>}
        {slug === 'heading-outline' && <section style={panel}><h2>{t.headings}</h2>{!inspection.headings.length ? <p>{t.none}</p> : <div style={tableWrap} tabIndex={0} aria-label={t.headings}><table style={table}><thead><tr><th style={cell}>#</th><th style={cell}>{sv ? 'Nivå' : 'Level'}</th><th style={cell}>{sv ? 'Text och belägg' : 'Text and evidence'}</th></tr></thead><tbody>{inspection.headings.map((heading, index) => <tr key={`${heading.selector}-${index}`}><td style={cell}>{index + 1}</td><td style={cell}>{heading.level > 0 ? `h${heading.level}` : '?'}</td><td style={cell}>{heading.text || '—'}<Evidence selector={heading.selector} html={heading.html} label={t.code} /></td></tr>)}</tbody></table></div>}<h3>{t.warnings}</h3><ul>{headingWarnings(inspection.headings).map((warning, index) => <li key={index}>{warning.message}{warning.selector && <code> · {warning.selector}</code>}</li>)}</ul><p>{sv ? 'En nivåändring är en granskningsfråga, inte i sig ett bekräftat WCAG-fel.' : 'A heading jump is a review prompt, not itself a confirmed WCAG failure.'}</p></section>}
        {slug === 'image-alternatives' && <section style={panel}><h2>{t.images}</h2><p>{sv ? 'Tom alternativtext är inte automatiskt ett fel. En bilds funktion och dess länkade sammanhang måste bedömas.' : 'Empty alternative text is not automatically wrong. An image’s purpose and linked context require judgement.'}</p>{!inspection.images.length ? <p>{t.none}</p> : inspection.images.map((image, index) => <div key={`${image.selector}-${index}`} className="tool-panel" style={panel}><p><strong>{image.alt === null && image.tag !== 'img' ? (sv ? 'Granska namnet för denna bildroll. Alt är inte det enda sättet att namnge den.' : 'Review this image role’s name. An alt attribute is not the only naming mechanism.') : image.alt === null ? t.missingAlt : image.alt === '' ? t.emptyAlt : t.providedAlt}</strong></p><p>{image.tag} · {t.name}: {image.name || '—'} ({t.estimate})</p><p>alt: <code>{image.alt === null ? '(missing)' : JSON.stringify(image.alt)}</code> · {image.linked ? (sv ? 'Bild i länk' : 'Linked image') : (sv ? 'Inte en bildlänk' : 'Not a linked image')}</p>{image.context && <p>{image.context}</p>}<code style={{ overflowWrap: 'anywhere' }}>{image.src}</code><Evidence selector={image.selector} html={image.html} label={t.code} /></div>)}</section>}
        {slug === 'link-text' && <section style={panel}><h2>{t.links}</h2>{!inspection.links.length ? <p>{t.none}</p> : inspection.links.map((link, index) => <div key={`${link.selector}-${index}`} style={panel}><p><strong>{link.name || (sv ? 'Inget namn fångat' : 'No name captured')}</strong></p><p>{t.source}: {nameSource(link.nameSource)}</p><code style={{ overflowWrap: 'anywhere' }}>{link.href || t.unknown}</code>{ambiguousLink(link.name) && <p className="report-notice">{sv ? 'Språklig varningsflagga: namnet kan vara otydligt utanför sitt sammanhang. Detta är inte ett automatiskt bekräftat fel.' : 'Heuristic warning: this name may be ambiguous outside its context. This is not a confirmed automatic failure.'}</p>}<Evidence selector={link.selector} html={link.html} label={t.code} /></div>)}</section>}
        {slug === 'form-labels' && <section style={panel}><h2>{t.forms}</h2>{!inspection.forms.length ? <p>{t.none}</p> : inspection.forms.map((control, index) => <div key={`${control.selector}-${index}`} style={panel}><h3>{control.tag} · {control.type}</h3><dl><dt>{t.name}</dt><dd>{control.name || '—'}</dd><dt>{t.source}</dt><dd>{nameSource(control.nameSource)}</dd><dt>{t.labels}</dt><dd>{control.labels.join(' · ') || '—'}</dd><dt>{sv ? 'Beskrivning' : 'Description'}</dt><dd>{control.description || '—'}</dd></dl><p>{control.required || control.ariaRequired === 'true' ? t.required : t.optional} · aria-required={String(control.ariaRequired)} · aria-invalid={String(control.ariaInvalid)}</p><Evidence selector={control.selector} html={control.html} label={t.code} /></div>)}</section>}
        {slug === 'page-metadata' && <section style={panel}><h2>{t.metadata}</h2><p>{t.metadataNote}</p><dl className="report-metadata">{Object.entries(inspection.metadata).map(([key, value]) => <div key={key}><dt>{key}</dt><dd style={{ overflowWrap: 'anywhere' }}>{Array.isArray(value) ? value.join(' · ') || t.unknown : value || t.unknown}</dd></div>)}</dl>{inspection.metadata.canonical.length > 1 && <p className="report-notice">{sv ? 'Flera canonical-värden hittades. Granska vilket som är avsett.' : 'Multiple canonical values were found. Review the intended canonical URL.'}</p>}</section>}
        {slug === 'page-readability' && <section style={panel}><h2>{t.text}</h2><p>{t.extracted}: {inspection.textSource}. {t.reviewText}</p><label className="tool-field">{t.text}<textarea className="input tool-input" style={{ minHeight: 240, width: '100%', height: 'auto', padding: 12 }} dir="auto" lang={textLanguage || undefined} value={text} onChange={event => { setText(event.target.value); setReading(null) }} maxLength={50000} /></label><p className="tool-muted">{t.textLimit}</p><label className="tool-field">{t.language}<select className="input" value={customTextLanguage ? '__custom' : textLanguage} onChange={event => { if (event.target.value === '__custom') { setCustomTextLanguage(true); setTextLanguage('') } else { setTextLanguage(event.target.value); setCustomTextLanguage(false) } setReading(null) }}><option value="">{t.chooseLanguage}</option>{textLanguage && !analysisLanguages.some(language => language.tag === textLanguage) && <option value={textLanguage}>{textLanguage}</option>}{analysisLanguages.map(language => <option key={language.tag} value={language.tag}>{('nativeLabel' in language && language.nativeLabel) || language.label} ({language.tag})</option>)}<option value="__custom">{sv ? 'Ange en annan språkkod…' : 'Enter another language code…'}</option></select></label>{customTextLanguage && <div className="tool-panel"><label className="tool-field">{sv ? 'BCP 47-språkkod' : 'BCP 47 language code'}<input className="input" value={languageDraft} maxLength={256} spellCheck={false} onChange={event => setLanguageDraft(event.target.value)} /></label><button type="button" className="legibly-button" onClick={() => { try { setTextLanguage(canonicalTextLanguage(languageDraft)); setCustomTextLanguage(false); setError('') } catch (failure) { setError(failure instanceof Error ? failure.message : 'Invalid language code.') } }}>{sv ? 'Använd språket' : 'Use language'}</button></div>}<button type="button" className="legibly-button" disabled={!text.trim() || !textLanguage} onClick={analyse}>{t.analyse}</button>{reading && <div role="status" style={panel}><ReadabilityValues values={reading} lang={lang} />{reading.fallback === true && <p>{sv ? 'Webbläsarens reservspråk för ordgränser:' : 'Browser fallback for word boundaries:'} <code>{String(reading.effectiveSegmentation)}</code></p>}<p>{reading.score !== undefined ? (sv ? 'LIX beskriver ord- och meningslängd i svensk text. Det bevisar inte begriplighet.' : 'LIX describes word and sentence length in Swedish text, not comprehension.') : reading.flesch !== undefined ? (sv ? 'De engelska formlerna uppskattar stavelser. Resultatet är en grov indikator, inte ett språkprov eller ett bevis på begriplighet.' : 'English formulas estimate syllables. Scores are rough indicators, not a language test or proof of comprehension.') : (sv ? 'Här visas Unicode-räkning. Ingen läsbarhetsformel har verifierats för detta språk.' : 'Unicode counts are shown. No readability formula has been validated for this language.')}</p></div>}</section>}
        {slug === 'broken-links' && <section style={panel}><h2>{t.selected}</h2><p>{t.maxLinks}</p><p>{t.linkNote}</p>{capturedLinks.length === 0 ? <p>{t.none}</p> : <fieldset style={{ border: 0, padding: 0 }}><legend>{selected.length} / 20</legend>{capturedLinks.map(link => <label key={link.href} style={{ display: 'flex', gap: 10, paddingBlock: 10, overflowWrap: 'anywhere', minHeight: 44 }}><input type="checkbox" checked={selected.includes(link.href)} disabled={!selected.includes(link.href) && selected.length >= 20} onChange={event => setSelected(current => event.target.checked ? [...current, link.href] : current.filter(value => value !== link.href))} /><span>{link.name || link.text || '—'}<br /><code>{link.href}</code></span></label>)}</fieldset>}<button type="button" className="legibly-button" disabled={!selected.length || pending || !capability} onClick={checkSelectedLinks}>{t.checkLinks}</button>{checks && <div style={panel}><p>{checks.checkedAt}</p>{checks.results.map(result => <div key={result.url} style={panel}><strong>{result.status === 'http-failure' ? t.failure : result.status === 'restricted' ? t.restricted : result.status === 'reachable' ? t.reachable : result.status === 'skipped' ? t.skipped : t.unavailable}{result.httpStatus ? ` · HTTP ${result.httpStatus}` : ''}</strong><p style={{ overflowWrap: 'anywhere' }}>{result.url}</p><p>{result.reason}</p>{result.finalUrl && result.finalUrl !== result.url && <p style={{ overflowWrap: 'anywhere' }}>{t.final}: {result.finalUrl}</p>}</div>)}</div>}</section>}
        <section style={panel}><h2>{t.limits}</h2>{inspection.truncated.length > 0 && <p className="report-notice">{t.more}</p>}<ul>{[...inspection.truncated, ...inspection.limitations].map((limitation, index) => <li key={index}>{limitation}</li>)}</ul><p>{inspection.totals.headings} {t.headings.toLowerCase()} · {inspection.totals.images} {t.images.toLowerCase()} · {inspection.totals.links} {t.links.toLowerCase()} · {inspection.totals.forms} {t.forms.toLowerCase()}</p></section>
      </>}
    </section>}
  </div>
}
function Evidence({ selector, html, label }: { selector: string; html: string; label: string }) { return <details style={{ marginTop: 12 }}><summary style={{ minHeight: 44, cursor: 'pointer' }}>{label}</summary><code style={{ overflowWrap: 'anywhere' }}>{selector}</code><pre tabIndex={0} style={{ maxWidth: '100%', overflow: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{html}</pre></details> }
function ReadabilityValues({ values, lang }: { values: Record<string, unknown>; lang: 'sv' | 'en' }) {
  const labels: Record<string, string> = lang === 'sv' ? { words: 'Ord', sentences: 'Meningar', paragraphs: 'Stycken', characters: 'Tecken', uniqueWords: 'Unika ord', score: 'LIX', longWords: 'Långa ord', syllables: 'Uppskattade stavelser', flesch: 'Flesch Reading Ease', grade: 'Flesch–Kincaid Grade Level' } : { words: 'Words', sentences: 'Sentences', paragraphs: 'Paragraphs', characters: 'Characters', uniqueWords: 'Unique words', score: 'LIX', longWords: 'Long words', syllables: 'Estimated syllables', flesch: 'Flesch Reading Ease', grade: 'Flesch–Kincaid Grade Level' }
  return <dl className="report-metadata">{Object.entries(labels).filter(([key]) => typeof values[key] === 'number' || values[key] === null).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{typeof values[key] === 'number' ? Number(values[key]).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB', { maximumFractionDigits: 2 }) : '—'}</dd></div>)}</dl>
}

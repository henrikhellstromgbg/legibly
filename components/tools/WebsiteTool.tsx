'use client'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button as UIButton } from '@/components/ui/button'
import { Disclosure, DisclosureSummary } from '@/components/ui/disclosure'
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { NativeSelect } from '@/components/ui/native-select'
import { Checkbox } from '@/components/ui/checkbox'

import { useContext, useEffect, useRef, useState, useSyncExternalStore, useMemo, type FormEvent } from 'react'
import Link from 'next/link'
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
  sv: {
    url: 'Sidans webbadress', viewport: 'Skärmstorlek', desktop: 'Dator', mobile: 'Mobil', scan: 'Granska', running: 'Granskar sidan…', queued: 'Väntar på att börja…',
    error: 'Sidan kunde inte granskas.', initial: 'Sidans första vy', scope: 'Det här kontrollerades', clear: 'Töm', results: 'Resultat',
    load: 'Vi hämtar sidan när du klickar på Granska. Ingen e-post behövs. Rapportlänken gäller i 24 timmar.',
    download: 'Ladda ned JSON', unknown: 'Ej angivet', source: 'Namnet hämtas från', browser: 'Webbläsaren', estimate: 'Sidans text och etiketter', unexposed: 'Inget namn',
    code: 'Visa underlag', warnings: 'Att granska', failures: 'Fynd från skanningen', noFailures: 'Inga sådana regelfel hittades.',
    none: 'Inga poster hittades.', date: 'Kontrollerad', final: 'Adress efter omdirigering', headings: 'Rubriker', images: 'Bilder', links: 'Länkar', forms: 'Formulär', metadata: 'Metadata', text: 'Sidans text',
    analyse: 'Analysera texten', textLimit: 'Max 50 000 tecken.', language: 'Textens språk', chooseLanguage: 'Välj språk', notAvailable: 'Sidans innehåll kunde inte läsas. Kör kontrollen igen.',
    missingAlt: 'Alt-text saknas.', emptyAlt: 'Tom alt-text. Kan vara rätt för en dekorativ bild.', providedAlt: 'Alt-text finns. Beskriver den bildens syfte?',
    required: 'Obligatoriskt', optional: 'Inte märkt obligatoriskt', labels: 'Synliga etiketter', name: 'Namn', checkLinks: 'Kontrollera valda länkar', selected: 'Välj länkar',
    maxLinks: 'Välj högst 20 länkar.', reachable: 'Svarade', failure: 'Fel i svaret', restricted: 'Åtkomst nekad', unavailable: 'Kunde inte avgöras', skipped: 'Inte testad',
    stale: 'Sidan kan ha ändrats sedan dess.', method: 'Så kontrollerar vi', fullScan: 'Kör hela tillgänglighetsskanningen', retry: 'Kör igen',
  },
  en: {
    url: 'Page URL', viewport: 'Screen size', desktop: 'Desktop', mobile: 'Mobile', scan: 'Check page', running: 'Checking page…', queued: 'Waiting to start…',
    error: 'The page could not be checked.', initial: 'First page view', scope: 'What we checked', clear: 'Clear', results: 'Results',
    load: 'We fetch the page when you click Check page. No email needed. The report link lasts 24 hours.',
    download: 'Download JSON', unknown: 'Not set', source: 'Name taken from', browser: 'The browser', estimate: 'Page text and labels', unexposed: 'No name',
    code: 'Show evidence', warnings: 'Review prompts', failures: 'Scan findings', noFailures: 'No matching rule failures found.',
    none: 'No items found.', date: 'Checked', final: 'URL after redirects', headings: 'Headings', images: 'Images', links: 'Links', forms: 'Forms', metadata: 'Metadata', text: 'Page text',
    analyse: 'Analyse text', textLimit: 'Use up to 50,000 characters.', language: 'Text language', chooseLanguage: 'Choose language', notAvailable: 'The page content could not be read. Run the check again.',
    missingAlt: 'Alt text is missing.', emptyAlt: 'Empty alt text. This may suit a decorative image.', providedAlt: 'Alt text is present. Does it explain the image’s purpose?',
    required: 'Required', optional: 'Not marked required', labels: 'Visible labels', name: 'Name', checkLinks: 'Check selected links', selected: 'Choose links',
    maxLinks: 'Choose up to 20 links.', reachable: 'Responded', failure: 'Error response', restricted: 'Access denied', unavailable: 'Could not be determined', skipped: 'Not tested',
    stale: 'The page may have changed since then.', method: 'How we check', fullScan: 'Run the full accessibility scan', retry: 'Try again',
  },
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
  const selectedReport = initialReport ?? workspace?.saved?.report
  const [report, setReport] = useState<ScanReport | null>(selectedReport ?? null)
  const [capability, setCapability] = useState<{ jobId: string; token: string } | null>(initialCapability || (!initialReport && workspace?.saved?.jobId && workspace.saved.token ? { jobId: workspace.saved.jobId, token: workspace.saved.token } : null))
  const [url, setUrl] = useState(selectedReport?.scope.selectedUrls[0] ?? '')
  const [viewport, setViewport] = useState<ViewportName>(selectedReport?.scope.viewports[0] ?? 'desktop')
  const [exampleNotice, setExampleNotice] = useState(false)
  const [pending, setPending] = useState(false), [progress, setProgress] = useState(''), [error, setError] = useState('')
  const [selected, setSelected] = useState<string[]>([]), [checks, setChecks] = useState<LinkCheckBatch | null>(null)
  const [text, setText] = useState(selectedReport?.pages[0]?.inspection?.mainText.slice(0,50000) ?? '')
  const [textLanguage, setTextLanguage] = useState(''), [reading, setReading] = useState<Record<string, unknown> | null>(null)
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false)
  const analysisLanguages = useMemo(() => hydrated ? textLanguageOptions(lang) : [{ tag: 'en', label: 'English' }, { tag: 'sv', label: 'Svenska' }], [hydrated, lang])
  const [customTextLanguage, setCustomTextLanguage] = useState(false), [languageDraft, setLanguageDraft] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => { controller.current?.abort() }, [])
  const remember = workspace?.remember
  useEffect(() => {
    if (report) remember?.({ report, ...(capability || {}) })
  }, [report, capability, remember])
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
    workspace?.remember(null)
    setError(''); setPending(true); setProgress('queued'); setChecks(null); setReport(null); setCapability(null); setReading(null); setSelected([])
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

  const pageTools = [
    ['heading-outline', t.headings], ['image-alternatives', t.images], ['link-text', t.links], ['form-labels', t.forms],
    ['page-metadata', t.metadata], ['page-readability', sv ? 'Läsbarhet' : 'Readability'], ['broken-links', sv ? 'Trasiga länkar' : 'Broken links'],
  ]
  const metadataLabels: Record<string, string> = sv
    ? { title: 'Titel', description: 'Beskrivning', language: 'Språk', canonical: 'Huvudadress', viewport: 'Skärm', robots: 'Sökmotorer' }
    : { title: 'Title', description: 'Description', language: 'Language', canonical: 'Main URL', viewport: 'Screen', robots: 'Search engines' }
  function headingPrompt(message: string) {
    if (/No exposed headings/.test(message)) return sv ? 'Inga rubriker hittades. Går sidans delar att förstå?' : 'No headings found. Is the page structure clear?'
    if (/No level-one/.test(message)) return sv ? 'Ingen huvudrubrik hittades. Är sidans syfte tydligt?' : 'No main heading found. Is the page’s purpose clear?'
    if (/invalid or missing level/.test(message)) return sv ? 'Rubrikens nivå saknas eller är felaktig.' : 'The heading level is missing or invalid.'
    if (/no captured text/.test(message)) return sv ? 'Rubriken saknar text. Kontrollera dess namn.' : 'The heading has no text. Check its name.'
    const jump = message.match(/jumps from (\d+) to (\d+)/)
    return jump ? (sv ? `Rubriknivån hoppar från ${jump[1]} till ${jump[2]}. Är ordningen tydlig?` : `Heading level jumps from ${jump[1]} to ${jump[2]}. Is the order clear?`) : message
  }
  return <div className="tool-website" lang={lang}>
    {!auditWorkspace && <nav aria-label={sv ? 'Granska samma sida' : 'Inspect this page'} className="tool-buttons website-tool-tabs" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>{pageTools.map(([value, label]) => <Link prefetch={false} key={value} href={`/tools/${value}`} aria-current={slug === value ? 'page' : undefined} aria-disabled={pending || undefined} onClick={event => { if (pending) event.preventDefault() }} className={`legibly-button ${slug === value ? '' : 'legibly-button-secondary'}`}>{label}</Link>)}</nav>}
    {!hideScanForm && <form onSubmit={scan} className="tool-panel" aria-busy={pending}>
      <Label unstyled className="tool-field" htmlFor="website-url">{t.url}<Input unstyled id="website-url" className="input tool-input" value={url} onChange={event => { setUrl(event.target.value); setExampleNotice(false) }} placeholder="https://example.com" required maxLength={2048} autoComplete="url" autoCapitalize="none" spellCheck={false} /></Label>
      <fieldset style={{ border: 0, padding: 0, marginTop: 12 }}><legend>{t.viewport}</legend><div className="tool-buttons" style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>{(['desktop', 'mobile'] as const).map(value => <Label unstyled key={value} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44 }}><Input unstyled type="radio" name="website-viewport" checked={viewport === value} onChange={() => setViewport(value)} />{t[value]}</Label>)}</div></fieldset>
      <div className="tool-buttons" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 12 }}><UIButton variant="unstyled" className="legibly-button" disabled={pending}>{pending ? t.running : t.scan}</UIButton><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => { controller.current?.abort(); setPending(false); setReport(null); setCapability(null); setUrl(''); setExampleNotice(false); setText(''); setReading(null); workspace?.remember(null) }}>{t.clear}</UIButton><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={pending} onClick={() => { setUrl(`${window.location.origin}/exempel/demosida`); setExampleNotice(window.location.protocol !== 'https:' || !['legibly.se', 'legibly.eu'].includes(window.location.hostname)) }}>{sv ? 'Prova med en exempelsida' : 'Try an example page'}</UIButton></div>
      <p className="tool-muted" style={{ marginTop: 12 }}>{t.load}</p>
      {exampleNotice && <p className="tool-muted" role="status">{sv ? 'Demosidan kan skannas när den är offentligt publicerad.' : 'The demo can be scanned once it is public.'}</p>}
    </form>}
    {busyMessage && <p role="status" style={panel}>{busyMessage} {!auditWorkspace && (sv ? 'Vänta eller töm vyn.' : 'Wait, or clear this view.')}</p>}
    <p className="sr-only" role="status">{report ? (sv ? 'Granskningen är klar.' : 'The check is complete.') : ''}</p>
    {error && <p role="alert" className="scan-form-error">{error}</p>}
    {report && page && <section aria-label={t.results} style={panel}>
      {auditWorkspace && page.status === 'completed' && <AuditToolPicker value={slug} onChange={value => { setAuditView(value); const tool = findTool(value); if (tool) trackMetric({ event: 'tool_open', locale: lang, toolId: tool.id }) }} lang={lang} />}
      <h2>{t.results}</h2>
      <Disclosure unstyled style={{ marginBlock: 16 }}><DisclosureSummary unstyled>{t.scope}</DisclosureSummary><dl className="report-metadata">
        <div><dt>URL</dt><dd data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{page.url}</dd></div>
        <div><dt>{t.final}</dt><dd data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{page.finalUrl || t.unknown}</dd></div>
        <div><dt>{t.date}</dt><dd data-copy-exclude>{new Date(page.scannedAt).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB')}</dd></div>
        <div><dt>{t.viewport}</dt><dd data-copy-exclude>{page.viewport.width} × {page.viewport.height} · {page.state === 'initial page state' ? t.initial : page.state}</dd></div>
        <div><dt>{sv ? 'Testmotor' : 'Engine'}</dt><dd data-copy-exclude>{page.engine.name} {page.engine.version}</dd></div>
      </dl><p className="tool-muted">{t.stale}</p></Disclosure>
      {page.status !== 'completed' ? <div className="report-notice"><p role="alert">{t.error}</p><Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Visa orsak' : 'Show cause'}</DisclosureSummary><p data-copy-exclude>{page.error}</p></Disclosure><UIButton variant="unstyled" type="button" className="legibly-button" disabled={pending} onClick={() => { void scan(undefined, page.url) }}>{t.retry}</UIButton></div>
        : slug === 'accessibility-scan' ? <ReportView report={report} lang={lang} />
        : slug === 'contrast' ? <section style={panel}><h2>{sv ? 'Undersök ett färgpar' : 'Check a colour pair'}</h2><ColourTool slug="contrast" lang={lang} /></section>
        : !inspection ? <div className="report-notice"><p role="alert">{t.notAvailable}</p><UIButton variant="unstyled" type="button" className="legibly-button" disabled={pending} onClick={() => { void scan(undefined, page.url) }}>{t.retry}</UIButton></div> : <>
        {relevantRules[slug] && <section style={panel}><h3>{t.failures}</h3>{failures.length ? <ul>{failures.map(finding => <li key={finding.id}><a data-copy-exclude href={finding.helpUrl}>{finding.title}</a>: <span data-copy-exclude>{finding.count}</span><Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Så kan det åtgärdas' : 'How to fix it'}</DisclosureSummary><p>{finding.guidance[lang]}</p></Disclosure></li>)}</ul> : <p>{t.noFailures}</p>}</section>}
        {slug === 'heading-outline' && <section style={panel}><h2>{t.headings}</h2>{!inspection.headings.length ? <p>{t.none}</p> : <div style={tableWrap} tabIndex={0} role="region" aria-label={t.headings}><Table unstyled style={table}><TableHeader unstyled><TableRow unstyled><TableHead unstyled style={cell} scope="col">#</TableHead><TableHead unstyled style={cell} scope="col">{sv ? 'Nivå' : 'Level'}</TableHead><TableHead unstyled style={cell} scope="col">{sv ? 'Text' : 'Text'}</TableHead></TableRow></TableHeader><TableBody unstyled>{inspection.headings.map((heading, index) => <TableRow unstyled key={`${heading.selector}-${index}`}><TableCell unstyled data-copy-exclude style={cell}>{index + 1}</TableCell><TableCell unstyled data-copy-exclude style={cell}>{heading.level > 0 ? `h${heading.level}` : '?'}</TableCell><TableCell unstyled style={cell}><span data-copy-exclude>{heading.text || '—'}</span><Evidence selector={heading.selector} html={heading.html} label={t.code} /></TableCell></TableRow>)}</TableBody></Table></div>}<h3>{t.warnings}</h3><ul>{headingWarnings(inspection.headings).map((warning, index) => <li key={index}>{headingPrompt(warning.message)}{warning.selector && <Disclosure unstyled><DisclosureSummary unstyled>{t.code}</DisclosureSummary><code data-copy-exclude>{warning.selector}</code></Disclosure>}</li>)}</ul></section>}
        {slug === 'image-alternatives' && <section style={panel}><h2>{t.images}</h2>{!inspection.images.length ? <p>{t.none}</p> : inspection.images.map((image, index) => <div key={`${image.selector}-${index}`} className="tool-panel" style={panel}><p><strong>{image.alt === null && image.tag !== 'img' ? (sv ? 'Kontrollera bildens namn.' : 'Check the image’s name.') : image.alt === null ? t.missingAlt : image.alt === '' ? t.emptyAlt : t.providedAlt}</strong></p><dl><dt>{t.name}</dt><dd data-copy-exclude>{image.name || '—'}</dd><dt>{sv ? 'Alt-text' : 'Alt text'}</dt><dd data-copy-exclude>{image.alt === null ? t.unknown : image.alt || '∅'}</dd></dl><p>{image.linked ? (sv ? 'Bilden är en länk.' : 'The image is a link.') : (sv ? 'Bilden är inte en länk.' : 'The image is not a link.')}</p>{image.context && <p data-copy-exclude>{image.context}</p>}<Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Bildadress' : 'Image URL'}</DisclosureSummary><code data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{image.src}</code></Disclosure><Evidence selector={image.selector} html={image.html} label={t.code} /></div>)}</section>}
        {slug === 'link-text' && <section style={panel}><h2>{t.links}</h2>{!inspection.links.length ? <p>{t.none}</p> : inspection.links.map((link, index) => <div key={`${link.selector}-${index}`} style={panel}><p><strong data-copy-exclude>{link.name || (sv ? 'Namn saknas' : 'No name')}</strong></p><p>{t.source}: {nameSource(link.nameSource)}</p><code data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{link.href || t.unknown}</code>{ambiguousLink(link.name) && <p className="report-notice">{sv ? 'Att granska: förstår man länken utan texten runt den?' : 'Review: does the link make sense on its own?'}</p>}<Evidence selector={link.selector} html={link.html} label={t.code} /></div>)}</section>}
        {slug === 'form-labels' && <section style={panel}><h2>{t.forms}</h2>{!inspection.forms.length ? <p>{t.none}</p> : inspection.forms.map((control, index) => <div key={`${control.selector}-${index}`} style={panel}><h3 data-copy-exclude>{control.tag} · {control.type}</h3><dl><dt>{t.name}</dt><dd data-copy-exclude>{control.name || '—'}</dd><dt>{t.source}</dt><dd>{nameSource(control.nameSource)}</dd><dt>{t.labels}</dt><dd data-copy-exclude>{control.labels.join(' · ') || '—'}</dd><dt>{sv ? 'Beskrivning' : 'Description'}</dt><dd data-copy-exclude>{control.description || '—'}</dd></dl><p>{control.required || control.ariaRequired === 'true' ? t.required : t.optional}</p><Evidence selector={control.selector} html={control.html} label={t.code} /></div>)}</section>}
        {slug === 'page-metadata' && <section style={panel}><h2>{t.metadata}</h2><dl className="report-metadata">{Object.entries(inspection.metadata).map(([key, value]) => <div key={key}><dt>{metadataLabels[key] || key}</dt><dd data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{Array.isArray(value) ? value.join(' · ') || t.unknown : value || t.unknown}</dd></div>)}</dl>{inspection.metadata.canonical.length > 1 && <p className="report-notice">{sv ? 'Flera huvudadresser hittades. Vilken ska gälla?' : 'Several main URLs found. Which one should apply?'}</p>}</section>}
        {slug === 'page-readability' && <section style={panel}><h2>{t.text}</h2><Label unstyled className="tool-field">{sv ? 'Granska och ändra texten' : 'Review and edit the text'}<Textarea unstyled className="input tool-input" style={{ minHeight: 240, width: '100%', height: 'auto', padding: 12 }} dir="auto" lang={textLanguage || undefined} value={text} onChange={event => { setText(event.target.value); setReading(null) }} maxLength={50000} /></Label><Label unstyled className="tool-field">{t.language}<NativeSelect unstyled className="input" value={customTextLanguage ? '__custom' : textLanguage} onChange={event => { if (event.target.value === '__custom') { setCustomTextLanguage(true); setTextLanguage('') } else { setTextLanguage(event.target.value); setCustomTextLanguage(false) } setReading(null) }}><option value="">{t.chooseLanguage}</option>{textLanguage && !analysisLanguages.some(language => language.tag === textLanguage) && <option value={textLanguage}>{textLanguage}</option>}{analysisLanguages.map(language => <option key={language.tag} value={language.tag}>{('nativeLabel' in language && language.nativeLabel) || language.label}</option>)}<option value="__custom">{sv ? 'Annat språk…' : 'Other language…'}</option></NativeSelect></Label>{customTextLanguage && <div className="tool-panel"><Label unstyled className="tool-field">{sv ? 'Språkkod, till exempel de' : 'Language code, such as de'}<Input unstyled className="input" value={languageDraft} maxLength={256} spellCheck={false} onChange={event => setLanguageDraft(event.target.value)} /></Label><UIButton variant="unstyled" type="button" className="legibly-button" onClick={() => { try { setTextLanguage(canonicalTextLanguage(languageDraft)); setCustomTextLanguage(false); setError('') } catch { setError(sv ? 'Ange en giltig språkkod.' : 'Enter a valid language code.') } }}>{sv ? 'Använd språket' : 'Use language'}</UIButton></div>}<UIButton variant="unstyled" type="button" className="legibly-button" disabled={!text.trim() || !textLanguage} onClick={analyse}>{t.analyse}</UIButton>{reading && <div role="status" style={panel}><ReadabilityValues values={reading} lang={lang} /></div>}</section>}
        {slug === 'broken-links' && <section style={panel}><h2>{t.selected}</h2><p>{t.maxLinks}</p>{capturedLinks.length === 0 ? <p>{t.none}</p> : <fieldset style={{ border: 0, padding: 0 }}><legend><span data-copy-exclude>{selected.length}</span> / 20</legend>{capturedLinks.map(link => <Label unstyled key={link.href} style={{ display: 'flex', gap: 10, paddingBlock: 10, overflowWrap: 'anywhere', minHeight: 44 }}><Checkbox unstyled type="checkbox" checked={selected.includes(link.href)} disabled={!selected.includes(link.href) && selected.length >= 20} onChange={event => setSelected(current => event.target.checked ? [...current, link.href] : current.filter(value => value !== link.href))} /><span data-copy-exclude>{link.name || link.text || '—'}<br /><code>{link.href}</code></span></Label>)}</fieldset>}<UIButton variant="unstyled" type="button" className="legibly-button" disabled={!selected.length || pending || !capability} onClick={checkSelectedLinks}>{t.checkLinks}</UIButton>{checks && <div style={panel}><p data-copy-exclude>{checks.checkedAt}</p>{checks.results.map(result => <div key={result.url} style={panel}><strong>{result.status === 'http-failure' ? t.failure : result.status === 'restricted' ? t.restricted : result.status === 'reachable' ? t.reachable : result.status === 'skipped' ? t.skipped : t.unavailable}<span data-copy-exclude>{result.httpStatus ? ` · HTTP ${result.httpStatus}` : ''}</span></strong><p data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{result.url}</p><Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Visa orsak' : 'Show cause'}</DisclosureSummary><p data-copy-exclude>{result.reason}</p>{result.finalUrl && result.finalUrl !== result.url && <p data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{result.finalUrl}</p>}</Disclosure></div>)}</div>}</section>}
      </>}
      <div className="tool-buttons" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 20 }}><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => download(report)}>{t.download}</UIButton>{!auditWorkspace && <Link href="/" onClick={() => workspace?.setScannerDraft({ url: page.url, viewport: page.viewport.name })}>{t.fullScan}</Link>}</div>
    </section>}
    <Disclosure unstyled className="tool-method" style={{ marginTop: 20 }}><DisclosureSummary unstyled>{t.method}</DisclosureSummary><ul>
      <li>{sv ? 'Vi läser sidans första vy. Vi öppnar inga menyer och skickar inga formulär.' : 'We read the first page view. We open no menus and submit no forms.'}</li>
      <li>{sv ? 'Innehåll i inbäddade sidor och vissa egna sidkomponenter ingår inte.' : 'Embedded pages and some custom page parts are not included.'}</li>
      <li>{sv ? 'Fynd från testmotorn skiljs från frågor att granska. Rubrikordning, bilders syfte och länkars tydlighet behöver bedömas i sitt sammanhang.' : 'Engine findings are separate from review prompts. Judge headings, image purpose and link text in context.'}</li>
      <li>{sv ? 'Länkar kontrolleras först när du väljer dem. Blockerade sidor och tidsgränser räknas inte som trasiga länkar.' : 'Links are checked only when you select them. Blocked pages and timeouts do not count as broken links.'}</li>
      <li>{sv ? 'Sidans text kan ändras före analys. Välj rätt språk. Formler för svenska och engelska kan inte jämföras med varandra.' : 'You can edit the page text before analysis. Choose its language. Swedish and English scores use different formulas.'}</li>
    </ul><p>{sv ? 'Resultatet gäller den testade sidan och vyn. Det är inget intyg om full tillgänglighet eller att lagen följs.' : 'Results cover only the tested page and view. They do not certify full accessibility or legal compliance.'}</p>
      {inspection && <Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Tekniska detaljer och gränser' : 'Technical details and limits'}</DisclosureSummary><ul>{[...inspection.truncated, ...inspection.limitations].map((limitation, index) => <li key={index}>{limitation}</li>)}</ul><p>{sv ? 'Textanalysen omfattar högst 50 000 tecken. Hela det fångade underlaget finns i JSON-filen.' : 'Text analysis includes up to 50,000 characters. The JSON file contains all captured evidence.'}</p></Disclosure>}
    </Disclosure>
  </div>
}

function Evidence({ selector, html, label }: { selector: string; html: string; label: string }) { return <Disclosure unstyled style={{ marginTop: 12 }}><DisclosureSummary unstyled style={{ minHeight: 44, cursor: 'pointer' }}>{label}</DisclosureSummary><code data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{selector}</code><pre data-copy-exclude tabIndex={0} style={{ maxWidth: '100%', overflow: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{html}</pre></Disclosure> }
function ReadabilityValues({ values, lang }: { values: Record<string, unknown>; lang: 'sv' | 'en' }) {
  const labels: Record<string, string> = lang === 'sv' ? { words: 'Ord', sentences: 'Meningar', paragraphs: 'Stycken', characters: 'Tecken', uniqueWords: 'Unika ord', score: 'LIX', longWords: 'Långa ord', syllables: 'Uppskattade stavelser', flesch: 'Flesch Reading Ease', grade: 'Flesch–Kincaid Grade Level' } : { words: 'Words', sentences: 'Sentences', paragraphs: 'Paragraphs', characters: 'Characters', uniqueWords: 'Unique words', score: 'LIX', longWords: 'Long words', syllables: 'Estimated syllables', flesch: 'Flesch Reading Ease', grade: 'Flesch–Kincaid Grade Level' }
  return <dl className="report-metadata">{Object.entries(labels).filter(([key]) => typeof values[key] === 'number' || values[key] === null).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{typeof values[key] === 'number' ? Number(values[key]).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB', { maximumFractionDigits: 2 }) : '—'}</dd></div>)}</dl>
}

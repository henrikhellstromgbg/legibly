'use client'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Disclosure, DisclosureSummary } from '@/components/ui/disclosure'

import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import ReportView from '@/components/ReportView'
import type { ScanReport, ViewportName } from '@/lib/scan-types'
import type { Comparison } from '@/lib/monitoring'

type Site = {
  id: string; origin: string; verificationToken: string; verifiedAt: string | null
  selectedUrls: string[]; viewports: ViewportName[]; nextScanAt: string | null
  notifications: boolean; scheduleEnabled: boolean
}
type SavedReport = { id: string; siteId: string; createdAt: string; summary?: ScanReport['summary'] }
type Job = { id: string; status: 'queued' | 'running' | 'completed' | 'failed'; siteId?: string; error?: string; reportId?: string }
type Account = { email: string; plan: string; trialEndsAt?: string; emailVerified: boolean }
type WorkspaceData = { account: Account | null; sites?: Site[]; reports?: SavedReport[]; jobs?: Job[] }
type Discovery = { pages: { url: string; source: string }[]; failures: { url: string; error: string }[]; truncated: boolean }

const stack = { display: 'grid', gap: 16 } as const
const panel = { ...stack, padding: '24px 0', borderTop: '1px solid #ddd', minWidth: 0 } as const
const row = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' } as const
const fieldset = { border: 0, padding: 0, minWidth: 0 } as const
const checkbox = { display: 'flex', gap: 10, alignItems: 'flex-start', minHeight: 44 } as const
const wrap = { overflowWrap: 'anywhere' } as const
const jobLabels: Record<Job['status'], string> = { queued: 'I kö', running: 'Skanning pågår', completed: 'Slutförd', failed: 'Kunde inte slutföras' }

function formatDate(value: string | null | undefined) {
  if (!value) return 'Inte planerad'
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat('sv-SE', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

async function api<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    method, credentials: 'same-origin', cache: 'no-store', signal,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new RequestError(result?.error || 'Åtgärden kunde inte slutföras. Försök igen.', response.status)
  return result as T
}

async function loadWorkspace(): Promise<WorkspaceData> {
  try { return await api<WorkspaceData>('/api/workspace') }
  catch (error) {
    if (error instanceof RequestError && error.status === 401) return { account: null }
    throw error
  }
}

function SiteEditor({ site, pageLimit, emailVerified, onRefresh, onJob, onError, onMessage }: {
  site: Site; pageLimit: number; emailVerified: boolean; onRefresh: () => Promise<void>; onJob: (job: Job) => void
  onError: (message: string) => void; onMessage: (message: string) => void
}) {
  const [pages, setPages] = useState(site.selectedUrls.join('\n'))
  const [viewports, setViewports] = useState<ViewportName[]>(site.viewports)
  const [notifications, setNotifications] = useState(site.notifications)
  const [discovery, setDiscovery] = useState<Discovery | null>(null)
  const [busy, setBusy] = useState(false)
  const selected = [...new Set(pages.split('\n').map(url => url.trim()).filter(Boolean))]
  const hostname = (() => { try { return new URL(site.origin).hostname } catch { return site.origin } })()

  async function act(action: () => Promise<void>) {
    setBusy(true); onError(''); onMessage('')
    try { await action() } catch (error) { onError(error instanceof Error ? error.message : 'Åtgärden misslyckades.') }
    finally { setBusy(false) }
  }
  function validSelection() {
    if (!selected.length || selected.length > pageLimit) throw new Error(`Välj mellan 1 och ${pageLimit} sidor.`)
    for (const value of selected) {
      let url: URL
      try { url = new URL(value) } catch { throw new Error(`Ange en fullständig sidadress: ${value}`) }
      if (url.origin !== new URL(site.origin).origin) throw new Error('Alla valda sidor måste tillhöra samma webbplats och använda samma protokoll.')
    }
    if (!viewports.length) throw new Error('Välj minst en skärmstorlek.')
  }
  async function save() {
    validSelection()
    await api(`/api/sites/${site.id}`, 'PATCH', { selectedUrls: selected, viewports, notifications })
    await onRefresh()
  }
  function togglePage(url: string, checked: boolean) {
    const next = checked ? [...new Set([...selected, url])] : selected.filter(value => value !== url)
    setPages(next.join('\n'))
  }
  return <section style={panel} aria-labelledby={`site-${site.id}`}>
    <h3 id={`site-${site.id}`} style={{ fontSize: 22, lineHeight: 1.4, ...wrap }}>{site.origin}</h3>
    <p>{site.verifiedAt ? `Ägarskap verifierat ${formatDate(site.verifiedAt)}` : 'Verifiera domänens ägarskap innan du startar bevakning eller hämtar sidförslag.'}</p>
    {!site.verifiedAt && <div style={stack}>
      <p>Lägg till följande TXT-post i domänens DNS. Posten kan behöva tid för att bli synlig.</p>
      <dl><dt><strong>Namn</strong></dt><dd style={wrap}><code>_legibly.{hostname}</code></dd><dt><strong>Exakt värde</strong></dt><dd style={wrap}><code>{site.verificationToken}</code></dd></dl>
      <div><Button variant="unstyled" className="legibly-button legibly-button-secondary" disabled={busy} onClick={() => act(async () => { await api(`/api/sites/${site.id}/verify`, 'POST', {}); await onRefresh(); onMessage('Domänens ägarskap har verifierats.') })}>Kontrollera DNS-posten</Button></div>
    </div>}
    <form style={stack} onSubmit={event => { event.preventDefault(); void act(async () => { await save(); onMessage('Sidval och inställningar har sparats.') }) }}>
      <Label unstyled htmlFor={`pages-${site.id}`}>Valda sidor, en fullständig adress per rad</Label>
      <Textarea unstyled id={`pages-${site.id}`} value={pages} rows={5} onChange={event => setPages(event.target.value)} spellCheck={false} style={{ width: '100%', padding: 12, border: '1px solid #aaa', borderRadius: 8, font: 'inherit', fontSize: 16 }} aria-describedby={`pages-hint-${site.id}`} />
      <p id={`pages-hint-${site.id}`}>{selected.length} av högst {pageLimit} sidor. Endast dessa sidor skannas. Varje sida och skärmstorlek förbrukar en testenhet, även vid misslyckade försök.</p>
      <fieldset style={fieldset}><legend style={{ marginBottom: 8 }}>Skärmstorlekar</legend><div style={row}>{(['desktop', 'mobile'] as const).map(viewport => <Label unstyled key={viewport} style={checkbox}><Input unstyled type="checkbox" checked={viewports.includes(viewport)} onChange={event => setViewports(current => event.target.checked ? [...current, viewport] : current.filter(item => item !== viewport))} style={{ marginTop: 5 }} />{viewport === 'desktop' ? 'Dator, 1280 × 800' : 'Mobil, 390 × 844'}</Label>)}</div></fieldset>
      <Label unstyled style={checkbox}><Input unstyled type="checkbox" checked={notifications} disabled={!emailVerified} onChange={event => setNotifications(event.target.checked)} style={{ marginTop: 5 }} />Jag vill ha e-postsammanfattningar om betydelsefulla förändringar för kontots webbplatser. Inställningen gäller hela kontot. Leverans är ännu inte verifierad i förhandsversionen.</Label>
      {!emailVerified && <p>Verifiera kontots e-postadress innan du aktiverar sammanfattningar.</p>}
      <div style={row}><Button variant="unstyled" type="submit" className="legibly-button legibly-button-secondary" disabled={busy}>Spara sidval</Button><Button variant="unstyled" type="button" className="legibly-button" disabled={busy || !site.verifiedAt} onClick={() => act(async () => { await save(); const result = await api<{ jobId: string }>(`/api/sites/${site.id}/scan`, 'POST', {}); onJob({ id: result.jobId, siteId: site.id, status: 'queued' }); onMessage('Skanningen ligger i kön. Resultatet visas automatiskt när det är klart.') })}>Spara och skanna</Button></div>
    </form>
    <div style={stack}>
      <div><Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={busy || !site.verifiedAt} onClick={() => act(async () => { const result = await api<Discovery>(`/api/sites/${site.id}/discover`, 'POST', {}); setDiscovery(result); onMessage('Sidförslag hämtade. Markera vilka sidor du vill välja och spara sidvalet.') })}>Hämta sidförslag</Button></div>
      {discovery && <fieldset style={fieldset}><legend style={{ marginBottom: 12 }}>Välj bland upptäckta sidor</legend><p>Att hämta sidförslag startar ingen tillgänglighetsskanning.</p>{discovery.pages.map(page => <Label unstyled key={page.url} style={{ ...checkbox, ...wrap }}><Input unstyled type="checkbox" checked={selected.includes(page.url)} disabled={!selected.includes(page.url) && selected.length >= pageLimit} onChange={event => togglePage(page.url, event.target.checked)} style={{ marginTop: 5, flexShrink: 0 }} /><span>{page.url}</span></Label>)}{discovery.truncated && <p>Gränsen för sidförslag nåddes. Det kan finnas fler sidor.</p>}{discovery.failures.length > 0 && <Disclosure unstyled><DisclosureSummary unstyled>Sidor som inte kunde hämtas ({discovery.failures.length})</DisclosureSummary><ul style={{ paddingLeft: 24 }}>{discovery.failures.map((failure, index) => <li key={`${failure.url}-${index}`} style={wrap}>{failure.url}: {failure.error}</li>)}</ul></Disclosure>}</fieldset>}
    </div>
    <p>Veckokontroll: {site.scheduleEnabled ? formatDate(site.nextScanAt) : 'Avstängd'}. Kräver att bakgrundsprocessen körs.</p>
    <div style={row}>
      <Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={busy || !site.verifiedAt} onClick={() => act(async () => { await api(`/api/sites/${site.id}`, 'PATCH', { scheduleEnabled: !site.scheduleEnabled }); await onRefresh(); onMessage(site.scheduleEnabled ? 'Veckobevakningen har stoppats.' : 'Veckobevakningen har aktiverats.') })}>{site.scheduleEnabled ? 'Stoppa veckobevakning' : 'Aktivera veckobevakning'}</Button>
      <Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={busy} onClick={() => { if (window.confirm(`Ta bort ${site.origin}, dess rapporter och delningslänkar? Åtgärden går inte att ångra.`)) void act(async () => { await api(`/api/sites/${site.id}`, 'DELETE'); await onRefresh(); onMessage('Webbplatsen och dess sparade underlag har tagits bort.') }) }}>Ta bort webbplats</Button>
    </div>
  </section>
}

function ChangeList({ changes }: { changes?: Comparison }) {
  if (!changes) return <p>Förändringar visas när det finns underlag att jämföra. Misslyckade sidtester räknas inte som åtgärdade problem.</p>
  const labels: Record<Comparison['changes'][number]['status'], string> = {
    baseline: 'Utgångsläge', new: 'Nytt', recurring: 'Kvarstår', reappeared: 'Återkommet', 'no-longer-detected': 'Upptäcks inte längre',
  }
  return <div style={stack}>
    <p>Endast jämförbara, genomförda sidtester används. Att ett problem inte längre upptäcks är inget intyg om tillgänglighet.</p>
    {changes.baselineChanged && <p className="report-notice">Någon sida har fått ett nytt utgångsläge eftersom testmotorn, konfigurationen eller slutadressen ändrats. Sådana fynd räknas inte som nya webbplatsproblem.</p>}
    {changes.changes.length ? <ul style={{ paddingLeft: 24 }}>{changes.changes.map(entry => <li key={entry.key} style={wrap}><strong>{labels[entry.status]}</strong>: {entry.title || entry.ruleId} · {entry.url} · {entry.viewport} · {entry.state}{entry.affectedElementDelta !== undefined && entry.affectedElementDelta !== 0 && <> · {entry.affectedElementDelta > 0 ? '+' : ''}{entry.affectedElementDelta} berörda element (tidigare {entry.previousAffectedElements}, nu {entry.affectedElements})</>}</li>)}</ul> : <p>Inga fyndförändringar visas i det jämförbara underlaget.</p>}
    {changes.unavailable.length > 0 && <Disclosure unstyled><DisclosureSummary unstyled>Underlag som inte kan jämföras ({changes.unavailable.length})</DisclosureSummary><ul style={{ paddingLeft: 24 }}>{changes.unavailable.map((item, index) => <li key={`${item.url}-${item.viewport}-${index}`} style={wrap}>{item.url} · {item.viewport} · {item.state}: {item.reason}</li>)}</ul><p>Problem på dessa sidor eller i dessa tillstånd räknas inte som åtgärdade.</p></Disclosure>}
  </div>
}

export default function Workspace() {
  const [data, setData] = useState<WorkspaceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [action, setAction] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState(''), [password, setPassword] = useState('')
  const [siteUrl, setSiteUrl] = useState('')
  const [jobs, setJobs] = useState<Job[]>([])
  const [report, setReport] = useState<{ id: string; report: ScanReport; changes?: Comparison } | null>(null)
  const [share, setShare] = useState<{ url: string; expiresAt: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')

  const refresh = useCallback(async () => {
    const result = await loadWorkspace()
    setData(result)
    if (!result.account) setJobs([])
    else if (result.jobs) setJobs(result.jobs)
  }, [])
  useEffect(() => {
    let active = true
    loadWorkspace().then(result => { if (active) { setData(result); setJobs(result.jobs || []) } }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Arbetsytan kunde inte hämtas.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const activeJobIds = jobs.filter(job => job.status === 'queued' || job.status === 'running').map(job => job.id).join(',')
  useEffect(() => {
    if (!activeJobIds) return
    const controller = new AbortController()
    const timer = setInterval(() => {
      void Promise.all(activeJobIds.split(',').map(async id => {
        const result = await api<Job>(`/api/jobs/${id}`, 'GET', undefined, controller.signal)
        if (!controller.signal.aborted) setJobs(current => current.map(job => job.id === id ? { ...job, ...result, id } : job))
        if (result.status === 'completed' && !controller.signal.aborted) await refresh()
      })).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Köstatus kunde inte hämtas.') })
    }, 2500)
    return () => { clearInterval(timer); controller.abort() }
  }, [activeJobIds, refresh])

  async function act(operation: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('')
    try { await operation() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Åtgärden misslyckades.') }
    finally { setBusy(false) }
  }
  async function submitAuth(event: FormEvent) {
    event.preventDefault()
    await act(async () => { await api('/api/account', 'POST', { action, email, password }); setPassword(''); await refresh(); setMessage(action === 'register' ? 'Kontot är skapat. Lägg till en webbplats för att börja.' : 'Du är inloggad.') })
  }

  return <main className="legibly-shell" lang="sv">
    <a className="legibly-skip-link" href="#workspace">Till arbetsytan</a>

    <div id="workspace" className="legibly-content legibly-stack" style={{ paddingBlock: 40 }}>
      <h1 style={{ fontSize: 'clamp(30px,6vw,44px)', lineHeight: 1.15 }}>Mina webbplatser</h1>
      <p>Förhandsversion för att prova skanning och bevakning. Betald bevakning är inte lanserad. Bakgrundsjobb, schemaläggning och e-post kräver konfigurerad drift; lokal testning bevisar inte att de fungerar på en värdmiljö.</p>
      {error && <p className="report-notice report-error" role="alert">{error}</p>}
      <p role="status" aria-live="polite">{loading ? 'Hämtar arbetsytan…' : message}</p>
      {!loading && !data?.account && <form onSubmit={submitAuth} style={panel}>
        <h2 style={{ fontSize: 26, lineHeight: 1.4 }}>{action === 'login' ? 'Logga in' : 'Skapa ett provkonto'}</h2>
        <p>Provkontot gäller i 14 dagar: en verifierad webbplats, högst 25 valda sidor och 350 testenheter. Inget betalkort krävs och du debiteras inte.</p>
        <fieldset style={fieldset}><legend style={{ marginBottom: 8 }}>Konto</legend><div style={row}><Label unstyled style={checkbox}><Input unstyled type="radio" name="account-action" checked={action === 'login'} onChange={() => setAction('login')} style={{ marginTop: 5 }} />Logga in</Label><Label unstyled style={checkbox}><Input unstyled type="radio" name="account-action" checked={action === 'register'} onChange={() => setAction('register')} style={{ marginTop: 5 }} />Skapa konto</Label></div></fieldset>
        <Label unstyled htmlFor="account-email">E-postadress</Label><Input unstyled id="account-email" className="input" type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} />
        <Label unstyled htmlFor="account-password">Lösenord{action === 'register' ? ', minst 12 tecken' : ''}</Label><Input unstyled id="account-password" className="input" type="password" required minLength={action === 'register' ? 12 : undefined} maxLength={256} autoComplete={action === 'register' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} />
        <p>Rapporter är privata. Domänens ägarskap behöver verifieras separat. Använd inte ett lösenord du använder någon annanstans i den här förhandsversionen.</p>
        <div><Button variant="unstyled" className="legibly-button" type="submit" disabled={busy}>{busy ? 'Arbetar…' : action === 'login' ? 'Logga in' : 'Skapa provkonto'}</Button></div>
      </form>}
      {data?.account && <>
        <section style={panel} aria-label="Kontouppgifter"><p style={wrap}>{data.account.email} · {['preview', 'trial'].includes(data.account.plan) ? 'Provkonto' : data.account.plan}</p>{data.account.trialEndsAt && <p>Provperioden slutar {formatDate(data.account.trialEndsAt)}.</p>}{data.account.emailVerified ? <p>E-postadressen är verifierad.</p> : <div style={stack}><p>E-postadressen är inte verifierad. Verifiering krävs innan sammanfattningar kan aktiveras.</p><div style={row}><Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={busy} onClick={() => act(async () => { await api('/api/account/verification', 'POST', {}); setMessage('En verifieringslänk har skickats till din e-postadress. Öppna länken för att bekräfta adressen.') })}>Verifiera e-post</Button><Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={busy} onClick={() => act(async () => { await refresh(); setMessage('Kontouppgifterna har uppdaterats.') })}>Uppdatera verifieringsstatus</Button></div></div>}<p>Varje vald sida × skärmstorlek × tillstånd är en testenhet. Veckoskanningar och extra skanningar har en gemensam begränsad budget. Inga obegränsade skanningar ingår.</p><div><Button variant="unstyled" className="legibly-button legibly-button-secondary" disabled={busy} onClick={() => act(async () => { await api('/api/account', 'POST', { action: 'logout' }); setData({ account: null }); setJobs([]); setReport(null); setShare(null); setMessage('Du är utloggad.') })}>Logga ut</Button></div></section>
        <form style={panel} onSubmit={event => { event.preventDefault(); void act(async () => { await api('/api/sites', 'POST', { url: siteUrl }); setSiteUrl(''); await refresh(); setMessage('Webbplatsen är tillagd. Verifiera nu domänens ägarskap.') }) }}><h2 style={{ fontSize: 26, lineHeight: 1.4 }}>Lägg till en webbplats</h2><Label unstyled htmlFor="site-url">Webbplatsens adress</Label><Input unstyled id="site-url" className="input" type="url" placeholder="https://exempel.se" required value={siteUrl} onChange={event => setSiteUrl(event.target.value)} /><div><Button variant="unstyled" type="submit" className="legibly-button" disabled={busy}>Lägg till webbplats</Button></div></form>
        <section aria-label="Dina webbplatser">{!data.sites?.length && <p>Du har inte lagt till någon webbplats ännu.</p>}{data.sites?.map(site => <SiteEditor key={`${site.id}-${site.verifiedAt}-${site.selectedUrls.join('|')}-${site.viewports.join('|')}-${site.nextScanAt}-${site.scheduleEnabled}-${site.notifications}-${data.account?.emailVerified}`} site={site} emailVerified={data.account?.emailVerified ?? false} pageLimit={data.account?.plan === 'agency' ? 100 : 25} onRefresh={refresh} onError={setError} onMessage={setMessage} onJob={job => setJobs(current => [job, ...current.filter(item => item.id !== job.id)])} />)}</section>
        {jobs.length > 0 && <section style={panel} aria-labelledby="jobs-title"><h2 id="jobs-title" style={{ fontSize: 26, lineHeight: 1.4 }}>Bakgrundsjobb</h2><ul style={{ paddingLeft: 24 }}>{jobs.map(job => <li key={job.id} style={{ paddingBlock: 8, ...wrap }}><strong>{jobLabels[job.status]}</strong>{job.siteId ? ` · ${data.sites?.find(site => site.id === job.siteId)?.origin || 'Webbplats'}` : ''}{job.error && <p>{job.error}</p>}</li>)}</ul><p>Ett väntande jobb behöver en aktiv bakgrundsprocess. Misslyckade sidtester räknas aldrig som åtgärdade fynd.</p></section>}
        <section style={panel} aria-labelledby="reports-title"><h2 id="reports-title" style={{ fontSize: 26, lineHeight: 1.4 }}>Sparade rapporter</h2><p>Underlag sparas i högst 90 dagar i förhandsversionen. Du kan ta bort webbplatsen och dess rapporter tidigare.</p>{!data.reports?.length ? <p>Ingen rapport har sparats ännu.</p> : <ul style={{ paddingLeft: 24 }}>{data.reports.map(item => <li key={item.id} style={{ paddingBlock: 12, ...wrap }}><p>{data.sites?.find(site => site.id === item.siteId)?.origin || 'Webbplats'} · {formatDate(item.createdAt)}</p>{item.summary && <p>{item.summary.completed} genomförda sidtester · {item.summary.failedRules} regler med överträdelser · {item.summary.failed} ej genomförda tester</p>}<Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={busy} onClick={() => act(async () => { const result = await api<{ report: ScanReport; changes?: Comparison }>(`/api/reports/${item.id}`); setReport({ id: item.id, ...result }); setShare(null); setMessage('Rapporten visas nedanför listan.') })}>Visa rapport</Button></li>)}</ul>}</section>
        {report && <section style={panel} aria-label="Vald rapport"><h2 style={{ fontSize: 26, lineHeight: 1.4 }}>Förändringar och delning</h2><ChangeList changes={report.changes} /><p>Delningslänkar ger läsbehörighet till just den här rapporten. Dela endast med personer som får se sidornas tekniska underlag.</p><div style={row}><Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={busy} onClick={() => act(async () => { const result = await api<{ url: string; expiresAt: string }>(`/api/reports/${report.id}/share`, 'POST', { action: 'create' }); setShare(result); setMessage('En tidsbegränsad delningslänk har skapats.') })}>Skapa delningslänk</Button><Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={busy} onClick={() => act(async () => { await api(`/api/reports/${report.id}/share`, 'POST', { action: 'revoke' }); setShare(null); setMessage('Rapportens delningslänkar har återkallats.') })}>Återkalla delningslänkar</Button><Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => { setReport(null); setShare(null) }}>Stäng rapport</Button></div>{share && <div style={stack}><p style={wrap}><a href={share.url}>{share.url}</a></p><p>Länken löper ut {formatDate(share.expiresAt)}.</p></div>}<ReportView report={report.report} lang="sv" /></section>}
        <section style={panel}><h2 style={{ fontSize: 26, lineHeight: 1.4 }}>Ta bort konto och underlag</h2><p>Kontoradering tar bort webbplatser, rapporter, jobb och delningslänkar. Åtgärden går inte att ångra.</p>{!deleting ? <div><Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => setDeleting(true)}>Jag vill ta bort kontot</Button></div> : <form style={stack} onSubmit={event => { event.preventDefault(); if (window.confirm('Ta bort hela kontot och allt sparat underlag permanent?')) void act(async () => { await api('/api/account', 'POST', { action: 'delete', password: deletePassword }); setData({ account: null }); setDeletePassword(''); setDeleting(false); setJobs([]); setReport(null); setShare(null); setMessage('Kontot och dess underlag har tagits bort.') }) }}><Label unstyled htmlFor="delete-password">Bekräfta med ditt lösenord</Label><Input unstyled id="delete-password" className="input" type="password" autoComplete="current-password" required value={deletePassword} onChange={event => setDeletePassword(event.target.value)} /><div style={row}><Button variant="unstyled" className="legibly-button" type="submit" disabled={busy}>Radera kontot permanent</Button><Button variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => { setDeleting(false); setDeletePassword('') }}>Avbryt</Button></div></form>}</section>
      </>}
    </div>
  </main>
}

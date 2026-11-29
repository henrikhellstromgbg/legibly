'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import ReportView from '@/components/ReportView'
import type { ScanReport, ViewportName } from '@/lib/scan-types'

type ResultState = { status: 'loading'; message?: string } | { status: 'completed'; report: ScanReport } | { status: 'failed'; error: string }

function isReport(value: unknown): value is ScanReport {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<ScanReport>
  return data.schemaVersion === 1 && Array.isArray(data.pages) && Array.isArray(data.groups) && !!data.summary && !!data.scope
}

async function responseData(response: Response) {
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || `Scan request failed (${response.status}).`)
  return data
}

async function wait(milliseconds: number, signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    const cancel = () => { clearTimeout(timer); reject(signal.reason) }
    const timer = setTimeout(() => { signal.removeEventListener('abort', cancel); resolve() }, milliseconds)
    if (signal.aborted) cancel()
    else signal.addEventListener('abort', cancel, { once: true })
  })
}

async function requestReport(url: string, viewport: ViewportName, signal: AbortSignal, onProgress: (message: string) => void): Promise<ScanReport> {
  const response = await fetch('/api/scan', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, viewport }), signal,
  })
  const initial = await responseData(response)
  if (isReport(initial)) return initial
  if (response.status !== 202 || typeof initial?.jobId !== 'string' || typeof initial?.token !== 'string') throw new Error('The scan returned an unreadable report.')

  const query = new URLSearchParams({ id: initial.jobId })
  while (!signal.aborted) {
    await wait(1500, signal)
    const current = await responseData(await fetch(`/api/scan?${query}`, { signal, cache: 'no-store', headers: { Authorization: `Bearer ${initial.token}` } }))
    if (isReport(current)) return current
    if (current.status === 'completed' && isReport(current.report)) return current.report
    if (current.status === 'failed') throw new Error(current.error || 'The scan could not be completed.')
    onProgress(current.status === 'running' ? 'running' : 'queued')
  }
  throw signal.reason
}

function ScanResult({ url, viewport, lang }: { url: string; viewport: ViewportName; lang: 'sv' | 'en' }) {
  const [result, setResult] = useState<ResultState>({ status: 'loading' })
  const sv = lang === 'sv'
  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(300000)])
    void requestReport(url, viewport, signal, message => {
      if (!controller.signal.aborted) setResult({ status: 'loading', message })
    }).then(report => {
      if (!controller.signal.aborted) setResult({ status: 'completed', report })
    }).catch(error => {
      if (controller.signal.aborted) return
      const message = signal.aborted
        ? (sv ? 'Skanningen tog för lång tid. Försök igen senare.' : 'The scan took too long. Please try again later.')
        : error instanceof Error ? error.message : (sv ? 'Skanningen kunde inte slutföras.' : 'The scan could not be completed.')
      setResult({ status: 'failed', error: message })
    })
    return () => controller.abort()
  }, [url, viewport, sv])

  if (result.status === 'completed') return <ReportView report={result.report} lang={lang} />
  if (result.status === 'failed') return <section className="report-status report-error" role="alert"><h1>{sv ? 'Skanningen kunde inte slutföras' : 'The scan could not be completed'}</h1><p>{result.error}</p><p>{sv ? 'Detta är inget besked om sidans tillgänglighet.' : 'This provides no conclusion about the page’s accessibility.'}</p><Link className="legibly-button legibly-button-secondary" href={`/?lang=${lang}`}>{sv ? 'Försök med en sida igen' : 'Try scanning a page again'}</Link></section>
  return <section className="report-status" aria-live="polite" aria-busy="true"><span className="scan-spinner" aria-hidden="true" /><h1>{result.message === 'queued' ? (sv ? 'Skanningen väntar på sin tur' : 'Your scan is queued') : (sv ? 'Skannar sidan' : 'Scanning the page')}</h1><p className="report-url">{url}</p><p>{sv ? 'Vi undersöker sidans ursprungliga läge. Inga knappar klickas och inga formulär skickas.' : 'We examine the initial page state. No buttons are clicked and no forms are submitted.'}</p><p className="report-muted">{sv ? 'Det kan ta en stund. Resultat eller ett tydligt fel visas här.' : 'This may take a moment. Results or an explicit error will appear here.'}</p></section>
}

function ResultsContent() {
  const params = useSearchParams()
  const url = params.get('url')?.trim() || ''
  const viewport = params.get('viewport') === 'mobile' ? 'mobile' : 'desktop'
  const lang = params.get('lang') === 'en' ? 'en' : 'sv'
  return <div lang={lang}>
    <a className="legibly-skip-link" href="#report-main">{lang === 'sv' ? 'Hoppa till resultat' : 'Skip to results'}</a>
    <header className="legibly-header"><Link className="legibly-brand" href={`/?lang=${lang}`}>Legibly</Link><nav className="legibly-nav" aria-label={lang === 'sv' ? 'Huvudmeny' : 'Main navigation'}><Link href={`/tools/contrast?lang=${lang}`}>{lang === 'sv' ? 'Kontrastkontroll' : 'Contrast checker'}</Link><Link href="/dashboard">{lang === 'sv' ? 'Mina webbplatser' : 'My websites'}</Link></nav></header>
    <main id="report-main" className="legibly-shell" tabIndex={-1}>{url ? <ScanResult key={`${url}-${viewport}-${lang}`} url={url} viewport={viewport} lang={lang} /> : <section className="report-status"><h1>{lang === 'sv' ? 'Välj en sida att skanna' : 'Choose a page to scan'}</h1><p>{lang === 'sv' ? 'Ingen webbadress angavs.' : 'No website URL was provided.'}</p><Link className="legibly-button" href={`/?lang=${lang}`}>{lang === 'sv' ? 'Till skanningen' : 'Go to the scanner'}</Link></section>}</main>
  </div>
}

export default function ResultsPage() {
  return <Suspense fallback={<main className="legibly-shell report-status" aria-busy="true"><p role="status">Laddar rapport / Loading report…</p></main>}><ResultsContent /></Suspense>
}

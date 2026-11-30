'use client'

import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

import { useContext, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { ViewportName } from '@/lib/scan-types'
import { normaliseScanUrl, publicReportPath, startPublicScan } from '@/lib/public-scan'
import { trackMetric } from '@/lib/analytics'
import { WebsiteContext } from '@/components/tools/WebsiteWorkspace'
import './scan-journey.css'

export default function ScanLauncher({ lang, initialUrl = '', initialViewport = 'desktop', compact = false }: { lang: 'sv' | 'en'; initialUrl?: string; initialViewport?: ViewportName; compact?: boolean }) {
  const sv = lang === 'sv', id = useId(), workspace = useContext(WebsiteContext)
  const [url, setUrl] = useState(initialUrl || workspace?.scannerDraft?.url || ''), [viewport, setViewport] = useState(initialUrl ? initialViewport : workspace?.scannerDraft?.viewport || initialViewport)
  const clearDraft = workspace?.setScannerDraft
  useEffect(() => { clearDraft?.(null) }, [clearDraft])
  const [submitting, setSubmitting] = useState(false), [error, setError] = useState('')
  const request = useRef<AbortController | null>(null), locked = useRef(false)
  useEffect(() => () => request.current?.abort(), [])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (locked.current) return
    let target: string
    try { target = normaliseScanUrl(url) }
    catch { setError(sv ? 'Ange en giltig offentlig webbadress.' : 'Enter a valid public website URL.'); return }
    locked.current = true; setSubmitting(true); setError('')
    const controller = new AbortController(); request.current = controller
    try {
      const access = await startPublicScan(target, viewport, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) })
      trackMetric({ event: 'tool_start', locale: lang, toolId: 22 })
      // A new document also removes any consented public-page analytics listeners.
      window.location.assign(publicReportPath(access))
    } catch (issue) {
      if (controller.signal.aborted) return
      setError(issue instanceof Error ? issue.message : (sv ? 'Skanningen kunde inte startas. Försök igen senare.' : 'The scan could not start. Please try again later.'))
      trackMetric({ event: 'tool_error', locale: lang, toolId: 22, code: issue instanceof DOMException && issue.name === 'TimeoutError' ? 'timeout' : 'unavailable' })
      locked.current = false; setSubmitting(false)
    }
  }
  return <div className={`lg-scan-launch${compact ? ' lg-scan-launch-compact' : ''}`}>
    <form className="lg-scan-form" onSubmit={submit} aria-describedby={`${id}-privacy`} aria-busy={submitting}>
      <Label unstyled className="lg-scan-label" htmlFor={`${id}-url`}>{sv ? 'Sidans webbadress' : 'Page URL'}</Label>
      <div className="lg-scan-input-row">
        <Input unstyled id={`${id}-url`} type="text" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="https://example.com" maxLength={2048} required value={url} disabled={submitting} onChange={event => setUrl(event.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
        <Button variant="unstyled" className="lg-scan-submit" type="submit" disabled={submitting}>{sv ? 'Kontrollera sidan' : 'Check the page'}</Button>
      </div>
      <fieldset className="lg-scan-viewport" disabled={submitting}><legend>{sv ? 'Skärmstorlek' : 'Viewport'}</legend><div className="lg-scan-segments">
        <Button variant="unstyled" type="button" aria-pressed={viewport === 'desktop'} onClick={() => setViewport('desktop')}>{sv ? 'Dator' : 'Desktop'} 1280</Button>
        <Button variant="unstyled" type="button" aria-pressed={viewport === 'mobile'} onClick={() => setViewport('mobile')}>{sv ? 'Mobil' : 'Mobile'} 390</Button>
      </div></fieldset>
      <span className="sr-only" role="status">{submitting ? (sv ? 'Skanningen startas. Rapporten öppnas strax.' : 'Starting the scan. Your report will open shortly.') : ''}</span>
      {error && <p id={`${id}-error`} className="lg-scan-error" role="alert">{error}</p>}
    </form>
    <p id={`${id}-privacy`} className="lg-scan-privacy">{sv ? 'Vi öppnar inga menyer, klickar inga knappar och skickar inga formulär. Rapporter sparas privat under en begränsad tid. Ingen e-post krävs.' : 'We open no menus, click no buttons and submit no forms. Reports are stored privately for a limited time. No email required.'}</p>
  </div>
}

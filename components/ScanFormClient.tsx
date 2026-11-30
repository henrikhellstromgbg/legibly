'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { ViewportName } from '@/lib/scan-types'

export default function ScanFormClient({ lang = 'sv' }: { lang?: 'sv' | 'en' }) {
  const [url, setUrl] = useState('')
  const [viewport, setViewport] = useState<ViewportName>('desktop')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const inputId = useId()
  const router = useRouter()
  const sv = lang === 'sv'

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    let cleanUrl = url.trim()
    if (!/^[a-z][a-z\d+.-]*:/i.test(cleanUrl)) cleanUrl = `https://${cleanUrl}`
    try {
      const target = new URL(cleanUrl)
      if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) throw new Error('Invalid URL')
      setLoading(true)
      router.push(`/results?${new URLSearchParams({ url: target.href, viewport, lang })}`)
    } catch {
      setError(sv ? 'Ange en giltig HTTP- eller HTTPS-adress utan inloggningsuppgifter.' : 'Enter a valid HTTP or HTTPS URL without login credentials.')
      setLoading(false)
    }
  }

  return <form className="scan-form" action="/results" method="get" onSubmit={handleSubmit}>
    <Input unstyled type="hidden" name="lang" value={lang} />
    <Label unstyled htmlFor={inputId}>{sv ? 'Sidans webbadress' : 'Page URL'}</Label>
    <div className="scan-form-row">
      <Input unstyled id={inputId} className="scan-url-input" type="text" inputMode="url" name="url" required maxLength={2048} placeholder="https://example.com" value={url} onChange={event => setUrl(event.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={!!error} aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ''}`} />
      <Button variant="unstyled" type="submit" className="legibly-button" disabled={loading}>{loading ? (sv ? 'Öppnar skanning…' : 'Opening scan…') : (sv ? 'Skanna sidan' : 'Scan page')}</Button>
    </div>
    <fieldset className="scan-viewport"><legend>{sv ? 'Skärmstorlek för testet' : 'Viewport to test'}</legend>{(['desktop', 'mobile'] as const).map(value => <Label unstyled key={value}><Input unstyled type="radio" name="viewport" value={value} checked={viewport === value} onChange={() => setViewport(value)} /><span>{value === 'desktop' ? (sv ? 'Dator · 1280 × 800' : 'Desktop · 1280 × 800') : (sv ? 'Mobil · 390 × 844' : 'Mobile · 390 × 844')}</span></Label>)}</fieldset>
    <p id={`${inputId}-hint`} className="scan-form-hint">{sv ? 'En offentlig sida, i ursprungligt läge. Ingen e-postadress behövs. Läsbehörig skanning utan formulärinlämning.' : 'One public page in its initial state. No email address needed. Read-only scanning without form submissions.'}</p>
    {error && <p id={`${inputId}-error`} className="scan-form-error" role="alert">{error}</p>}
  </form>
}

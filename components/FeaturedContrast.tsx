'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { contrastPair } from '@/lib/colour'
import { trackMetric } from '@/lib/analytics'

/** Compact opaque-sRGB view; the full tool retains alpha, canvas and AA/AAA controls. */
export default function FeaturedContrast({ lang }: { lang: 'sv' | 'en' }) {
  const id = useId(), sv = lang === 'sv'
  const [foreground, setForeground] = useState('#17212B'), [background, setBackground] = useState('#FFFFFF')
  const edited = useRef(false), measured = useRef(false)
  const valid = /^#[\da-f]{6}$/i.test(foreground) && /^#[\da-f]{6}$/i.test(background)
  const pair = valid ? contrastPair(foreground, background) : null
  useEffect(() => {
    if (!valid || !edited.current || measured.current) return
    const timer = setTimeout(() => { measured.current = trackMetric({ event: 'tool_success', locale: lang, toolId: 15 }) }, 800)
    return () => clearTimeout(timer)
  }, [foreground, background, valid, lang])
  function field(label: string, value: string, set: (value: string) => void, name: string) {
    const fieldId = `${id}-${name}`, validColour = /^#[\da-f]{6}$/i.test(value)
    return <div className="lg-compact-colour-field"><label htmlFor={fieldId}>{label}</label><div className="lg-compact-colour-input"><input type="color" value={validColour ? value : '#000000'} aria-label={`${label}: ${sv ? 'välj färg' : 'pick colour'}`} onChange={event => { edited.current = true; set(event.target.value.toUpperCase()) }} /><input id={fieldId} type="text" value={value} spellCheck={false} maxLength={7} aria-invalid={!validColour} aria-describedby={`${id}-method`} onChange={event => { edited.current = true; set(event.target.value) }} /></div></div>
  }
  return <section id="contrast" className="lg-featured-contrast lg-compact-contrast" aria-labelledby={`${id}-heading`} tabIndex={-1}>
    <div className="lg-compact-contrast-controls"><h2 id={`${id}-heading`}>{sv ? 'Färgkontrast' : 'Colour contrast'}</h2>
      <div className="lg-compact-contrast-fields">{field(sv ? 'Text' : 'Text', foreground, setForeground, 'foreground')}{field(sv ? 'Bakgrund' : 'Background', background, setBackground, 'background')}</div>
      <div className="lg-compact-contrast-result" role="status" aria-live="polite">{pair ? <><p className="lg-contrast-ratio">{pair.ratio.toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}:1</p><span className={`lg-contrast-pill ${pair.aa ? 'is-pass' : 'is-fail'}`}>{pair.aa ? (sv ? 'Godkänd' : 'Pass') : (sv ? 'Underkänd' : 'Fail')} {sv ? 'brödtext' : 'body text'}</span><span className={`lg-contrast-pill ${pair.aaLarge ? 'is-pass' : 'is-fail'}`}>{pair.aaLarge ? (sv ? 'Godkänd' : 'Pass') : (sv ? 'Underkänd' : 'Fail')} {sv ? 'stor text' : 'large text'}</span></> : <p>{sv ? 'Ange två giltiga HEX-färger, till exempel #123456. Inget resultat kan visas ännu.' : 'Enter two valid HEX colours, for example #123456. No result is available yet.'}</p>}</div>
      <p className="lg-compact-contrast-method" id={`${id}-method`}>{sv ? 'Ogenomskinliga sRGB-färger. Brödtext behöver 4,5:1 och stor text 3:1. Gränserna använder det orundade värdet.' : 'Opaque sRGB colours. Body text needs 4.5:1 and large text 3:1. Thresholds use the unrounded value.'} <Link href="/tools/contrast">{sv ? 'Genomskinlighet, AAA och fler inställningar' : 'Alpha, AAA and more settings'}</Link></p>
    </div>
    <div className="lg-compact-contrast-sample" aria-hidden="true" style={pair ? { background: background, color: foreground } : undefined}><p>{sv ? 'Stor rubriktext' : 'Large heading text'}</p><p>{sv ? 'Brödtext behöver 4,5:1. Stor text, 24 px eller 18,67 px i fetstil, behöver 3:1.' : 'Body text needs 4.5:1. Large text, 24 px or 18.67 px bold, needs 3:1.'}</p></div>
  </section>
}

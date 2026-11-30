'use client'
import { Button as UIButton } from '@/components/ui/button'
import { Disclosure, DisclosureSummary } from '@/components/ui/disclosure'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { Table, TableCaption, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { buildPalette, checkPalette, contrastPair, formatHex, formatHsl, formatRgb, isLargeText, parseColour, suggestContrast } from '@/lib/colour'
import { trackMetric } from '@/lib/analytics'
import type { VisionType } from '@/lib/colour-vision'
import type { VisionPaletteAnalysis, VisionPairWarning } from '@/lib/colour-distinction'

type Language = 'sv' | 'en'
type Settings = { foreground?: string; background?: string; canvas?: string; brand?: string }
type Props = { slug: string; lang: Language; initialSettings?: Settings }
const stack: CSSProperties = { display: 'grid', gap: 16, minWidth: 0 }
const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }
const grid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))', gap: 16, minWidth: 0 }
const panel: CSSProperties = { padding: 20, border: '1px solid var(--lg-line)', borderRadius: 10, minWidth: 0 }
const input: CSSProperties = { width: '100%', minHeight: 48, padding: '10px 12px', font: 'inherit', border: '1px solid #767676', borderRadius: 6, color: '#17212b', background: '#fff' }
const ratio = (value: number, lang: Language) => value.toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const threshold = (value: number, lang: Language) => String(value).replace('.', lang === 'sv' ? ',' : '.')
function useDebounced<T>(value: T) {
  const [settled, setSettled] = useState(value)
  useEffect(() => { const timer = setTimeout(() => setSettled(value), 150); return () => clearTimeout(timer) }, [value])
  return settled
}
function useLiveMetric(valid: boolean, revision: string, lang: Language, toolId: number) {
  const edited = useRef(false), measured = useRef(false)
  useEffect(() => { if (valid && edited.current && !measured.current) measured.current = trackMetric({ event: 'tool_success', locale: lang, toolId }) }, [valid, revision, lang, toolId])
  return () => { edited.current = true }
}
function Button({ children, onClick, disabled = false, secondary = false }: { children: ReactNode; onClick: () => void; disabled?: boolean; secondary?: boolean }) {
  return <UIButton variant="unstyled" type="button" className={`legibly-button${secondary ? ' legibly-button-secondary' : ''}`} onClick={onClick} disabled={disabled}>{children}</UIButton>
}
function More({ children, lang, levels = false }: { children: ReactNode; lang: Language; levels?: boolean }) {
  return <Disclosure unstyled><DisclosureSummary unstyled style={{ minHeight: 44, cursor: 'pointer' }}>{levels ? (lang === 'sv' ? 'Fler nivåer' : 'More levels') : (lang === 'sv' ? 'Fler inställningar' : 'More settings')}</DisclosureSummary><div style={{ ...stack, paddingTop: 12 }}>{children}</div></Disclosure>
}
function Method({ children, lang }: { children: ReactNode; lang: Language }) {
  return <Disclosure unstyled style={{ borderTop: '1px solid var(--lg-line)', paddingTop: 12 }}><DisclosureSummary unstyled style={{ minHeight: 44, cursor: 'pointer' }}>{lang === 'sv' ? 'Så räknar vi' : 'How we calculate'}</DisclosureSummary><div style={{ ...stack, paddingTop: 12 }}>{children}</div></Disclosure>
}
function Result({ children, lang }: { children: ReactNode; lang: Language }) {
  return <section data-tool-result style={{ ...stack, ...panel }} aria-live="polite"><h2 style={{ fontSize: 24 }}>{lang === 'sv' ? 'Resultat' : 'Result'}</h2>{children}</section>
}
function ErrorMessage({ message }: { message: string }) { return message ? <p role="alert">{message}</p> : null }
function Swatch({ colour, label }: { colour: string; label?: string }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, overflowWrap: 'anywhere' }}><span aria-hidden="true" style={{ width: 28, height: 28, background: colour, border: '1px solid #767676', borderRadius: 4, flexShrink: 0 }} />{label || colour}</span>
}
function ColourField({ label, value, onChange, lang, placeholder }: { label: string; value: string; onChange: (value: string) => void; lang: Language; placeholder?: string }) {
  const id = useId()
  let picker = '#000000', alpha = 1, valid = false
  try { const colour = parseColour(value); picker = formatHex({ ...colour, a: 1 }); alpha = colour.a; valid = true } catch {}
  return <div style={stack}><Label unstyled htmlFor={id}>{label}</Label><div style={{ display: 'grid', gridTemplateColumns: '48px minmax(0,1fr)', gap: 10 }}>
    <Input unstyled type="color" aria-label={`${label}: ${lang === 'sv' ? 'välj färg' : 'pick colour'}`} value={picker} onChange={event => onChange(formatHex({ ...parseColour(event.target.value), a: alpha }))} style={{ minWidth: 0, width: 48, height: 48, padding: 3, border: '1px solid #767676', borderRadius: 6, background: valid ? value : '#fff' }} />
    <Input unstyled id={id} value={value} onChange={event => onChange(event.target.value)} maxLength={160} spellCheck={false} autoCapitalize="none" aria-invalid={!valid} placeholder={placeholder} style={input} />
  </div></div>
}
function NumberField({ label, value, onChange, min, max }: { label: string; value: string; onChange: (value: string) => void; min: number; max: number }) {
  const id = useId()
  return <Label unstyled htmlFor={id} style={stack}>{label}<Input unstyled id={id} type="number" value={value} min={min} max={max} onChange={event => onChange(event.target.value)} style={input} /></Label>
}
function RangeField({ label, value, onChange, min, max, step = 1, unit = '', lang, disabled = false }: { label: string; value: string; onChange: (value: string) => void; min: number; max: number; step?: number; unit?: string; lang: Language; disabled?: boolean }) {
  const id = useId(), shown = Number(value).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB') + unit
  return <Label unstyled htmlFor={id} style={stack}>{label}: <output htmlFor={id}>{shown}</output><Input unstyled id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={event => onChange(event.target.value)} aria-valuetext={shown} style={{ width: '100%', minHeight: 44 }} /></Label>
}
function useCopy(lang: Language) {
  const [notice, setNotice] = useState('')
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setNotice(lang === 'sv' ? 'Kopierat.' : 'Copied.') }
    catch { setNotice(lang === 'sv' ? 'Kunde inte kopiera. Markera texten och kopiera själv.' : 'Could not copy. Select the text and copy it.') }
  }
  return { copy, notice }
}
function download(text: string, name: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type })), link = document.createElement('a')
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function colourList(value: string) {
  const colours = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  if (colours.length > 12) throw new Error('Too many colours.')
  return colours
}

/** A colour sample is a user-controlled graphic; the ratio and verdict stay readable outside it. */
function ColourSample({ foreground, background, size, weight }: { foreground: string; background: string; size: number; weight: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current
    if (!element) return
    let active = true
    const draw = () => {
      if (!active) return
      const width = Math.max(1, element.clientWidth), height = Math.max(1, element.clientHeight)
      const scale = window.devicePixelRatio || 1
      element.width = Math.ceil(width * scale); element.height = Math.ceil(height * scale)
      const context = element.getContext('2d')
      if (!context) return
      context.scale(scale, scale)
      context.fillStyle = background; context.fillRect(0, 0, width, height)
      context.fillStyle = foreground
      context.font = `${weight} ${size}px ${getComputedStyle(element).fontFamily}`
      context.textBaseline = 'middle'; context.fillText('Aa', 16, height / 2)
    }
    const observer = new ResizeObserver(draw); observer.observe(element)
    draw(); void document.fonts.ready.then(draw)
    return () => { active = false; observer.disconnect() }
  }, [foreground, background, size, weight])
  return <canvas ref={canvas} aria-hidden="true" data-contrast-sample style={{ display: 'block', width: '100%', height: size * 1.5 + 32, border: '1px solid var(--lg-line)', borderRadius: 8 }} />
}

/** Both public routes use the same inputs, verdicts and bounded suggestion engine. */
function ContrastView({ lang, initialSettings, suggestionMode = false }: Omit<Props, 'slug'> & { suggestionMode?: boolean }) {
  const sv = lang === 'sv'
  const [foreground, setForeground] = useState(initialSettings?.foreground || (suggestionMode ? '#F28C28' : '#8A8A8A'))
  const [background, setBackground] = useState(initialSettings?.background || '#ffffff'), [canvas, setCanvas] = useState(initialSettings?.canvas || '#ffffff')
  const [size, setSize] = useState('16'), [weight, setWeight] = useState('400'), [target, setTarget] = useState('4.5')
  const [lock, setLock] = useState<'foreground' | 'background'>('background'), [showSuggestion, setShowSuggestion] = useState(suggestionMode)
  const fg = useDebounced(foreground), bg = useDebounced(background), base = useDebounced(canvas), px = useDebounced(size), bold = useDebounced(weight), goal = useDebounced(target), locked = useDebounced(lock)
  const settled = fg === foreground && bg === background && base === canvas && px === size && bold === weight && goal === target && locked === lock
  const calculation = useMemo(() => {
    try {
      if (Number(px) < 1 || Number(px) > 200) throw new Error('Invalid text size.')
      const pair = contrastPair(fg, bg, base), large = isLargeText(Number(px), Number(bold))
      const suggestion = showSuggestion ? suggestContrast({ foreground: fg, background: bg, canvas: base, lock: locked, target: Number(goal) }) : null
      return { pair, large, suggestion, error: '' }
    } catch { return { pair: null, large: false, suggestion: null, error: sv ? 'Skriv giltiga färger och välj en bakgrund utan genomskinlighet.' : 'Enter valid colours and use a solid base colour.' } }
  }, [fg, bg, base, px, bold, locked, goal, showSuggestion, sv])
  const { pair, large, suggestion, error } = calculation
  const edited = useLiveMetric(!!pair && settled, `${fg}|${bg}|${base}|${px}|${bold}|${goal}|${locked}`, lang, suggestionMode ? 16 : 15)
  const { copy, notice } = useCopy(lang)
  function share() {
    if (!pair || !settled) return
    const url = new URL(location.href); url.pathname = '/tools/contrast'; url.search = ''; url.hash = ''
    url.searchParams.set('foreground', fg); url.searchParams.set('background', bg); url.searchParams.set('canvas', base)
    void copy(url.href)
  }
  function sample(fore: string, back: string) {
    const colours = contrastPair(fore, back, base)
    return <ColourSample foreground={formatRgb(colours.foreground)} background={formatRgb(colours.background)} size={Number(px)} weight={Number(bold)} />
  }
  return <div style={stack} onChangeCapture={edited}>
    <div style={grid}><ColourField label={sv ? 'Textfärg' : 'Text colour'} value={foreground} onChange={setForeground} lang={lang} /><ColourField label={sv ? 'Bakgrund' : 'Background'} value={background} onChange={setBackground} lang={lang} /></div>
    <Result lang={lang}>
      <ErrorMessage message={error} />
      {pair && <><p style={{ fontSize: 40, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{ratio(pair.ratio, lang)}:1</p>
        <p>{sv ? 'Brödtext' : 'Body text'}: <strong>{pair.aa ? (sv ? 'Godkänd' : 'Pass') : (sv ? 'Underkänd' : 'Fail')}</strong>, {sv ? 'kräver' : 'needs'} {sv ? '4,5' : '4.5'}:1</p>
        <p>{sv ? 'Stor text' : 'Large text'}: <strong>{pair.aaLarge ? (sv ? 'Godkänd' : 'Pass') : (sv ? 'Underkänd' : 'Fail')}</strong>, {sv ? 'kräver' : 'needs'} 3:1</p>
        {!suggestionMode && sample(fg, bg)}
        {!showSuggestion && !pair.aa && <div><Button onClick={() => setShowSuggestion(true)}>{sv ? 'Föreslå godkänd färg' : 'Suggest a passing colour'}</Button></div>}
        {showSuggestion && (suggestion ? <div style={stack}>
          <div style={grid}><div style={stack}><h3>{sv ? 'Före' : 'Before'}</h3><p><Swatch colour={locked === 'background' ? fg : bg} /> · {ratio(pair.ratio, lang)}:1</p>{sample(fg, bg)}</div><div style={stack}><h3>{sv ? 'Efter' : 'After'}</h3><p><Swatch colour={suggestion.colour} /> · {ratio(suggestion.ratio, lang)}:1</p>{sample(suggestion.foreground, suggestion.background)}</div></div>
          <div style={row}><Button disabled={!settled} onClick={() => void copy(suggestion.colour)}>{sv ? 'Kopiera färg' : 'Copy colour'}</Button><Button disabled={!settled} secondary onClick={() => { setForeground(suggestion.foreground); setBackground(suggestion.background) }}>{sv ? 'Använd' : 'Apply'}</Button></div>
        </div> : <p>{sv ? 'Ingen färg klarar valet. Prova en annan bakgrund eller nivå.' : 'No colour meets this target. Try another base or level.'}</p>)}
        <More lang={lang} levels><ul style={{ paddingLeft: 22 }}><li>AAA {sv ? 'brödtext' : 'body text'}: {pair.aaa ? '✓' : '✗'}, 7:1</li><li>AAA {sv ? 'stor text' : 'large text'}: {pair.aaaLarge ? '✓' : '✗'}, {sv ? '4,5' : '4.5'}:1</li><li>{sv ? 'Delar av knappar och grafik' : 'Parts of controls and graphics'}: {pair.nonText ? '✓' : '✗'}, 3:1</li></ul></More>
        <div><UIButton variant="unstyled" type="button" disabled={!settled} onClick={share} style={{ minHeight: 44, color: 'var(--lg-action)', textDecoration: 'underline', textUnderlineOffset: 4 }}>{sv ? 'Kopiera länk till färgparet' : 'Copy a link to this pair'}</UIButton></div>
      </>}
      <p role="status">{notice}</p>
    </Result>
    <More lang={lang}><ColourField label={sv ? 'Bakgrund under genomskinlig färg' : 'Base under a see-through colour'} value={canvas} onChange={setCanvas} lang={lang} />
      <div style={grid}><NumberField label={sv ? 'Textstorlek (px)' : 'Text size (px)'} value={size} onChange={setSize} min={1} max={200} /><NumberField label={sv ? 'Teckenvikt' : 'Font weight'} value={weight} onChange={setWeight} min={1} max={1000} /></div>
      <Label unstyled style={row}><Checkbox unstyled type="checkbox" checked={Number(weight) >= 700} onChange={event => setWeight(event.target.checked ? '700' : '400')} />{sv ? 'Fet text' : 'Bold text'}</Label>
      {pair && <p>{sv ? 'Vald textstorlek' : 'Chosen text size'}: {large ? (sv ? 'stor' : 'large') : (sv ? 'vanlig' : 'normal')}.</p>}
      <Label unstyled style={stack}>{sv ? 'Behåll' : 'Keep'}<NativeSelect unstyled value={lock} onChange={event => setLock(event.target.value as typeof lock)} style={input}><option value="background">{sv ? 'Bakgrunden' : 'Background'}</option><option value="foreground">{sv ? 'Textfärgen' : 'Text colour'}</option></NativeSelect></Label>
      <Label unstyled style={stack}>{sv ? 'Krav för färgförslaget' : 'Suggestion target'}<NativeSelect unstyled value={target} onChange={event => setTarget(event.target.value)} style={input}>{[3, 4.5, 7].map(value => <option key={value} value={value}>{threshold(value, lang)}:1</option>)}</NativeSelect></Label>
    </More>
    <Method lang={lang}><ul style={{ paddingLeft: 22 }}>
      <li>{sv ? 'Brödtext kräver 4,5:1. Stor text kräver 3:1. Det är kontrastkrav, inte ett intyg för hela sidan.' : 'Body text needs 4.5:1. Large text needs 3:1. A passing pair does not certify the page.'}</li>
      <li>{sv ? 'Stor text är minst 24 px, eller minst 18,67 px med teckenvikt 700. Logotyper och viss annan text har undantag.' : 'Large text is at least 24 px, or 18.67 px at weight 700. Logos and some other text have exceptions.'}</li>
      <li>{sv ? 'Vi lägger först bakgrunden över den täckande färgen, sedan texten över bakgrunden. Bedömningen använder värdet före avrundning.' : 'We place the background over the solid base, then the text over that background. Verdicts use the unrounded ratio.'}</li>
      <li>{sv ? 'Färgförslaget behåller färgton, mättnad och genomskinlighet. Vi provar 2 049 ljushetssteg och väljer närmast av de testade färger som klarar kravet.' : 'Suggestions keep hue, saturation and alpha. We test 2,049 lightness steps and choose the nearest tested colour that meets the target.'}</li>
      <li>{sv ? 'Teknisk detalj: vi jämför euklidiskt avstånd i linjär sRGB, inte alla möjliga färger. Varje avrundat färgförslag kontrolleras igen.' : 'Technical detail: distance is Euclidean in linear sRGB, not a search of all colours. Every rounded candidate is checked again.'}</li>
    </ul><a href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html">W3C: Contrast (Minimum)</a><a href="https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html">W3C: Non-text contrast</a></Method>
  </div>
}

function PaletteCheckerView({ lang }: { lang: Language }) {
  const sv = lang === 'sv', [raw, setRaw] = useState('#ffffff\n#171717\n#005fcc\n#f5a623\n#e8f0ff'), [onlyPassing, setOnlyPassing] = useState(false), settled = useDebounced(raw)
  const calculation = useMemo(() => { try { return { result: checkPalette(colourList(settled)), error: '' } } catch { return { result: null, error: sv ? 'Skriv 2–12 färger utan genomskinlighet, en per rad.' : 'Enter 2–12 solid colours, one per line.' } } }, [settled, sv])
  const { result, error } = calculation, edited = useLiveMetric(!!result && raw === settled, settled, lang, 17)
  function changeColour(index: number, value: string) { const values = colourList(raw); values[index] = value; setRaw(values.join('\n')) }
  return <div style={stack} onChangeCapture={edited}>
    <Label unstyled style={stack}>{sv ? 'Din palett, en färg per rad' : 'Your palette, one colour per line'}<Textarea unstyled style={{ ...input, minHeight: 130 }} value={raw} maxLength={2000} onChange={event => setRaw(event.target.value)} spellCheck={false} /></Label>
    <Result lang={lang}><ErrorMessage message={error} />{result && <>
      <Label unstyled style={row}><Checkbox unstyled type="checkbox" checked={onlyPassing} onChange={event => setOnlyPassing(event.target.checked)} />{sv ? 'Visa bara par som klarar brödtext' : 'Show only pairs that pass for body text'}</Label>
      <div style={{ overflowX: 'auto', maxWidth: '100%' }} role="region" tabIndex={0} aria-label={sv ? 'Kontrastmatris' : 'Contrast matrix'}><Table unstyled style={{ borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' }}><TableCaption unstyled style={{ textAlign: 'left', paddingBottom: 12 }}>{sv ? 'Brödtext kräver 4,5:1.' : 'Body text needs 4.5:1.'}</TableCaption><TableHeader unstyled><TableRow unstyled><TableHead unstyled scope="col" style={{ padding: 8 }}>{sv ? 'Färgpar' : 'Colour pair'}</TableHead>{result.colours.map((colour, index) => <TableHead unstyled scope="col" key={index} style={{ padding: 8 }}><Swatch colour={colour} label={`${index + 1}: ${colour}`} /></TableHead>)}</TableRow></TableHeader><TableBody unstyled>{result.colours.map((colour, i) => <TableRow unstyled key={i}><TableHead unstyled scope="row" style={{ padding: 8, textAlign: 'left' }}><Swatch colour={colour} label={`${i + 1}: ${colour}`} /></TableHead>{result.colours.map((_, j) => {
        const pair = result.pairs.find(value => value.i === Math.min(i, j) && value.j === Math.max(i, j)), hidden = onlyPassing && pair && !pair.aa
        return <TableCell unstyled key={j} style={{ padding: 12, textAlign: 'center', whiteSpace: 'nowrap', border: '1px solid var(--lg-line)' }} aria-label={i === j ? (sv ? 'Samma färg' : 'Same colour') : hidden ? (sv ? 'Dolt par under kravet' : 'Hidden pair below target') : undefined}>{!pair || hidden ? '·' : <><span aria-label={pair.aa ? (sv ? 'Godkänd' : 'Pass') : (sv ? 'Underkänd' : 'Fail')}>{pair.aa ? '✓' : '✗'}</span> {ratio(pair.ratio, lang)}:1</>}</TableCell>
      })}</TableRow>)}</TableBody></Table></div>
    </>}</Result>
    {result && <More lang={lang}><div style={grid}>{result.colours.map((colour, index) => <ColourField key={index} label={`${sv ? 'Färg' : 'Colour'} ${index + 1}`} value={colour} onChange={value => changeColour(index, value)} lang={lang} />)}</div></More>}
    <Method lang={lang}><ul style={{ paddingLeft: 22 }}><li>{sv ? 'Vi jämför varje färgpar åt båda håll. Samma färg på sig själv visas inte.' : 'We compare each pair in both directions. We skip a colour paired with itself.'}</li><li>{sv ? '✓ betyder att paret når 4,5:1 före avrundning. Filtret döljer andra par.' : 'A check mark means the unrounded ratio reaches 4.5:1. The filter hides other pairs.'}</li><li>{sv ? 'Matrisen kräver täckande färger. Använd kontrastkontrollen för genomskinliga par och stor text.' : 'The matrix needs solid colours. Use the contrast tool for see-through pairs and large text.'}</li><li>{sv ? 'En palett gör inte hela sidan tillgänglig. Prova också fokus, länkar och knappar på sidan.' : 'A palette does not make a whole page accessible. Also test focus, links and controls on the page.'}</li></ul><a href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html">W3C: Contrast (Minimum)</a></Method>
  </div>
}

const roleLabels: Record<string, Record<Language, string>> = {
  surface: { sv: 'Bakgrund', en: 'Background' }, text: { sv: 'Text', en: 'Text' }, mutedSurface: { sv: 'Tonad yta', en: 'Tinted surface' }, accent: { sv: 'Accent', en: 'Accent' }, onAccent: { sv: 'Text på accent', en: 'Text on accent' }, accentHover: { sv: 'Accent vid hovring', en: 'Accent on hover' }, link: { sv: 'Länk', en: 'Link' }, border: { sv: 'Kant', en: 'Border' }, focus: { sv: 'Fokus', en: 'Focus' },
}
function PaletteBuilderView({ lang, initialSettings }: Omit<Props, 'slug'>) {
  const sv = lang === 'sv', [brand, setBrand] = useState(initialSettings?.brand || '#2EC27E'), settled = useDebounced(brand)
  const calculation = useMemo(() => { try { return { result: buildPalette(settled), error: '' } } catch { return { result: null, error: sv ? 'Välj en färg utan genomskinlighet.' : 'Choose a solid colour.' } } }, [settled, sv])
  const { result, error } = calculation, edited = useLiveMetric(!!result && brand === settled, settled, lang, 18)
  return <div style={stack} onChangeCapture={edited}><ColourField label={sv ? 'Din varumärkesfärg' : 'Your brand colour'} value={brand} onChange={setBrand} lang={lang} />
    <Result lang={lang}><ErrorMessage message={error} />{result && <>
      <div style={{ ...stack, ...panel, background: result.colours.surface, color: result.colours.text }}><h3>{sv ? 'Så kan färgerna användas' : 'How to use the colours'}</h3><div style={{ padding: 12, background: result.colours.mutedSurface }}>{sv ? 'En tonad yta' : 'A tinted surface'}</div><div style={row}><UIButton variant="unstyled" type="button" style={{ minHeight: 44, padding: '10px 18px', borderRadius: 6, border: 0, background: result.colours.accent, color: result.colours.onAccent }}>{sv ? 'Knapp' : 'Button'}</UIButton><UIButton variant="unstyled" type="button" style={{ minHeight: 44, padding: '10px 18px', borderRadius: 6, border: 0, background: result.colours.accentHover, color: result.colours.onAccent }}>{sv ? 'Knapp vid hovring' : 'Button on hover'}</UIButton><a href="#palette-roles" style={{ color: result.colours.link, textDecoration: 'underline' }}>{sv ? 'Exempellänk' : 'Example link'}</a></div></div>
      <dl id="palette-roles" style={grid}>{Object.entries(result.colours).map(([role, value]) => <div key={role}><dt>{roleLabels[role][lang]}</dt><dd><Swatch colour={value} /></dd></div>)}</dl>
      <ul style={{ paddingLeft: 22 }}>{result.checks.map(check => <li key={`${check.foreground}-${check.background}`}>{check.ratio >= check.required ? '✓' : '✗'} {roleLabels[check.foreground][lang]} / {roleLabels[check.background][lang]}: {ratio(check.ratio, lang)}:1</li>)}</ul>
      <div style={row}><Button disabled={brand !== settled} onClick={() => download(result.css, 'legibly-palette.css', 'text/css')}>{sv ? 'Ladda ned CSS' : 'Download CSS'}</Button><Button disabled={brand !== settled} secondary onClick={() => download(result.json, 'legibly-palette.json', 'application/json')}>{sv ? 'Ladda ned JSON' : 'Download JSON'}</Button></div>
      <Disclosure unstyled><DisclosureSummary unstyled style={{ minHeight: 44 }}>{sv ? 'Visa CSS' : 'Show CSS'}</DisclosureSummary><pre data-copy-exclude tabIndex={0} style={{ ...panel, maxWidth: '100%', overflowX: 'auto' }}>{result.css}</pre></Disclosure>
    </>}</Result>
    <Method lang={lang}><ul style={{ paddingLeft: 22 }}><li>{sv ? 'Din varumärkesfärg behålls. Vi väljer svart eller vit knapptext efter kontrasten.' : 'We keep your brand colour. We choose black or white button text by contrast.'}</li><li>{sv ? 'Länk och hovringsfärg tas fram med samma sökning som kontrastverktyget. Alla visade par kontrolleras igen.' : 'Link and hover colours use the contrast tool’s search. We check every shown pair again.'}</li><li>{sv ? 'Parens krav gäller bara den här vyn. Testa andra ytor, fokus och knappar där de ska användas.' : 'These targets apply to this view. Test other surfaces, focus and controls where you use them.'}</li></ul></Method>
  </div>
}

function ConverterView({ lang }: { lang: Language }) {
  const sv = lang === 'sv', [value, setValue] = useState('rgb(0 95 204 / 80%)'), settled = useDebounced(value)
  const calculation = useMemo(() => { try { const colour = parseColour(settled); return { colour, output: { HEX: formatHex(colour), RGB: formatRgb(colour), HSL: formatHsl(colour) }, error: '' } } catch { return { colour: null, output: null, error: sv ? 'Skriv en färg som HEX, RGB eller HSL.' : 'Enter a HEX, RGB or HSL colour.' } } }, [settled, sv])
  const { output, colour, error } = calculation, edited = useLiveMetric(!!output && value === settled, settled, lang, 19), { copy, notice } = useCopy(lang)
  return <div style={stack} onChangeCapture={edited}><ColourField label={sv ? 'Din färg' : 'Your colour'} value={value} onChange={setValue} lang={lang} placeholder={sv ? '#005FCC, rgb(0 95 204) eller hsl(212 100% 40%)' : '#005FCC, rgb(0 95 204) or hsl(212 100% 40%)'} />
    <Result lang={lang}><ErrorMessage message={error} />{output && colour && <><Swatch colour={formatRgb(colour)} label={sv ? 'Din färg' : 'Your colour'} /><dl style={stack}>{Object.entries(output).map(([name, text]) => <div key={name} style={stack}><dt>{name}</dt><dd style={{ ...row, margin: 0 }}><code data-copy-exclude style={{ overflowWrap: 'anywhere', flex: 1 }}>{text}</code><Button disabled={value !== settled} secondary onClick={() => void copy(text)}>{sv ? 'Kopiera' : 'Copy'} {name}</Button></dd></div>)}</dl></>}<p role="status">{notice}</p></Result>
    <Method lang={lang}><ul style={{ paddingLeft: 22 }}><li>{sv ? 'Du kan skriva HEX, RGB eller HSL, med eller utan genomskinlighet.' : 'Enter HEX, RGB or HSL, with or without alpha.'}</li><li>{sv ? 'Vi stöder inte färgnamn, CSS-variabler eller andra färgrymder.' : 'We do not support colour names, CSS variables or other colour spaces.'}</li><li>{sv ? 'Teknisk detalj: HEX avrundas till 8 bitar per kanal. RGB och HSL får högst fyra decimaler. En konvertering tillbaka kan därför skilja lite.' : 'Technical detail: HEX rounds to 8 bits per channel. RGB and HSL use up to four decimals. A round trip may differ slightly.'}</li></ul></Method>
  </div>
}

const visionLabels: Record<VisionType, Record<Language, string>> = {
  protan: { sv: 'Protanopi (svårt att se rött)', en: 'Protanopia (difficulty seeing red)' },
  deutan: { sv: 'Deuteranopi (svårt att se grönt)', en: 'Deuteranopia (difficulty seeing green)' },
  tritan: { sv: 'Tritanopi (svårt att se blått och gult)', en: 'Tritanopia (difficulty seeing blue and yellow)' },
}
function VisionView({ lang }: { lang: Language }) {
  const sv = lang === 'sv', [raw, setRaw] = useState('#d83038\n#14854b\n#005fcc\n#ffffff'), [type, setType] = useState<VisionType>('protan'), [severity, setSeverity] = useState('1')
  const [error, setError] = useState(''), [paletteError, setPaletteError] = useState(''), [palette, setPalette] = useState<VisionPaletteAnalysis | null>(null)
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(''), [imageInfo, setImageInfo] = useState('')
  const inputRef = useRef<HTMLInputElement>(null), originalCanvas = useRef<HTMLCanvasElement>(null), simulatedCanvas = useRef<HTMLCanvasElement>(null)
  const edited = useRef(false), measured = useRef(false), { copy, notice } = useCopy(lang)
  const distance = (value: number) => value.toLocaleString(sv ? 'sv-SE' : 'en-GB', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
  const warningPairs = useMemo(() => {
    const pairs = new Map<string, { first: number; second: number; normalDistance: number; warnings: VisionPairWarning[] }>()
    for (const warning of palette?.warnings || []) {
      const key = `${warning.first}:${warning.second}`
      const pair = pairs.get(key) || { first: warning.first, second: warning.second, normalDistance: warning.normalDistance, warnings: [] }
      pair.warnings.push(warning); pairs.set(key, pair)
    }
    return [...pairs.values()]
  }, [palette])
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => { void (async () => {
      try {
        const engine = await import('@/lib/colour-distinction')
        if (!active) return
        if (!severity.trim()) throw new Error('Missing strength.')
        const result = engine.analyseVisionPalette(colourList(raw).map(parseColour), Number(severity))
        setPalette(result); setPaletteError('')
        if (edited.current && !measured.current) measured.current = trackMetric({ event: 'tool_success', locale: lang, toolId: 20 })
      } catch { if (active) { setPalette(null); setPaletteError(sv ? 'Skriv 1–12 färger, en per rad.' : 'Enter 1–12 colours, one per line.') } }
    })() }, 150)
    return () => { active = false; clearTimeout(timer) }
  }, [raw, severity, lang, sv])
 async function imageRun(){
  const file=inputRef.current?.files?.[0]
  if(!file){trackMetric({event:'tool_error',locale:lang,toolId:20,code:'invalid_input'});setError(sv?'Välj en PNG- eller JPEG-bild.':'Select a PNG or JPEG image.');return}
  if(file.size>5*1024*1024){trackMetric({event:'tool_error',locale:lang,toolId:20,code:'invalid_input'});setError(sv?'Bilden får vara högst 5 MB.':'The image must be no larger than 5 MB.');return}
  setBusy(true);setError('');setProgress(sv?'Kontrollerar bilden lokalt…':'Checking image locally…');setImageInfo('')
  let bitmap:ImageBitmap|undefined
  try{
   const engine=await import('@/lib/colour-vision');if(!severity.trim())throw new Error('Enter simulation strength from 0 to 1.');engine.simulateColour(parseColour('#000000'),type,Number(severity));engine.inspectImageHeader(new Uint8Array(await file.arrayBuffer()))
   bitmap=await createImageBitmap(file)
   const dimensions=engine.checkImageDimensions(bitmap.width,bitmap.height),before=originalCanvas.current!,after=simulatedCanvas.current!
   before.width=after.width=dimensions.outputWidth;before.height=after.height=dimensions.outputHeight
   const beforeContext=before.getContext('2d',{willReadFrequently:true}),afterContext=after.getContext('2d')
   if(!beforeContext||!afterContext)throw new Error('Canvas is unavailable.')
   beforeContext.drawImage(bitmap,0,0,before.width,before.height)
   const pixels=beforeContext.getImageData(0,0,before.width,before.height),data=pixels.data
   for(let start=0;start<data.length;start+=32768){
    const end=Math.min(data.length,start+32768)
    for(let i=start;i<end;i+=4){const colour=engine.simulateColour({r:data[i],g:data[i+1],b:data[i+2],a:data[i+3]/255},type,Number(severity));data[i]=colour.r;data[i+1]=colour.g;data[i+2]=colour.b}
    setProgress(`${Math.round(end/data.length*100)}%`)
    await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
   }
   afterContext.putImageData(pixels,0,0)
   setImageInfo(`${visionLabels[type][lang]} · ${dimensions.width} × ${dimensions.height} → ${before.width} × ${before.height} px`)
   trackMetric({event:'tool_success',locale:lang,toolId:20})
   setProgress(sv?'Bilden är klar.':'The image is ready.')
  }catch{trackMetric({event:'tool_error',locale:lang,toolId:20,code:'unavailable'});setError(sv?'Bilden kunde inte läsas. Se gränserna under Så räknar vi.':'Could not read the image. See the limits under How we calculate.');setProgress('')}finally{bitmap?.close();setBusy(false)}
 }
  return <div style={stack} onChangeCapture={() => { edited.current = true }}>
    <div className="tool-vision-workspace"><div className="tool-vision-controls" style={stack}><RangeField label={sv ? 'Styrka' : 'Strength'} value={severity} onChange={setSeverity} min={0} max={1} step={0.1} lang={lang} disabled={busy} />
    <Label unstyled style={stack}>{sv ? 'Din palett, en färg per rad' : 'Your palette, one colour per line'}<Textarea unstyled style={{ ...input, minHeight: 130 }} value={raw} maxLength={2000} onChange={event => setRaw(event.target.value)} disabled={busy} spellCheck={false} /></Label></div>
    <Result lang={lang}><ErrorMessage message={paletteError} />{palette && <>
      <p>{sv ? 'Klicka på en färg för att kopiera RGB.' : 'Click a colour to copy its RGB value.'}</p>
      <div style={{ overflowX: 'auto', maxWidth: '100%' }} role="region" tabIndex={0} aria-label={sv ? 'Paletten i fyra vyer' : 'Palette in four views'}>
        <Table unstyled data-vision-grid style={{ borderCollapse: 'collapse', width: '100%' }}><TableCaption unstyled style={{ textAlign: 'left', paddingBottom: 12 }}>{sv ? 'Samma färger, fyra sätt att se dem' : 'The same colours in four views'}</TableCaption><TableHeader unstyled><TableRow unstyled><TableHead unstyled scope="col" style={{ textAlign: 'left', padding: 8 }}>{sv ? 'Färgseende' : 'Colour vision'}</TableHead>{palette.rows[0].colours.map((_, index) => <TableHead unstyled scope="col" key={index} style={{ padding: 8 }}>{sv ? 'Färg' : 'Colour'} {index + 1}</TableHead>)}</TableRow></TableHeader>
          <TableBody unstyled>{palette.rows.map(view => <TableRow unstyled key={view.id} data-vision-row={view.id}><TableHead unstyled scope="row" style={{ textAlign: 'left', padding: 8, minWidth: 130, maxWidth: 180 }}>{view.id === 'normal' ? (sv ? 'Normalt' : 'Normal') : visionLabels[view.id][lang]}</TableHead>{view.colours.map((colour, index) => <TableCell unstyled key={index} style={{ padding: 8, textAlign: 'center' }}><UIButton variant="unstyled" type="button" onClick={() => void copy(formatRgb(colour))} aria-label={`${sv ? 'Kopiera RGB' : 'Copy RGB'}, ${view.id === 'normal' ? (sv ? 'Normalt' : 'Normal') : visionLabels[view.id][lang]}, ${sv ? 'färg' : 'colour'} ${index + 1}`} style={{ display: 'inline-grid', justifyItems: 'center', gap: 6, minWidth: 64, padding: 4, background: 'transparent', border: 0, borderRadius: 4 }}><span aria-hidden="true" style={{ display: 'block', width: 48, height: 48, background: '#fff', border: '1px solid #767676', borderRadius: 4, overflow: 'hidden' }}><span style={{ display: 'block', width: '100%', height: '100%', background: formatRgb(colour) }} /></span><code style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{formatHex(colour)}</code></UIButton></TableCell>)}</TableRow>)}</TableBody>
        </Table>
      </div>
      <p role="status">{notice}</p>
      {warningPairs.length > 0 ? <section data-vision-warnings style={stack}><h3>{sv ? 'Färger som kan se lika ut' : 'Colours that may look alike'}</h3><ul style={{ ...stack, paddingLeft: 24 }}>{warningPairs.map(pair => <li key={`${pair.first}:${pair.second}`} style={stack}>
        <div style={row}><Swatch colour={formatRgb(palette.rows[0].colours[pair.first])} label={`${sv ? 'Färg' : 'Colour'} ${pair.first + 1}`} /><span aria-hidden="true">+</span><Swatch colour={formatRgb(palette.rows[0].colours[pair.second])} label={`${sv ? 'Färg' : 'Colour'} ${pair.second + 1}`} /></div>
        <p>{sv ? 'Dessa färger skiljer sig normalt men blir lika i den här vyn.' : 'These colours differ normally but look alike in this view.'}</p>
        <p>{sv ? 'Normal skillnad' : 'Normal difference'}: {distance(pair.normalDistance)}.</p>
        <ul style={{ paddingLeft: 22 }}>{pair.warnings.map(warning => <li key={warning.type}>{visionLabels[warning.type][lang]}: {distance(warning.simulatedDistance)}.</li>)}</ul>
      </li>)}</ul><p>{sv ? 'Lägg till text, en ikon eller ett mönster. Låt inte bara färgen bära budskapet.' : 'Add text, an icon or a pattern. Do not use colour alone to carry the message.'}</p><p>{sv ? 'Det här är ett tips att granska, inte ett konstaterat WCAG-fel.' : 'This is a prompt to review, not a confirmed WCAG failure.'}</p></section> : <p data-vision-warnings>{sv ? 'Inga par når vår varningsgräns i dessa vyer. Testa också hur färgerna används.' : 'No pairs reach our warning threshold in these views. Also test how you use the colours.'}</p>}
    </>}</Result></div>
    <section style={{ ...stack, ...panel }}><h2 style={{ fontSize: 24 }}>{sv ? 'Prova en bild' : 'Try an image'}</h2>
      <More lang={lang}><Label unstyled style={stack}>{sv ? 'Färgseende för bilden' : 'Colour vision for the image'}<NativeSelect unstyled value={type} onChange={event => setType(event.target.value as VisionType)} disabled={busy} style={input}>{Object.entries(visionLabels).map(([key, labels]) => <option key={key} value={key}>{labels[lang]}</option>)}</NativeSelect></Label></More>
      <Label unstyled style={stack}>{sv ? 'Välj bild' : 'Choose image'}<Input unstyled ref={inputRef} type="file" accept="image/png,image/jpeg" disabled={busy} style={{ minHeight: 44, maxWidth: '100%' }} /></Label><p>{sv ? 'PNG eller JPEG, högst 5 MB.' : 'PNG or JPEG, up to 5 MB.'}</p>
      <div><Button disabled={busy} onClick={() => void imageRun()}>{sv ? 'Simulera bilden' : 'Simulate image'}</Button></div><ErrorMessage message={error} /><p role="status">{progress}</p>{imageInfo && <p>{imageInfo}</p>}
      <div style={grid}><figure style={{ display: imageInfo ? 'block' : 'none', margin: 0 }}><canvas ref={originalCanvas} width={1} height={1} role="img" aria-label={sv ? 'Din bild' : 'Your image'} style={{ maxWidth: '100%', height: 'auto', border: '1px solid #767676' }} /><figcaption>{sv ? 'Original' : 'Original'}</figcaption></figure><figure style={{ display: imageInfo ? 'block' : 'none', margin: 0 }}><canvas ref={simulatedCanvas} width={1} height={1} role="img" aria-label={sv ? 'Simulerad bild' : 'Simulated image'} style={{ maxWidth: '100%', height: 'auto', border: '1px solid #767676' }} /><figcaption>{sv ? 'Simulering' : 'Simulation'}</figcaption></figure></div>
      {imageInfo && <div><Button onClick={() => simulatedCanvas.current?.toBlob(blob => { if (!blob) return; const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = 'legibly-simulation.png'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) })}>{sv ? 'Ladda ned PNG' : 'Download PNG'}</Button></div>}
    </section>
    <Method lang={lang}><ul style={{ paddingLeft: 22 }}><li>{sv ? 'Bilden och färgerna stannar i din webbläsare. Alla färgrutor visas på vit bakgrund.' : 'Your image and colours stay in your browser. All swatches use a white background.'}</li><li>{sv ? 'Vi jämför alla färgpar i OKLab. En varning kräver minst 0,20 i normalvyn och under 0,15 i en simulering. Gränserna är våra fasta tumregler, inte WCAG-krav eller en medicinsk bedömning.' : 'We compare all pairs in OKLab. A warning needs at least 0.20 in the normal view and below 0.15 in a simulation. These are our fixed heuristics, not WCAG rules or a clinical assessment.'}</li><li>{sv ? 'Genomskinliga färger läggs på vitt även när skillnaden mäts. Styrkan gäller alla palettrader och bilden. Välj bildens simulering under Fler inställningar.' : 'See-through colours are placed on white when we measure their difference too. Strength applies to all palette rows and the image. Choose the image simulation under More settings.'}</li><li>{sv ? 'Bilder får ha högst 4 096 pixlar per sida och 4 miljoner pixlar. Vi kontrollerar format och mått före avkodning. Vyn minskas till 1 024 pixlar per sida och bara första bildrutan används.' : 'Images allow up to 4,096 pixels per side and 4 million pixels. We check format and size before decoding. The preview shrinks to 1,024 pixels per side and uses only the first frame.'}</li><li>{sv ? 'Teknisk detalj: Brettel 1997 i linjär sRGB från libDaltonLens, med bevarad genomskinlighet. Mellanstyrkor är en linjär blandning. OKLab använder Björn Ottossons publicerade matris och euklidiskt avstånd. Det här återskapar inte en viss persons syn.' : 'Technical detail: Brettel 1997 in linear sRGB from libDaltonLens, with alpha preserved. Partial strength uses a linear blend. OKLab uses Björn Ottosson’s published matrix and Euclidean distance. This does not reproduce one person’s vision.'}</li></ul><a href="https://daltonlens.org/understanding-cvd-simulation/">DaltonLens: Understanding colour-vision simulation</a><a href="https://github.com/DaltonLens/libDaltonLens">libDaltonLens</a><a href="https://bottosson.github.io/posts/oklab/">Björn Ottosson: OKLab</a></Method>
  </div>
}

function TypographyView({ lang }: { lang: Language }) {
  const sv = lang === 'sv', [text, setText] = useState(sv ? 'Bra typografi gör det lättare att följa en text. Prova storlek, radavstånd och radlängd med ditt eget innehåll.\n\nKontrollera även sidan vid zoom och med användarens egna textinställningar.' : 'Good typography makes text easier to follow. Try size, line height and line length with your own content.\n\nAlso inspect the page when zoomed and with users’ own text settings.')
  const [size, setSize] = useState('18'), [lineHeight, setLineHeight] = useState('1.6'), [lineLength, setLineLength] = useState('65'), [spacing, setSpacing] = useState('0'), [paragraph, setParagraph] = useState('1'), [scale, setScale] = useState('1.2'), [font, setFont] = useState('system-ui, sans-serif')
  const valid = text.length <= 20000 && Number(size) >= 12 && Number(size) <= 48 && Number(lineHeight) >= 1 && Number(lineHeight) <= 2.5 && Number(lineLength) >= 20 && Number(lineLength) <= 100 && Number(spacing) >= 0 && Number(spacing) <= 0.3 && Number(paragraph) >= 0 && Number(paragraph) <= 3 && Number(scale) >= 1 && Number(scale) <= 1.5
  const css = `font-family: ${font};\nfont-size: ${size}px;\nline-height: ${lineHeight};\nmax-width: ${lineLength}ch;\nletter-spacing: ${spacing}em;\n/* Paragraph margin: ${paragraph}em; scale ratio: ${scale} */`
  return <div style={stack}><Label unstyled style={stack}>{sv ? 'Din text' : 'Your text'}<Textarea unstyled value={text} onChange={event => setText(event.target.value)} maxLength={40000} style={{ ...input, minHeight: 130 }} /></Label>
    <Result lang={lang}>{valid ? <div style={{ fontFamily: font, fontSize: Number(size), lineHeight: Number(lineHeight), width: `min(100%, ${Number(lineLength)}ch)`, letterSpacing: `${Number(spacing)}em`, marginInline: 'auto', overflowWrap: 'anywhere' }}><h3 style={{ fontSize: Number(size) * Number(scale) ** 2, lineHeight: 1.2, marginBottom: '1em' }}>{sv ? 'Rubrik i vald storlek' : 'Heading in the chosen size'}</h3>{text.trim() ? <div data-copy-exclude>{text.split(/\n\s*\n/).map((content, index) => <p key={index} style={{ marginBottom: `${Number(paragraph)}em`, whiteSpace: 'pre-wrap' }}>{content}</p>)}</div> : <p>{sv ? 'Skriv text för att se resultatet.' : 'Enter text to see the result.'}</p>}</div> : <ErrorMessage message={sv ? 'Texten får ha högst 20 000 tecken.' : 'Use up to 20,000 characters.'} />}</Result>
    <div style={grid}><RangeField label={sv ? 'Textstorlek' : 'Text size'} value={size} onChange={setSize} min={12} max={48} unit=" px" lang={lang} /><RangeField label={sv ? 'Radavstånd' : 'Line height'} value={lineHeight} onChange={setLineHeight} min={1} max={2.5} step={0.1} lang={lang} /><RangeField label={sv ? 'Radlängd' : 'Line length'} value={lineLength} onChange={setLineLength} min={20} max={100} unit={sv ? ' tecken' : ' characters'} lang={lang} /><RangeField label={sv ? 'Bokstavsavstånd' : 'Letter spacing'} value={spacing} onChange={setSpacing} min={0} max={0.3} step={0.01} lang={lang} /><RangeField label={sv ? 'Styckeavstånd' : 'Paragraph spacing'} value={paragraph} onChange={setParagraph} min={0} max={3} step={0.1} lang={lang} /><RangeField label={sv ? 'Rubrikstorlek' : 'Heading size'} value={scale} onChange={setScale} min={1} max={1.5} step={0.01} lang={lang} /></div>
    <More lang={lang}><Label unstyled style={stack}>{sv ? 'Typsnitt' : 'Font'}<NativeSelect unstyled value={font} onChange={event => setFont(event.target.value)} style={input}><option value="system-ui, sans-serif">System sans-serif</option><option value="Georgia, serif">Georgia / serif</option><option value="ui-monospace, monospace">System monospace</option></NativeSelect></Label></More>
    <div><Button disabled={!valid} onClick={() => { download(css, 'legibly-typography.css', 'text/css'); trackMetric({ event: 'tool_success', locale: lang, toolId: 21 }) }}>{sv ? 'Ladda ned CSS' : 'Download CSS'}</Button></div>
    <Method lang={lang}><ul style={{ paddingLeft: 22 }}><li>{sv ? 'Reglagen hjälper dig att prova textens form. De ger inget automatiskt besked om tillgänglighet.' : 'The sliders let you try text styles. They do not give an automatic access verdict.'}</li><li>{sv ? 'Radlängden mäts i ungefärliga teckenbredder. Faktiskt antal bokstäver per rad beror på typsnittet.' : 'Line length uses rough character widths. The number of letters per line depends on the font.'}</li><li>{sv ? 'Rubrikstorlek ändrar en skala. Rubriken använder två steg från textens grundstorlek.' : 'Heading size changes a scale. The heading uses two steps from the base text size.'}</li><li>{sv ? 'Prova även smal skärm, 200 procent zoom och egna textinställningar. Högst 20 000 tecken kan visas.' : 'Also test a narrow screen, 200 percent zoom and custom text settings. The preview allows up to 20,000 characters.'}</li></ul><a href="https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html">W3C: Text spacing</a><a href="https://www.w3.org/WAI/WCAG22/Understanding/reflow.html">W3C: Reflow</a></Method>
  </div>
}

export default function ColourTool({ slug, lang, initialSettings }: Props) {
  switch (slug) {
    case 'contrast': return <ContrastView lang={lang} initialSettings={initialSettings} />
    case 'contrast-fixer': return <ContrastView lang={lang} initialSettings={initialSettings} suggestionMode />
    case 'palette-checker': return <PaletteCheckerView lang={lang} />
    case 'palette-builder': return <PaletteBuilderView lang={lang} initialSettings={initialSettings} />
    case 'colour-converter': return <ConverterView lang={lang} />
    case 'colour-vision': return <VisionView lang={lang} />
    case 'typography': return <TypographyView lang={lang} />
    default: return <p role="alert">{lang === 'sv' ? 'Verktyget finns inte.' : 'Tool not found.'}</p>
  }
}

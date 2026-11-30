'use client'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { analyzeText, wordTokens, lix, englishReadability, readingTime, textQuality, phraseFrequency, getDefaultStopwords, convertCase, cleanText, inspectInvisibles, removeDuplicateLines, sortLines, extractPlainText, TEXT_LIMIT } from '@/lib/text'
import type { CaseMode, CleanOptions, TextLocale } from '@/lib/text'
import Link from 'next/link'
import { LockKeyhole } from 'lucide-react'
import './text-tools.css'
import { detectTextToolLanguage, textToolLanguage } from '@/lib/text-tool-language'
import { canonicalTextLanguage, textLanguageInfo } from '@/lib/text-languages'
import { diffText } from '@/lib/text-diff'
import { trackMetric } from '@/lib/analytics'
import { findTool } from '@/lib/tool-registry'
import { useTextWorkspace } from './TextWorkspace'

const area = { width: '100%', minHeight: 210, padding: 14, border: '1px solid #aaa', borderRadius: 8, color: '#171717', background: '#fff', font: 'inherit', resize: 'vertical' } as const
const row = { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' } as const
const stack = { display: 'grid', gap: 16, minWidth: 0 } as const
const panel = { ...stack, padding: 20, border: '1px solid #ddd', borderRadius: 10 } as const
const emptyAnalysis = analyzeText('')
const countSlugs = new Set(['word-counter', 'character-counter', 'reading-time', 'speaking-time', 'compare'])
const transformSlugs = new Set(['case-converter', 'text-cleaner', 'duplicate-lines', 'line-sorter', 'plain-text'])
function useDebounced(text: string) {
  const [value, setValue] = useState(text)
  useEffect(() => { const timer = setTimeout(() => setValue(text), 250); return () => clearTimeout(timer) }, [text])
  return value
}
function Highlights({ text, sv }: { text: string; sv: boolean }) {
  const normalized = text.normalize('NFC'), analysis = analyzeText(normalized, 'sv')
  const lastSentence = analysis.sentenceList.at(-1)
  return <div data-copy-exclude style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.8 }} lang="sv">
    {analysis.sentenceList.map((sentence, index) => {
      const previousSentence = analysis.sentenceList[index - 1]
      const gap = normalized.slice(previousSentence ? previousSentence.index + previousSentence.text.length : 0, sentence.index)
      const tokens = wordTokens(sentence.text, 'sv')
      const words = tokens.map((token, wordIndex) => {
        const before = sentence.text.slice(tokens[wordIndex - 1]?.end ?? 0, token.index)
        const long = (token.text.match(/\p{L}/gu)?.length ?? 0) > 6
        return <span key={wordIndex}>{before}{long ? <mark style={{ background: '#fff0bc', color: '#3d2c00' }}>{token.text}</mark> : token.text}</span>
      })
      return <span key={`${sentence.index}:${index}`}>{gap}<span style={sentence.words > 30 ? { borderBottom: '3px solid #956000' } : undefined} title={sentence.words > 30 ? (sv ? 'Över 30 ord; bedöm i sitt sammanhang.' : 'Over 30 words; review in context.') : undefined}>{words}{sentence.text.slice(tokens.at(-1)?.end ?? 0)}</span></span>
    })}{normalized.slice(lastSentence ? lastSentence.index + lastSentence.text.length : 0)}
  </div>
}

export default function TextTool(props: { slug: string; lang: 'sv' | 'en' }) {
  return <TextToolEditor key={props.slug} {...props} />
}
function TextToolEditor({ slug, lang }: { slug: string; lang: 'sv' | 'en' }) {
  const sv = lang === 'sv', workspace = useTextWorkspace(), id = useId()
  const [handoff] = useState(() => workspace?.handoff?.slug === slug ? workspace.handoff : null)
  const clearHandoff = workspace?.clearHandoff
  useEffect(() => { if (handoff) clearHandoff?.(handoff) }, [handoff, clearHandoff])
  const [localText, setLocalText] = useState(handoff?.text ?? ''), [other, setOther] = useState(handoff?.other ?? '')
  const text = workspace?.retain ? workspace.text : localText
  const [localLocale, setLocalLocale] = useState<TextLocale | null>(handoff?.language ?? null)
  const override = workspace?.retain ? workspace.language : localLocale
  const locale = textToolLanguage(slug, text, lang, override)
  function setLocale(value: string | null) { setLocalLocale(value); if (workspace?.retain) workspace.setLanguage(value) }
  const languageInfo = useMemo(() => textLanguageInfo(locale), [locale])
  const [languageOpen, setLanguageOpen] = useState(false), [languageTag, setLanguageTag] = useState(''), [languageError, setLanguageError] = useState('')
  const hasLanguageChoice = ['word-counter', 'text-quality', 'frequency', 'compare', 'line-sorter'].includes(slug)
  const detectedLanguage = detectTextToolLanguage(text)
  const wrongLanguage = text.trim().split(/\s+/u).length >= 8 && ((slug === 'lix' && detectedLanguage === 'en') || (slug === 'readability' && detectedLanguage === 'sv'))
  const [pace, setPace] = useState(slug === 'speaking-time' ? '130' : '200')
  const [phraseSize, setPhraseSize] = useState(1), [useStops, setUseStops] = useState(false), [customStops, setCustomStops] = useState('')
  const [caseMode, setCaseMode] = useState<CaseMode>('sentence'), [preserveAcronyms, setPreserveAcronyms] = useState(true)
  const [cleanOptions, setCleanOptions] = useState<CleanOptions>({ collapseSpaces: true, trimLineEdges: true, maxBlankLines: 1 })
  const [caseSensitive, setCaseSensitive] = useState(true), [trimLines, setTrimLines] = useState(false), [keepEmpty, setKeepEmpty] = useState(true)
  const [descending, setDescending] = useState(false), [emptyLines, setEmptyLines] = useState<'keep' | 'first' | 'last' | 'remove'>('remove')
  const [format, setFormat] = useState<'html' | 'markdown'>('html'), [diffMode, setDiffMode] = useState<'word' | 'line'>('word')
  const [dismissed, setDismissed] = useState<string[]>([]), [undo, setUndo] = useState<string | null>(null), [appliedValue, setAppliedValue] = useState<string | null>(null), [status, setStatus] = useState('')
  useEffect(() => {
    if (undo === null) return
    const timer = setTimeout(() => { setUndo(null); setAppliedValue(null) }, 10000)
    return () => clearTimeout(timer)
  }, [undo])
  const debounced = useDebounced(text), debouncedOther = useDebounced(other)
  const analysis = useMemo(() => countSlugs.has(slug) ? analyzeText(debounced, locale) : emptyAnalysis, [slug, debounced, locale])
  const lixResult = useMemo(() => languageInfo.readability === 'lix' && (slug === 'lix' || slug === 'compare') ? lix(debounced) : null, [slug, debounced, languageInfo])
  const english = useMemo(() => languageInfo.readability === 'english' && (slug === 'readability' || slug === 'compare') ? englishReadability(debounced) : null, [slug, debounced, languageInfo])
  const suggestions = useMemo(() => slug === 'text-quality' && languageInfo.styleSupported ? textQuality(debounced, locale) : [], [slug, debounced, locale, languageInfo])
  const frequency = useMemo(() => slug === 'frequency' ? phraseFrequency(debounced, { locale, size: phraseSize, stopwords: [...(useStops ? getDefaultStopwords(locale) : []), ...customStops.split(/[,\n]/).map(word => word.trim())] }) : [], [slug, debounced, locale, phraseSize, useStops, customStops])
  const comparison = useMemo(() => {
    if (slug !== 'compare') return { parts: [], error: '' }
    try { return { parts: diffText(debounced, debouncedOther, diffMode), error: '' } }
    catch { return { parts: [], error: sv ? 'Jämförelsen är för stor. Välj rader eller jämför kortare avsnitt. Båda originalen är kvar.' : 'This comparison is too large. Choose line diff or compare shorter sections. Both originals are preserved.' } }
  }, [slug, debounced, debouncedOther, diffMode, sv])
  const otherAnalysis = useMemo(() => slug === 'compare' ? analyzeText(debouncedOther, locale) : null, [slug, debouncedOther, locale])
  const output = useMemo(() => {
    if (slug === 'case-converter') return convertCase(debounced, caseMode, locale, preserveAcronyms)
    if (slug === 'text-cleaner') return cleanText(debounced, cleanOptions)
    if (slug === 'duplicate-lines') return removeDuplicateLines(debounced, { caseSensitive, trim: trimLines, keepEmptyLines: keepEmpty, locale })
    if (slug === 'line-sorter') return sortLines(debounced, { locale, descending, caseSensitive, empty: emptyLines })
    if (slug === 'plain-text') return extractPlainText(debounced, format)
    return ''
  }, [slug, debounced, caseMode, locale, preserveAcronyms, cleanOptions, caseSensitive, trimLines, keepEmpty, descending, emptyLines, format])
  const duplicateSummary = useMemo(() => {
    if (slug !== 'duplicate-lines') return null
    const inputLines = debounced ? debounced.replace(/\r\n?/g, '\n').split('\n') : []
    const outputLines = output ? output.split('\n') : []
    const nonEmpty = (lines: string[]) => lines.filter(line => line.trim()).length
    return { duplicates: nonEmpty(inputLines) - nonEmpty(outputLines), blankLines: keepEmpty ? 0 : inputLines.filter(line => !line.trim()).length }
  }, [slug, debounced, output, keepEmpty])
  const invisible = useMemo(() => slug === 'text-cleaner' ? inspectInvisibles(debounced) : [], [slug, debounced])
  const measuredTool = useRef<string | null>(null)
  useEffect(() => {
    if (!debounced.trim() || measuredTool.current === slug || slug === 'compare' && (!debouncedOther.trim() || comparison.error) || slug === 'text-quality' && !languageInfo.styleSupported || slug === 'lix' && languageInfo.readability !== 'lix' || slug === 'readability' && languageInfo.readability !== 'english' || ['reading-time', 'speaking-time'].includes(slug) && !(Number(pace) >= 40 && Number(pace) <= 1000)) return
    const tool = findTool(slug)
    if (tool && trackMetric({ event: 'tool_success', locale: lang, toolId: tool.id })) measuredTool.current = slug
  }, [debounced, debouncedOther, comparison.error, languageInfo, pace, slug, lang])

  const number = (value: number | null, digits = 1) => value === null ? '—' : new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(value)
  function update(value: string, clearUndo = true) {
    if (value.length > TEXT_LIMIT) { setStatus(sv ? 'Max 50 000 tecken. Din text är kvar.' : 'Limit: 50,000 characters. Your text is unchanged.'); return }
    if (clearUndo) { setUndo(null); setAppliedValue(null) }
    setLocalText(value); if (workspace?.retain) workspace.setText(value)
  }
  function updateOther(value: string) {
    if (value.length > TEXT_LIMIT) { setStatus(sv ? 'Den andra texten överskrider gränsen. Originalet är kvar.' : 'The second text exceeds the limit. The original is preserved.'); return }
    setOther(value)
  }
  function example() {
    if (!languageInfo.styleSupported && hasLanguageChoice) setLocale('en')
    const sample = slug === 'plain-text' ? (format === 'html' ? '<h1>En tydlig rubrik</h1><p>Läs detta &amp; nästa stycke.</p><script>alert("körs inte")</script><p>Texten stannar lokalt.</p>' : '# A clear heading\n\nRead **this example** and [the source](https://example.com).')
      : slug === 'duplicate-lines' ? 'anna@example.com\nkim@example.com\nanna@example.com\nsam@example.com\nkim@example.com'
      : slug === 'line-sorter' ? 'Örebro\nStockholm\nÅmål\nStockholm\n\nÄlmhult\nGöteborg'
      : slug === 'text-cleaner' ? 'En  text med\u00a0blanksteg.  \n\n\n\nNästa\nrad och ett osynligt\u200btecken.'
      : locale === 'sv' ? 'Vi skriver tydligt. Beskrivningen hjälper läsaren att förstå informationen.\n\nVälj konkreta ord och förklara det viktiga.' : 'We write clear text. Explain the important information and use concrete examples.\n\nA short sentence can still be confusing.'
    update(sample); setDismissed([]); setUndo(null); setAppliedValue(null)
    if (slug === 'compare') setOther(locale === 'sv' ? 'Vi skriver tydligt. Informationen hjälper läsaren.\n\nAnvänd konkreta ord.' : 'We write clearly. Explain important information with a concrete example.')
    setStatus(sv ? 'Exempel inlagt.' : 'Example added.')
  }
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setStatus(sv ? 'Kopierat.' : 'Copied.') }
    catch { setStatus(sv ? 'Markera texten och kopiera den själv.' : 'Select the text and copy it yourself.') }
  }
  function download(value: string) {
    const url = URL.createObjectURL(new Blob([value], { type: 'text/plain;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `legibly-${slug}.txt`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus(sv ? 'Textfilen har förberetts lokalt.' : 'The text file was prepared locally.')
  }
  const stats = (items: [string, number | string][]) => <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 16, margin: 0 }}>{items.map(([label, value]) => <div key={label}><dt style={{ fontSize: 14, color: '#555' }}>{label}</dt><dd style={{ margin: 0, fontSize: 26, lineHeight: 1.5, color: '#171717', fontVariantNumeric: 'tabular-nums' }}>{value}</dd></div>)}</dl>
  const checkbox = (label: string, checked: boolean, change: (value: boolean) => void, disabled = false) => <label style={{ display: 'flex', alignItems: 'flex-end', gap: 10, minHeight: 44 }}><input type="checkbox" checked={checked} disabled={disabled} onChange={event => change(event.target.checked)} />{label}</label>
  const matched = text === debounced
  const languageName = locale === 'sv' ? (sv ? 'svenska' : 'Swedish') : locale === 'en' ? (sv ? 'engelska' : 'English') : locale
  const method = methodPoints(slug, sv)
  return <div className="tool-editor tool-text-frame" lang={lang} data-tool-copy>
    <div className={`tool-text-workspace${transformSlugs.has(slug) ? ' is-transform' : ''}`}>
      <div className="tool-text-input">
        <label htmlFor={`${id}-text`}>{slug === 'compare' ? (sv ? 'Före' : 'Before') : slug === 'duplicate-lines' ? (sv ? 'Din lista' : 'Your list') : (sv ? 'Din text' : 'Your text')}</label>
        <textarea id={`${id}-text`} style={area} dir="auto" lang={locale} value={text} onChange={event => update(event.target.value)} aria-describedby={`${id}-privacy${text.length >= TEXT_LIMIT * .9 ? ` ${id}-limit` : ''}`} spellCheck={false} />
        {text.length >= TEXT_LIMIT * .9 && <p id={`${id}-limit`} className="tool-muted" role="status">{sv ? 'Max 50 000 tecken.' : 'Limit: 50,000 characters.'}</p>}
        {slug === 'compare' && <><label htmlFor={`${id}-other`}>{sv ? 'Efter' : 'After'}</label><textarea id={`${id}-other`} style={area} dir="auto" lang={locale} value={other} onChange={event => updateOther(event.target.value)} spellCheck={false} /></>}
      </div>
      {(slug === 'word-counter' || slug === 'character-counter') && <section className="tool-result tool-text-result" data-tool-result style={panel} aria-label={sv ? 'Resultat' : 'Result'}><h2>{sv ? 'Resultat' : 'Result'}</h2><div aria-live="polite" aria-atomic="true">{slug === 'word-counter' ? stats([[sv ? 'Ord' : 'Words', analysis.words], [sv ? 'Unika ord' : 'Unique words', analysis.uniqueWords], [sv ? 'Meningar' : 'Sentences', analysis.sentences], [sv ? 'Stycken' : 'Paragraphs', analysis.paragraphs], [sv ? 'Rader' : 'Lines', analysis.lines]]) : stats([[sv ? 'Tecken' : 'Characters', analysis.characters], [sv ? 'Utan mellanslag' : 'Without spaces', analysis.charactersWithoutWhitespace]])}</div>{slug === 'word-counter' && analysis.longestSentence.words > 0 && <details><summary>{sv ? 'Längsta meningen' : 'Longest sentence'} ({analysis.longestSentence.words} {sv ? 'ord' : 'words'})</summary><p data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{analysis.longestSentence.text}</p></details>}{slug === 'character-counter' && <details><summary>{sv ? 'Teknisk info' : 'Technical details'}</summary>{stats([[sv ? 'Kodpunkter' : 'Code points', analysis.codePoints], ['UTF-8 bytes', analysis.utf8Bytes]])}</details>}</section>}
      {(slug === 'reading-time' || slug === 'speaking-time') && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2>{Number(pace) >= 40 && Number(pace) <= 1000 && Number.isFinite(Number(pace)) ? <div aria-live="polite" aria-atomic="true">{stats([[sv ? 'Minuter' : 'Minutes', number(readingTime(debounced, Number(pace), locale), 2)], [sv ? 'Sekunder' : 'Seconds', Math.ceil(readingTime(debounced, Number(pace), locale) * 60)], [sv ? 'Ord' : 'Words', analysis.words]])}</div> : <p role="alert">{sv ? 'Välj 40–1000 ord per minut.' : 'Choose 40–1000 words per minute.'}</p>}</section>}
      {slug === 'lix' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2><div aria-live="polite" aria-atomic="true">{stats([['LIX', number(lixResult?.score ?? null)], [sv ? 'Ord' : 'Words', lixResult?.words ?? 0], [sv ? 'Meningar' : 'Sentences', lixResult?.sentences ?? 0], [sv ? 'Ord med fler än 6 bokstäver' : 'Words longer than 6 letters', lixResult?.longWords ?? 0]])}</div>{debounced && <details><summary>{sv ? 'Se vad som påverkar värdet' : 'See what affects the score'}</summary><Highlights text={debounced} sv={sv} /></details>}</section>}
      {slug === 'readability' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2><div aria-live="polite" aria-atomic="true">{stats([['Flesch Reading Ease', number(english?.flesch ?? null)], ['Flesch–Kincaid Grade Level', number(english?.grade ?? null)]])}</div></section>}
      {slug === 'text-quality' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Förslag att bedöma' : 'Suggestions to consider'}</h2>{!languageInfo.styleSupported ? <p>{sv ? 'Stilförslag finns för svenska och engelska.' : 'Style checks are available for Swedish and English.'}</p> : <><p role="status">{suggestions.filter(item => !dismissed.includes(item.id)).length === 0 ? (sv ? 'Inga förslag.' : 'No suggestions.') : `${suggestions.filter(item => !dismissed.includes(item.id)).length} ${sv ? 'förslag' : 'suggestions'}`}</p><ul style={{ ...stack, listStyle: 'none', padding: 0 }}>{suggestions.filter(item => !dismissed.includes(item.id)).map(item => <li key={item.id} style={{ borderTop: '1px solid #ddd', paddingTop: 12 }}><p data-copy-exclude><strong style={{ overflowWrap: 'anywhere' }}>{item.excerpt}</strong></p><p>{item.explanation[lang]}</p><button className="legibly-button legibly-button-secondary" type="button" onClick={() => { setDismissed(current => [...current, item.id]); setStatus(sv ? 'Förslaget har dolts.' : 'Suggestion hidden.') }}>{sv ? 'Dölj' : 'Hide'}</button></li>)}</ul>{dismissed.length > 0 && <button type="button" className="legibly-button legibly-button-secondary" onClick={() => setDismissed([])}>{sv ? 'Visa dolda förslag' : 'Show hidden suggestions'}</button>}</>}</section>}
      {slug === 'frequency' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2><p className="tool-text-sr-only" role="status">{frequency.length} {sv ? 'ord och fraser' : 'words and phrases'}</p>{frequency.length ? <div style={{ overflowX: 'auto' }}><table><caption>{sv ? 'Frekvens i din text' : 'Frequency in your text'}</caption><thead><tr><th scope="col">{sv ? 'Ord eller fras' : 'Word or phrase'}</th><th scope="col">{sv ? 'Antal' : 'Count'}</th><th scope="col">{sv ? 'Andel' : 'Share'}</th></tr></thead><tbody>{frequency.map(item => <tr key={item.phrase}><th data-copy-exclude scope="row" style={{ textAlign: 'left', overflowWrap: 'anywhere' }}>{item.phrase}</th><td>{item.count}</td><td>{number(item.share * 100)}%</td></tr>)}</tbody></table></div> : <p>{sv ? 'Inga ord eller fraser att visa.' : 'No words or phrases to show.'}</p>}</section>}
      {slug === 'compare' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2>{comparison.error ? <p role="alert">{comparison.error}</p> : <div data-copy-exclude style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{comparison.parts.map((part, index) => part.type === 'added' ? <ins key={index} style={{ background: '#d9f7df', color: '#124c25', textDecoration: 'none' }}><span aria-label={sv ? 'Tillägg' : 'Added'}>＋</span>{part.text}</ins> : part.type === 'removed' ? <del key={index} style={{ background: '#ffe2e2', color: '#7e1616' }}><span aria-label={sv ? 'Borttaget' : 'Removed'}>−</span>{part.text}</del> : <span key={index}>{part.text}</span>)}</div>}{otherAnalysis && <div aria-live="polite" aria-atomic="true">{stats([[sv ? 'Ord före' : 'Words before', analysis.words], [sv ? 'Ord efter' : 'Words after', otherAnalysis.words], ...(languageInfo.readability ? [[languageInfo.readability === 'lix' ? (sv ? 'LIX före' : 'LIX before') : (sv ? 'Flesch före' : 'Flesch before'), number((languageInfo.readability === 'lix' ? lixResult?.score : english?.flesch) ?? null)], [languageInfo.readability === 'lix' ? (sv ? 'LIX efter' : 'LIX after') : (sv ? 'Flesch efter' : 'Flesch after'), number(languageInfo.readability === 'lix' ? lix(debouncedOther).score : englishReadability(debouncedOther).flesch)]] as [string, number | string][] : [])])}</div>}</section>}
      {transformSlugs.has(slug) && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2 id={`${id}-result-title`}>{sv ? 'Resultat' : 'Result'}</h2><p role="status">{!matched ? (sv ? 'Uppdaterar resultatet…' : 'Updating result…') : !debounced ? (sv ? 'Skriv eller klistra in din text.' : 'Type or paste your text.') : duplicateSummary ? <>{duplicateSummary.duplicates > 0 ? (sv ? `${duplicateSummary.duplicates} ${duplicateSummary.duplicates === 1 ? 'upprepad rad borttagen' : 'upprepade rader borttagna'}.` : `${duplicateSummary.duplicates} repeated ${duplicateSummary.duplicates === 1 ? 'line' : 'lines'} removed.`) : (sv ? 'Inga dubbletter hittades.' : 'No duplicates found.')} {duplicateSummary.blankLines > 0 && (sv ? `${duplicateSummary.blankLines} ${duplicateSummary.blankLines === 1 ? 'tom rad borttagen' : 'tomma rader borttagna'}.` : `${duplicateSummary.blankLines} blank ${duplicateSummary.blankLines === 1 ? 'line' : 'lines'} removed.`)}</> : output === debounced ? (sv ? 'Inga ändringar.' : 'No changes.') : (sv ? 'Resultatet är klart.' : 'Your result is ready.')}</p><textarea id={`${id}-output`} aria-labelledby={`${id}-result-title`} style={area} dir="auto" lang={locale} value={output} readOnly /><div style={row}><button type="button" className="legibly-button" disabled={!matched} onClick={() => copy(output)}>{sv ? 'Kopiera' : 'Copy'}</button><button type="button" className="legibly-button legibly-button-secondary" disabled={!matched} onClick={() => download(output)}>{sv ? 'Ladda ned' : 'Download'}</button><button type="button" className="legibly-button legibly-button-secondary" disabled={!matched || output.length > TEXT_LIMIT || output === text} onClick={() => { setUndo(text); setAppliedValue(output); update(output, false); setStatus('') }}>{sv ? 'Fortsätt med resultatet' : 'Continue with result'}</button></div>{undo !== null && text === appliedValue && <div className="tool-text-notice" role="status"><p>{sv ? 'Texten ersattes.' : 'Text replaced.'}</p><button type="button" className="legibly-button legibly-button-secondary" onClick={() => { const previous = undo; update(previous); setStatus(sv ? 'Texten är återställd.' : 'Text restored.') }}>{sv ? 'Ångra' : 'Undo'}</button></div>}{output.length > TEXT_LIMIT && <p>{sv ? 'Resultatet är för långt för fältet. Ladda ned det.' : 'The result is too long for this field. Download it.'}</p>}</section>}
    </div>
    <div className="tool-text-actions"><button type="button" className="legibly-button legibly-button-secondary" onClick={example}>{sv ? 'Visa exempel' : 'Show example'}</button><button type="button" className="legibly-button legibly-button-secondary" onClick={() => { update(''); setOther(''); setDismissed([]); setStatus(sv ? 'Texten är tömd.' : 'Text cleared.') }}>{sv ? 'Töm' : 'Clear'}</button><p id={`${id}-privacy`} className="tool-muted"><LockKeyhole size={16} aria-hidden="true" />{sv ? 'Texten stannar i din webbläsare.' : 'Your text stays in your browser.'}</p></div>
    {wrongLanguage && workspace && <div className="tool-text-notice"><p>{slug === 'lix' ? (sv ? 'Texten verkar vara på engelska.' : 'The text seems to be in English.') : (sv ? 'Texten verkar vara på svenska.' : 'The text seems to be in Swedish.')}</p><Link href={`/tools/${slug === 'lix' ? 'readability' : 'lix'}`} onClick={() => workspace.sendTo({ slug: slug === 'lix' ? 'readability' : 'lix', text, language: slug === 'lix' ? 'en' : 'sv' })}>{slug === 'lix' ? (sv ? 'Prova Engelsk läsbarhet' : 'Try English readability') : (sv ? 'Prova LIX-räknaren' : 'Try the LIX calculator')}</Link></div>}
    {hasLanguageChoice && <div className="tool-text-language"><span>{sv ? 'Språk' : 'Language'}: {languageName}</span><button type="button" className="legibly-button legibly-button-secondary" aria-expanded={languageOpen} aria-controls={`${id}-language-options`} onClick={() => setLanguageOpen(!languageOpen)}>{sv ? 'Ändra' : 'Change'}</button></div>}
    {hasLanguageChoice && languageOpen && <div className="tool-text-settings" id={`${id}-language-options`}><label className="tool-field">{sv ? 'Textens språk' : 'Text language'}<select className="input" value={languageTag || locale !== 'sv' && locale !== 'en' ? '__custom' : locale} onChange={event => { setLanguageError(''); if (event.target.value === '__custom') setLanguageTag(locale === 'sv' || locale === 'en' ? 'de' : locale); else { setLocale(event.target.value); setLanguageTag('') } }}><option value="sv">{sv ? 'Svenska' : 'Swedish'}</option><option value="en">{sv ? 'Engelska' : 'English'}</option><option value="__custom">{sv ? 'Annat språk' : 'Another language'}</option></select></label>{(languageTag || locale !== 'sv' && locale !== 'en') && <div style={row}><label className="tool-field" htmlFor={`${id}-language-tag`}>{sv ? 'Språkkod, till exempel de' : 'Language code, for example de'}<input id={`${id}-language-tag`} className="input" value={languageTag} maxLength={256} autoCapitalize="none" spellCheck={false} onChange={event => setLanguageTag(event.target.value)} /></label><button type="button" className="legibly-button" onClick={() => { try { setLocale(canonicalTextLanguage(languageTag)); setLanguageTag(''); setLanguageOpen(false); setLanguageError('') } catch { setLanguageError(sv ? 'Kontrollera språkkoden, till exempel de.' : 'Check the language code, for example de.') } }}>{sv ? 'Använd språket' : 'Use language'}</button></div>}<button type="button" className="legibly-button legibly-button-secondary" onClick={() => { setLocale(null); setLanguageTag(''); setLanguageOpen(false); setLanguageError('') }}>{sv ? 'Välj automatiskt' : 'Detect language'}</button>{languageError && <p role="alert">{languageError}</p>}</div>}
    {workspace && checkbox(sv ? 'Behåll texten när jag byter verktyg' : 'Keep text when switching tools', workspace.retain, enabled => { setLocalText(text); setLocalLocale(override); if (enabled) { workspace.setText(text); workspace.setLanguage(localLocale); workspace.setRetain(true) } else workspace.clear() })}
    {(['reading-time', 'speaking-time', 'frequency', 'compare'].includes(slug) || transformSlugs.has(slug)) && <details><summary>{sv ? 'Inställningar' : 'Settings'}</summary><div className="tool-text-settings">
      {(slug === 'reading-time' || slug === 'speaking-time') && <label>{sv ? 'Ord per minut' : 'Words per minute'}<input className="input" type="number" min="40" max="1000" step="1" value={pace} onChange={event => setPace(event.target.value)} /></label>}
      {slug === 'frequency' && <><label>{sv ? 'Ord per fras' : 'Words per phrase'}<select className="input" value={phraseSize} onChange={event => setPhraseSize(Number(event.target.value))}>{[1, 2, 3, 4, 5].map(value => <option key={value}>{value}</option>)}</select></label>{checkbox(sv ? 'Uteslut vanliga ord' : 'Exclude common words', useStops && getDefaultStopwords(locale).length > 0, setUseStops, getDefaultStopwords(locale).length === 0)}<label>{sv ? 'Egna ord att utesluta, ett per rad' : 'More words to exclude, one per line'}<textarea style={{ ...area, minHeight: 80 }} value={customStops} onChange={event => { if (event.target.value.length <= 5000) setCustomStops(event.target.value); else setStatus(sv ? 'Max 5000 tecken i ordlistan.' : 'Limit: 5000 characters in this list.') }} /></label></>}
      {slug === 'compare' && <label>{sv ? 'Jämför på' : 'Compare by'}<select className="input" value={diffMode} onChange={event => setDiffMode(event.target.value as 'word' | 'line')}><option value="word">{sv ? 'Ord' : 'Words'}</option><option value="line">{sv ? 'Rader' : 'Lines'}</option></select></label>}
      {slug === 'case-converter' && <><label>{sv ? 'Skiftläge' : 'Case'}<select className="input" value={caseMode} onChange={event => setCaseMode(event.target.value as CaseMode)}><option value="lower">{sv ? 'gemener' : 'lowercase'}</option><option value="upper">{sv ? 'VERSALER' : 'UPPERCASE'}</option><option value="sentence">{sv ? 'Meningsfall' : 'Sentence case'}</option><option value="title">{sv ? 'Stor bokstav på varje ord' : 'Capitalise each word'}</option></select></label>{checkbox(sv ? 'Behåll förkortningar som EU och SMS' : 'Keep acronyms such as EU and SMS', preserveAcronyms, setPreserveAcronyms)}</>}
      {slug === 'text-cleaner' && <>{([['collapseSpaces', sv ? 'Slå ihop dubbla mellanslag' : 'Merge repeated spaces'], ['trimLineEdges', sv ? 'Ta bort mellanslag i början och slutet av rader' : 'Remove spaces at the start and end of lines'], ['replaceNbsp', sv ? 'Gör om hårda mellanslag till vanliga' : 'Replace non-breaking spaces'], ['removeZeroWidth', sv ? 'Ta bort osynliga tecken' : 'Remove invisible characters'], ['joinWrappedLines', sv ? 'Slå ihop rader inom stycken' : 'Join lines within paragraphs']] as const).map(([key, label]) => <div key={key}>{checkbox(label, !!cleanOptions[key], value => setCleanOptions(current => ({ ...current, [key]: value })))}</div>)}<label>{sv ? 'Högst tomma rader i följd' : 'Maximum blank lines in a row'}<input className="input" type="number" min="0" max="10" value={cleanOptions.maxBlankLines ?? 1} onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 0 && value <= 10) setCleanOptions(current => ({ ...current, maxBlankLines: value })) }} /></label><details><summary>{sv ? 'Visa osynliga tecken' : 'Show invisible characters'} ({invisible.length}{invisible.length === 200 ? ' +' : ''})</summary><ul>{invisible.map((item, index) => <li key={index}>{item.codePoint} · {item.name} · {sv ? 'position' : 'position'} {item.index + 1}</li>)}</ul></details></>}
      {slug === 'duplicate-lines' && <>{checkbox(sv ? 'Räkna Anna och anna som olika rader' : 'Treat Anna and anna as different lines', caseSensitive, setCaseSensitive)}{checkbox(sv ? 'Ignorera mellanslag före och efter' : 'Ignore spaces before and after', trimLines, setTrimLines)}{checkbox(sv ? 'Bevara tomma rader' : 'Keep blank lines', keepEmpty, setKeepEmpty)}</>}
      {slug === 'line-sorter' && <>{checkbox(sv ? 'Fallande ordning' : 'Descending order', descending, setDescending)}{checkbox(sv ? 'Skilj på stora och små bokstäver' : 'Match letter case', caseSensitive, setCaseSensitive)}<label>{sv ? 'Tomma rader' : 'Blank lines'}<select className="input" value={emptyLines} onChange={event => setEmptyLines(event.target.value as typeof emptyLines)}><option value="keep">{sv ? 'Bevara ursprungliga platser' : 'Keep original positions'}</option><option value="first">{sv ? 'Placera först' : 'Place first'}</option><option value="last">{sv ? 'Placera sist' : 'Place last'}</option><option value="remove">{sv ? 'Ta bort' : 'Remove'}</option></select></label></>}
      {slug === 'plain-text' && <label>{sv ? 'Källformat' : 'Source format'}<select className="input" value={format} onChange={event => setFormat(event.target.value as typeof format)}><option value="html">HTML</option><option value="markdown">Markdown</option></select></label>}
    </div></details>}
    <details className="tool-text-method"><summary>{sv ? 'Så räknar vi' : 'How we count'}</summary><ul>{method.map(point => <li key={point}>{point}</li>)}<li>{sv ? 'Teknisk detalj: gränsen räknas i UTF-16-kodenheter. Vissa synliga tecken tar mer än en enhet.' : 'Technical detail: the limit counts UTF-16 code units. Some visible characters use more than one unit.'}{languageInfo.fallback && (sv ? ' Webbläsaren använder ett annat språk när fullt stöd saknas.' : ' Your browser falls back to another language when full support is unavailable.')}</li></ul><p>{sv ? 'Resultatet är en mätning, inte ett intyg om att texten är begriplig eller följer lagen.' : 'The result is a measurement, not proof that the text is clear or meets the law.'}</p>{slug === 'lix' && <a href="https://www.lix.se/">LIX</a>}{slug === 'readability' && <a href="https://support.microsoft.com/en-us/office/get-your-document-s-readability-and-level-statistics-85b4969e-e80a-4777-8dd3-f7fc3c8b3fd2">Flesch / Flesch–Kincaid</a>}</details>

    <p role="status" className={status === (sv ? 'Exempel inlagt.' : 'Example added.') || !status ? 'tool-text-sr-only' : 'tool-muted'}>{status}</p>
  </div>
}

function methodPoints(slug: string, sv: boolean): string[] {
  const commonWords = sv ? 'Ord och meningar delas upp efter textens språk. Vi använder webbläsarens Intl.Segmenter för detta.' : 'Words and sentences follow the text language. We use the browser’s Intl.Segmenter for this.'
  switch (slug) {
    case 'word-counter': return [commonWords, sv ? 'Tal räknas som ord. En emoji räknas inte som ett ord. Bindestreck kan dela ett ord.' : 'Numbers count as words. Emoji do not. A hyphen can split a word.', sv ? 'Unika ord jämförs utan hänsyn till stora och små bokstäver. Tomma rader skiljer stycken åt.' : 'Unique words ignore case. Blank lines separate paragraphs.']
    case 'character-counter': return [sv ? 'Vi räknar synliga tecken, även emoji. Utan mellanslag tar också bort tabbar och radbrytningar från antalet.' : 'We count visible characters, including emoji. Without spaces also leaves out tabs and line breaks.', sv ? 'Ett synligt tecken kallas grafem. Kodpunkter och UTF-8-byte beskriver hur texten lagras.' : 'A visible character is called a grapheme. Code points and UTF-8 bytes describe how text is stored.']
    case 'reading-time': case 'speaking-time': return [sv ? 'Tiden är antal ord delat med valt antal ord per minut. Pauser och bilder ingår inte.' : 'Time is the word count divided by your chosen words per minute. Pauses and images are not included.', commonWords]
    case 'lix': return [sv ? 'LIX gäller svensk text: ord ÷ meningar + 100 × långa ord ÷ ord.' : 'LIX is for Swedish text: words ÷ sentences + 100 × long words ÷ words.', sv ? 'Långa ord har fler än sex bokstäver och markeras med gult. Meningar över 30 ord stryks under.' : 'Long words have more than six letters and appear in yellow. Sentences over 30 words are underlined.', sv ? 'Understrykningen ingår inte i formeln. Tom text får inget LIX-värde.' : 'The underline is not part of the formula. Empty text has no LIX score.', commonWords]
    case 'readability': return [sv ? 'Formlerna gäller engelska. Stavelser uppskattas från stavningen; namn, tal och förkortningar kan ge fel.' : 'These formulas are for English. Syllables are estimated from spelling; names, numbers and acronyms can affect the count.', 'Reading Ease = 206.835 − 1.015 × words/sentences − 84.6 × syllables/words. Grade = 0.39 × words/sentences + 11.8 × syllables/words − 15.59.', sv ? 'Skolnivån är en amerikansk skala, inte läsarens ålder. Värden kan hamna utanför 0–100 och vanliga skolår.' : 'Grade level uses a U.S. school scale, not the reader’s age. Results can fall outside 0–100 or school years.', commonWords]
    case 'text-quality': return [sv ? 'Vi letar efter upprepningar, långa meningar, mellanslag och vissa stilval i svenska och engelska.' : 'We look for repetition, long sentences, spaces and selected style choices in Swedish and English.', sv ? 'Förslagen är inte en fullständig språkgranskning. Upprepningar och passiv form kan vara avsiktliga. Högst 60 förslag visas.' : 'This is not a full language review. Repetition and passive voice may be intended. Up to 60 suggestions are shown.', commonWords]
    case 'frequency': return [sv ? 'Ord jämförs utan hänsyn till stora och små bokstäver. Andelen gäller de ord eller fraser som blir kvar.' : 'Word comparisons ignore case. The share is based on the words or phrases left after filtering.', sv ? 'Fraser med uteslutna ord tas bort. Vi skapar inte nya fraser genom att foga ihop ord över luckor.' : 'Phrases with excluded words are left out. We do not join words across gaps to create new phrases.', commonWords]
    case 'compare': return [sv ? 'Grönt med plus visar tillägg. Rött med minus visar borttagningar. Båda texterna använder samma språk.' : 'Green with plus shows additions. Red with minus shows removals. Both texts use the same language.', sv ? 'Lägre LIX eller högre Flesch visar inte i sig att en ändring gör texten bättre.' : 'Lower LIX or higher Flesch does not by itself show that an edit makes the text better.', sv ? 'Jämförelsen är lokal, inte en plagiatkontroll. Stora skillnader begränsas till 1000 ändrade token och 500000 tabellceller.' : 'This is local text comparison, not a plagiarism check. Large differences are bounded to 1000 changed tokens and 500000 table cells.']
    case 'case-converter': return [sv ? 'Meningsfall börjar meningar med stor bokstav. Det sista läget börjar varje ord med stor bokstav.' : 'Sentence case starts sentences with a capital. The last mode starts each word with a capital.', sv ? 'Förkortningar som EU och SMS kan behållas. Text i versaler görs om utan att varje ord blir en förkortning.' : 'Acronyms such as EU and SMS can be kept. Text in capitals is changed without treating every word as an acronym.', sv ? 'Språket väljs från texten eller ett tidigare språkval. Det kan påverka stora och små bokstäver.' : 'The language comes from the text or an earlier choice. It can affect letter case.']
    case 'text-cleaner': return [sv ? 'Du väljer vilka mellanslag, radbrytningar och osynliga tecken som ska ändras. Inmatningen ändras först när du fortsätter med resultatet.' : 'You choose which spaces, line breaks and invisible characters to change. Your input changes only when you continue with the result.', sv ? 'Osynliga tecken avser U+200B och U+FEFF. ZWJ, som kan ingå i emoji, behålls.' : 'Invisible characters here means U+200B and U+FEFF. ZWJ, which can form part of emoji, is kept.', sv ? 'Listan visar högst 200 osynliga tecken. Positioner räknas i kodpunkter.' : 'The list shows up to 200 invisible characters. Positions count code points.']
    case 'duplicate-lines': return [sv ? 'Den första raden behålls med sitt innehåll och sin plats. Valen styr vilka rader som räknas som lika.' : 'The first copy keeps its content and position. Settings control which lines are treated as equal.', sv ? 'Tomma rader räknas för sig och bevaras eller tas bort enligt ditt val.' : 'Blank lines are counted separately and kept or removed as you choose.', sv ? 'Jämförelser använder Unicode NFC. Textens språk kan påverka jämförelser utan hänsyn till stora och små bokstäver.' : 'Comparisons use Unicode NFC. Text language can affect comparisons that ignore case.']
    case 'line-sorter': return [sv ? 'Å, ä och ö sorteras efter z på svenska. Rad 2 kommer före rad 10.' : 'Swedish sorts å, ä and ö after z. Line 2 comes before line 10.', sv ? 'Språket styr bokstavsordningen. Du väljer var tomma rader ska hamna. Dubbletter tas inte bort.' : 'The language sets letter order. You choose where blank lines go. Duplicate lines are not removed.']
    case 'plain-text': return [sv ? 'Koden körs inte. Skript, stilar och inbäddat innehåll tas bort. Inga bilder eller länkar hämtas.' : 'The code does not run. Scripts, styles and embedded content are removed. No images or links are fetched.', sv ? 'Vanliga HTML-koder och Markdown-markeringar stöds. Granska resultatet; detta är inte en fullständig webbläsare eller Markdown-visare.' : 'Common HTML and Markdown forms are supported. Check the result; this is not a full browser or Markdown viewer.']
    default: return []
  }
}

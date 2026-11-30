'use client'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { Button as UIButton } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Input } from '@/components/ui/input'
import { Disclosure, DisclosureSummary } from '@/components/ui/disclosure'
import { Table, TableCaption, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { analyzeText, wordTokens, lix, englishReadability, readingTime, textQuality, phraseFrequency, getDefaultStopwords, convertCase, cleanText, inspectInvisibles, removeDuplicateLines, sortLines, extractPlainText, TEXT_LIMIT } from '@/lib/text'
import type { CaseMode, CleanOptions, TextLocale } from '@/lib/text'
import Link from 'next/link'
import { LockKeyhole } from 'lucide-react'
import './text-tools.css'
import { detectTextToolLanguage, textToolLanguage } from '@/lib/text-tool-language'
import { canonicalTextLanguage, textLanguageInfo } from '@/lib/text-languages'
import { LIX_BANDS, readabilityBand } from '@/lib/readability-bands'
import { cleaningSummary, duplicateLineDetails, detectPlainTextFormat, durationLabel, longWordFrequency, qualityMessage, countedLabel, textLineCount, changedLineCount, cleanerSummaryLabel } from '@/lib/text-tool-presentation'
import { TOOL_EXAMPLES, type TextToolSlug } from '@/lib/tool-examples'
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
const desktopSettingsQuery = '(min-width: 900px)'
function subscribeToDesktopSettings(listener: () => void) {
  const media = window.matchMedia(desktopSettingsQuery)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}
function desktopSettingsSnapshot() { return window.matchMedia(desktopSettingsQuery).matches }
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
  const toolExample = TOOL_EXAMPLES[slug as TextToolSlug]?.[lang]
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
  const hasLanguageChoice = transformSlugs.has(slug) || ['word-counter', 'text-quality', 'frequency', 'compare'].includes(slug)
  const detectedLanguage = detectTextToolLanguage(text)
  const wrongLanguage = text.trim().split(/\s+/u).length >= 8 && ((slug === 'lix' && detectedLanguage === 'en') || (slug === 'readability' && detectedLanguage === 'sv'))
  const [pace, setPace] = useState(slug === 'speaking-time' ? '130' : '200')
  const [phraseSize, setPhraseSize] = useState(1), [useStops, setUseStops] = useState(true), [customStops, setCustomStops] = useState('')
  const [caseMode, setCaseMode] = useState<CaseMode>('sentence'), [preserveAcronyms, setPreserveAcronyms] = useState(true)
  const [cleanOptions, setCleanOptions] = useState<CleanOptions>({ collapseSpaces: true, trimLineEdges: true, replaceNbsp: true, removeZeroWidth: true, maxBlankLines: 1 })
  const [caseSensitive, setCaseSensitive] = useState(false), [trimLines, setTrimLines] = useState(true), [keepEmpty, setKeepEmpty] = useState(false)
  const [descending, setDescending] = useState(false), [emptyLines, setEmptyLines] = useState<'keep' | 'first' | 'last' | 'remove'>('remove')
  const [removeSortDuplicates, setRemoveSortDuplicates] = useState(false)
  const [formatOverride, setFormatOverride] = useState<'html' | 'markdown' | null>(null), [formatOpen, setFormatOpen] = useState(false), [keepUrls, setKeepUrls] = useState(false), [showInvisibles, setShowInvisibles] = useState(false)
  const format = formatOverride ?? detectPlainTextFormat(text)
  const [diffMode, setDiffMode] = useState<'word' | 'line'>('word')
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
    if (slug === 'line-sorter') return sortLines(removeSortDuplicates ? removeDuplicateLines(debounced, { locale, caseSensitive, keepEmptyLines: emptyLines !== 'remove' }) : debounced, { locale, descending, caseSensitive, empty: emptyLines })
    if (slug === 'plain-text') return extractPlainText(debounced, format, { keepLinkAddresses: keepUrls })
    return ''
  }, [slug, debounced, caseMode, locale, preserveAcronyms, cleanOptions, caseSensitive, trimLines, keepEmpty, descending, emptyLines, removeSortDuplicates, format, keepUrls])
  const duplicateSummary = useMemo(() => slug === 'duplicate-lines' ? duplicateLineDetails(debounced, { caseSensitive, trim: trimLines, keepEmptyLines: keepEmpty, locale }) : null, [slug, debounced, caseSensitive, trimLines, keepEmpty, locale])
  const cleanerSummary = useMemo(() => slug === 'text-cleaner' ? cleaningSummary(debounced, cleanOptions) : null, [slug, debounced, cleanOptions])
  const lixDetails = useMemo(() => slug === 'lix' ? analyzeText(debounced, 'sv') : emptyAnalysis, [slug, debounced])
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
  function example(uppercase = false) {
    if (!toolExample) return
    setLocale(toolExample.language)
    setFormatOverride(toolExample.format ?? null)
    update(uppercase ? toolExample.uppercaseCase ?? toolExample.initial : toolExample.initial)
    setDismissed([]); setUndo(null); setAppliedValue(null)
    if (slug === 'compare') setOther(toolExample.compareAfter ?? '')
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
  const checkbox = (label: string, checked: boolean, change: (value: boolean) => void, disabled = false) => <Label unstyled style={{ display: 'flex', alignItems: isTransform ? 'center' : 'flex-end', gap: 10, minHeight: 44 }}><Checkbox unstyled type="checkbox" checked={checked} disabled={disabled} onChange={event => change(event.target.checked)} />{label}</Label>
  const matched = text === debounced
  const languageName = locale === 'sv' ? (sv ? 'svenska' : 'Swedish') : locale === 'en' ? (sv ? 'engelska' : 'English') : locale
  const method = methodPoints(slug, sv)
  const activeSuggestions = suggestions.filter(item => !dismissed.includes(item.id))
  const suggestionGroups = [...new Set(activeSuggestions.map(item => item.kind))].map(kind => ({ kind, items: activeSuggestions.filter(item => item.kind === kind) }))
  const lixBand = readabilityBand(lixResult?.score ?? null, 'lix'), fleschBand = readabilityBand(english?.flesch ?? null, 'flesch')
  const beforeScore = languageInfo.readability === 'lix' ? lixResult?.score ?? null : english?.flesch ?? null
  const afterScore = slug === 'compare' ? (languageInfo.readability === 'lix' ? lix(debouncedOther).score : englishReadability(debouncedOther).flesch) : null
  const compareKind = languageInfo.readability === 'lix' ? 'lix' : 'flesch'
  const grade = english?.grade ?? null
  const beforeInput = <div className="tool-text-input"><Label unstyled htmlFor={`${id}-text`}>{slug === 'compare' ? (sv ? 'Före' : 'Before') : slug === 'duplicate-lines' ? (sv ? 'Din lista' : 'Your list') : (sv ? 'Din text' : 'Your text')}</Label><Textarea unstyled id={`${id}-text`} style={area} dir="auto" lang={locale} value={text} onChange={event => update(event.target.value)} aria-describedby={`${id}-privacy${text.length >= TEXT_LIMIT * .9 ? ` ${id}-limit` : ''}`} spellCheck={false} />{text.length >= TEXT_LIMIT * .9 && <p id={`${id}-limit`} className="tool-muted" role="status">{sv ? 'Max 50 000 tecken.' : 'Limit: 50,000 characters.'}</p>}{slug === 'plain-text' && <p className="tool-muted">{sv ? 'Inget i koden körs.' : 'This code does not run.'}</p>}{slug === 'text-cleaner' && showInvisibles && <div><h3 className="tool-text-subheading">{sv ? 'Din text med markeringar' : 'Your text with marks'}</h3><MarkedText text={debounced} normalize={false} marks={invisibleMarks(debounced, invisible)} /></div>}</div>
  const isTransform = transformSlugs.has(slug)
  const desktopSettings = useSyncExternalStore(subscribeToDesktopSettings, desktopSettingsSnapshot, () => false)
  const hasInput = text.length > 0, hasOutput = matched && !!output.trim()
  const privacy = <p id={`${id}-privacy`} className="tool-muted tool-transform-privacy"><LockKeyhole size={16} aria-hidden="true" />{sv ? 'Texten stannar i din webbläsare.' : 'Your text stays in your browser.'}</p>
  const languageChoice = hasLanguageChoice && <div className="tool-text-language"><span>{sv ? 'Språk' : 'Language'}: {languageName}</span><UIButton variant="unstyled" type="button" className={isTransform ? 'tool-text-link' : 'legibly-button legibly-button-secondary'} aria-expanded={languageOpen} aria-controls={`${id}-language-options`} onClick={() => setLanguageOpen(!languageOpen)}>{sv ? 'Ändra' : 'Change'}</UIButton></div>
  const toolbar = <div className={isTransform ? 'tool-transform-toolbar' : 'tool-text-actions'} data-transform-toolbar={isTransform || undefined}><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => example()}>{sv ? 'Visa exempel' : 'Show example'}</UIButton>{toolExample?.uppercaseCase && <UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => example(true)}>{sv ? 'Visa exempel i versaler' : 'Show uppercase example'}</UIButton>}<UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={isTransform && !hasInput} onClick={() => { update(''); setOther(''); setDismissed([]); setStatus(sv ? 'Texten är tömd.' : 'Text cleared.') }}>{sv ? 'Töm' : 'Clear'}</UIButton>{isTransform && languageChoice}{privacy}</div>
  const retention = workspace && checkbox(sv ? 'Behåll texten när jag byter verktyg' : 'Keep text when switching tools', workspace.retain, enabled => { setLocalText(text); setLocalLocale(override); if (enabled) { workspace.setText(text); workspace.setLanguage(localLocale); workspace.setRetain(true) } else workspace.clear() })
  const languageEditor = hasLanguageChoice && languageOpen && <div className="tool-text-settings" id={`${id}-language-options`}><Label unstyled className="tool-field">{sv ? 'Textens språk' : 'Text language'}<NativeSelect unstyled className="input" value={languageTag || locale !== 'sv' && locale !== 'en' ? '__custom' : locale} onChange={event => { setLanguageError(''); if (event.target.value === '__custom') setLanguageTag(locale === 'sv' || locale === 'en' ? 'de' : locale); else { setLocale(event.target.value); setLanguageTag('') } }}><option value="sv">{sv ? 'Svenska' : 'Swedish'}</option><option value="en">{sv ? 'Engelska' : 'English'}</option><option value="__custom">{sv ? 'Annat språk' : 'Another language'}</option></NativeSelect></Label>{(languageTag || locale !== 'sv' && locale !== 'en') && <div style={row}><Label unstyled className="tool-field" htmlFor={`${id}-language-tag`}>{sv ? 'Språkkod, till exempel de' : 'Language code, for example de'}<Input unstyled id={`${id}-language-tag`} className="input" value={languageTag} maxLength={256} autoCapitalize="none" spellCheck={false} onChange={event => setLanguageTag(event.target.value)} /></Label><UIButton variant="unstyled" type="button" className="legibly-button" onClick={() => { try { setLocale(canonicalTextLanguage(languageTag)); setLanguageTag(''); setLanguageOpen(false); setLanguageError('') } catch { setLanguageError(sv ? 'Kontrollera språkkoden, till exempel de.' : 'Check the language code, for example de.') } }}>{sv ? 'Använd språket' : 'Use language'}</UIButton></div>}<UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => { setLocale(null); setLanguageTag(''); setLanguageOpen(false); setLanguageError('') }}>{sv ? 'Välj automatiskt' : 'Detect language'}</UIButton>{languageError && <p role="alert">{languageError}</p>}</div>
  const transformSummary = !matched ? (sv ? 'Uppdaterar resultatet…' : 'Updating result…') : !text.trim() ? '' : duplicateSummary ? `${countedLabel(duplicateSummary.inputLines, lang, sv ? 'rad' : 'line', sv ? 'rader' : 'lines')} ${sv ? 'blev' : 'became'} ${duplicateSummary.outputLines}: ${countedLabel(duplicateSummary.duplicates, lang, sv ? 'dubblett' : 'duplicate', sv ? 'dubbletter' : 'duplicates')} ${sv ? 'och' : 'and'} ${countedLabel(duplicateSummary.blankLines, lang, sv ? 'tom rad' : 'blank line', sv ? 'tomma rader' : 'blank lines')} ${sv ? 'borttagna' : 'removed'}.` : cleanerSummary ? cleanerSummaryLabel(cleanerSummary,lang) : slug === 'case-converter' ? `${countedLabel(changedLineCount(debounced,output),lang,sv?'rad':'line',sv?'rader':'lines')} ${sv ? 'ändrades' : 'changed'}.` : slug === 'plain-text' ? `${countedLabel(textLineCount(debounced),lang,sv?'rad':'line',sv?'rader':'lines')} ${sv?'blev':'became'} ${countedLabel(textLineCount(output),lang,sv?'rad ren text':'line of plain text',sv?'rader ren text':'lines of plain text')}.` : `${countedLabel(textLineCount(debounced),lang,sv?'rad':'line',sv?'rader':'lines')} ${sv?'blev':'became'} ${countedLabel(textLineCount(output),lang,sv?'rad i vald ordning':'line in the chosen order',sv?'rader i vald ordning':'lines in the chosen order')}.`
  const statusMessage = <p role="status" className={status === (sv ? 'Exempel inlagt.' : 'Example added.') || !status ? 'tool-text-sr-only' : 'tool-muted'}>{status}</p>
  const transformSettings = <div className="tool-transform-settings" data-transform-settings>
    {text.length >= TEXT_LIMIT * .9 && <p id={`${id}-limit`} className="tool-muted" role="status">{sv ? 'Max 50 000 tecken.' : 'Limit: 50,000 characters.'}</p>}
    {slug === 'plain-text' && <p className="tool-muted">{sv ? 'Inget i koden körs.' : 'This code does not run.'}</p>}
    <Disclosure unstyled className="tool-transform-options" open={desktopSettings}><DisclosureSummary unstyled>{sv ? 'Inställningar' : 'Settings'}</DisclosureSummary><div className="tool-text-settings">
      {slug === 'case-converter' && checkbox(sv ? 'Behåll förkortningar som EU och SMS' : 'Keep acronyms such as EU and SMS',preserveAcronyms,setPreserveAcronyms)}
      {slug === 'text-cleaner' && <>{([['collapseSpaces', sv ? 'Slå ihop dubbla mellanslag' : 'Merge repeated spaces'], ['trimLineEdges', sv ? 'Ta bort mellanslag i början och slutet av rader' : 'Remove spaces at the start and end of lines'], ['replaceNbsp', sv ? 'Gör om hårda mellanslag till vanliga' : 'Replace non-breaking spaces'], ['removeZeroWidth', sv ? 'Ta bort osynliga tecken' : 'Remove invisible characters'], ['joinWrappedLines', sv ? 'Slå ihop rader inom stycken, bra för text från PDF' : 'Join lines within paragraphs, useful for text from PDFs']] as const).map(([key, label]) => <div key={key}>{checkbox(label, !!cleanOptions[key], value => setCleanOptions(current => ({ ...current, [key]: value })))}</div>)}<Label unstyled className="tool-transform-small-field">{sv ? 'Högst tomma rader i följd' : 'Maximum blank lines in a row'}<Input unstyled className="input" type="number" min="0" max="10" value={cleanOptions.maxBlankLines ?? 1} onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 0 && value <= 10) setCleanOptions(current => ({ ...current, maxBlankLines: value })) }} /></Label><UIButton variant="unstyled" type="button" className="tool-text-link tool-invisible-toggle" aria-pressed={showInvisibles} aria-controls={`${id}-marked-input`} onClick={() => setShowInvisibles(!showInvisibles)}>{showInvisibles ? (sv ? 'Dölj osynliga tecken' : 'Hide invisible characters') : (sv ? 'Visa osynliga tecken' : 'Show invisible characters')} ({invisible.length}{invisible.length === 200 ? ' +' : ''})</UIButton></>}
      {slug === 'duplicate-lines' && <>{checkbox(sv ? 'Skilj på stora och små bokstäver' : 'Match letter case',caseSensitive,setCaseSensitive)}{checkbox(sv ? 'Ignorera mellanslag före och efter' : 'Ignore spaces before and after',trimLines,setTrimLines)}{checkbox(sv ? 'Ta bort tomma rader' : 'Remove blank lines',!keepEmpty,value=>setKeepEmpty(!value))}</>}
      {slug === 'line-sorter' && <>{checkbox(sv ? 'Skilj på stora och små bokstäver' : 'Match letter case',caseSensitive,setCaseSensitive)}{checkbox(sv ? 'Ta bort dubbletter' : 'Remove duplicates',removeSortDuplicates,setRemoveSortDuplicates)}<Segments label={sv ? 'Tomma rader' : 'Blank lines'} value={emptyLines} onChange={value=>setEmptyLines(value as typeof emptyLines)} options={[{value:'remove',label:sv?'Ta bort':'Remove'},{value:'last',label:sv?'Sist':'Last'},{value:'first',label:sv?'Först':'First'}]} /></>}
      {slug === 'plain-text' && <><div className="tool-text-language"><span>{formatOverride ? 'Format' : (sv ? 'Upptäckt' : 'Detected')}: {format === 'html' ? 'HTML' : 'Markdown'}</span><UIButton variant="unstyled" type="button" className="tool-text-link" aria-expanded={formatOpen} aria-controls={`${id}-format`} onClick={()=>setFormatOpen(!formatOpen)}>{sv ? 'Ändra' : 'Change'}</UIButton></div>{formatOpen && <Label unstyled>{sv ? 'Källformat' : 'Source format'}<NativeSelect unstyled id={`${id}-format`} className="input" value={formatOverride ?? 'auto'} onChange={event=>setFormatOverride(event.target.value==='auto'?null:event.target.value as 'html'|'markdown')}><option value="auto">{sv ? 'Upptäck automatiskt' : 'Detect format'}</option><option value="html">HTML</option><option value="markdown">Markdown</option></NativeSelect></Label>}{checkbox(sv ? 'Behåll länkadresser' : 'Keep link addresses',keepUrls,setKeepUrls)}</>}
    {slug === 'text-cleaner' && <div id={`${id}-marked-input`} hidden={!showInvisibles}><h3 className="tool-text-subheading">{sv ? 'Din text med markeringar' : 'Your text with marks'}</h3><MarkedText text={debounced} normalize={false} marks={invisibleMarks(debounced,invisible)} /></div>}
    <div className="tool-transform-retention">{retention}</div>
    </div></Disclosure>
  </div>
  const transformWorkspace = <div className="tool-text-workspace tool-transform-workspace">
    <div className="tool-text-input tool-transform-input"><Label unstyled htmlFor={`${id}-text`}>{slug === 'duplicate-lines' ? (sv ? 'Din lista' : 'Your list') : (sv ? 'Din text' : 'Your text')}</Label><Textarea unstyled id={`${id}-text`} data-transform-input style={area} dir="auto" lang={locale} value={text} onChange={event=>update(event.target.value)} aria-describedby={`${id}-privacy${text.length >= TEXT_LIMIT * .9 ? ` ${id}-limit` : ''}`} spellCheck={false} /></div>
    <section className="tool-result tool-text-result tool-transform-result" data-tool-result aria-busy={!matched}>
      <h2 id={`${id}-result-title`}>{sv ? 'Resultat' : 'Result'}</h2><Textarea unstyled id={`${id}-output`} data-transform-output placeholder={sv ? 'Resultatet visas här.' : 'The result appears here.'} aria-labelledby={`${id}-result-title`} style={{...area,background:'var(--lg-surface-sunken, #f4f6f8)'}} dir="auto" lang={locale} value={output} readOnly />
      <div className="tool-transform-result-footer"><p className={transformSummary ? 'tool-transform-summary' : 'tool-text-sr-only'} role="status">{transformSummary}</p><div className="tool-transform-result-actions"><UIButton variant="unstyled" type="button" className="legibly-button" disabled={!hasOutput} onClick={()=>copy(output)}>{sv ? 'Kopiera' : 'Copy'}</UIButton><UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" disabled={!hasOutput} onClick={()=>download(output)}>{sv ? 'Ladda ned' : 'Download'}</UIButton><UIButton variant="unstyled" type="button" className="tool-text-link" disabled={!hasOutput||output.length>TEXT_LIMIT||output===text} onClick={()=>{setUndo(text);setAppliedValue(output);update(output,false);setStatus('')}}>{sv ? 'Fortsätt med resultatet' : 'Continue with result'}</UIButton></div>
        {undo !== null && text === appliedValue && <div className="tool-text-notice" role="status"><p>{sv ? 'Texten ersattes.' : 'Text replaced.'}</p><UIButton variant="unstyled" type="button" className="tool-text-link" onClick={()=>{const previous=undo;update(previous);setStatus(sv?'Texten är återställd.':'Text restored.')}}>{sv ? 'Ångra' : 'Undo'}</UIButton></div>}
        {output.length>TEXT_LIMIT && <p>{sv ? 'Resultatet är för långt för fältet. Ladda ned det.' : 'The result is too long for this field. Download it.'}</p>}
        {hasInput && duplicateSummary && duplicateSummary.duplicates>0 && <Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Visa borttagna' : 'Show removed'} ({duplicateSummary.duplicates})</DisclosureSummary><ol className="tool-removed-lines">{duplicateSummary.removed.filter(item=>!item.blank).map(item=><li key={item.line} value={item.line}><span data-copy-exclude>{item.text}</span></li>)}</ol></Disclosure>}
        {hasInput && output.trim() && slug === 'duplicate-lines' && workspace && <Link href="/tools/line-sorter" aria-disabled={!matched} tabIndex={matched?0:-1} onClick={event=>{if(!matched){event.preventDefault();return}workspace.sendTo({slug:'line-sorter',text:output,language:locale})}}>{sv ? 'Sortera resultatet' : 'Sort the result'}</Link>}
        {statusMessage}
      </div>
    </section>
    {transformSettings}
  </div>
  return <div className={`tool-editor tool-text-frame${isTransform ? ' is-transform' : ''}`} lang={lang} data-tool-copy>
    {isTransform && <>{toolbar}{languageEditor}<div className="tool-transform-mode-row">{slug === 'case-converter' && <Segments label={sv ? 'Skiftläge' : 'Case'} value={caseMode} onChange={value=>setCaseMode(value as CaseMode)} options={[{value:'lower',label:sv?'gemener':'lowercase'},{value:'upper',label:sv?'VERSALER':'UPPERCASE'},{value:'sentence',label:sv?'Meningsfall':'Sentence case'},{value:'title',label:sv?'Versal På Varje Ord':'Capitalise Each Word'}]} />}{slug === 'line-sorter' && <Segments label={sv ? 'Ordning' : 'Order'} value={descending?'descending':'ascending'} onChange={value=>setDescending(value==='descending')} options={[{value:'ascending',label:sv?'A till Ö':'A to Z'},{value:'descending',label:sv?'Ö till A':'Z to A'}]} />}</div></>}
    {isTransform ? transformWorkspace : <div className="tool-text-workspace">
      {slug === 'compare' ? <div className="tool-text-compare-inputs">{beforeInput}<div className="tool-text-input"><Label unstyled htmlFor={`${id}-other`}>{sv ? 'Efter' : 'After'}</Label><Textarea unstyled id={`${id}-other`} style={area} dir="auto" lang={locale} value={other} onChange={event => updateOther(event.target.value)} spellCheck={false} /></div></div> : beforeInput}
      {(slug === 'word-counter' || slug === 'character-counter') && <section className="tool-result tool-text-result" data-tool-result style={panel} aria-label={sv ? 'Resultat' : 'Result'}><h2>{sv ? 'Resultat' : 'Result'}</h2><div aria-live="polite" aria-atomic="true"><p className="tool-text-big-value"><strong>{number(slug === 'word-counter' ? analysis.words : analysis.characters, 0)}</strong> {slug === 'word-counter' ? (sv ? 'ord' : 'words') : (sv ? 'tecken' : 'characters')}</p>{slug === 'word-counter' ? <>{stats([[sv ? 'Tecken' : 'Characters', analysis.characters], [sv ? 'Meningar' : 'Sentences', analysis.sentences], [sv ? 'Stycken' : 'Paragraphs', analysis.paragraphs], [sv ? 'Lästid' : 'Reading time', durationLabel(readingTime(debounced, 200, locale) * 60, lang)]])}<p className="tool-muted">{analysis.uniqueWords} {sv ? 'unika ord' : 'unique words'} · {analysis.lines} {sv ? 'rader' : 'lines'}</p></> : <p>{number(analysis.charactersWithoutWhitespace, 0)} {sv ? 'utan mellanslag' : 'without spaces'}</p>}</div>{slug === 'word-counter' && analysis.longestSentence.words > 0 && <Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Längsta meningen' : 'Longest sentence'} ({analysis.longestSentence.words} {sv ? 'ord' : 'words'})</DisclosureSummary><p data-copy-exclude style={{ overflowWrap: 'anywhere' }}>{analysis.longestSentence.text}</p></Disclosure>}{slug === 'character-counter' && <><div className="tool-character-guides"><h3>{sv ? 'Riktvärden' : 'Rough guides'}</h3>{[{ label: sv ? 'Sidtitel' : 'Page title', max: 60 }, { label: sv ? 'Metabeskrivning' : 'Meta description', max: 155 }, { label: 'SMS', max: 160 }].map(item => <div key={item.label}><Label unstyled htmlFor={`${id}-guide-${item.max}`}>{item.label}: {sv ? 'cirka' : 'about'} {item.max}</Label><progress id={`${id}-guide-${item.max}`} value={Math.min(analysis.characters, item.max)} max={item.max}>{number(analysis.characters, 0)} / {item.max}</progress></div>)}</div><Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Teknisk info' : 'Technical details'}</DisclosureSummary>{stats([[sv ? 'Kodpunkter' : 'Code points', analysis.codePoints], ['UTF-8 bytes', analysis.utf8Bytes]])}</Disclosure></>}</section>}
      {(slug === 'reading-time' || slug === 'speaking-time') && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2>{Number(pace) >= 40 && Number(pace) <= 1000 && Number.isFinite(Number(pace)) ? <p className="tool-text-big-value" role="status">{durationLabel(readingTime(debounced, Number(pace), locale) * 60, lang)}</p> : <p role="alert">{sv ? 'Välj 40–1000 ord per minut.' : 'Choose 40–1000 words per minute.'}</p>}</section>}
      {slug === 'lix' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2><div aria-live="polite" aria-atomic="true"><p className="tool-text-big-value"><strong>{number(lixResult?.score ?? null)}</strong> LIX</p>{lixBand && <p className="tool-text-interpretation">{lixBand.label[lang]}. <span className="tool-muted">{sv ? 'Exempel:' : 'Example:'} {lixBand.example?.[lang]}.</span></p>}</div><div className="tool-lix-scale" aria-hidden="true">{LIX_BANDS.map(band => <span key={band.min} title={band.range[lang]} />)}{lixResult?.score !== null && lixResult?.score !== undefined && <i style={{ left: `${lixMarker(lixResult.score)}%` }} />}</div><p className="tool-muted">{sv ? 'Legiblys ungefärliga skala' : 'Legibly’s rough scale'}</p>{stats([[sv ? 'Ord' : 'Words', lixResult?.words ?? 0], [sv ? 'Meningar' : 'Sentences', lixResult?.sentences ?? 0], [sv ? 'Långa ord' : 'Long words', lixResult?.longWords ?? 0]])}{debounced && <Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Det här höjer värdet' : 'What raises the score'}</DisclosureSummary><Highlights text={debounced} sv={sv} /><h3>{sv ? 'De tre längsta meningarna' : 'The three longest sentences'}</h3><ol>{[...lixDetails.sentenceList].sort((a,b) => b.words-a.words).slice(0,3).map(sentence => <li key={sentence.index}><span>{sentence.words} {sv ? 'ord' : 'words'}: </span><span data-copy-exclude>{sentence.text}</span></li>)}</ol><h3>{sv ? 'Vanliga långa ord' : 'Common long words'}</h3><ul>{longWordFrequency(lixResult?.longWordList ?? []).map(item => <li key={item.word}><span data-copy-exclude>{item.word}</span>: {item.count}</li>)}</ul></Disclosure>}{workspace && <Link href="/tools/compare" onClick={() => workspace.sendTo({slug:'compare',text,language:'sv'})}>{sv ? 'Jämför med en omskriven version' : 'Compare with a rewritten version'}</Link>}</section>}
      {slug === 'readability' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2><div aria-live="polite" aria-atomic="true">{stats([['Flesch Reading Ease', number(english?.flesch ?? null)], ['Flesch–Kincaid Grade Level', number(grade)]])}{fleschBand && <p className="tool-text-interpretation">{fleschBand.label[lang]}</p>}{grade !== null && <p>{grade >= 1 && grade <= 12 ? (sv ? `Ungefär amerikansk årskurs ${Math.round(grade)}.` : `About U.S. grade ${Math.round(grade)}.`) : grade < 1 ? (sv ? 'Under den vanliga skolårsskalan.' : 'Below the usual school-grade scale.') : (sv ? 'Över den vanliga skolårsskalan.' : 'Above the usual school-grade scale.')} {Math.round(grade) === 8 && (sv ? 'Elever där är vanligen 13–14 år.' : 'Students there are usually aged 13–14.')}</p>}</div></section>}
      {slug === 'text-quality' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Förslag' : 'Suggestions'} ({activeSuggestions.length})</h2>{!languageInfo.styleSupported ? <p>{sv ? 'Stilförslag finns för svenska och engelska.' : 'Style checks are available for Swedish and English.'}</p> : <><p className="tool-text-sr-only" role="status">{activeSuggestions.length} {sv ? 'förslag' : 'suggestions'}</p>{!activeSuggestions.length ? <p>{sv ? 'Inga förslag.' : 'No suggestions.'}</p> : <><Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Visa träffarna i texten' : 'Show matches in the text'}</DisclosureSummary><MarkedText text={debounced} marks={activeSuggestions.map(item => ({start:item.index,end:item.index+item.excerpt.length,label:qualityLabel(item.kind,sv)}))} /></Disclosure>{suggestionGroups.map(group => <section key={group.kind}><h3 className="tool-text-subheading">{qualityLabel(group.kind,sv)} ({group.items.length})</h3><ul style={{ ...stack, listStyle: 'none', padding: 0 }}>{group.items.map(item => <li key={item.id} style={{ borderTop: '1px solid #ddd', paddingTop: 12 }}><p>{qualityMessage(item,lang)}</p><blockquote data-copy-exclude>{item.excerpt}</blockquote><UIButton variant="unstyled" className="legibly-button legibly-button-secondary" type="button" onClick={() => { setDismissed(current => [...current, item.id]); setStatus(sv ? 'Förslaget har dolts.' : 'Suggestion hidden.') }}>{sv ? 'Dölj' : 'Hide'}</UIButton></li>)}</ul></section>)}</>}{dismissed.length > 0 && <UIButton variant="unstyled" type="button" className="legibly-button legibly-button-secondary" onClick={() => setDismissed([])}>{sv ? 'Visa dolda förslag' : 'Show hidden suggestions'}</UIButton>}</>}</section>}
      {slug === 'frequency' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2><p className="tool-text-sr-only" role="status">{frequency.length} {sv ? 'ord och fraser' : 'words and phrases'}</p>{frequency.length ? <div style={{ overflowX: 'auto' }}><Table unstyled className="tool-frequency-table"><TableCaption unstyled>{sv ? 'Frekvens i din text' : 'Frequency in your text'}</TableCaption><TableHeader unstyled><TableRow unstyled><TableHead unstyled scope="col">{sv ? 'Ord eller fras' : 'Word or phrase'}</TableHead><TableHead unstyled scope="col">{sv ? 'Antal' : 'Count'}</TableHead><TableHead unstyled scope="col">{sv ? 'Andel' : 'Share'}</TableHead></TableRow></TableHeader><TableBody unstyled>{frequency.map(item => <TableRow unstyled key={item.phrase}><TableHead unstyled data-copy-exclude scope="row" style={{ textAlign: 'left', overflowWrap: 'anywhere' }}>{item.phrase}</TableHead><TableCell unstyled>{item.count}</TableCell><TableCell unstyled>{number(item.share * 100)}%<span className="tool-frequency-bar" aria-hidden="true"><i style={{width:`${item.share*100}%`}} /></span></TableCell></TableRow>)}</TableBody></Table></div> : <p>{sv ? 'Inga ord eller fraser att visa.' : 'No words or phrases to show.'}</p>}</section>}
      {slug === 'compare' && <section className="tool-result tool-text-result" data-tool-result style={panel}><h2>{sv ? 'Resultat' : 'Result'}</h2>{languageInfo.readability && <p className="tool-score-change" role="status">{compareKind === 'lix' ? 'LIX' : 'Flesch'} {number(beforeScore)} {readabilityBand(beforeScore,compareKind)?.label[lang]} <span aria-label={sv ? 'blev' : 'changed to'}>→</span> {number(afterScore)} {readabilityBand(afterScore,compareKind)?.label[lang]}</p>}{comparison.error ? <p role="alert">{comparison.error}</p> : <div data-copy-exclude style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{comparison.parts.map((part, index) => part.type === 'added' ? <ins key={index} style={{ background: '#d9f7df', color: '#124c25', textDecoration: 'none' }}><span aria-label={sv ? 'Tillägg' : 'Added'}>＋</span>{part.text}</ins> : part.type === 'removed' ? <del key={index} style={{ background: '#ffe2e2', color: '#7e1616' }}><span aria-label={sv ? 'Borttaget' : 'Removed'}>−</span>{part.text}</del> : <span key={index}>{part.text}</span>)}</div>}{otherAnalysis && <p className="tool-muted">{analysis.words} {sv ? 'ord före' : 'words before'} · {otherAnalysis.words} {sv ? 'ord efter' : 'words after'}</p>}</section>}
    </div>}
    {!isTransform && toolbar}
    {wrongLanguage && workspace && <div className="tool-text-notice"><p>{slug === 'lix' ? (sv ? 'Texten verkar vara på engelska.' : 'The text seems to be in English.') : (sv ? 'Texten verkar vara på svenska.' : 'The text seems to be in Swedish.')}</p><Link href={`/tools/${slug === 'lix' ? 'readability' : 'lix'}`} onClick={() => workspace.sendTo({ slug: slug === 'lix' ? 'readability' : 'lix', text, language: slug === 'lix' ? 'en' : 'sv' })}>{slug === 'lix' ? (sv ? 'Prova Engelsk läsbarhet' : 'Try English readability') : (sv ? 'Prova LIX-räknaren' : 'Try the LIX calculator')}</Link></div>}
    {!isTransform && languageChoice}
    {!isTransform && languageEditor}
    {!isTransform && retention}
    {(slug === 'reading-time' || slug === 'speaking-time') && <div className="tool-text-settings"><Segments label={sv ? 'Tempo' : 'Pace'} value={pace} onChange={setPace} options={(slug === 'reading-time' ? [{value:'150',label:sv?'Långsam 150':'Slow 150'},{value:'200',label:sv?'Normal 200':'Normal 200'},{value:'250',label:sv?'Snabb 250':'Fast 250'}] : [{value:'120',label:sv?'Lugnt 120':'Calm 120'},{value:'140',label:sv?'Normalt 140':'Normal 140'},{value:'160',label:sv?'Snabbt 160':'Fast 160'}])} /><Label unstyled>{sv ? 'Eget tempo, ord per minut' : 'Custom pace, words per minute'}<Input unstyled className="input" type="number" min="40" max="1000" step="1" value={pace} onChange={event => setPace(event.target.value)} /></Label></div>}
    {slug === 'frequency' && <div className="tool-text-settings"><Segments label={sv ? 'Ord per fras' : 'Words per phrase'} value={String(phraseSize)} onChange={value => setPhraseSize(Number(value))} options={[{value:'1',label:sv?'Enstaka ord':'Single words'},{value:'2',label:sv?'2 ord':'2 words'},{value:'3',label:sv?'3 ord':'3 words'}]} />{checkbox(sv ? 'Uteslut vanliga ord' : 'Exclude common words', useStops && getDefaultStopwords(locale).length > 0, setUseStops, getDefaultStopwords(locale).length === 0)}<Disclosure unstyled><DisclosureSummary unstyled>{sv ? 'Fler inställningar' : 'More settings'}</DisclosureSummary><div className="tool-text-settings"><Label unstyled>{sv ? 'Längre fraser' : 'Longer phrases'}<NativeSelect unstyled className="input" value={phraseSize > 3 ? String(phraseSize) : ''} onChange={event => { if(event.target.value) setPhraseSize(Number(event.target.value)) }}><option value="">{sv ? 'Välj längd' : 'Choose length'}</option><option value="4">{sv ? '4 ord' : '4 words'}</option><option value="5">{sv ? '5 ord' : '5 words'}</option></NativeSelect></Label><Label unstyled>{sv ? 'Egna ord att utesluta, ett per rad' : 'More words to exclude, one per line'}<Textarea unstyled style={{ ...area, minHeight: 80 }} value={customStops} onChange={event => { if (event.target.value.length <= 5000) setCustomStops(event.target.value); else setStatus(sv ? 'Max 5000 tecken i ordlistan.' : 'Limit: 5000 characters in this list.') }} /></Label></div></Disclosure></div>}
    {slug === 'compare' && <Segments label={sv ? 'Jämför på' : 'Compare by'} value={diffMode} onChange={value => setDiffMode(value as 'word' | 'line')} options={[{value:'word',label:sv?'Ord':'Words'},{value:'line',label:sv?'Rader':'Lines'}]} />}
    <Disclosure unstyled className="tool-text-method"><DisclosureSummary unstyled>{sv ? 'Så räknar vi' : 'How we count'}</DisclosureSummary><ul>{method.map(point => <li key={point}>{point}</li>)}<li>{sv ? 'Teknisk detalj: gränsen räknas i UTF-16-kodenheter. Vissa synliga tecken tar mer än en enhet.' : 'Technical detail: the limit counts UTF-16 code units. Some visible characters use more than one unit.'}{languageInfo.fallback && (sv ? ' Webbläsaren använder ett annat språk när fullt stöd saknas.' : ' Your browser falls back to another language when full support is unavailable.')}</li></ul><p>{sv ? 'Resultatet är en mätning, inte ett intyg om att texten är begriplig eller följer lagen.' : 'The result is a measurement, not proof that the text is clear or meets the law.'}</p>{slug === 'lix' && <a href="https://www.lix.se/">LIX</a>}{slug === 'readability' && <><a href="https://support.microsoft.com/en-us/office/get-your-document-s-readability-and-level-statistics-85b4969e-e80a-4777-8dd3-f7fc3c8b3fd2">Flesch / Flesch–Kincaid</a><a href="https://ogg.osu.edu/media/documents/health_lit/HO_Flesch_Reading_Ease_Scale.html">{sv ? 'Tolkning av Reading Ease' : 'Reading Ease scale'}</a><a href="https://www.orangeusd.org/enrollment/age-chart">{sv ? 'Amerikanska skolår och åldrar' : 'U.S. school years and ages'}</a></>}{slug === 'character-counter' && <a href="https://www.twilio.com/docs/glossary/what-sms-character-limit">{sv ? 'SMS-längd och tecken' : 'SMS length and characters'}</a>}</Disclosure>

    {!isTransform && statusMessage}
  </div>
}

function methodPoints(slug: string, sv: boolean): string[] {
  const commonWords = sv ? 'Ord och meningar delas upp efter textens språk. Vi använder webbläsarens Intl.Segmenter för detta.' : 'Words and sentences follow the text language. We use the browser’s Intl.Segmenter for this.'
  switch (slug) {
    case 'word-counter': return [commonWords, sv ? 'Tal räknas som ord. En emoji räknas inte som ett ord. Bindestreck kan dela ett ord.' : 'Numbers count as words. Emoji do not. A hyphen can split a word.', sv ? 'Unika ord jämförs utan hänsyn till stora och små bokstäver. Tomma rader skiljer stycken åt.' : 'Unique words ignore case. Blank lines separate paragraphs.']
    case 'character-counter': return [sv ? 'Vi räknar synliga tecken, även emoji. Utan mellanslag tar också bort tabbar och radbrytningar från antalet.' : 'We count visible characters, including emoji. Without spaces also leaves out tabs and line breaks.', sv ? 'Söktitlar och beskrivningar begränsas av hur texten visas, inte ett fast antal tecken. SMS-riktvärdet 160 gäller GSM-7. Emoji kan ge en lägre gräns. Ett synligt tecken kallas grafem. Kodpunkter och UTF-8-byte beskriver hur texten lagras.' : 'Search titles and descriptions depend on display space, not a fixed character count. The SMS guide of 160 applies to GSM-7. Emoji can lower that limit. A visible character is called a grapheme. Code points and UTF-8 bytes describe how text is stored.']
    case 'reading-time': case 'speaking-time': return [sv ? 'Tiden är antal ord delat med valt antal ord per minut. Pauser och bilder ingår inte.' : 'Time is the word count divided by your chosen words per minute. Pauses and images are not included.', commonWords]
    case 'lix': return [sv ? 'LIX gäller svensk text: ord ÷ meningar + 100 × långa ord ÷ ord.' : 'LIX is for Swedish text: words ÷ sentences + 100 × long words ÷ words.', sv ? 'Långa ord har fler än sex bokstäver och markeras med gult. Meningar över 30 ord stryks under.' : 'Long words have more than six letters and appear in yellow. Sentences over 30 words are underlined.', sv ? 'Understrykningen ingår inte i formeln. Skalan är Legiblys grova vägledning och texttyperna är exempel. Tom text får inget värde.' : 'The underline is not part of the formula. Legibly’s scale is a rough guide and the text types are examples. Empty text has no score.', commonWords]
    case 'readability': return [sv ? 'Formlerna gäller engelska. Stavelser uppskattas från stavningen; namn, tal och förkortningar kan ge fel.' : 'These formulas are for English. Syllables are estimated from spelling; names, numbers and acronyms can affect the count.', 'Reading Ease = 206.835 − 1.015 × words/sentences − 84.6 × syllables/words. Grade = 0.39 × words/sentences + 11.8 × syllables/words − 15.59.', sv ? 'Skolnivån är en amerikansk skala, inte läsarens ålder. Värden kan hamna utanför 0–100 och vanliga skolår.' : 'Grade level uses a U.S. school scale, not the reader’s age. Results can fall outside 0–100 or school years.', commonWords]
    case 'text-quality': return [sv ? 'Vi letar efter upprepningar, långa meningar, mellanslag och vissa stilval i svenska och engelska.' : 'We look for repetition, long sentences, spaces and selected style choices in Swedish and English.', sv ? 'Förslagen är inte en fullständig språkgranskning. Upprepningar och passiv form kan vara avsiktliga. Högst 60 förslag visas.' : 'This is not a full language review. Repetition and passive voice may be intended. Up to 60 suggestions are shown.', commonWords]
    case 'frequency': return [sv ? 'Ord jämförs utan hänsyn till stora och små bokstäver. Andelen gäller de ord eller fraser som blir kvar.' : 'Word comparisons ignore case. The share is based on the words or phrases left after filtering.', sv ? 'Fraser med uteslutna ord tas bort. Vi skapar inte nya fraser genom att foga ihop ord över luckor.' : 'Phrases with excluded words are left out. We do not join words across gaps to create new phrases.', commonWords]
    case 'compare': return [sv ? 'Grönt med plus visar tillägg. Rött med minus visar borttagningar. Båda texterna använder samma språk.' : 'Green with plus shows additions. Red with minus shows removals. Both texts use the same language.', sv ? 'Lägre LIX eller högre Flesch visar inte i sig att en ändring gör texten bättre.' : 'Lower LIX or higher Flesch does not by itself show that an edit makes the text better.', sv ? 'Jämförelsen är lokal, inte en plagiatkontroll. Stora skillnader begränsas till 1000 ändrade token och 500000 tabellceller.' : 'This is local text comparison, not a plagiarism check. Large differences are bounded to 1000 changed tokens and 500000 table cells.']
    case 'case-converter': return [sv ? 'Meningsfall börjar meningar med stor bokstav. Det sista läget börjar varje ord med stor bokstav.' : 'Sentence case starts sentences with a capital. The last mode starts each word with a capital.', sv ? 'Förkortningar som EU och SMS kan behållas. Text i versaler görs om utan att varje ord blir en förkortning.' : 'Acronyms such as EU and SMS can be kept. Text in capitals is changed without treating every word as an acronym.', sv ? 'Språket väljs från texten eller ett tidigare språkval. Det kan påverka stora och små bokstäver.' : 'The language comes from the text or an earlier choice. It can affect letter case.']
    case 'text-cleaner': return [sv ? 'Du väljer vilka mellanslag, radbrytningar och osynliga tecken som ska ändras. Inmatningen ändras först när du fortsätter med resultatet.' : 'You choose which spaces, line breaks and invisible characters to change. Your input changes only when you continue with the result.', sv ? 'Osynliga tecken avser U+200B och U+FEFF. ZWJ, som kan ingå i emoji, behålls.' : 'Invisible characters here means U+200B and U+FEFF. ZWJ, which can form part of emoji, is kept.', sv ? 'Högst 200 osynliga tecken markeras i en kopia. Dubbla mellanslag räknas i grupper och radkanter räknas för sig.' : 'Up to 200 invisible characters are marked in a copy. Repeated spaces are counted in groups, separately from line edges.']
    case 'duplicate-lines': return [sv ? 'Den första raden behålls med sitt innehåll och sin plats. Valen styr vilka rader som räknas som lika.' : 'The first copy keeps its content and position. Settings control which lines are treated as equal.', sv ? 'Tomma rader räknas för sig och bevaras eller tas bort enligt ditt val.' : 'Blank lines are counted separately and kept or removed as you choose.', sv ? 'Jämförelser använder Unicode NFC. Textens språk kan påverka jämförelser utan hänsyn till stora och små bokstäver.' : 'Comparisons use Unicode NFC. Text language can affect comparisons that ignore case.']
    case 'line-sorter': return [sv ? 'Å, ä och ö sorteras efter z på svenska. Rad 2 kommer före rad 10.' : 'Swedish sorts å, ä and ö after z. Line 2 comes before line 10.', sv ? 'Språket styr bokstavsordningen. Du väljer om tomma rader och dubbletter ska tas bort.' : 'The language sets letter order. You choose whether blank lines and duplicates are removed.']
    case 'plain-text': return [sv ? 'Koden körs inte. Skript, stilar och inbäddat innehåll tas bort. Inga bilder eller länkar hämtas.' : 'The code does not run. Scripts, styles and embedded content are removed. No images or links are fetched.', sv ? 'Vanliga HTML-koder och Markdown-markeringar stöds. Listor blir rader med bindestreck. Du kan välja att behålla länkadresser som text.' : 'Common HTML and Markdown forms are supported. Lists become lines with hyphens. You can keep link addresses as text.']
    default: return []
  }
}

function Segments({ label, value, options, onChange }: { label: string; value: string; options: {value: string; label: string}[]; onChange: (value: string) => void }) {
  return <fieldset className="tool-segments"><legend>{label}</legend><div>{options.map(option => <UIButton variant="unstyled" key={option.value} type="button" className="legibly-button legibly-button-secondary" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</UIButton>)}</div></fieldset>
}
function qualityLabel(kind: string, sv: boolean) {
 const labels: Record<string, [string,string]> = {'duplicate-word':['Dubbla ord','Duplicate words'],'long-sentence':['Långa meningar','Long sentences'],'long-paragraph':['Långa stycken','Long paragraphs'],spacing:['Mellanslag','Spaces'],'punctuation-spacing':['Skiljetecken','Punctuation'],'possible-passive':['Möjlig passiv form','Possible passive voice'],style:['Stil','Style'],'repeated-phrase':['Upprepade fraser','Repeated phrases'],'repeated-word':['Upprepade ord','Repeated words']}
 return labels[kind]?.[sv ? 0 : 1] ?? kind
}
type TextMark = {start: number; end: number; label: string; display?: string}
function MarkedText({ text, marks, normalize = true }: {text: string; marks: TextMark[]; normalize?: boolean}) {
 const source = normalize ? text.normalize('NFC') : text
 const ranges: TextMark[] = []
 for(const mark of [...marks].sort((a,b) => a.start-b.start || b.end-a.end)) {
  const start=Math.max(0,mark.start), end=Math.min(source.length,mark.end), previous=ranges.at(-1)
  if(end<=start)continue
  if(previous && start<previous.end)previous.end=Math.max(previous.end,end)
  else ranges.push({...mark,start,end})
 }
 let cursor=0
 return <div data-copy-exclude className="tool-text-marked">{ranges.map((range,index) => {const plain=source.slice(cursor,range.start);cursor=range.end;return <span key={index}>{plain}<mark title={range.label}>{range.display ?? (source.slice(range.start,range.end).trim() ? source.slice(range.start,range.end) : '·'.repeat(Math.max(1,range.end-range.start)))}</mark></span>})}{source.slice(cursor)}</div>
}
function invisibleMarks(text: string, invisible: ReturnType<typeof inspectInvisibles>): TextMark[] {
 const offsets: number[] = []; let offset=0
 for(const character of text) {offsets.push(offset);offset+=character.length}
 return invisible.map(item => ({start:offsets[item.index],end:offsets[item.index]+item.character.length,label:item.codePoint,display:`[${item.codePoint}]`}))
}
function lixMarker(score: number) {
 const index=Math.max(0,LIX_BANDS.findLastIndex(band => score>=band.min)), band=LIX_BANDS[index], next=LIX_BANDS[index+1]?.min ?? 80
 return Math.min(100,Math.max(0,(index+Math.min(1,Math.max(0,(score-band.min)/(next-band.min))))/LIX_BANDS.length*100))
}

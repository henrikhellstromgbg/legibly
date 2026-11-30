/** Local text engines. No network, storage, browser parsing or authorship inference. */
import { canonicalTextLanguage } from './text-languages.ts'
export type TextLocale = string
export type SupportedStyleLanguage = 'sv' | 'en'
export const TEXT_LIMIT = 50_000
const segmenters = new Map<string, Intl.Segmenter>()
function segmenter(locale: TextLocale, granularity: 'word' | 'sentence' | 'grapheme') {
  const canonical = canonicalTextLanguage(locale)
  const key = `${canonical}:${granularity}`
  let cached = segmenters.get(key)
  if (!cached) {
    if (typeof Intl.Segmenter !== 'function') throw new Error('This browser does not support local Unicode text segmentation.')
    cached = new Intl.Segmenter(canonical, { granularity })
    if (segmenters.size >= 64) segmenters.delete(segmenters.keys().next().value!)
    segmenters.set(key, cached)
  }
  return cached
}
export function checkText(text: string): void {
  if (typeof text !== 'string') throw new TypeError('Text must be a string.')
  if (text.length > TEXT_LIMIT) throw new RangeError(`Use at most ${TEXT_LIMIT.toLocaleString('en-US')} UTF-16 code units.`)
}
export type WordToken = { text: string; index: number; end: number }
export type Sentence = { text: string; index: number; words: number }
export function wordTokens(text: string, locale: TextLocale = 'sv'): WordToken[] {
  checkText(text)
  return [...segmenter(locale, 'word').segment(text.normalize('NFC'))]
    .filter(part => part.isWordLike).map(part => ({ text: part.segment, index: part.index, end: part.index + part.segment.length }))
}
export function sentenceTokens(text: string, locale: TextLocale = 'sv'): Sentence[] {
  checkText(text)
  const normalized = text.normalize('NFC')
  return [...segmenter(locale, 'sentence').segment(normalized)]
    .map(part => ({ text: part.segment.trim(), index: part.index + part.segment.search(/\S|$/u), words: wordTokens(part.segment, locale).length }))
    .filter(part => part.words > 0)
}
export function analyzeText(text: string, locale: TextLocale = 'sv') {
  checkText(text)
  locale = canonicalTextLanguage(locale)
  const tokens = wordTokens(text, locale)
  const sentenceList = sentenceTokens(text, locale)
  const graphemes = [...segmenter(locale, 'grapheme').segment(text)]
  const longestSentence = sentenceList.reduce((longest, sentence) => sentence.words > longest.words ? { text: sentence.text, words: sentence.words } : longest, { text: '', words: 0 })
  return {
    words: tokens.length,
    uniqueWords: new Set(tokens.map(token => token.text.toLocaleLowerCase(locale))).size,
    sentences: sentenceList.length,
    paragraphs: text.trim() ? text.replace(/\r\n?|\u2028/g, '\n').replace(/\u2029/g, '\n\n').trim().split(/\n[\t ]*\n(?:[\t ]*\n)*/u).filter(part => part.trim()).length : 0,
    lines: text.length ? text.split(/\r\n|[\r\n\u2028\u2029]/u).length : 0,
    characters: graphemes.length,
    charactersWithoutWhitespace: graphemes.filter(part => !/^\s+$/u.test(part.segment)).length,
    codePoints: [...text].length,
    utf8Bytes: new TextEncoder().encode(text).length,
    longestSentence, tokens, sentenceList,
  }
}
export function lix(text: string) {
  const tokens = wordTokens(text, 'sv'), sentences = sentenceTokens(text, 'sv').length
  const longWordList = tokens.filter(token => (token.text.match(/\p{L}/gu) ?? []).length > 6).map(token => token.text)
  return { score: tokens.length && sentences ? tokens.length / sentences + 100 * longWordList.length / tokens.length : null,
    words: tokens.length, sentences, longWords: longWordList.length, longWordList }
}
const syllableExceptions: Record<string, number> = {
  a: 1, i: 1, the: 1, one: 1, once: 1, two: 1, are: 1, were: 1, people: 2, every: 2, family: 3,
  business: 2, beautiful: 3, queue: 1, quiet: 2, science: 2, create: 2, created: 3, fire: 1, hour: 1,
  hours: 1, our: 1, you: 1, your: 1, does: 1, eye: 1, eyes: 1, poem: 2, poetry: 3, table: 2,
}
/** Estimated English vowel groups, not a pronunciation dictionary. */
export function estimateSyllables(word: string): number {
  const normalized = word.toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '')
  if (!normalized) return 1 // Numeric/unsupported word-like tokens count as one estimated syllable.
  if (syllableExceptions[normalized]) return syllableExceptions[normalized]
  let count = (normalized.match(/[aeiouy]+/g) ?? []).length
  if (/e$/.test(normalized) && !/[^aeiouy]le$/.test(normalized) && count > 1) count--
  if (/(?:[^td]ed|[^sxz]es)$/.test(normalized) && !/(?:[cs]hes|ges|ces)$/.test(normalized) && count > 1) count--
  return Math.max(1, count)
}
export function readabilityFromCounts(words: number, sentences: number, syllables: number) {
  if (![words, sentences, syllables].every(Number.isFinite) || words < 0 || sentences < 0 || syllables < 0) throw new RangeError('Counts must be finite and non-negative.')
  if (!words || !sentences) return { flesch: null, grade: null }
  return { flesch: 206.835 - 1.015 * words / sentences - 84.6 * syllables / words,
    grade: 0.39 * words / sentences + 11.8 * syllables / words - 15.59 }
}
export function englishReadability(text: string) {
  const tokens = wordTokens(text, 'en'), sentences = sentenceTokens(text, 'en').length
  const syllables = tokens.reduce((sum, token) => sum + estimateSyllables(token.text), 0)
  return { ...readabilityFromCounts(tokens.length, sentences, syllables), syllables, words: tokens.length, sentences }
}
export function readingTime(text: string, wpm = 200, locale: TextLocale = 'sv'): number {
  if (!Number.isFinite(wpm) || wpm < 40 || wpm > 1000) throw new RangeError('Choose a pace between 40 and 1,000 words per minute.')
  return wordTokens(text, locale).length / wpm
}
export type Frequency = { phrase: string; count: number; share: number }
export const DEFAULT_STOPWORDS: Record<SupportedStyleLanguage, string[]> = {
  sv: ['och', 'att', 'i', 'en', 'det', 'som', 'på', 'är', 'av', 'för', 'med', 'till', 'den', 'de', 'ett', 'om', 'har', 'inte', 'vi', 'du'],
  en: ['the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'is', 'it', 'for', 'on', 'with', 'as', 'at', 'by', 'be', 'this', 'that', 'you'],
}
export function getDefaultStopwords(locale: TextLocale): string[] {
  const language = new Intl.Locale(canonicalTextLanguage(locale)).language
  return language === 'sv' || language === 'en' ? [...DEFAULT_STOPWORDS[language]] : []
}
export function phraseFrequency(text: string, options: { locale?: TextLocale; size?: number; stopwords?: string[]; limit?: number } = {}): Frequency[] {
  const { locale: requestedLocale = 'sv', size = 1, stopwords = [], limit = 50 } = options
  const locale = canonicalTextLanguage(requestedLocale)
  if (!Number.isInteger(size) || size < 1 || size > 5) throw new RangeError('Phrase length must be 1 to 5 words.')
  const words = wordTokens(text, locale).map(token => token.text.toLocaleLowerCase(locale))
  const ignored = new Set(stopwords.map(word => word.trim().normalize('NFC').toLocaleLowerCase(locale)).filter(Boolean))
  const counts = new Map<string, number>()
  let total = 0
  for (let i = 0; i + size <= words.length; i++) {
    const phrase = words.slice(i, i + size)
    // Keep original adjacency: removing a stopword never creates a new phrase.
    if (phrase.some(word => ignored.has(word))) continue
    const key = phrase.join(' '); counts.set(key, (counts.get(key) ?? 0) + 1); total++
  }
  return [...counts].map(([phrase, count]) => ({ phrase, count, share: total ? count / total : 0 }))
    .sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase, locale)).slice(0, Math.min(Math.max(limit, 1), 100))
}
/** index is a UTF-16 offset in the NFC-normalised text, as used by wordTokens. */
export type QualitySuggestion = { id: string; kind: string; excerpt: string; index: number; explanation: Record<SupportedStyleLanguage, string> }
export function textQuality(text: string, locale: TextLocale = 'sv'): QualitySuggestion[] {
  checkText(text)
  locale = canonicalTextLanguage(locale)
  const language = new Intl.Locale(locale).language
  if (language !== 'sv' && language !== 'en') throw new RangeError('Language-specific style suggestions are available only for Swedish and English.')
  const normalized = text.normalize('NFC')
  const analysis = { tokens: wordTokens(normalized, locale), sentenceList: sentenceTokens(normalized, locale) }
  const foldedTokens = analysis.tokens.map(token => token.text.toLocaleLowerCase(locale))
  const phraseIndex = (phrase: string) => {
    const words = phrase.split(' ')
    const index = foldedTokens.findIndex((word, start) => word === words[0] && words.every((part, offset) => foldedTokens[start + offset] === part))
    return analysis.tokens[index]?.index ?? 0
  }
  const suggestions: QualitySuggestion[] = []
  const add = (kind: string, excerpt: string, index: number, sv: string, en: string) => {
    if (suggestions.length < 60 && suggestions.filter(item => item.kind === kind).length < 10) suggestions.push({ id: `${kind}:${index}:${excerpt}`, kind, excerpt, index, explanation: { sv, en } })
  }
  for (let i = 1; i < analysis.tokens.length; i++) {
    const previous = analysis.tokens[i - 1], current = analysis.tokens[i]
    if (foldedTokens[i - 1] === foldedTokens[i] && /^\s+$/u.test(normalized.slice(previous.end, current.index))) {
      add('duplicate-word', `${previous.text} ${current.text}`, previous.index, 'Samma ord står två gånger i följd. Kontrollera om upprepningen är avsiktlig.', 'The same word appears twice consecutively. Check whether the repetition is intentional.')
    }
  }
  for (const sentence of analysis.sentenceList.filter(item => item.words > 30)) add('long-sentence', sentence.text, sentence.index,
    `Meningen har ${sentence.words} ord. Överväg att dela den om sambanden blir tydligare; längden ensam gör inte meningen fel.`,
    `This sentence has ${sentence.words} words. Consider splitting it if that clarifies the relationships; length alone is not an error.`)
  let offset = 0
  const paragraphs = normalized.split(/(\u2029|\r?\n[\t ]*\r?\n(?:[\t ]*\r?\n)*|\r[\t ]*\r+|\u2028[\t ]*\u2028)/u)
  for (let i = 0; i < paragraphs.length; i++) {
    const paragraph = paragraphs[i]
    if (i % 2 === 0) {
      const count = wordTokens(paragraph, locale).length
      if (count > 100) add('long-paragraph', paragraph.slice(0, 160), offset, `Stycket har ${count} ord. Överväg en ny styckeindelning när ämnet skiftar.`, `This paragraph has ${count} words. Consider a new paragraph when the topic changes.`)
    }
    offset += paragraph.length
  }
  for (const match of normalized.matchAll(/ {2,}|\t+|[ \t]+(?=\r?\n)/g)) add('spacing', match[0].replace(/\t/g, '⇥').replace(/ /g, '·'), match.index!, 'Flera blanksteg, tabbar eller radslutsblanksteg kan vara oavsiktliga. Kontrollera formateringen.', 'Repeated spaces, tabs or trailing spaces may be unintended. Check the formatting.')
  for (const match of normalized.matchAll(/[,;:!?](?=\p{L})/gu)) add('punctuation-spacing', normalized.slice(Math.max(0, match.index! - 12), match.index! + 20), match.index!, 'Här följer en bokstav direkt efter ett skiljetecken. Kontrollera om ett blanksteg saknas; kod och förkortningar kan vara undantag.', 'A letter immediately follows punctuation. Check whether a space is missing; code and abbreviations may be exceptions.')
  const passive = language === 'en' ? /\b(?:is|are|was|were|be|been|being)\s+(?:[a-z]+ed|given|seen|known|written|made|shown)\b/gi : /\b[a-zåäö]+(?:ades|eras|erades|ats|its)\b/gi
  for (const match of normalized.matchAll(passive)) add('possible-passive', match[0], match.index!, 'Möjlig passiv konstruktion. Kontrollera om aktören behöver bli tydligare. Svensk s-form kan ha andra betydelser; detta är en heuristik.', 'Possible passive construction. Consider making the actor clearer. This is a language-specific heuristic, not a grammatical verdict.')
  const vague = language === 'sv' ? ['i syfte att', 'väldigt', 'saker', 'synergieffekter', 'på ett effektivt sätt'] : ['in order to', 'very', 'things', 'leverage', 'at the end of the day']
  for (const phrase of vague) {
    const expression = new RegExp(`(?<![\\p{L}])${phrase}(?![\\p{L}])`, 'giu')
    for (const match of normalized.matchAll(expression)) add('style', match[0], match.index!, 'Överväg ett mer konkret eller kortare uttryck om betydelsen blir tydligare. Förslaget gäller stil, inte korrekthet eller författarskap.', 'Consider a more concrete or shorter expression if it clarifies meaning. This is a style suggestion, not correctness or authorship detection.')
  }
  for (const item of phraseFrequency(normalized, { locale, size: 2, stopwords: getDefaultStopwords(locale), limit: 10 }).filter(item => item.count >= 3)) {
    add('repeated-phrase', item.phrase, phraseIndex(item.phrase), `Frasen förekommer ${item.count} gånger. Upprepning kan hjälpa läsaren; kontrollera om den fyller en funktion.`, `This phrase occurs ${item.count} times. Repetition can help readers; check whether it serves a purpose.`)
  }
  for (const item of phraseFrequency(normalized, { locale, stopwords: getDefaultStopwords(locale), limit: 10 }).filter(item => item.count >= 4 && item.phrase.length > 3)) {
    add('repeated-word', item.phrase, phraseIndex(item.phrase), `Ordet förekommer ${item.count} gånger. Kontrollera variation och konsekvent terminologi i sitt sammanhang.`, `This word occurs ${item.count} times. Check variation and consistent terminology in context.`)
  }
  return suggestions
}
export type CaseMode = 'lower' | 'upper' | 'sentence' | 'title'
export function convertCase(text: string, mode: CaseMode, locale: TextLocale = 'sv', preserveAcronyms = true): string {
  checkText(text)
  locale = canonicalTextLanguage(locale)
  if (mode === 'lower') return text.toLocaleLowerCase(locale)
  if (mode === 'upper') return text.toLocaleUpperCase(locale)
  const commonAcronyms = new Set(['EU', 'SMS', 'PDF', 'AB', 'VD', 'USA', 'FAQ', 'WCAG', 'EAA'])
  const paragraphs = text.split(/(\n\s*\n|\u2029)/u)
  const mostlyUppercase = (value: string) => {
    const letters = value.match(/\p{L}/gu) ?? []
    return letters.length > 0 && (value.match(/\p{Lu}/gu)?.length ?? 0) > letters.length / 2
  }
  const mixedContextAcronyms = new Set(paragraphs.filter(part => !mostlyUppercase(part)).flatMap(part => part.match(/\b[A-Z]{2,10}\b/g) ?? []))
  const normalized = paragraphs.map(paragraph => {
    const upper = mostlyUppercase(paragraph)
    return paragraph.replace(/\p{L}[\p{L}\p{M}\p{N}'’]*/gu, word => preserveAcronyms && /^[\p{Lu}\p{N}]{2,10}$/u.test(word) && (!upper || commonAcronyms.has(word) || mixedContextAcronyms.has(word)) ? word : word.toLocaleLowerCase(locale))
  }).join('')
  if (mode === 'sentence') return normalized.replace(/(^[\t ]*|[.!?]\s+|(?:\r\n|[\r\n\u2028\u2029])[\t ]*)(\p{L})/gu, (_, prefix: string, letter: string) => prefix + letter.toLocaleUpperCase(locale))
  return normalized.replace(/(^|\s|[-–—])(\p{L})/gu, (_, prefix: string, letter: string) => prefix + letter.toLocaleUpperCase(locale))
}
export type CleanOptions = { replaceNbsp?: boolean; removeZeroWidth?: boolean; collapseSpaces?: boolean; trimLineEdges?: boolean; maxBlankLines?: number; joinWrappedLines?: boolean }
export function cleanText(text: string, options: CleanOptions = {}): string {
  checkText(text)
  let result = text.replace(/\r\n?|\u2028/g, '\n').replace(/\u2029/g, '\n\n')
  if (options.replaceNbsp) result = result.replace(/[\u00a0\u202f]/g, ' ')
  if (options.removeZeroWidth) result = result.replace(/[\u200b\ufeff]/g, '')
  if (options.collapseSpaces) result = result.replace(/[ \t]+/g, ' ')
  if (options.trimLineEdges) result = result.split('\n').map(line => line.trim()).join('\n')
  if (options.joinWrappedLines) result = result.split(/\n{2,}/).map(paragraph => paragraph.replace(/\n/g, ' ')).join('\n\n')
  if (options.maxBlankLines !== undefined) {
    if (!Number.isInteger(options.maxBlankLines) || options.maxBlankLines < 0 || options.maxBlankLines > 10) throw new RangeError('Choose zero to ten blank lines.')
    const max = options.maxBlankLines
    result = result.replace(/\n{2,}/g, value => '\n'.repeat(Math.min(value.length, max + 1)))
  }
  return result
}
export function inspectInvisibles(text: string) {
  checkText(text)
  const names: Record<string, string> = { '\u00a0': 'Non-breaking space', '\u202f': 'Narrow non-breaking space', '\u200b': 'Zero-width space', '\u200c': 'Zero-width non-joiner', '\u200d': 'Zero-width joiner', '\ufeff': 'Byte order mark / zero-width no-break space', '\u200e': 'Left-to-right mark', '\u200f': 'Right-to-left mark', '\u202a': 'Left-to-right embedding', '\u202b': 'Right-to-left embedding', '\u202c': 'Pop directional formatting', '\u202d': 'Left-to-right override', '\u202e': 'Right-to-left override', '\u2066': 'Left-to-right isolate', '\u2067': 'Right-to-left isolate', '\u2068': 'First strong isolate', '\u2069': 'Pop directional isolate' }
  return [...text].flatMap((character, index) => names[character] ? [{ index, character, name: names[character], codePoint: `U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}` }] : []).slice(0, 200)
}
export function removeDuplicateLines(text: string, options: { caseSensitive?: boolean; trim?: boolean; keepEmptyLines?: boolean; locale?: TextLocale } = {}) {
  checkText(text)
  const locale = canonicalTextLanguage(options.locale ?? 'sv')
  const seen = new Set<string>()
  return text.replace(/\r\n?/g, '\n').split('\n').filter(line => {
    if (!line.trim()) return options.keepEmptyLines !== false
    let key = (options.trim ? line.trim() : line).normalize('NFC')
    if (options.caseSensitive === false) key = key.toLocaleLowerCase(locale)
    if (seen.has(key)) return false
    seen.add(key); return true
  }).join('\n')
}
export function sortLines(text: string, options: { locale?: TextLocale; descending?: boolean; caseSensitive?: boolean; empty?: 'keep' | 'first' | 'last' | 'remove' } = {}) {
  checkText(text)
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blanks = lines.filter(line => !line.trim())
  const sorted = lines.filter(line => line.trim()).sort(new Intl.Collator(canonicalTextLanguage(options.locale ?? 'sv'), { sensitivity: options.caseSensitive ? 'variant' : 'base', numeric: true }).compare)
  if (options.descending) sorted.reverse()
  if (options.empty === 'remove') return sorted.join('\n')
  if (options.empty === 'first') return [...blanks, ...sorted].join('\n')
  if (options.empty === 'last') return [...sorted, ...blanks].join('\n')
  let index = 0
  return lines.map(line => line.trim() ? sorted[index++] : line).join('\n')
}
const entities: Record<string, string> = { AMP: '&', LT: '<', GT: '>', QUOT: '"', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®', laquo: '«', raquo: '»', aring: 'å', Aring: 'Å', auml: 'ä', Auml: 'Ä', ouml: 'ö', Ouml: 'Ö' }
function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]+);/gi, (all, entity: string) => {
    if (!entity.startsWith('#')) return entities[entity] ?? all
    const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10)
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '�'
  })
}
/** Extracts text, never creates DOM nodes or executes/fetches pasted content. */
export function extractPlainText(text: string, format: 'html' | 'markdown' = 'html', options: { keepLinkAddresses?: boolean } = {}): string {
  checkText(text)
  let input = text.replace(/<!--[^]*?(?:-->|$)/g, '').replace(/<(script|style|template|noscript|iframe|object)\b[^>]*>[^]*?(?:<\/\1\s*>|$)/gi, '')
  let result = ''
  const linkAddresses: string[] = []
  for (let i = 0; i < input.length;) {
    if (input[i] !== '<' || !/^<\/?[a-z][\w:-]*(?:\s|\/?>)/i.test(input.slice(i))) { result += input[i++]; continue }
    let quote = '', end = i + 1
    for (; end < input.length; end++) {
      const character = input[end]
      if (quote) { if (character === quote) quote = '' }
      else if (character === '"' || character === "'") quote = character
      else if (character === '>') break
    }
    if (end >= input.length) { i = input.length; continue }
    const tag = input.slice(i, end + 1)
    const name = tag.match(/^<\/?([\w:-]+)/)![1].toLowerCase()
    if (name === 'a' && options.keepLinkAddresses) {
      if (/^<\//u.test(tag)) { const address = linkAddresses.pop(); if (address) result += ` (${address})` }
      else { const href = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/iu); linkAddresses.push(href?.[1] ?? href?.[2] ?? href?.[3] ?? '') }
    }
    else if (name === 'li') result += /^<\//u.test(tag) ? '\n' : `${result.endsWith('\n') ? '' : '\n'}- `
    else if (name === 'img') result += tag.match(/\balt\s*=\s*(["'])(.*?)\1/i)?.[2] ?? ''
    else if (/^(?:p|div|section|article|header|footer|h[1-6]|blockquote|pre|table|ul|ol)$/.test(name)) result += '\n\n'
    else if (/^(?:br|hr|li|tr)$/.test(name)) result += '\n'
    else if (/^(?:td|th)$/.test(name)) result += '\t'
    i = end + 1
  }
  result = decodeEntities(result)
  if (format === 'markdown') {
    result = result.replace(/^\s*(```|~~~)[^\n]*\n?/gm, '').replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\(([^)]*)\)/g, (_, label: string, address: string) => options.keepLinkAddresses && address.trim() ? `${label} (${address.trim()})` : label)
      .replace(/^\s{0,3}(?:[-+*]|\d+[.)])\s+/gm, '- ').replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/^\s*>\s?/gm, '').replace(/^\s*[-*_]{3,}\s*$/gm, '')
      .replace(/(`+)([^`]+)\1/g, '$2').replace(/(\*\*|__|~~)([^]*?)\1/g, '$2').replace(/(^|\W)([*_])([^\n]*?)\2(?=\W|$)/g, '$1$3')
  }
  input = result // No rendering: even decoded angle brackets stay plain text.
  return input.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

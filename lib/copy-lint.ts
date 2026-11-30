import { analyzeText, englishReadability, lix } from './text.ts'
export type CopySnapshot = { path: string; locale: 'sv' | 'en'; state: string; visible: string[]; help: string[] }
const jargon = /UTF-16|kodenhet|code units?|BCP\s?47|Intl\.Segmenter|\bNFC\b|grafem|grapheme|kodpunkt|code points?|\btokens?\b|heuristik|heuristic|\bDOM\b|iframe|euklidisk|euclidean|perceptuell|perceptual|luminans|luminance|modellbaserad|model-based|\bsegments?\b/iu
export function lintCopy(snapshot: CopySnapshot) {
  const { locale } = snapshot
  const prose = snapshot.visible.filter(text => analyzeText(text, locale).words >= 6)
  const combined = prose.join('\n\n')
  const words = analyzeText(combined, locale).words
  const l = lix(combined).score, en = englishReadability(combined)
  const helpWords = snapshot.help.reduce((sum, text) => sum + analyzeText(text, locale).words, 0)
  const violations: string[] = []
  if (locale === 'sv' && l !== null && l > 38) violations.push('LIX >38')
  if (locale === 'en' && en.flesch !== null && en.flesch < 60) violations.push('Flesch <60')
  if (locale === 'en' && en.grade !== null && en.grade > 8) violations.push('Grade >8')
  if (helpWords > 40) violations.push('Help >40 words')
  const longSentences = prose.filter(text => analyzeText(text, locale).sentenceList.some(sentence => sentence.words > 20))
  if (longSentences.length) violations.push('Sentence >20 words')
  const jargonText = snapshot.visible.filter(text => jargon.test(text))
  if (jargonText.length) violations.push('Visible jargon')
  const dashes = prose.filter(text => /[–—]/u.test(text.replace(/Flesch–Kincaid/gu, '').replace(/(?<=\d)[–—](?=\d)/gu, '')))
  if (dashes.length) violations.push('Prose dash')
  return { ...snapshot, words, lix: l, flesch: en.flesch, grade: en.grade, helpWords, violations, examples: [...longSentences, ...jargonText, ...dashes] }
}

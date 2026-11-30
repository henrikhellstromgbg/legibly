import { canonicalTextLanguage } from './text-languages.ts'
export type DetectedTextLanguage = 'sv' | 'en'
const swedishWords = new Set(['och', 'att', 'det', 'som', 'för', 'är', 'inte', 'med', 'den', 'ett', 'till', 'har', 'du', 'vi'])
const englishWords = new Set(['the', 'and', 'of', 'to', 'is', 'that', 'with', 'this', 'are', 'not', 'you', 'we', 'have', 'for'])
/** A small editing aid, not language identification for arbitrary languages. Unknown/tied text stays unknown. */
export function detectTextToolLanguage(text: string): DetectedTextLanguage | null {
  const words = text.normalize('NFC').toLocaleLowerCase('sv').match(/\p{L}+/gu) ?? []
  if (words.length < 3) return null
  const swedish = words.filter(word => swedishWords.has(word)).length
  const english = words.filter(word => englishWords.has(word)).length
  const swedishLetters = /[åäö]/iu.test(text)
  if (swedishLetters && swedish >= english && swedish >= 1) return 'sv'
  if (swedish >= 2 && swedish > english + 1) return 'sv'
  if (english >= 2 && english > swedish + 1) return 'en'
  return null
}
export function textToolLanguage(slug: string, text: string, fallback: DetectedTextLanguage, override?: string | null): string {
  if (slug === 'lix') return 'sv'
  if (slug === 'readability') return 'en'
  return override ? canonicalTextLanguage(override) : detectTextToolLanguage(text) ?? fallback
}

/** Language identifiers for local Unicode operations, independent of UI translations. */
export type TextLanguageInfo = {
  requested: string
  canonical: string
  language: string
  direction: 'ltr' | 'rtl'
  segmentation: { supported: boolean; locale: string }
  collation: { supported: boolean; locale: string }
  fallback: boolean
  readability: 'lix' | 'english' | null
  styleSupported: boolean
}
export type TextLanguageOption = { tag: string; label: string; nativeLabel?: string }
const canonicalCache = new Map<string, string>()

/** Intl accepts Unicode BCP47 locale identifiers with a language subtag. */
export function canonicalTextLanguage(tag: string): string {
  if (typeof tag !== 'string' || !tag.trim() || tag.length > 256) throw new RangeError('Enter a valid language tag, such as ar, hi or zh-Hant.')
  const requested = tag.trim()
  const cached = canonicalCache.get(requested)
  if (cached) return cached
  let canonical: string
  try { canonical = Intl.getCanonicalLocales(requested)[0] } catch { throw new RangeError('Enter a valid language tag, such as ar, hi or zh-Hant.') }
  if (!canonical) throw new RangeError('Enter a valid language tag, such as ar, hi or zh-Hant.')
  if (canonicalCache.size >= 64) canonicalCache.delete(canonicalCache.keys().next().value!)
  canonicalCache.set(requested, canonical)
  return canonical
}

export function textLanguageInfo(tag: string): TextLanguageInfo {
  const canonical = canonicalTextLanguage(tag)
  if (typeof Intl.Segmenter !== 'function') throw new Error('This browser does not support local Unicode text segmentation.')
  const locale = new Intl.Locale(canonical)
  const segmentation = {
    supported: Intl.Segmenter.supportedLocalesOf([canonical]).length > 0,
    locale: new Intl.Segmenter(canonical, { granularity: 'word' }).resolvedOptions().locale,
  }
  const collation = {
    supported: Intl.Collator.supportedLocalesOf([canonical]).length > 0,
    locale: new Intl.Collator(canonical).resolvedOptions().locale,
  }
  // Newer Intl.Locale implementations expose explicit script direction. The
  // fallback uses a script derived by ICU, rather than guessing from UI locale.
  const withDirection = locale as Intl.Locale & { getTextInfo?: () => { direction: 'ltr' | 'rtl' }; textInfo?: { direction: 'ltr' | 'rtl' } }
  const script = locale.maximize().script
  const direction = withDirection.getTextInfo?.().direction ?? withDirection.textInfo?.direction ??
    (['Arab', 'Hebr', 'Thaa', 'Nkoo', 'Adlm', 'Rohg', 'Syrc', 'Samr', 'Mand'].includes(script || '') ? 'rtl' : 'ltr')
  return {
    requested: tag.trim(), canonical, language: locale.language, direction, segmentation, collation,
    fallback: !segmentation.supported || !collation.supported,
    readability: locale.language === 'sv' ? 'lix' : locale.language === 'en' ? 'english' : null,
    styleSupported: locale.language === 'sv' || locale.language === 'en',
  }
}

// Intl.DisplayNames has no enumeration API. Discover its named two-letter
// identifiers, supplement useful three-letter identifiers, and always permit a
// separately entered valid tag. This is a search aid, not an exhaustive claim.
const additionalTags = ['ast', 'bal', 'bho', 'brx', 'ceb', 'chr', 'ckb', 'doi', 'dsb', 'fil', 'gsw', 'haw', 'hmn', 'hsb', 'kok', 'mai', 'mni', 'nqo', 'pcm', 'sat', 'sco', 'syr', 'tlh', 'yue']
export function textLanguageOptions(displayLocale = 'en', query = ''): TextLanguageOption[] {
  const display = canonicalTextLanguage(displayLocale)
  const names = new Intl.DisplayNames([display], { type: 'language', fallback: 'code' })
  const candidates = [...additionalTags]
  for (let first = 97; first <= 122; first++) for (let second = 97; second <= 122; second++) candidates.push(String.fromCharCode(first, second))
  const options = new Map<string, TextLanguageOption>()
  for (const candidate of candidates) {
    const tag = canonicalTextLanguage(candidate), label = names.of(tag)
    if (!label || label.toLowerCase() === tag.toLowerCase() || options.has(tag)) continue
    let nativeLabel: string | undefined
    if (Intl.DisplayNames.supportedLocalesOf([tag]).length) nativeLabel = new Intl.DisplayNames([tag], { type: 'language', fallback: 'code' }).of(tag)
    options.set(tag, { tag, label, ...(nativeLabel && nativeLabel !== tag ? { nativeLabel } : {}) })
  }
  const search = query.trim().normalize('NFC').toLocaleLowerCase(display)
  return [...options.values()].filter(option => !search || [option.tag, option.label, option.nativeLabel || ''].some(value => value.normalize('NFC').toLocaleLowerCase(display).includes(search)))
    .sort((a, b) => a.label.localeCompare(b.label, display))
}

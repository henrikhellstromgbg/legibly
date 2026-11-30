import assert from 'node:assert/strict'
import test from 'node:test'
import { canonicalTextLanguage, textLanguageInfo, textLanguageOptions } from './text-languages.ts'

test('language identifiers canonicalise casing, aliases and explicitly entered regional/script tags', () => {
  assert.equal(canonicalTextLanguage(' EN-us '), 'en-US')
  assert.equal(canonicalTextLanguage('iw'), 'he')
  assert.equal(canonicalTextLanguage('zh-hant-TW'), 'zh-Hant-TW')
  assert.equal(canonicalTextLanguage('qaa-Latn'), 'qaa-Latn', 'a valid unlisted language is not restricted to the search catalogue')
  for (const invalid of ['', ' ', 'en_US', '<script>', '../en', 'en--US', 'a'.repeat(257)]) assert.throws(() => canonicalTextLanguage(invalid), RangeError)
})

test('language metadata reports actual engine fallback without silently enabling English linguistic rules', () => {
  const unknown = textLanguageInfo('qaa-Latn')
  assert.equal(unknown.canonical, 'qaa-Latn')
  assert.equal(unknown.segmentation.supported, false)
  assert.equal(unknown.collation.supported, false)
  assert.equal(unknown.fallback, true)
  assert.ok(unknown.segmentation.locale)
  assert.ok(unknown.collation.locale)
  assert.equal(unknown.readability, null)
  assert.equal(unknown.styleSupported, false)
  assert.equal(textLanguageInfo('sv-FI').readability, 'lix')
  assert.equal(textLanguageInfo('en-GB').readability, 'english')
  assert.equal(textLanguageInfo('de').readability, null)
})

test('script-aware language direction does not depend on the translated interface', () => {
  assert.equal(textLanguageInfo('ar').direction, 'rtl')
  assert.equal(textLanguageInfo('he').direction, 'rtl')
  assert.equal(textLanguageInfo('pa-Arab').direction, 'rtl')
  assert.equal(textLanguageInfo('pa-Guru').direction, 'ltr')
  assert.equal(textLanguageInfo('hi').direction, 'ltr')
})

test('built-in search catalogue has broad distinct labels and supports native-name and identifier search', () => {
  const options = textLanguageOptions('en')
  assert.ok(options.length >= 180)
  assert.equal(new Set(options.map(option => option.tag)).size, options.length)
  assert.ok(options.some(option => option.tag === 'ar' && option.label === 'Arabic'))
  assert.ok(textLanguageOptions('sv', 'arabiska').some(option => option.tag === 'ar'))
  assert.ok(textLanguageOptions('en', 'العربية').some(option => option.tag === 'ar'))
  assert.ok(textLanguageOptions('en', 'Deutsch').some(option => option.tag === 'de'))
  assert.ok(textLanguageOptions('en', 'tlh').some(option => option.tag === 'tlh'))
  assert.deepEqual(textLanguageOptions('en', 'a phrase that is not a language'), [])
})

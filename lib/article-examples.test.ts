import test from 'node:test'
import assert from 'node:assert/strict'
import { ARTICLE_EXAMPLE_INPUTS as inputs } from '../content/articles.ts'
import { analyzeText, englishReadability, lix, readingTime } from './text.ts'
import { buildPalette, checkPalette, contrastPair, suggestContrast } from './colour.ts'
import { ARTICLE_EXAMPLE_IDS, articleExample } from './article-examples.ts'

test('worked LIX example is independently nine words, two sentences and two words longer than six letters', () => {
  assert.deepEqual(analyzeText(inputs.lixWorked, 'sv').tokens.map(token => token.text), ['Eleverna', 'läser', 'en', 'berättelse', 'Sedan', 'pratar', 'de', 'om', 'texten'])
  const result = lix(inputs.lixWorked)
  assert.equal(result.words, 9); assert.equal(result.sentences, 2); assert.equal(result.longWords, 2)
  assert.deepEqual(result.longWordList, ['Eleverna', 'berättelse'])
  assert.ok(Math.abs(result.score! - 26.72222222222222) < 1e-10)
  assert.match(articleExample('lix-worked', 'en').notes.join(' '), /Swedish|Eleverna/)
})
test('before/after examples use Swedish LIX and separate English formulas, without silently crossing languages', () => {
  assert.equal(lix(inputs.readabilityBefore).score, 83)
  assert.ok(Math.abs(lix(inputs.readabilityAfter).score! - 32.77272727272727) < 1e-10)
  const before = englishReadability(inputs.readabilityBeforeEn), after = englishReadability(inputs.readabilityAfterEn)
  assert.equal(before.words, 16); assert.equal(before.sentences, 1)
  assert.equal(after.words, 10); assert.equal(after.sentences, 2)
  const swedish = articleExample('lix-before-after', 'sv'), english = articleExample('lix-before-after', 'en')
  assert.equal(swedish.tables[0].headers.at(-1), 'LIX')
  assert.deepEqual(english.tables[0].headers.slice(-2), ['Reading Ease', 'Grade level'])
  assert.equal(english.samples[0].text, inputs.readabilityBeforeEn)
  assert.equal(english.samples[1].text, inputs.readabilityAfterEn)
})
test('counting example documents the actual five word segments and multi-code-point emoji', () => {
  const result = analyzeText(inputs.countingSample, 'sv')
  assert.deepEqual(result.tokens.map(token => token.text), ['E', 'post', '2026', 'och', 'blåbär'])
  assert.equal(result.words, 5)
  assert.ok(result.codePoints > result.characters)
  assert.ok(result.characters > result.charactersWithoutWhitespace)
})
test('reading and speaking examples have 120 words and derive seconds from explicitly chosen pace', () => {
  for (const [locale, sample] of [['sv', inputs.readingSv], ['en', inputs.readingEn]] as const) {
    assert.equal(analyzeText(sample, locale).words, 120)
    assert.equal(readingTime(sample, 200, locale) * 60, 36)
    assert.equal(readingTime(sample, 120, locale) * 60, 60)
    assert.equal(articleExample('reading-speaking-time', locale).tables[0].rows.length, 4)
  }
})
test('contrast examples retain the unrounded failure/pass boundary and exact black/white reference', () => {
  assert.equal(contrastPair('#000000', '#ffffff').ratio, 21)
  assert.equal(contrastPair('#777777', '#ffffff').aa, false)
  assert.equal(contrastPair('#767676', '#ffffff').aa, true)
  assert.ok(contrastPair('#777777', '#ffffff').ratio < 4.5)
  assert.ok(contrastPair('#767676', '#ffffff').ratio > 4.5)
  const original = suggestContrast(inputs.contrastFix)!
  assert.equal(original.colour, '#767676')
  for (const foreground of [inputs.contrastFix.foreground, inputs.brandPalette[3]]) {
    const suggestion = suggestContrast({ foreground, background: '#ffffff', target: 4.5 })!
    assert.ok(suggestion)
    assert.ok(contrastPair(suggestion.foreground, suggestion.background).ratio >= 4.5)
    assert.equal(suggestion.background, '#ffffff')
  }
  assert.ok(articleExample('contrast-fix', 'en').links?.every(link => !link.href.includes('text=')))
})
test('four brand colours yield six actual pairs and exported role pairs are rechecked', () => {
  assert.equal(checkPalette([...inputs.brandPalette]).pairs.length, 6)
  const roles = buildPalette(inputs.brandPalette[2])
  for (const pair of roles.checks) assert.ok(pair.ratio >= pair.required, `${pair.foreground}/${pair.background}`)
  assert.equal(articleExample('brand-palette', 'sv').tables[0].rows.length, 6)
})
test('every example has useful localized output, and unknown identifiers fail rather than fabricate output', () => {
  for (const id of ARTICLE_EXAMPLE_IDS) for (const locale of ['sv', 'en'] as const) {
    const example = articleExample(id, locale)
    assert.equal(example.id, id); assert.ok(example.title.length > 10)
    assert.ok(example.tables.length > 0); assert.ok(example.notes.length > 0)
    for (const table of example.tables) assert.ok(table.rows.every(row => row.length === table.headers.length))
  }
  assert.throws(() => articleExample('invented-result', 'sv'), /Unknown article example/)
})

test('Flesch guide reproduces ten words, two sentences and fourteen syllables with both formulas', () => {
  const result = englishReadability(inputs.fleschWorked)
  assert.deepEqual({ words: result.words, sentences: result.sentences, syllables: result.syllables }, { words: 10, sentences: 2, syllables: 14 })
  assert.ok(Math.abs(result.flesch! - 83.32) < 1e-10)
  assert.ok(Math.abs(result.grade! - 2.88) < 1e-10)
  for (const locale of ['sv', 'en'] as const) {
    const example = articleExample('flesch-worked', locale)
    assert.equal(example.samples[0].text, inputs.fleschWorked)
    assert.equal(example.tables[0].rows.length, 5)
    assert.match(example.notes.join(' '), /14/)
  }
})

test('LIX interpretation guide shares the tool band configuration without claiming fixed reading ability', () => {
 for (const locale of ['sv', 'en'] as const) {
  const example = articleExample('lix-interpretation', locale)
  assert.equal(example.tables[0].rows.length, 6)
  assert.match(example.notes.join(' '), /lix.se/)
  assert.match(example.notes.join(' '), /exempel|illustrative/)
 }
})

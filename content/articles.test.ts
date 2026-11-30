import assert from 'node:assert/strict'
import test from 'node:test'
import { ARTICLES, ARTICLE_EXAMPLE_INPUTS, findArticle, findArticleBySlug, publishedArticles } from './articles.ts'
import { TOOLS } from '../lib/tool-registry.ts'
import { analyzeText, lix, englishReadability, readingTime } from '../lib/text.ts'
import { contrastPair, suggestContrast, checkPalette } from '../lib/colour.ts'

const ids = ['flesch-readability', 'lix-meaning', 'calculate-lix', 'improve-readability', 'counting-rules', 'reading-speaking-time', 'contrast-requirements', 'fix-contrast', 'palette-contrast', 'automated-scan-scope', 'check-accessibility', 'wcag-versions', 'ai-authorship', 'eaa-scope']
const examples = new Set(['lix-interpretation', 'flesch-worked', 'lix-worked', 'lix-before-after', 'counting-rules', 'reading-speaking-time', 'contrast-pairs', 'contrast-fix', 'brand-palette'])

test('all fourteen topics have Swedish and English articles with stable translation relationships', () => {
  assert.equal(ARTICLES.length, 28)
  assert.deepEqual([...new Set(ARTICLES.map(article => article.id))].sort(), [...ids].sort())
  for (const id of ids) {
    const pair = ARTICLES.filter(article => article.id === id)
    assert.deepEqual(pair.map(article => article.locale).sort(), ['en', 'sv'])
    assert.equal(pair[0].translationId, pair[1].translationId)
    assert.notEqual(pair[0].slug, pair[1].slug)
    for (const article of pair) {
      assert.equal(findArticle(id, article.locale), article)
      assert.equal(findArticleBySlug(article.slug, article.locale), article)
      assert.ok(article.title && article.description)
      assert.match(article.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      assert.equal(article.blocks[0].type, 'paragraph')
      assert.ok(article.blocks.some(block => block.type === 'heading'), `${id}/${article.locale} needs descriptive sections`)
    }
  }
})

test('publication metadata and published-only gates stay consistent without invented attribution', () => {
  for (const article of ARTICLES) {
    if (article.state === 'draft') {
      assert.equal(article.publishedAt, null)
      assert.ok(!publishedArticles(article.locale).includes(article))
    } else {
      assert.equal(article.verification, 'verified')
      assert.match(article.publishedAt ?? '', /^\d{4}-\d{2}-\d{2}$/)
      assert.ok(publishedArticles(article.locale).includes(article))
    }
    assert.equal(article.author, undefined)
    assert.equal(article.reviewer, undefined)
    assert.equal(article.sourceCheckedAt, ['flesch-readability', 'lix-meaning'].includes(article.id) ? '2026-11-30' : '2026-11-29')
  }
  for (const locale of ['sv', 'en'] as const) assert.deepEqual(publishedArticles(locale), ARTICLES.filter(article => article.locale === locale && article.state === 'published' && article.verification === 'verified'))
})

test('tool/article relationships and contextual source references resolve without invented links', () => {
  const tools = new Set(TOOLS.map(tool => tool.slug))
  for (const article of ARTICLES) {
    const sourceIds = new Set(article.sources.map(source => source.id))
    assert.equal(sourceIds.size, article.sources.length)
    assert.ok(article.sources.length)
    assert.ok(article.relatedTools.length)
    for (const slug of article.relatedTools) assert.ok(tools.has(slug), `${article.id}: tool ${slug}`)
    for (const id of article.relatedArticles) {
      assert.notEqual(id, article.id)
      assert.ok(findArticle(id, article.locale), `${article.id}: article ${id}`)
    }
    for (const source of article.sources) {
      assert.ok(source.title)
      const url = new URL(source.url)
      assert.equal(url.protocol, 'https:')
      assert.equal(url.username, '')
      assert.equal(url.password, '')
    }
    let citations = 0
    const anchors = new Set<string>()
    for (const block of article.blocks) {
      if ('sources' in block) for (const source of block.sources ?? []) {
        citations++
        assert.ok(sourceIds.has(source), `${article.id}: unknown source ${source}`)
      }
      if (block.type === 'heading') {
        assert.ok(!anchors.has(block.id), `${article.id}: duplicate anchor ${block.id}`)
        assert.match(block.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        anchors.add(block.id)
      }
      if (block.type === 'example') assert.ok(examples.has(block.id), `unsupported engine example ${block.id}`)
      if (block.type === 'table') assert.ok(block.rows.every(row => row.length === block.headers.length), `${article.id}: malformed table`)
    }
    assert.ok(citations > 0, `${article.id}: sources must appear close to claims`)
  }
})

test('each article supplies a worked example, code, practical comparison or concrete procedure', () => {
  for (const article of ARTICLES) {
    assert.ok(article.blocks.some(block => ['example', 'code', 'table'].includes(block.type) || block.type === 'list' && block.ordered), article.id)
    const copy = article.blocks.filter(block => block.type === 'paragraph' || block.type === 'note').map(block => block.text).join(' ')
    assert.doesNotMatch(copy, /Henrik.*(verified|reviewed)|guaranteed compliance|100% accessible|fully compliant|AI.*proof of authorship/i)
  }
})

test('legal and version articles keep exemptions, transitions and technical/legal distinctions explicit', () => {
  for (const locale of ['sv', 'en'] as const) {
    const law = findArticle('eaa-scope', locale)!
    const version = findArticle('wcag-versions', locale)!
    assert.ok(law.sources.some(source => source.id === 'sfs'))
    assert.ok(law.sources.some(source => source.id === 'pts'))
    const text = JSON.stringify(law.blocks)
    assert.match(text, /28 juni 2025|28 June 2025/)
    assert.match(text, /balansomslutning|balance-sheet/)
    assert.match(text, /27 juni 2030|27 June 2030/)
    assert.ok(version.sources.some(source => source.id === 'harmonisation'))
    assert.ok(version.sources.some(source => source.id === 'etsi'))
    assert.match(JSON.stringify(version.blocks), /v4\.1\.1/)
    assert.match(JSON.stringify(version.blocks), /officiella tidning|Official Journal/)
  }
})

test('original engine inputs remain reproducible without translating Swedish LIX samples into English', () => {
  const words = (value: string, locale: string) => Array.from(new Intl.Segmenter(locale, { granularity: 'word' }).segment(value)).filter(item => item.isWordLike).map(item => item.segment)
  const lixWords = words(ARTICLE_EXAMPLE_INPUTS.lixWorked, 'sv')
  assert.equal(lixWords.length, 9)
  assert.deepEqual(lixWords.filter(word => Array.from(word.match(/\p{L}/gu) ?? []).length > 6), ['Eleverna', 'berättelse'])
  assert.equal(Array.from(new Intl.Segmenter('sv', { granularity: 'sentence' }).segment(ARTICLE_EXAMPLE_INPUTS.lixWorked)).length, 2)
  assert.equal(words(ARTICLE_EXAMPLE_INPUTS.readingSv, 'sv').length, 120)
  assert.equal(words(ARTICLE_EXAMPLE_INPUTS.readingEn, 'en').length, 120)
  assert.notEqual(ARTICLE_EXAMPLE_INPUTS.readabilityBeforeEn, ARTICLE_EXAMPLE_INPUTS.readabilityBefore)
  assert.ok(ARTICLE_EXAMPLE_INPUTS.contrastPairs.some(pair => pair.foreground === '#777777'))
  assert.ok(ARTICLE_EXAMPLE_INPUTS.contrastPairs.some(pair => pair.foreground === '#767676'))
})


test('article calculations are reproduced by the actual text engines with independent expected counts', () => {
  const value = lix(ARTICLE_EXAMPLE_INPUTS.lixWorked)
  assert.deepEqual({ words: value.words, sentences: value.sentences, longWords: value.longWords }, { words: 9, sentences: 2, longWords: 2 })
  assert.equal(value.score, 9 / 2 + 100 * 2 / 9)
  const before = lix(ARTICLE_EXAMPLE_INPUTS.readabilityBefore), after = lix(ARTICLE_EXAMPLE_INPUTS.readabilityAfter)
  assert.equal(before.score, 83)
  assert.equal(after.score, 11 / 2 + 100 * 3 / 11)
  const englishBefore = englishReadability(ARTICLE_EXAMPLE_INPUTS.readabilityBeforeEn), englishAfter = englishReadability(ARTICLE_EXAMPLE_INPUTS.readabilityAfterEn)
  assert.equal(englishBefore.words, 16); assert.equal(englishBefore.sentences, 1)
  assert.equal(englishAfter.words, 10); assert.equal(englishAfter.sentences, 2)
  assert.ok(englishAfter.flesch! > englishBefore.flesch!)
  assert.ok(englishAfter.grade! < englishBefore.grade!)
  const counted = analyzeText(ARTICLE_EXAMPLE_INPUTS.countingSample, 'sv')
  assert.equal(counted.words, 5); assert.equal(counted.characters, 26)
  assert.equal(counted.charactersWithoutWhitespace, 22); assert.equal(counted.codePoints, 32); assert.equal(counted.utf8Bytes, 52)
  assert.equal(readingTime(ARTICLE_EXAMPLE_INPUTS.readingSv, 200, 'sv'), 0.6)
  assert.equal(readingTime(ARTICLE_EXAMPLE_INPUTS.readingEn, 120, 'en'), 1)
})

test('article colour claims use actual unrounded contrast and verified suggested colours', () => {
  const [low, sufficient, maximum] = ARTICLE_EXAMPLE_INPUTS.contrastPairs.map(pair => contrastPair(pair.foreground, pair.background))
  assert.ok(low.ratio < 4.5); assert.equal(low.aa, false)
  assert.ok(sufficient.ratio > 4.5); assert.equal(sufficient.aa, true)
  assert.equal(maximum.ratio, 21)
  const suggestion = suggestContrast(ARTICLE_EXAMPLE_INPUTS.contrastFix)
  assert.ok(suggestion)
  assert.equal(suggestion.background, '#ffffff')
  assert.ok(contrastPair(suggestion.foreground, suggestion.background).ratio >= 4.5)
  const palette = checkPalette([...ARTICLE_EXAMPLE_INPUTS.brandPalette])
  assert.equal(palette.pairs.length, 6)
  assert.equal(palette.pairs.find(pair => pair.foreground === '#ffffff' && pair.background === '#93c5fd')?.aa, false)
  assert.equal(palette.pairs.find(pair => pair.foreground === '#111827' && pair.background === '#93c5fd')?.aa, true)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import type { Article } from '../content/article-types.ts'
import { articleForRoute, articleIndexPath, articleLanguages, articleMetadata, articlePath, articleStructuredData, findPublishedArticle, isPublishedArticle, publishedArticles, relatedPublishedArticles, structuredJson, translatedArticle } from './articles.ts'

function fixture(locale: 'sv' | 'en', overrides: Partial<Article> = {}): Article {
  return { id: 'lix-meaning', locale, slug: locale === 'sv' ? 'vad-betyder-lix' : 'what-does-lix-mean', title: locale === 'sv' ? 'Vad betyder LIX?' : 'What does LIX mean?', description: 'A synthetic metadata fixture.', category: 'writing', state: 'published', publishedAt: '2026-11-29', updatedAt: null, sourceCheckedAt: '2026-11-29', translationId: 'lix-meaning', relatedTools: ['lix'], relatedArticles: ['calculate-lix'], sources: [{ id: 'lix', title: 'LIX source', url: 'https://www.lix.se/' }], blocks: [{ type: 'paragraph', text: 'Fixture article, never part of the public catalogue.' }], verification: 'verified', ...overrides }
}
test('publication requires verified state and an actual valid date; drafts never leak through lookups', () => {
  const valid = fixture('sv'), draft = fixture('en', { state: 'draft' }), unchecked = fixture('en', { verification: 'pending' }), noDate = fixture('en', { publishedAt: null })
  assert.equal(isPublishedArticle(valid), true)
  for (const article of [draft, unchecked, noDate, fixture('en', { publishedAt: '2026-02-30' })]) assert.equal(isPublishedArticle(article), false)
  assert.deepEqual(publishedArticles('en', [valid, draft, unchecked, noDate]), [])
  assert.equal(findPublishedArticle('en', draft.slug, [draft]), undefined)
  assert.equal(articleForRoute('sv', draft.slug, [draft]), undefined)
  assert.deepEqual(articleMetadata(draft).robots, { index: false, follow: false })
})
test('localized paths, translated slug lookup and relationships retain a stable article identity', () => {
  const sv = fixture('sv'), en = fixture('en'), set = [sv, en]
  assert.equal(articleIndexPath('sv'), '/guider'); assert.equal(articleIndexPath('en'), '/guides')
  assert.equal(articlePath(sv), '/guider/vad-betyder-lix')
  assert.equal(articlePath(en), '/guides/what-does-lix-mean')
  assert.equal(translatedArticle(sv, 'en', set), en)
  assert.equal(articleForRoute('sv', en.slug, set), sv)
  assert.equal(articleForRoute('en', sv.slug, set), en)
  assert.equal(articleForRoute('sv', 'not-a-real-article', set), undefined)
  const next = fixture('sv', { id: 'calculate-lix', slug: 'berakna-lix', translationId: 'calculate-lix' })
  assert.deepEqual(relatedPublishedArticles(sv, [...set, next]), [next])
})
test('self canonicals and reciprocal hreflang cover only published, live translations', () => {
  const sv = fixture('sv'), en = fixture('en'), set = [sv, en]
  assert.deepEqual(articleLanguages(sv, [], set), {})
  assert.deepEqual(articleLanguages(sv, ['sv'], set), { sv: 'https://legibly.se/guider/vad-betyder-lix' })
  const expected = { sv: 'https://legibly.se/guider/vad-betyder-lix', en: 'https://legibly.eu/guides/what-does-lix-mean' }
  assert.deepEqual(articleLanguages(sv, ['sv', 'en'], set), expected)
  assert.deepEqual(articleLanguages(en, ['sv', 'en'], set), expected)
  assert.equal(articleMetadata(en, ['sv', 'en'], set).alternates?.canonical, expected.en)
  assert.deepEqual(articleLanguages(sv, ['sv', 'en'], [sv, { ...en, verification: 'pending' }]), { sv: expected.sv })
})
test('structured data matches visible identity and never invents reviews, authors, ratings or dates', () => {
  const article = fixture('sv'), data = articleStructuredData(article)
  assert.equal(data[0]['@type'], 'Article')
  assert.equal(data[0].headline, article.title)
  assert.equal(data[0].datePublished, article.publishedAt)
  assert.equal('dateModified' in data[0], false)
  assert.equal('author' in data[0], false)
  assert.equal('reviewedBy' in data[0], false)
  assert.equal('aggregateRating' in data[0], false)
  assert.equal(data[1]['@type'], 'BreadcrumbList')
  assert.ok(!JSON.stringify(data).includes('FAQPage'))
  const json = structuredJson({ title: '</script><script>alert(1)</script>', text: '\u2028\u2029' })
  assert.equal(json.includes('<'), false)
  assert.equal(JSON.parse(json).title, '</script><script>alert(1)</script>')
})

test('Flesch guide has real translated canonicals and a backlink from the English readability tool', () => {
  const en = findPublishedArticle('en', 'flesch-reading-ease-and-flesch-kincaid')!
  assert.ok(en)
  const sv = translatedArticle(en, 'sv')!
  assert.equal(sv.slug, 'flesch-och-flesch-kincaid')
  const languages = { en: 'https://legibly.eu/guides/flesch-reading-ease-and-flesch-kincaid', sv: 'https://legibly.se/guider/flesch-och-flesch-kincaid' }
  assert.equal(articleMetadata(en).alternates?.canonical, languages.en)
  assert.deepEqual(articleLanguages(en, ['sv', 'en']), languages)
  assert.deepEqual(articleLanguages(sv, ['sv', 'en']), languages)
  assert.ok(publishedArticles('en').filter(article => article.relatedTools.includes('readability')).slice(0, 3).includes(en))
})

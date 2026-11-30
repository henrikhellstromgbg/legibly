import assert from 'node:assert/strict'
import test from 'node:test'
import { ARTICLES } from '../content/articles.ts'
import { filterGuides, guideReadingMinutes, guideTopic, type GuideSummary } from './guide-directory.ts'
import { publishedArticles } from './articles.ts'

const guides: GuideSummary[] = [
  { id: 'one', path: '/guider/ett', title: 'Läsbarhet med LIX', description: 'Svensk text.', category: 'writing', minutes: 2 },
  { id: 'two', path: '/guider/tva', title: 'Färg och kontrast', description: 'Kontrollera färgpar.', category: 'colour', minutes: 3 },
]
test('guide search and topic combine without changing the original public list', () => {
  assert.deepEqual(filterGuides(guides, '', 'all', 'sv'), guides)
  assert.deepEqual(filterGuides(guides, ' LÄSBARHET ', 'writing', 'sv').map(guide => guide.id), ['one'])
  assert.deepEqual(filterGuides(guides, 'färgpar', 'colour', 'sv').map(guide => guide.id), ['two'])
  assert.deepEqual(filterGuides(guides, 'lix', 'colour', 'sv'), [])
  assert.equal(guides.length, 2)
  assert.equal(guideTopic('unknown'), 'all')
  assert.equal(guideTopic('accessibility'), 'accessibility')
})
test('reading estimates use actual content and increase with longer content', () => {
  const article = publishedArticles('en', ARTICLES)[0]
  assert.ok(article)
  const short = { ...article, title: 'Example', description: '', blocks: [{ type: 'paragraph' as const, text: 'word '.repeat(200) }] }
  assert.equal(guideReadingMinutes(short), 2) // 201 words including the title.
  assert.equal(guideReadingMinutes({ ...short, blocks: [{ type: 'paragraph', text: 'word '.repeat(600) }] }), 4)
  for (const locale of ['sv', 'en'] as const) for (const entry of publishedArticles(locale)) assert.ok(guideReadingMinutes(entry) >= 1)
})

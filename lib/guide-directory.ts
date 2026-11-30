import type { Article } from '../content/article-types.ts'
import { articleExample } from './article-examples.ts'
import { readingTime } from './text.ts'

export { filterGuides, guideTopic } from './guide-filter.ts'
export type { GuideSummary, GuideTopic } from './guide-filter.ts'
/** Approximate reading time at 200 words/minute, using Legibly's word segmentation.
 * Includes rendered examples, code and tables; excludes source URL strings and navigation.
 */
export function guideReadingMinutes(article: Article): number {
  const text = [article.title, article.description, ...article.blocks.map(block => {
    if (block.type === 'heading' || block.type === 'paragraph' || block.type === 'note') return block.text
    if (block.type === 'list') return block.items.join(' ')
    if (block.type === 'code') return `${block.caption || ''} ${block.code}`
    if (block.type === 'table') return [block.caption || '', ...block.headers, ...block.rows.flat()].join(' ')
    const example = articleExample(block.id, article.locale)
    return [example.title, ...example.samples.flatMap(sample => [sample.label, sample.text]), ...example.tables.flatMap(table => [table.caption, ...table.headers, ...table.rows.flat()]), ...example.notes, ...(example.links || []).map(link => link.title)].join(' ')
  })].join(' ')
  return Math.max(1, Math.ceil(readingTime(text, 200, article.locale)))
}

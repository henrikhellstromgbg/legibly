import type { ArticleCategory } from '../content/article-types.ts'
export type GuideSummary = { id: string; path: string; title: string; description: string; category: ArticleCategory; minutes: number }
export type GuideTopic = ArticleCategory | 'all'
export function guideTopic(value: unknown): GuideTopic { return ['writing', 'colour', 'accessibility'].includes(String(value)) ? value as ArticleCategory : 'all' }
export function filterGuides(guides: readonly GuideSummary[], query: string, topic: GuideTopic, locale: 'sv' | 'en') {
  const needle = query.trim().normalize('NFKC').toLocaleLowerCase(locale)
  return guides.filter(guide => (topic === 'all' || guide.category === topic) && `${guide.title} ${guide.description}`.normalize('NFKC').toLocaleLowerCase(locale).includes(needle))
}

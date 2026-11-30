import { socialMetadata } from './social.ts'
import type { Metadata } from 'next'
import { ARTICLES } from '../content/articles.ts'
import type { Article, ArticleCategory, ArticleLocale } from '../content/article-types.ts'
import { siteOrigin } from './site.ts'

export const ARTICLE_CATEGORIES: Record<ArticleCategory, Record<ArticleLocale, string>> = {
  writing: { sv: 'Text och läsbarhet', en: 'Writing and readability' },
  colour: { sv: 'Färg och kontrast', en: 'Colour and contrast' },
  accessibility: { sv: 'Webbplatsens tillgänglighet', en: 'Website accessibility' },
}
export const articleIndexPath = (locale: ArticleLocale) => locale === 'sv' ? '/guider' : '/guides'
export const articlePath = (article: Pick<Article, 'locale' | 'slug'>) => `${articleIndexPath(article.locale)}/${article.slug}`
export function isPublishedArticle(article: Article): boolean {
  return article.state === 'published' && article.verification === 'verified' &&
    !!article.publishedAt && /^\d{4}-\d{2}-\d{2}$/.test(article.publishedAt) &&
    Number.isFinite(Date.parse(article.publishedAt)) && new Date(article.publishedAt).toISOString().startsWith(article.publishedAt)
}
export function publishedArticles(locale: ArticleLocale, articles: readonly Article[] = ARTICLES): Article[] {
  return articles.filter(article => article.locale === locale && isPublishedArticle(article))
}
export function findPublishedArticle(locale: ArticleLocale, slug: string, articles: readonly Article[] = ARTICLES): Article | undefined {
  return publishedArticles(locale, articles).find(article => article.slug === slug)
}
export function translatedArticle(article: Article, locale: ArticleLocale, articles: readonly Article[] = ARTICLES): Article | undefined {
  if (!isPublishedArticle(article)) return undefined
  return publishedArticles(locale, articles).find(candidate => candidate.translationId === article.translationId)
}
export function articleForRoute(locale: ArticleLocale, slug: string, articles: readonly Article[] = ARTICLES) {
  const direct = findPublishedArticle(locale, slug, articles)
  if (direct) return direct
  const other = articles.find(article => article.slug === slug && isPublishedArticle(article))
  return other ? translatedArticle(other, locale, articles) : undefined
}
export function relatedPublishedArticles(article: Article, articles: readonly Article[] = ARTICLES) {
  return publishedArticles(article.locale, articles).filter(candidate => article.relatedArticles.includes(candidate.id) && candidate.id !== article.id)
}
export function articleLanguages(article: Article, readyLocales: readonly ArticleLocale[], articles: readonly Article[] = ARTICLES) {
  return Object.fromEntries(readyLocales.flatMap(locale => {
    const translated = translatedArticle(article, locale, articles)
    return translated ? [[locale, `${siteOrigin(locale)}${articlePath(translated)}`]] : []
  }))
}
export function articleMetadata(article: Article, readyLocales: readonly ArticleLocale[] = [], articles: readonly Article[] = ARTICLES): Metadata {
  if (!isPublishedArticle(article)) return { title: 'Article not found', robots: { index: false, follow: false }, alternates: { canonical: null, languages: {} } }
  const canonical = `${siteOrigin(article.locale)}${articlePath(article)}`
  const social = socialMetadata(article.locale, article.title, article.description, articlePath(article))
  return {
    title: `${article.title} – Legibly`, description: article.description,
    ...social,
    alternates: { canonical, languages: articleLanguages(article, readyLocales, articles) },
    ...(article.author ? { authors: [{ name: article.author.name, url: article.author.url }] } : {}),
    openGraph: { ...social.openGraph, type: 'article', title: article.title, description: article.description,
      url: canonical, locale: article.locale === 'sv' ? 'sv_SE' : 'en_GB',
      publishedTime: article.publishedAt!, ...(article.updatedAt ? { modifiedTime: article.updatedAt } : {}) },
  }
}
export function articleStructuredData(article: Article) {
  const origin = siteOrigin(article.locale), url = `${origin}${articlePath(article)}`
  return [{
    '@context': 'https://schema.org', '@type': 'Article', '@id': `${url}#article`,
    headline: article.title, description: article.description, inLanguage: article.locale,
    mainEntityOfPage: url, datePublished: article.publishedAt,
    ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
    ...(article.author ? { author: { '@type': 'Person', name: article.author.name, ...(article.author.url ? { url: article.author.url } : {}) } } : {}),
    publisher: { '@type': 'Organization', name: 'Legibly', url: origin },
    citation: article.sources.map(source => source.url),
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Legibly', item: origin },
      { '@type': 'ListItem', position: 2, name: article.locale === 'sv' ? 'Guider' : 'Guides', item: `${origin}${articleIndexPath(article.locale)}` },
      { '@type': 'ListItem', position: 3, name: article.title, item: url },
    ],
  }] as const
}
export const structuredJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')

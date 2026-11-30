import { socialMetadata } from '@/lib/social'
import { headers } from 'next/headers'
import { permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'
import type { ArticleLocale } from '@/content/article-types'
import GuideDirectory from '@/components/GuideDirectory'
import { ARTICLE_CATEGORIES, articleIndexPath, articlePath, publishedArticles } from '@/lib/articles'
import { guideReadingMinutes, guideTopic } from '@/lib/guide-directory'
import { localeForHeaders, publicDomainsReady, siteOrigin } from '@/lib/site'
import './catalogue-redesign.css'

export type ArticleSearchParams = Record<string, string | string[] | undefined>
export function articleQuery(values: ArticleSearchParams) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) for (const part of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, part)
  return query.size ? `?${query}` : ''
}
export async function articleIndexMetadata(): Promise<Metadata> {
  const locale = localeForHeaders(await headers())
  const languages = Object.fromEntries(publicDomainsReady().filter(language => publishedArticles(language).length > 0).map(language => [language, `${siteOrigin(language)}${articleIndexPath(language)}`]))
  const title = locale === 'sv' ? 'Guider för läsbarhet och tillgänglighet – Legibly' : 'Readability and accessibility guides – Legibly'
  const description = locale === 'sv' ? 'Praktiska exempel om text, kontrast och webbplatsers tillgänglighet. Tydliga metoder, källor och begränsningar.' : 'Practical examples for writing, contrast and website accessibility. Clear methods, sources and limitations.'
  return { title, description, ...socialMetadata(locale, title, description, articleIndexPath(locale)),
    alternates: { canonical: `${siteOrigin(locale)}${articleIndexPath(locale)}`, languages } }
}
export async function renderArticleIndex(prefix: 'guides' | 'guider', searchParams?: Promise<ArticleSearchParams>) {
  const locale = localeForHeaders(await headers()), query = searchParams ? await searchParams : {}
  if (`/${prefix}` !== articleIndexPath(locale)) permanentRedirect(articleIndexPath(locale) + articleQuery(query))
  return <ArticleIndex locale={locale} initialQuery={typeof query.q === 'string' ? query.q.slice(0, 100) : ''} initialTopic={guideTopic(query.topic)} />
}
export default function ArticleIndex({ locale, initialQuery = '', initialTopic = 'all' }: { locale: ArticleLocale; initialQuery?: string; initialTopic?: ReturnType<typeof guideTopic> }) {
  const sv = locale === 'sv', articles = publishedArticles(locale)
  const guides = articles.map(article => ({ id: article.id, path: articlePath(article), title: article.title, description: article.description, category: article.category, minutes: guideReadingMinutes(article) }))
  return <main className="lg-catalogue-page" lang={locale}>
    <a className="legibly-skip-link" href="#articles">{sv ? 'Till guiderna' : 'Skip to guides'}</a>
    <section className="lg-catalogue-intro lg-catalogue-container"><h1>{sv ? <>Praktiska <mark className="lg-highlight">guider</mark></> : <>Practical <mark className="lg-highlight">guides</mark></>}</h1><p>{sv ? 'Konkreta förklaringar om text, kontrast och vanliga tillgänglighetsproblem. Läs guiden och prova verktyget.' : 'Practical explanations for writing, contrast and common accessibility issues. Read the guide, then use the tool.'}</p></section>
    <div id="articles" className="lg-catalogue-main lg-catalogue-container" tabIndex={-1}>
      {guides.length ? <GuideDirectory categories={ARTICLE_CATEGORIES} guides={guides} locale={locale} initialQuery={initialQuery} initialTopic={initialTopic} /> : <p>{sv ? 'Det finns inga publicerade guider ännu. Utkast visas först när källor och exempel har kontrollerats.' : 'No guides have been published yet. Drafts appear only after sources and examples have been checked.'}</p>}
    </div>
  </main>
}

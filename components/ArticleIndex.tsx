import Link from 'next/link'
import LanguageSwitch from '@/components/LanguageSwitch'
import { headers } from 'next/headers'
import { permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'
import type { ArticleLocale } from '@/content/article-types'
import { ARTICLE_CATEGORIES, articleIndexPath, articlePath, publishedArticles } from '@/lib/articles'
import { localeForHeaders, publicDomainsReady, siteOrigin } from '@/lib/site'

export type ArticleSearchParams = Record<string, string | string[] | undefined>
export function articleQuery(values: ArticleSearchParams) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) for (const part of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, part)
  return query.size ? `?${query}` : ''
}
export async function articleIndexMetadata(): Promise<Metadata> {
  const locale = localeForHeaders(await headers())
  const languages = Object.fromEntries(publicDomainsReady().filter(language => publishedArticles(language).length > 0).map(language => [language, `${siteOrigin(language)}${articleIndexPath(language)}`]))
  return { title: locale === 'sv' ? 'Guider för läsbarhet och tillgänglighet – Legibly' : 'Readability and accessibility guides – Legibly',
    description: locale === 'sv' ? 'Praktiska exempel om text, kontrast och webbplatsers tillgänglighet. Tydliga metoder, källor och begränsningar.' : 'Practical examples for writing, contrast and website accessibility. Clear methods, sources and limitations.',
    alternates: { canonical: `${siteOrigin(locale)}${articleIndexPath(locale)}`, languages } }
}
export async function renderArticleIndex(prefix: 'guides' | 'guider', searchParams?: Promise<ArticleSearchParams>) {
  const locale = localeForHeaders(await headers())
  if (`/${prefix}` !== articleIndexPath(locale)) permanentRedirect(articleIndexPath(locale) + articleQuery(searchParams ? await searchParams : {}))
  return <ArticleIndex locale={locale} />
}
export default function ArticleIndex({ locale }: { locale: ArticleLocale }) {
  const sv = locale === 'sv', articles = publishedArticles(locale)
  return <main className="legibly-shell" lang={locale}>
    <a className="legibly-skip-link" href="#articles">{sv ? 'Till guiderna' : 'Skip to guides'}</a>
    <header className="legibly-header"><Link href="/" className="legibly-brand">Legibly</Link><nav className="legibly-nav" aria-label={sv ? 'Huvudmeny' : 'Main navigation'}><Link href="/tools">{sv ? 'Verktyg' : 'Tools'}</Link><LanguageSwitch lang={locale} path={articleIndexPath(sv ? 'en' : 'sv')} /></nav></header>
    <div id="articles" className="legibly-content legibly-stack editorial">
      <h1>{sv ? 'Guider för tydligare text och mer användbara webbplatser' : 'Guides for clearer writing and more usable websites'}</h1>
      <p>{sv ? 'Konkreta exempel, synliga beräkningar och korta arbetsgångar. Läs förklaringen när du behöver den och använd verktyget för själva uppgiften.' : 'Concrete examples, visible calculations and short procedures. Read the explanation when you need it, then use the tool for the task.'}</p>
      {!articles.length && <p>{sv ? 'Det finns inga publicerade guider ännu. Utkast visas först när källor och exempel har kontrollerats.' : 'No guides have been published yet. Drafts appear only after their sources and examples have been checked.'}</p>}
      {Object.entries(ARTICLE_CATEGORIES).map(([category, label]) => {
        const group = articles.filter(article => article.category === category)
        return group.length ? <section key={category} className="legibly-stack"><h2>{label[locale]}</h2><ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 24 }}>{group.map(article => <li key={article.id}><h3 style={{ fontSize: 22, lineHeight: 1.35 }}><Link href={articlePath(article)}>{article.title}</Link></h3><p style={{ marginTop: 8 }}>{article.description}</p></li>)}</ul></section> : null
      })}
    </div>
  </main>
}

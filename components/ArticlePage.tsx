import Link from 'next/link'
import LanguageSwitch from '@/components/LanguageSwitch'
import PublicSponsorSlot from '@/components/PublicSponsorSlot'
import { headers } from 'next/headers'
import { notFound, permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'
import type { Article, ArticleBlock, ArticleLocale } from '@/content/article-types'
import { articleExample } from '@/lib/article-examples'
import { articleForRoute, articleIndexPath, articleMetadata, isPublishedArticle, articlePath, articleStructuredData, relatedPublishedArticles, translatedArticle, structuredJson } from '@/lib/articles'
import { localeForHeaders, publicDomainsReady } from '@/lib/site'
import { findTool, toolPath } from '@/lib/tool-registry'
import { articleQuery, type ArticleSearchParams } from './ArticleIndex'

export type ArticleRouteProps = { params: Promise<{ slug: string }>; searchParams?: Promise<ArticleSearchParams> }
async function resolveArticle(props: ArticleRouteProps, prefix: 'guides' | 'guider') {
  const locale = localeForHeaders(await headers()), { slug } = await props.params
  const article = articleForRoute(locale, slug)
  if (!article) notFound()
  if (`/${prefix}/${slug}` !== articlePath(article)) permanentRedirect(articlePath(article) + articleQuery(props.searchParams ? await props.searchParams : {}))
  return article
}
export async function metadataForArticle(props: ArticleRouteProps, prefix: 'guides' | 'guider'): Promise<Metadata> {
  return articleMetadata(await resolveArticle(props, prefix), publicDomainsReady())
}
export async function renderArticlePage(props: ArticleRouteProps, prefix: 'guides' | 'guider') {
  return <ArticlePage article={await resolveArticle(props, prefix)} />
}
function Sources({ ids, article }: { ids?: string[]; article: Article }) {
  if (!ids?.length) return null
  const sources = ids.flatMap(id => { const source = article.sources.find(item => item.id === id); return source ? [source] : [] })
  return <p className="report-small report-muted" style={{ marginTop: 8 }}>{article.locale === 'sv' ? 'Källor: ' : 'Sources: '}{sources.map((source, index) => <span key={source.id}>{index > 0 ? ' · ' : ''}<a href={source.url}>{source.title}</a></span>)}</p>
}
function Example({ id, locale }: { id: string; locale: ArticleLocale }) {
  const example = articleExample(id, locale)
  return <section id={`example-${id}`} className="tool-panel legibly-stack" aria-label={example.title}>
    <h2 style={{ fontSize: 22, lineHeight: 1.35 }}><a href={`#example-${id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{example.title}</a></h2>
    {example.samples.map(sample => <figure key={sample.label}><figcaption className="report-small report-muted">{sample.label}</figcaption><blockquote style={{ paddingLeft: 16, borderLeft: '3px solid #ccc', marginTop: 8 }}>{sample.text}</blockquote></figure>)}
    {example.tables.map(table => <div className="table-scroll" style={{ overflowX: 'auto', maxWidth: '100%' }} key={table.caption} tabIndex={0} role="region" aria-label={table.caption}><table style={{ width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' }}><caption style={{ textAlign: 'left', paddingBlock: 12 }}>{table.caption}</caption><thead><tr>{table.headers.map((head, index) => <th scope="col" key={`${head}-${index}`} style={{ textAlign: 'left', borderBottom: '1px solid #bbb', padding: 8 }}>{head}</th>)}</tr></thead><tbody>{table.rows.map((row, index) => <tr key={index}>{row.map((cell, column) => column === 0 ? <th key={column} scope="row" style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: 8, fontWeight: 500 }}>{cell}</th> : <td key={column} style={{ borderBottom: '1px solid #ddd', padding: 8 }}>{cell}</td>)}</tr>)}</tbody></table></div>)}
    {example.notes.map(note => <p key={note}>{note}</p>)}
    {example.links?.length ? <ul style={{ paddingLeft: 24 }}>{example.links.map(link => <li key={link.href}><Link href={link.href}>{locale === 'sv' ? 'Öppna färgparet' : 'Open this colour pair'}: {link.title}</Link></li>)}</ul> : null}
  </section>
}
function Block({ block, article }: { block: ArticleBlock; article: Article }) {
  switch (block.type) {
    case 'heading': return <h2 id={block.id} style={{ scrollMarginTop: 24 }}><a href={`#${block.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{block.text}</a></h2>
    case 'paragraph': return <div><p>{block.text}</p><Sources ids={block.sources} article={article} /></div>
    case 'note': return <div role="note" className="report-notice"><p>{block.text}</p><Sources ids={block.sources} article={article} /></div>
    case 'code': return <figure><pre tabIndex={0} aria-label={block.caption || (article.locale === 'sv' ? 'Kodexempel' : 'Code example')}><code>{block.code}</code></pre>{block.caption && <figcaption className="report-small report-muted">{block.caption}</figcaption>}</figure>
    case 'list': return block.ordered ? <ol style={{ paddingLeft: 24 }}>{block.items.map((item, index) => <li key={index} style={{ marginTop: 8 }}>{item}</li>)}</ol> : <ul style={{ paddingLeft: 24 }}>{block.items.map((item, index) => <li key={index} style={{ marginTop: 8 }}>{item}</li>)}</ul>
    case 'table': return <div className="table-scroll" style={{ overflowX: 'auto', maxWidth: '100%' }} tabIndex={0} role="region" aria-label={block.caption || (article.locale === 'sv' ? 'Jämförelsetabell' : 'Comparison table')}><table style={{ width: '100%', borderCollapse: 'collapse' }}>{block.caption && <caption style={{ textAlign: 'left', paddingBlock: 12 }}>{block.caption}</caption>}<thead><tr>{block.headers.map((head, index) => <th key={index} scope="col" style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid #bbb' }}>{head}</th>)}</tr></thead><tbody>{block.rows.map((row, index) => <tr key={index}>{row.map((cell, column) => <td key={column} style={{ padding: 8, borderBottom: '1px solid #ddd' }}>{cell}</td>)}</tr>)}</tbody></table></div>
    case 'example': return <Example id={block.id} locale={article.locale} />
  }
}
function date(value: string, locale: ArticleLocale) { return new Intl.DateTimeFormat(locale === 'sv' ? 'sv-SE' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value)) }
export default function ArticlePage({ article }: { article: Article }) {
  if (!isPublishedArticle(article)) notFound()
  const sv = article.locale === 'sv'
  const related = relatedPublishedArticles(article)
  const counterpart=translatedArticle(article,sv?'en':'sv')
  const tools = article.relatedTools.flatMap(slug => { const tool = findTool(slug); return tool?.ready && (tool.dependency !== 'worker' || !process.env.VERCEL || process.env.LEGIBLY_URL_TOOLS_ENABLED === 'true') ? [tool] : [] })
  return <main className="legibly-shell" lang={article.locale}>
    <a className="legibly-skip-link" href="#article">{sv ? 'Till artikeln' : 'Skip to article'}</a>
    <header className="legibly-header"><Link href="/" className="legibly-brand">Legibly</Link><nav className="legibly-nav" aria-label={sv ? 'Huvudmeny' : 'Main navigation'}><Link href={articleIndexPath(article.locale)}>{sv ? 'Guider' : 'Guides'}</Link><Link href="/tools">{sv ? 'Verktyg' : 'Tools'}</Link>{counterpart&&<LanguageSwitch lang={article.locale} path={articlePath(counterpart)}/>}</nav></header>
    <article id="article" className="legibly-content legibly-stack editorial" style={{ overflowWrap: 'anywhere' }}>
      <header className="legibly-stack"><p className="report-eyebrow">{sv ? 'Guide' : 'Guide'}</p><h1>{article.title}</h1><p className="body-large">{article.description}</p><div className="report-small report-muted">
        {article.publishedAt && <p>{sv ? 'Publicerad ' : 'Published '}<time dateTime={article.publishedAt}>{date(article.publishedAt, article.locale)}</time></p>}
        {article.updatedAt && <p>{sv ? 'Sakligt uppdaterad ' : 'Substantively updated '}<time dateTime={article.updatedAt}>{date(article.updatedAt, article.locale)}</time></p>}
        {article.author && <p>{sv ? 'Författare: ' : 'Author: '}{article.author.url ? <a href={article.author.url}>{article.author.name}</a> : article.author.name}</p>}
        {article.reviewer && <p>{sv ? 'Granskare: ' : 'Reviewer: '}{article.reviewer.name} · {article.reviewer.description}</p>}
      </div></header>
      {article.blocks.map((block, index) => <Block key={`${block.type}-${index}`} block={block} article={article} />)}
      {(tools.length > 0 || related.length > 0) && <footer className="legibly-stack" style={{ borderTop: '1px solid #ddd', paddingTop: 24 }}>
        {tools.length > 0 && <section><h2>{sv ? 'Prova verktyget' : 'Use the tool'}</h2><ul style={{ paddingLeft: 24, marginTop: 12 }}>{tools.map(tool => <li key={tool.slug}><Link href={toolPath(tool.slug)} data-analytics-article={article.id} data-analytics-tool={tool.id}>{tool.title[article.locale]}</Link></li>)}</ul></section>}
        {related.length > 0 && <section><h2>{sv ? 'Läs vidare' : 'Related reading'}</h2><ul style={{ paddingLeft: 24, marginTop: 12 }}>{related.map(item => <li key={item.id}><Link href={articlePath(item)}>{item.title}</Link></li>)}</ul></section>}
      </footer>}
      <section className="legibly-stack" aria-label={sv ? 'Källförteckning' : 'Source list'}><h2>{sv ? 'Källor och metod' : 'Sources and method'}</h2>{article.sourceCheckedAt && <p className="report-small report-muted">{sv ? 'Källornas innehåll kontrollerat ' : 'Source content checked '}<time dateTime={article.sourceCheckedAt}>{date(article.sourceCheckedAt, article.locale)}</time>. {sv ? 'Det är inte ett påstående om extern expertgranskning.' : 'This is not a claim of external expert review.'}</p>}<ol style={{ paddingLeft: 24 }}>{article.sources.map(source => <li key={source.id} id={`source-${source.id}`} style={{ marginTop: 8 }}><a href={source.url}>{source.title}</a></li>)}</ol></section>
    </article>
    <PublicSponsorSlot pathname={articlePath(article)} placement="article-footer" locale={article.locale} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredJson(articleStructuredData(article)) }} />
  </main>
}

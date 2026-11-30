import { Table, TableCaption, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table'
import Link from 'next/link'
import PublicSponsorSlot from '@/components/PublicSponsorSlot'
import { headers } from 'next/headers'
import { notFound, permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'
import type { Article, ArticleBlock, ArticleLocale } from '@/content/article-types'
import { articleExample } from '@/lib/article-examples'
import { articleForRoute, articleMetadata, isPublishedArticle, articlePath, articleStructuredData, relatedPublishedArticles, structuredJson } from '@/lib/articles'
import { localeForHeaders, publicDomainsReady } from '@/lib/site'
import { findTool, toolPath } from '@/lib/tool-registry'
import { articleQuery, type ArticleSearchParams } from './ArticleIndex'
import './catalogue-redesign.css'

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
    {example.samples.map(sample => <figure key={sample.label}><figcaption className="report-small report-muted">{sample.label}</figcaption><blockquote style={{ paddingLeft: 16, borderLeft: '3px solid var(--lg-line)', marginTop: 8 }}>{sample.text}</blockquote></figure>)}
    {example.tables.map(table => <div className="table-scroll" style={{ overflowX: 'auto', maxWidth: '100%' }} key={table.caption} tabIndex={0} role="region" aria-label={table.caption}><Table unstyled style={{ width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' }}><TableCaption unstyled style={{ textAlign: 'left', paddingBlock: 12 }}>{table.caption}</TableCaption><TableHeader unstyled><TableRow unstyled>{table.headers.map((head, index) => <TableHead unstyled scope="col" key={`${head}-${index}`} style={{ textAlign: 'left', borderBottom: '1px solid var(--lg-line)', padding: 8 }}>{head}</TableHead>)}</TableRow></TableHeader><TableBody unstyled>{table.rows.map((row, index) => <TableRow unstyled key={index}>{row.map((cell, column) => column === 0 ? <TableHead unstyled key={column} scope="row" style={{ textAlign: 'left', borderBottom: '1px solid var(--lg-line)', padding: 8, fontWeight: 700 }}>{cell}</TableHead> : <TableCell unstyled key={column} style={{ borderBottom: '1px solid var(--lg-line)', padding: 8 }}>{cell}</TableCell>)}</TableRow>)}</TableBody></Table></div>)}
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
    case 'table': return <div className="table-scroll" style={{ overflowX: 'auto', maxWidth: '100%' }} tabIndex={0} role="region" aria-label={block.caption || (article.locale === 'sv' ? 'Jämförelsetabell' : 'Comparison table')}><Table unstyled style={{ width: '100%', borderCollapse: 'collapse' }}>{block.caption && <TableCaption unstyled style={{ textAlign: 'left', paddingBlock: 12 }}>{block.caption}</TableCaption>}<TableHeader unstyled><TableRow unstyled>{block.headers.map((head, index) => <TableHead unstyled key={index} scope="col" style={{ textAlign: 'left', padding: 8, borderBottom: '1px solid var(--lg-line)' }}>{head}</TableHead>)}</TableRow></TableHeader><TableBody unstyled>{block.rows.map((row, index) => <TableRow unstyled key={index}>{row.map((cell, column) => <TableCell unstyled key={column} style={{ padding: 8, borderBottom: '1px solid var(--lg-line)' }}>{cell}</TableCell>)}</TableRow>)}</TableBody></Table></div>
    case 'example': return <Example id={block.id} locale={article.locale} />
  }
}
function HighlightedTitle({ title }: { title: string }) {
  const term = title.match(/LIX|readability|counters|reading|contrast|palette|scan|accessibility|WCAG|detector|businesses|läsbarhet|ordräknare|lästid|kontrast[^ ]*|tillgänglighet[^ ?]*|AI-detektor|företag/i)?.[0] || title.split(' ').at(-1) || title
  const index = title.indexOf(term)
  return <>{title.slice(0, index)}<mark className="lg-highlight">{term}</mark>{title.slice(index + term.length)}</>
}
function date(value: string, locale: ArticleLocale) { return new Intl.DateTimeFormat(locale === 'sv' ? 'sv-SE' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value)) }
export default function ArticlePage({ article }: { article: Article }) {
  if (!isPublishedArticle(article)) notFound()
  const sv = article.locale === 'sv'
  const related = relatedPublishedArticles(article)
  const tools = article.relatedTools.flatMap(slug => { const tool = findTool(slug); return tool?.ready && (tool.dependency !== 'worker' || !process.env.VERCEL || process.env.LEGIBLY_URL_TOOLS_ENABLED === 'true') ? [tool] : [] })
  return <main className="lg-article-page" lang={article.locale}>
    <a className="legibly-skip-link" href="#article">{sv ? 'Till artikeln' : 'Skip to article'}</a>

    <article id="article" className="legibly-stack editorial lg-article-content" style={{ overflowWrap: 'anywhere' }}>
      <header className="legibly-stack lg-article-heading"><h1><HighlightedTitle title={article.title} /></h1><p className="body-large">{article.description}</p><div className="report-small report-muted">
        {article.publishedAt && <p>{sv ? 'Publicerad ' : 'Published '}<time dateTime={article.publishedAt}>{date(article.publishedAt, article.locale)}</time></p>}
        {article.updatedAt && <p>{sv ? 'Sakligt uppdaterad ' : 'Substantively updated '}<time dateTime={article.updatedAt}>{date(article.updatedAt, article.locale)}</time></p>}
        {article.author && <p>{sv ? 'Författare: ' : 'Author: '}{article.author.url ? <a href={article.author.url}>{article.author.name}</a> : article.author.name}</p>}
        {article.reviewer && <p>{sv ? 'Granskare: ' : 'Reviewer: '}{article.reviewer.name} · {article.reviewer.description}</p>}
      </div></header>
      {article.blocks.map((block, index) => <Block key={`${block.type}-${index}`} block={block} article={article} />)}
      {(tools.length > 0 || related.length > 0) && <footer className="legibly-stack" style={{ borderTop: '1px solid var(--lg-line)', paddingTop: 24 }}>
        {tools.length > 0 && <section><h2>{sv ? 'Prova verktyget' : 'Use the tool'}</h2><ul style={{ paddingLeft: 24, marginTop: 12 }}>{tools.map(tool => <li key={tool.slug}><Link href={toolPath(tool.slug)} data-analytics-article={article.id} data-analytics-tool={tool.id}>{tool.title[article.locale]}</Link></li>)}</ul></section>}
        {related.length > 0 && <section><h2>{sv ? 'Läs vidare' : 'Related reading'}</h2><ul style={{ paddingLeft: 24, marginTop: 12 }}>{related.map(item => <li key={item.id}><Link href={articlePath(item)}>{item.title}</Link></li>)}</ul></section>}
      </footer>}
      <section className="legibly-stack" aria-label={sv ? 'Källförteckning' : 'Source list'}><h2>{sv ? 'Källor' : 'Sources'}</h2><ol style={{ paddingLeft: 24 }}>{article.sources.map(source => <li key={source.id} id={`source-${source.id}`} style={{ marginTop: 8 }}><a href={source.url}>{source.title}</a></li>)}</ol></section>
    </article>
    <PublicSponsorSlot pathname={articlePath(article)} placement="article-footer" locale={article.locale} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredJson(articleStructuredData(article)) }} />
  </main>
}

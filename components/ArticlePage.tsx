import { Card } from "@/components/ui/card";
import "@/components/patterns/editorial.css";
import { uiCopy } from "@/lib/i18n/ui-copy";
import {
  Table,
  TableCaption,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import Link from "next/link";
import PublicSponsorSlot from "@/components/PublicSponsorSlot";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import type {
  Article,
  ArticleBlock,
  ArticleLocale,
} from "@/content/article-types";
import { articleExample } from "@/lib/article-examples";
import {
  articleForRoute,
  articleMetadata,
  isPublishedArticle,
  articlePath,
  articleStructuredData,
  relatedPublishedArticles,
  structuredJson,
} from "@/lib/articles";
import { localeForHeaders, publicDomainsReady } from "@/lib/site";
import { findTool, toolPath } from "@/lib/tool-registry";
import { articleQuery, type ArticleSearchParams } from "./ArticleIndex";
import "@/components/patterns/catalogue.css";

export type ArticleRouteProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<ArticleSearchParams>;
};
async function resolveArticle(
  props: ArticleRouteProps,
  prefix: "guides" | "guider",
) {
  const locale = localeForHeaders(await headers()),
    { slug } = await props.params;
  const article = articleForRoute(locale, slug);
  if (!article) notFound();
  if (`/${prefix}/${slug}` !== articlePath(article))
    permanentRedirect(
      articlePath(article) +
        articleQuery(props.searchParams ? await props.searchParams : {}),
    );
  return article;
}
export async function metadataForArticle(
  props: ArticleRouteProps,
  prefix: "guides" | "guider",
): Promise<Metadata> {
  return articleMetadata(
    await resolveArticle(props, prefix),
    publicDomainsReady(),
  );
}
export async function renderArticlePage(
  props: ArticleRouteProps,
  prefix: "guides" | "guider",
) {
  return <ArticlePage article={await resolveArticle(props, prefix)} />;
}
function Sources({ ids, article }: { ids?: string[]; article: Article }) {
  if (!ids?.length) return null;
  const sources = ids.flatMap((id) => {
    const source = article.sources.find((item) => item.id === id);
    return source ? [source] : [];
  });
  return (
    <p className="report-small report-muted ui-editorial-space">
      {uiCopy("articlepage-sources", article.locale === "sv")}
      {sources.map((source, index) => (
        <span key={source.id}>
          {index > 0 ? " · " : ""}
          <a href={source.url}>{source.title}</a>
        </span>
      ))}
    </p>
  );
}
function Example({ id, locale }: { id: string; locale: ArticleLocale }) {
  const example = articleExample(id, locale);
  return (
    <Card asChild>
      <section
        id={`example-${id}`}
        className="tool-panel legibly-stack"
        aria-label={example.title}
      >
        <h2 className="ui-editorial-example-title">
          <a href={`#example-${id}`} className="ui-editorial-anchor">
            {example.title}
          </a>
        </h2>
        {example.samples.map((sample) => (
          <figure key={sample.label}>
            <figcaption className="report-small report-muted">
              {sample.label}
            </figcaption>
            <blockquote className="ui-editorial-quote">
              {sample.text}
            </blockquote>
          </figure>
        ))}
        {example.tables.map((table) => (
          <div
            className="table-scroll ui-editorial-scroll"
            key={table.caption}
            tabIndex={0}
            role="region"
            aria-label={table.caption}
          >
            <Table container={false} className="ui-editorial-table">
              <TableCaption className="ui-editorial-caption">
                {table.caption}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  {table.headers.map((head, index) => (
                    <TableHead
                      scope="col"
                      key={`${head}-${index}`}
                      className="ui-editorial-cell"
                    >
                      {head}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.map((row, index) => (
                  <TableRow key={index}>
                    {row.map((cell, column) =>
                      column === 0 ? (
                        <TableHead
                          key={column}
                          scope="row"
                          className="ui-editorial-row-heading"
                        >
                          {cell}
                        </TableHead>
                      ) : (
                        <TableCell key={column} className="ui-editorial-cell">
                          {cell}
                        </TableCell>
                      ),
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ))}
        {example.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        {example.links?.length ? (
          <ul className="ui-editorial-list">
            {example.links.map((link) => (
              <li key={link.href}>
                <Link href={link.href}>
                  {uiCopy("articlepage-open-this-colour-pair", locale === "sv")}
                  : {link.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </Card>
  );
}
function Block({ block, article }: { block: ArticleBlock; article: Article }) {
  switch (block.type) {
    case "heading":
      return (
        <h2 id={block.id} className="ui-editorial-heading">
          <a href={`#${block.id}`} className="ui-editorial-anchor">
            {block.text}
          </a>
        </h2>
      );
    case "paragraph":
      return (
        <div>
          <p>{block.text}</p>
          <Sources ids={block.sources} article={article} />
        </div>
      );
    case "note":
      return (
        <div role="note" className="report-notice">
          <p>{block.text}</p>
          <Sources ids={block.sources} article={article} />
        </div>
      );
    case "code":
      return (
        <figure>
          <pre
            tabIndex={0}
            aria-label={
              block.caption ||
              uiCopy("articlepage-code-example", article.locale === "sv")
            }
          >
            <code>{block.code}</code>
          </pre>
          {block.caption && (
            <figcaption className="report-small report-muted">
              {block.caption}
            </figcaption>
          )}
        </figure>
      );
    case "list":
      return block.ordered ? (
        <ol className="ui-editorial-list">
          {block.items.map((item, index) => (
            <li key={index} className="ui-editorial-space">
              {item}
            </li>
          ))}
        </ol>
      ) : (
        <ul className="ui-editorial-list">
          {block.items.map((item, index) => (
            <li key={index} className="ui-editorial-space">
              {item}
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div
          className="table-scroll ui-editorial-scroll"
          tabIndex={0}
          role="region"
          aria-label={
            block.caption ||
            uiCopy("articlepage-comparison-table", article.locale === "sv")
          }
        >
          <Table container={false} className="ui-editorial-table">
            {block.caption && (
              <TableCaption className="ui-editorial-caption">
                {block.caption}
              </TableCaption>
            )}
            <TableHeader>
              <TableRow>
                {block.headers.map((head, index) => (
                  <TableHead
                    key={index}
                    scope="col"
                    className="ui-editorial-cell"
                  >
                    {head}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {block.rows.map((row, index) => (
                <TableRow key={index}>
                  {row.map((cell, column) => (
                    <TableCell key={column} className="ui-editorial-cell">
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      );
    case "example":
      return <Example id={block.id} locale={article.locale} />;
  }
}
function HighlightedTitle({ title }: { title: string }) {
  const term =
    title.match(
      /LIX|readability|counters|reading|contrast|palette|scan|accessibility|WCAG|detector|businesses|läsbarhet|ordräknare|lästid|kontrast[^ ]*|tillgänglighet[^ ?]*|AI-detektor|företag/i,
    )?.[0] ||
    title.split(" ").at(-1) ||
    title;
  const index = title.indexOf(term);
  return (
    <>
      {title.slice(0, index)}
      <mark className="lg-highlight">{term}</mark>
      {title.slice(index + term.length)}
    </>
  );
}
function date(value: string, locale: ArticleLocale) {
  return new Intl.DateTimeFormat(uiCopy("articlepage-en-gb", locale === "sv"), {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(value));
}
export default function ArticlePage({ article }: { article: Article }) {
  if (!isPublishedArticle(article)) notFound();
  const sv = article.locale === "sv";
  const related = relatedPublishedArticles(article);
  const tools = article.relatedTools.flatMap((slug) => {
    const tool = findTool(slug);
    return tool?.ready &&
      (tool.dependency !== "worker" ||
        !process.env.VERCEL ||
        process.env.LEGIBLY_URL_TOOLS_ENABLED === "true")
      ? [tool]
      : [];
  });
  return (
    <main className="lg-article-page" lang={article.locale}>
      <a className="legibly-skip-link" href="#article">
        {uiCopy("articlepage-skip-to-article", sv)}
      </a>

      <article
        id="article"
        className="legibly-stack editorial lg-article-content ui-editorial-content"
      >
        <header className="legibly-stack lg-article-heading">
          <h1>
            <HighlightedTitle title={article.title} />
          </h1>
          <p className="body-large">{article.description}</p>
          <div className="report-small report-muted">
            {article.publishedAt && (
              <p>
                {uiCopy("articlepage-published", sv)}
                <time dateTime={article.publishedAt}>
                  {date(article.publishedAt, article.locale)}
                </time>
              </p>
            )}
            {article.updatedAt && (
              <p>
                {uiCopy("articlepage-substantively-updated", sv)}
                <time dateTime={article.updatedAt}>
                  {date(article.updatedAt, article.locale)}
                </time>
              </p>
            )}
            {article.author && (
              <p>
                {uiCopy("articlepage-author", sv)}
                {article.author.url ? (
                  <a href={article.author.url}>{article.author.name}</a>
                ) : (
                  article.author.name
                )}
              </p>
            )}
            {article.reviewer && (
              <p>
                {uiCopy("articlepage-reviewer", sv)}
                {article.reviewer.name} · {article.reviewer.description}
              </p>
            )}
          </div>
        </header>
        {article.blocks.map((block, index) => (
          <Block
            key={`${block.type}-${index}`}
            block={block}
            article={article}
          />
        ))}
        {(tools.length > 0 || related.length > 0) && (
          <footer className="legibly-stack ui-editorial-related">
            {tools.length > 0 && (
              <section>
                <h2>{uiCopy("articlepage-use-the-tool", sv)}</h2>
                <ul className="ui-editorial-link-list">
                  {tools.map((tool) => (
                    <li key={tool.slug}>
                      <Link
                        href={toolPath(tool.slug)}
                        data-analytics-article={article.id}
                        data-analytics-tool={tool.id}
                      >
                        {tool.title[article.locale]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {related.length > 0 && (
              <section>
                <h2>{uiCopy("articlepage-related-reading", sv)}</h2>
                <ul className="ui-editorial-link-list">
                  {related.map((item) => (
                    <li key={item.id}>
                      <Link href={articlePath(item)}>{item.title}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </footer>
        )}
        <section
          className="legibly-stack"
          aria-label={uiCopy("articlepage-source-list", sv)}
        >
          <h2>{uiCopy("articlepage-sources-2", sv)}</h2>
          <ol className="ui-editorial-list">
            {article.sources.map((source) => (
              <li
                key={source.id}
                id={`source-${source.id}`}
                className="ui-editorial-space"
              >
                <a href={source.url}>{source.title}</a>
              </li>
            ))}
          </ol>
        </section>
      </article>
      <PublicSponsorSlot
        pathname={articlePath(article)}
        placement="article-footer"
        locale={article.locale}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: structuredJson(articleStructuredData(article)),
        }}
      />
    </main>
  );
}

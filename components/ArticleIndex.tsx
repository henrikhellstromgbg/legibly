import { pageCopy } from "@/lib/i18n/page-copy";
import { MarkedText } from "@/components/patterns/marked-text";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { socialMetadata } from "@/lib/social";
import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import type { ArticleLocale } from "@/content/article-types";
import GuideDirectory from "@/components/GuideDirectory";
import {
  ARTICLE_CATEGORIES,
  articleIndexPath,
  articlePath,
  publishedArticles,
} from "@/lib/articles";
import { guideReadingMinutes, guideTopic } from "@/lib/guide-directory";
import { localeForHeaders, publicDomainsReady, siteOrigin } from "@/lib/site";
import "@/components/patterns/catalogue.css";

export type ArticleSearchParams = Record<string, string | string[] | undefined>;
export function articleQuery(values: ArticleSearchParams) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    for (const part of Array.isArray(value)
      ? value
      : value === undefined
        ? []
        : [value])
      query.append(key, part);
  return query.size ? `?${query}` : "";
}
export async function articleIndexMetadata(): Promise<Metadata> {
  const locale = localeForHeaders(await headers());
  const languages = Object.fromEntries(
    publicDomainsReady()
      .filter((language) => publishedArticles(language).length > 0)
      .map((language) => [
        language,
        `${siteOrigin(language)}${articleIndexPath(language)}`,
      ]),
  );
  const title = uiCopy(
    "articleindex-readability-and-accessibility-guides-legibly",
    locale === "sv",
  );
  const description = uiCopy(
    "articleindex-practical-examples-for-writing-contrast-and-website-accessibility-clear-methods-so",
    locale === "sv",
  );
  return {
    title,
    description,
    ...socialMetadata(locale, title, description, articleIndexPath(locale)),
    alternates: {
      canonical: `${siteOrigin(locale)}${articleIndexPath(locale)}`,
      languages,
    },
  };
}
export async function renderArticleIndex(
  prefix: "guides" | "guider",
  searchParams?: Promise<ArticleSearchParams>,
) {
  const locale = localeForHeaders(await headers()),
    query = searchParams ? await searchParams : {};
  if (`/${prefix}` !== articleIndexPath(locale))
    permanentRedirect(articleIndexPath(locale) + articleQuery(query));
  return (
    <ArticleIndex
      locale={locale}
      initialQuery={typeof query.q === "string" ? query.q.slice(0, 100) : ""}
      initialTopic={guideTopic(query.topic)}
    />
  );
}
export default function ArticleIndex({
  locale,
  initialQuery = "",
  initialTopic = "all",
}: {
  locale: ArticleLocale;
  initialQuery?: string;
  initialTopic?: ReturnType<typeof guideTopic>;
}) {
  const sv = locale === "sv",
    articles = publishedArticles(locale);
  const guides = articles.map((article) => ({
    id: article.id,
    path: articlePath(article),
    title: article.title,
    description: article.description,
    category: article.category,
    minutes: guideReadingMinutes(article),
  }));
  return (
    <main className="lg-catalogue-page" lang={locale}>
      <a className="legibly-skip-link" href="#articles">
        {uiCopy("articleindex-skip-to-guides", sv)}
      </a>
      <section className="lg-catalogue-intro lg-catalogue-container">
        <h1>
          <MarkedText>{pageCopy[locale].guides}</MarkedText>
        </h1>
        <p>
          {uiCopy(
            "articleindex-practical-explanations-for-writing-contrast-and-common-accessibility-issues-read-t",
            sv,
          )}
        </p>
      </section>
      <div
        id="articles"
        className="lg-catalogue-main lg-catalogue-container"
        tabIndex={-1}
      >
        {guides.length ? (
          <GuideDirectory
            categories={ARTICLE_CATEGORIES}
            guides={guides}
            locale={locale}
            initialQuery={initialQuery}
            initialTopic={initialTopic}
          />
        ) : (
          <p>
            {uiCopy(
              "articleindex-no-guides-have-been-published-yet-drafts-appear-only-after-sources-and-examples-ha",
              sv,
            )}
          </p>
        )}
      </div>
    </main>
  );
}

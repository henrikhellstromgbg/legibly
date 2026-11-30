"use client";
import { sharedText } from "@/lib/i18n/shared-text";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SingleChoice } from "@/components/patterns/single-choice";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  filterGuides,
  type GuideSummary,
  type GuideTopic,
} from "@/lib/guide-filter";
import type { ArticleLocale } from "@/content/article-types";

export default function GuideDirectory({
  guides,
  locale,
  categories,
  initialQuery = "",
  initialTopic = "all",
}: {
  guides: GuideSummary[];
  locale: ArticleLocale;
  categories: Record<GuideSummary["category"], Record<ArticleLocale, string>>;
  initialQuery?: string;
  initialTopic?: GuideTopic;
}) {
  const sv = locale === "sv";
  const [query, setQuery] = useState(initialQuery),
    [topic, setTopic] = useState<GuideTopic>(initialTopic);
  const filtered = useMemo(
    () => filterGuides(guides, query, topic, locale),
    [guides, query, topic, locale],
  );
  const featured =
    filtered.find((guide) => guide.id === "eaa-scope") ||
    (query || topic !== "all"
      ? undefined
      : guides.find((guide) => guide.id === "automated-scan-scope"));
  function update(nextQuery: string, nextTopic: GuideTopic) {
    setQuery(nextQuery);
    setTopic(nextTopic);
    const url = new URL(window.location.href);
    if (nextQuery.trim()) url.searchParams.set("q", nextQuery.trim());
    else url.searchParams.delete("q");
    if (nextTopic !== "all") url.searchParams.set("topic", nextTopic);
    else url.searchParams.delete("topic");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }
  return (
    <div className="lg-guide-directory">
      <form
        role="search"
        className="lg-catalogue-search"
        onSubmit={(event) => event.preventDefault()}
      >
        <Label htmlFor="guide-query">
          {uiCopy("guidedirectory-search-guides", sv)}
          <Input
            id="guide-query"
            name="q"
            type="search"
            placeholder={uiCopy("guidedirectory-for-example-contrast", sv)}
            maxLength={100}
            value={query}
            onChange={(event) => update(event.target.value, topic)}
          />
        </Label>
      </form>
      <SingleChoice
        presentation="filter"
        className="lg-filter-chips"
        label={uiCopy("guidedirectory-filter-by-topic", sv)}
        value={topic}
        onChange={(value) => update(query, value as GuideTopic)}
        options={[
          { value: "all", label: uiCopy("guidedirectory-all", sv) },
          ...Object.entries(categories).map(([value, labels]) => ({
            value,
            label: labels[locale],
          })),
        ]}
      />
      {featured && (
        <Link className="lg-featured-guide" href={featured.path}>
          <div className="lg-featured-guide-symbol" aria-hidden="true">
            <span className="lg-highlight">
              {featured.id === "eaa-scope" ? "EAA" : "Aa"}
            </span>
          </div>
          <div>
            <p className="lg-featured-guide-meta">
              {categories[featured.category][locale]} ·{" "}
              {uiCopy("guidedirectory-about", sv)} {featured.minutes}{" "}
              {sharedText["guidedirectory-min"]}
            </p>
            <h2>{featured.title}</h2>
            <p>{featured.description}</p>
          </div>
        </Link>
      )}
      <section aria-labelledby="guide-results-heading">
        <div className="lg-results-heading">
          <h2 id="guide-results-heading">
            {query || topic !== "all"
              ? uiCopy("guidedirectory-matching-guides", sv)
              : uiCopy("guidedirectory-all-guides", sv)}
          </h2>
          <p role="status">
            {filtered.length} {uiCopy("guidedirectory-guides", sv)}
          </p>
        </div>
        {filtered.length ? (
          <ul className="lg-guide-list">
            {filtered.map((guide) => (
              <li key={guide.id}>
                <Link href={guide.path}>
                  <span className="lg-guide-topic">
                    {categories[guide.category][locale]}
                  </span>
                  <span className="lg-guide-title">{guide.title}</span>
                  <span className="lg-guide-time">
                    {uiCopy("guidedirectory-about-2", sv)} {guide.minutes}{" "}
                    {sharedText["guidedirectory-min"]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="lg-catalogue-empty">
            {uiCopy(
              "guidedirectory-no-guides-match-try-another-word-or-choose-all",
              sv,
            )}
          </p>
        )}
      </section>
    </div>
  );
}

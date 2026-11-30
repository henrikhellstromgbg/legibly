"use client";
import { sharedText } from "@/lib/i18n/shared-text";
import { uiCopy } from "@/lib/i18n/ui-copy";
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
  initialTopic = "all",
}: {
  guides: GuideSummary[];
  locale: ArticleLocale;
  categories: Record<GuideSummary["category"], Record<ArticleLocale, string>>;
  initialTopic?: GuideTopic;
}) {
  const sv = locale === "sv";
  const [topic, setTopic] = useState<GuideTopic>(initialTopic);
  const filtered = useMemo(
    () => filterGuides(guides, "", topic, locale),
    [guides, topic, locale],
  );
  function update(nextTopic: GuideTopic) {
    setTopic(nextTopic);
    const url = new URL(window.location.href);
    url.searchParams.delete("q");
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
      <SingleChoice
        presentation="filter"
        className="lg-filter-chips"
        label={uiCopy("guidedirectory-filter-by-topic", sv)}
        value={topic}
        onChange={(value) => update(value as GuideTopic)}
        options={[
          { value: "all", label: uiCopy("guidedirectory-all", sv) },
          ...Object.entries(categories).map(([value, labels]) => ({
            value,
            label: labels[locale],
          })),
        ]}
      />
      <section aria-labelledby="guide-results-heading">
        <div className="lg-results-heading">
          <h2 id="guide-results-heading">
            {topic !== "all"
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

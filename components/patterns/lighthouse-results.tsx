"use client";

import { Fragment, useId } from "react";
import type { PageScan } from "@/lib/scan-types";
import type { LighthouseResult } from "@/lib/lighthouse-types";
import { reportScopeText } from "@/lib/report-presentation";
import {
  lighthouseCategoryLabels,
  lighthouseCopy,
  lighthouseMetricLabels,
  lighthouseDateLabel,
  lighthouseScoreLabel,
  lighthouseMetricLabel,
} from "@/lib/i18n/lighthouse-copy";
import "./lighthouse-results.css";

type Language = "sv" | "en";

/** Only the inline link/code forms emitted by Lighthouse; all other source text stays escaped. */
function LighthouseText({ text }: { text: string }) {
  return text.split(/(`[^`\n]+`|(?<!!)\[[^\]\n]+\]\(https:\/\/[^\s()]+\))/g).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={index}>{part.slice(1, -1)}</code>;
    const link = /^\[([^\]\n]+)\]\((https:\/\/[^\s()]+)\)$/.exec(part);
    if (link) {
      try {
        const url = new URL(link[2]);
        if (url.protocol === "https:" && !url.username && !url.password) return <a key={index} href={url.href} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
      } catch { /* Unsupported destinations remain visible source text. */ }
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function LighthouseResults({ pages, lang }: { pages: PageScan[]; lang: Language }) {
  const uid = useId();
  const tested = pages.filter((page): page is PageScan & { lighthouse: LighthouseResult } => !!page.lighthouse);
  if (!tested.length) return null;
  const t = lighthouseCopy[lang];
  return (
    <section className="lighthouse-results" data-lighthouse-results aria-labelledby={`${uid}-title`}>
      <h2 id={`${uid}-title`}>{t.title}</h2>
      <p className="lighthouse-note">{t.labNote}</p>
      {tested.map((page, index) => {
        const result = page.lighthouse;
        return (
          <section className="lighthouse-page" data-lighthouse-status={result.status} key={`${page.url}-${page.viewport.name}-${index}`} aria-labelledby={`${uid}-page-${index}`}>
            <h3 id={`${uid}-page-${index}`}>{result.finalUrl || result.requestedUrl}</h3>
            <dl className="lighthouse-metadata">
              <div><dt>{t.engine}</dt><dd>{t.title} {result.version || t.unknown}</dd></div>
              <div><dt>{t.date}</dt><dd><time dateTime={Number.isNaN(Date.parse(result.fetchedAt)) ? undefined : result.fetchedAt}>{lighthouseDateLabel(result.fetchedAt, lang)}</time></dd></div>
              <div><dt>{t.viewport}</dt><dd>{result.viewport === "mobile" ? t.mobile : t.desktop} · {page.viewport.width} × {page.viewport.height}</dd></div>
              {result.finalUrl && result.requestedUrl !== result.finalUrl && <div><dt>{t.requested}</dt><dd>{result.requestedUrl}</dd></div>}
            </dl>
            {result.status === "unavailable" ? (
              <div className="lighthouse-unavailable" role="status">
                <p>{t.unavailable}</p>
                {result.error && <p>{reportScopeText(result.error, lang)}</p>}
              </div>
            ) : (
              <>
                <h4>{t.scores}</h4>
                <dl className="lighthouse-scores" aria-label={t.scores}>
                  {result.categories.map((category) => (
                    <div key={category.id} data-lighthouse-category={category.id}>
                      <dt>{lighthouseCategoryLabels[category.id][lang]}</dt>
                      <dd><strong>{lighthouseScoreLabel(category.score, lang)}</strong></dd>
                    </div>
                  ))}
                </dl>
                <p className="lighthouse-note">{t.accessibilityNote}</p>
                <section className="lighthouse-metrics" aria-labelledby={`${uid}-metrics-${index}`}>
                  <h4 id={`${uid}-metrics-${index}`}>{t.metrics}</h4>
                  <dl>
                    {result.metrics.map((metric) => (
                      <div key={metric.id} data-lighthouse-metric={metric.id}>
                        <dt>{lighthouseMetricLabels[metric.id][lang]}</dt>
                        <dd>{lighthouseMetricLabel(metric, lang)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
                {result.diagnostics.length > 0 && (
                  <section className="lighthouse-diagnostics" aria-labelledby={`${uid}-diagnostics-${index}`}>
                    <h4 id={`${uid}-diagnostics-${index}`}>{t.diagnostics}</h4>
                    <ul>{result.diagnostics.map((diagnostic) => (
                      <li key={diagnostic.id}>
                        <strong><LighthouseText text={diagnostic.title} /></strong>
                        {diagnostic.displayValue && <p>{diagnostic.displayValue}</p>}
                        {diagnostic.description && <p><LighthouseText text={diagnostic.description} /></p>}
                      </li>
                    ))}</ul>
                  </section>
                )}
              </>
            )}
            {result.warnings.length > 0 && (
              <section className="lighthouse-warnings" aria-labelledby={`${uid}-warnings-${index}`}>
                <h4 id={`${uid}-warnings-${index}`}>{t.warnings}</h4>
                <ul>{result.warnings.map((warning, warningIndex) => <li key={warningIndex}>{reportScopeText(warning, lang)}</li>)}</ul>
              </section>
            )}
          </section>
        );
      })}
    </section>
  );
}

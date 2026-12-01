"use client";
import { sharedText } from "@/lib/i18n/shared-text";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  reportWords as words,
  reportImpactLabels as impactLabels,
} from "@/lib/i18n/report-copy";
import { uiCopy } from "@/lib/i18n/ui-copy";

import { ScanDisclosure } from "@/components/patterns/scan-disclosure";
import { LighthouseResults } from "@/components/patterns/lighthouse-results";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import "@/components/patterns/scan-controls.css";
import { Button } from "@/components/ui/button";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import type {
  Evidence,
  Finding,
  FindingGroup,
  Impact,
  ScanReport,
} from "@/lib/scan-types";
import {
  REPORT_AREAS,
  REPORT_AREA_LABELS,
  reportArea,
  reportAreaCounts,
  reportFindingDescription,
  reportGuidePath,
  reportSeverityCounts,
  reportScopeText,
  reportToolPath,
  type ReportFilter,
} from "@/lib/report-presentation";
import "@/components/patterns/report.css";

type Language = "sv" | "en";
type ReportProps = {
  report: ScanReport;
  lang?: Language;
  onRescan?: () => void;
  rescanPending?: boolean;
  onToolOpen?: (slug: string) => void;
  onShare?: () => void;
  shareNotice?: string;
};

function dateLabel(value: string, language: Language) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? value
    : `${new Intl.DateTimeFormat(language === "sv" ? "sv-SE" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(date)} UTC`;
}
function displayUrl(value: string) {
  try {
    const url = new URL(value);
    return `${url.host}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return value;
  }
}
function UrlHeading({ value }: { value: string }) {
  let url: URL | null;
  try {
    url = new URL(value);
  } catch {
    url = null;
  }
  return url ? (
    <>
      <mark className="lg-highlight">{url.host}</mark>
      {url.pathname === "/" ? "" : url.pathname}
    </>
  ) : (
    <>{value}</>
  );
}
function EvidenceList({ nodes, lang }: { nodes: Evidence[]; lang: Language }) {
  const t = words[lang];
  return (
    <div className="lg-report-evidence-list">
      {nodes.map((node, index) => (
        <div
          className="lg-report-evidence"
          key={`${node.target.join("|")}-${index}`}
        >
          <p className="lg-report-label">{t.selector}</p>
          <pre tabIndex={0}>
            <code>{node.target.join(" → ") || t.unknown}</code>
          </pre>
          <p className="lg-report-label">{t.snippet}</p>
          <pre tabIndex={0}>
            <code>{node.html}</code>
          </pre>
          {node.failureSummary && (
            <>
              <p className="lg-report-label">{t.reason}</p>
              <p className="lg-report-technical">{node.failureSummary}</p>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
function ReviewCheck({ finding, lang }: { finding: Finding; lang: Language }) {
  const t = words[lang];
  return (
    <ScanDisclosure
      title={
        <>
          {finding.title}{" "}
          <span>
            ({finding.count} {t.affected})
          </span>
        </>
      }
      className="lg-report-check"
    >
      <div className="lg-report-check-body">
        <p>{finding.description}</p>
        <p>
          <strong>{t.guidance}:</strong> {finding.guidance[lang]}
        </p>
        <a href={finding.helpUrl} target="_blank" rel="noopener noreferrer">
          {t.reference}: {finding.id}
        </a>
        <EvidenceList nodes={finding.nodes} lang={lang} />
      </div>
    </ScanDisclosure>
  );
}
function IssueCard({
  group,
  report,
  lang,
  onToolOpen,
}: {
  group: FindingGroup;
  report: ScanReport;
  lang: Language;
  onToolOpen?: (slug: string) => void;
}) {
  const t = words[lang],
    area = reportArea(group.ruleId),
    impact = group.impact || "unknown";
  const tool = reportToolPath(group.ruleId),
    description = reportFindingDescription(report, group);
  const firstNode = group.occurrences.flatMap(
    (occurrence) => occurrence.nodes,
  )[0];
  return (
    <Card asChild>
      <article className="lg-report-issue">
        <div className="lg-report-issue-meta">
          <Badge
            variant="outline"
            className={`lg-report-pill lg-report-impact-${impact}`}
          >
            {impactLabels[impact][lang]}
          </Badge>
          <span>
            {REPORT_AREA_LABELS[area][lang]} · {group.affectedElements}{" "}
            {t.affected}
          </span>
        </div>
        <h3>{group.title}</h3>
        {description && <p className="lg-report-description">{description}</p>}
        {firstNode && (
          <pre className="lg-report-snippet" tabIndex={0}>
            <code>{firstNode.html}</code>
          </pre>
        )}
        <div className="lg-report-issue-links">
          <Link href={reportGuidePath(group.ruleId, lang)}>{t.guide}</Link>
          {tool &&
            (onToolOpen ? (
              <Button
                variant="link"
                type="button"
                size="inline"
                className="lg-report-tool-button"
                onClick={() => onToolOpen(tool.slice("/tools/".length))}
              >
                {group.ruleId.includes("contrast") ? t.contrast : t.tool}
              </Button>
            ) : (
              <Link href={tool}>
                {group.ruleId.includes("contrast") ? t.contrast : t.tool}
              </Link>
            ))}
        </div>
        <ScanDisclosure title={<>{t.show}</>} className="lg-report-captured">
          <div className="lg-report-check-body">
            <p>{t.showNote}</p>
            <p>
              <strong>{t.guidance}:</strong> {group.guidance[lang]}
            </p>
            <p>
              <a href={group.helpUrl} target="_blank" rel="noopener noreferrer">
                {t.reference}: {group.ruleId}
              </a>
            </p>
            <p>
              <strong>{t.tags}:</strong> {group.tags.join(", ")}
            </p>
            {group.occurrences.map((occurrence, index) => (
              <section
                className="lg-report-occurrence"
                key={`${occurrence.url}-${occurrence.viewport}-${occurrence.state}-${index}`}
              >
                <h4>{occurrence.url}</h4>
                <p>
                  {t[occurrence.viewport]} ·{" "}
                  {occurrence.state === "initial page state"
                    ? t.initial
                    : occurrence.state}{" "}
                  · {occurrence.count} {t.affected}
                </p>
                <EvidenceList nodes={occurrence.nodes} lang={lang} />
              </section>
            ))}
          </div>
        </ScanDisclosure>
      </article>
    </Card>
  );
}

export default function ReportView({
  report,
  lang = "sv",
  onRescan,
  rescanPending = false,
  onToolOpen,
  onShare,
  shareNotice,
}: ReportProps) {
  const t = words[lang],
    uid = useId(),
    [filter, setFilter] = useState<ReportFilter>("all");
  const scopeDetails = useRef<HTMLDivElement>(null);
  const areas = reportAreaCounts(report.groups),
    severity = reportSeverityCounts(report.groups);
  const filtered = report.groups.filter(
    (group) => filter === "all" || reportArea(group.ruleId) === filter,
  );
  const first = report.pages[0],
    primaryUrl = first?.finalUrl || report.scope.selectedUrls[0] || "";
  const impactTiles: (Impact | "unknown")[] = [
    "critical",
    "serious",
    "moderate",
    ...(severity.minor ? ["minor" as const] : []),
    ...(severity.unknown ? ["unknown" as const] : []),
  ];
  function showScope() {
    const details = scopeDetails.current;
    if (!details) return;
    requestAnimationFrame(() => {
      details.focus({ preventScroll: true });
      details.scrollIntoView({ block: "start", behavior: "auto" });
    });
  }
  function downloadReport() {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = `legibly-report-${report.createdAt.slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <article className="lg-report" lang={lang}>
      <header className="lg-report-intro">
        <div>
          <h1>{primaryUrl ? <UrlHeading value={primaryUrl} /> : t.title}</h1>
          <p>
            {report.pages.length === 1 && first
              ? `${t[first.viewport.name]} ${first.viewport.width} × ${first.viewport.height} · `
              : `${report.scope.selectedUrls.length} ${t.pages} · `}
            {t.scanned}{" "}
            <time dateTime={report.createdAt}>
              {dateLabel(report.createdAt, lang)}
            </time>
          </p>
          <p className="lg-report-small">
            {[
              ...new Set(
                report.pages.map(
                  (page) => `${page.engine.name} ${page.engine.version}`,
                ),
              ),
            ].join(", ")}{" "}
            ·{" "}
            {[
              ...new Set(
                report.pages.map((page) =>
                  page.state === "initial page state" ? t.initial : page.state,
                ),
              ),
            ].join(", ")}
          </p>
        </div>
        <div className="lg-report-actions">
          {onShare && (
            <Button
              size="control"
              variant="outline"
              type="button"
              onClick={onShare}
            >
              {uiCopy("reportview-copy-report-link", lang === "sv")}
            </Button>
          )}
          {onRescan && (
            <Button
              size="control"
              variant="outline"
              type="button"
              onClick={onRescan}
              disabled={rescanPending}
            >
              {rescanPending ? t.scanning : t.rescan}
            </Button>
          )}
          <Button
            size="control"
            variant="default"
            type="button"
            onClick={downloadReport}
          >
            {t.download}
          </Button>
        </div>
      </header>
      {shareNotice && (
        <p role="status" className="lg-report-small">
          {shareNotice}
        </p>
      )}
      {report.summary.completed > 0 && report.pages.some((page) => page.coverage === "partial") && (
        <p className="lg-report-notice lg-report-partial">{t.partial}</p>
      )}
      {report.summary.completed > 0 && (
        <>
          <section className="lg-report-tiles" aria-label={t.severity}>
            {impactTiles.map((impact) => (
              <div
                className={`lg-report-tile lg-report-tile-${impact}`}
                key={impact}
              >
                <p>{impactLabels[impact][lang]}</p>
                <strong>{severity[impact]}</strong>
              </div>
            ))}
            <div className="lg-report-tile lg-report-tile-passed">
              <p>{t.passed}</p>
              <strong>{report.summary.passedChecks}</strong>
            </div>
          </section>
          <p className="lg-report-small lg-report-muted">{t.grouped}</p>
          {(report.summary.reviewChecks > 0 || report.summary.failed > 0) && (
            <p className="lg-report-facts lg-report-small">
              {report.summary.reviewChecks > 0 && (
                <Button
                  variant="link"
                  type="button"
                  size="inline"
                  className="lg-report-scope-trigger"
                  onClick={showScope}
                >
                  {t.review}: {report.summary.reviewChecks}
                </Button>
              )}
              {report.summary.failed > 0 && (
                <Button
                  variant="link"
                  type="button"
                  size="inline"
                  className="lg-report-scope-trigger"
                  onClick={showScope}
                >
                  {t.failed}: {report.summary.failed}
                </Button>
              )}
            </p>
          )}
          <div className="lg-report-layout">
            <nav className="lg-report-areas" aria-label={t.areas}>
              <RadioGroup
                className="scan-report-filters"
                value={filter}
                onValueChange={(value) => setFilter(value as ReportFilter)}
                aria-label={t.areas}
              >
                {(["all", ...REPORT_AREAS] as const).map((area) => (
                  <Label
                    className="scan-report-filter"
                    key={area}
                    htmlFor={`${uid}-area-${area}`}
                  >
                    <RadioGroupItem id={`${uid}-area-${area}`} value={area} />
                    <span>
                      {area === "all" ? t.all : REPORT_AREA_LABELS[area][lang]}
                    </span>
                    <span>{areas[area]}</span>
                  </Label>
                ))}
              </RadioGroup>
            </nav>
            <section
              className="lg-report-issues"
              aria-labelledby={`${uid}-findings`}
            >
              <h2 id={`${uid}-findings`} className="lg-report-section-heading">
                {t.findings}
              </h2>
              <p className="lg-report-small lg-report-muted" role="status">
                {filtered.length} {t.visible}
              </p>
              {!report.groups.length ? (
                <p className="lg-report-notice">
                  {t.noFindings} {t.limitations}
                </p>
              ) : !filtered.length ? (
                <p className="lg-report-notice">{t.noArea}</p>
              ) : (
                filtered.map((group) => (
                  <IssueCard
                    key={group.key}
                    group={group}
                    report={report}
                    lang={lang}
                    onToolOpen={onToolOpen}
                  />
                ))
              )}
            </section>
          </div>
        </>
      )}
      <LighthouseResults pages={report.pages.filter(page => page.status === "completed" || page.lighthouse?.status === "completed")} lang={lang} />
      <ScanDisclosure
        title={<>{report.summary.completed ? t.details : t.failed}</>}
        heading
        className="lg-report-scope"
        ref={scopeDetails}
        tabIndex={-1}
        id={`${uid}-scope`}
      >
        <div className="lg-report-scope-body">
          {report.summary.completed > 0 && (
            <>
              <p className="lg-report-muted">
                {t.countNote} {t.engineLanguage}
              </p>
              <dl className="lg-report-summary">
                <div>
                  <dt>{t.completed}</dt>
                  <dd>{report.summary.completed}</dd>
                </div>
                <div>
                  <dt>{t.failed}</dt>
                  <dd>{report.summary.failed}</dd>
                </div>
                <div>
                  <dt>{t.rules}</dt>
                  <dd>{report.summary.failedRules}</dd>
                </div>
                <div>
                  <dt>{t.elements}</dt>
                  <dd>{report.summary.affectedElements}</dd>
                </div>
                <div>
                  <dt>{t.review}</dt>
                  <dd>{report.summary.reviewChecks}</dd>
                </div>
              </dl>
              <ScanDisclosure
                title={
                  <>
                    {t.selected} ({report.scope.selectedUrls.length})
                  </>
                }
                className="lg-report-check"
              >
                <div className="lg-report-check-body">
                  <p>
                    <strong>{t.viewport}:</strong>{" "}
                    {report.scope.viewports
                      .map((viewport) => t[viewport])
                      .join(", ")}
                  </p>
                  <p>
                    <strong>{t.state}:</strong>{" "}
                    {report.scope.states
                      .map((state) =>
                        state === "initial page state" ? t.initial : state,
                      )
                      .join(", ")}
                  </p>
                  <ul>
                    {report.scope.selectedUrls.map((url) => (
                      <li key={url}>
                        <code>{url}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              </ScanDisclosure>
              {report.scope.notTested.length > 0 && (
                <ScanDisclosure
                  title={<>{t.untested}</>}
                  className="lg-report-check"
                >
                  <div className="lg-report-check-body">
                    <ul>
                      {report.scope.notTested.map((item, index) => (
                        <li key={`${item}-${index}`}>{reportScopeText(item, lang)}</li>
                      ))}
                    </ul>
                  </div>
                </ScanDisclosure>
              )}
            </>
          )}
          {report.pages.map((page, index) => (
            <section
              className="lg-report-page"
              key={`${page.url}-${page.viewport.name}-${page.state}-${index}`}
            >
              {report.pages.length > 1 && <h3>{displayUrl(page.url)}</h3>}
              <dl className="lg-report-metadata">
                <div>
                  <dt>{t.original}</dt>
                  <dd>{page.url}</dd>
                </div>
                <div>
                  <dt>{t.final}</dt>
                  <dd>{page.finalUrl || t.unknown}</dd>
                </div>
                {report.pages.length > 1 && (
                  <>
                    <div>
                      <dt>{t.scanned}</dt>
                      <dd>
                        <time dateTime={page.scannedAt}>
                          {dateLabel(page.scannedAt, lang)}
                        </time>
                      </dd>
                    </div>
                    <div>
                      <dt>{t.viewport}</dt>
                      <dd>
                        {t[page.viewport.name]} · {page.viewport.width} ×{" "}
                        {page.viewport.height} {sharedText["reportview-px"]}
                      </dd>
                    </div>
                    <div>
                      <dt>{t.state}</dt>
                      <dd>
                        {page.state === "initial page state"
                          ? t.initial
                          : page.state}
                      </dd>
                    </div>
                    <div>
                      <dt>{t.engine}</dt>
                      <dd>
                        {page.engine.name} {page.engine.version}
                      </dd>
                    </div>
                  </>
                )}
                {page.status === "completed" && (
                  <>
                    <div>
                      <dt>{t.tags}</dt>
                      <dd>{page.engine.tags.join(", ")}</dd>
                    </div>
                    <div>
                      <dt>{t.coverage}</dt>
                      <dd>
                        {page.coverage === "complete"
                          ? t.complete
                          : page.coverage === "partial"
                            ? t.partialLabel
                            : t.unknown}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
              {page.status !== "completed" ? (
                <div className="lg-report-notice" role="status">
                  <strong>
                    {page.status === "timeout"
                      ? t.timeout
                      : page.status === "blocked"
                        ? t.blocked
                        : t.failedPage}
                  </strong>
                  <p>{page.error ? reportScopeText(page.error, lang) : t.failureNotice}</p>
                </div>
              ) : (
                <>
                  <p className="lg-report-counts">
                    {page.failedRuleCount} {t.rules.toLowerCase()} ·{" "}
                    {page.affectedElementCount} {t.affected}
                  </p>
                  <section className="lg-report-review">
                    <h4>
                      {t.review} ({page.incomplete.length})
                    </h4>
                    <p>{t.reviewIntro}</p>
                    {page.incomplete.map((finding) => (
                      <ReviewCheck
                        key={finding.id}
                        finding={finding}
                        lang={lang}
                      />
                    ))}
                  </section>
                  <ScanDisclosure
                    title={
                      <>
                        {t.passed} ({page.passes.length})
                      </>
                    }
                    className="lg-report-check"
                  >
                    <div className="lg-report-check-body">
                      <p>{t.passedIntro}</p>
                      <ul>
                        {page.passes.map((check) => (
                          <li key={check.id}>
                            <strong>{check.id}</strong>: {check.title}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </ScanDisclosure>
                </>
              )}
            </section>
          ))}
          <p className="lg-report-small lg-report-muted">{t.shared}</p>
        </div>
      </ScanDisclosure>
      <footer className="lg-report-footnotes">
        {report.summary.completed > 0 && <p className="lg-report-scope-notice">{t.limitations}</p>}
        {onShare && (
          <p className="lg-report-small lg-report-muted">
            {uiCopy(
              "reportview-anyone-with-this-link-can-read-the-report-free-reports-expire-24-hours-after-start",
              lang === "sv",
            )}
          </p>
        )}
      </footer>
    </article>
  );
}

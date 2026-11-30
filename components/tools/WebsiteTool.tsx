"use client";
import { PUBLIC_HOSTS } from "@/lib/site";
import { Button as PrimitiveButton } from "@/components/ui/button";
import { sharedText } from "@/lib/i18n/shared-text";
import { AuditSelectOption } from "@/components/patterns/audit-controls";
import { Card } from "@/components/ui/card";
import { words, auditCopy } from "@/lib/i18n/audit-copy";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button as UIButton } from "@/components/ui/button";
import {
  AuditDisclosure as Disclosure,
  AuditDisclosureSummary as DisclosureSummary,
  AuditSelect,
  AuditRadioOptions,
} from "@/components/patterns/audit-controls";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

import {
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useMemo,
  type FormEvent,
} from "react";
import Link from "next/link";
import ReportView from "@/components/ReportView";
import dynamic from "next/dynamic";
import AuditToolPicker from "./AuditToolPicker";
import { trackMetric } from "@/lib/analytics";
import { findTool } from "@/lib/tool-registry";
import {
  canonicalTextLanguage,
  textLanguageInfo,
  textLanguageOptions,
} from "@/lib/text-languages";

import type { ScanReport, ViewportName } from "@/lib/scan-types";
import { ambiguousLink, headingWarnings } from "@/lib/page-inspection";
import type { LinkCheckBatch } from "@/lib/link-checker";
import { WebsiteContext } from "./WebsiteWorkspace";

const subscribeToHydration = () => () => {};
const ColourTool = dynamic(() => import("./ColourTool"));

function selectableLink(value: string) {
  try {
    const url = new URL(value);
    const path = decodeURIComponent(url.pathname);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      value.length <= 2048 &&
      !url.port &&
      !/\/(?:logout|log-out|signout|sign-out|unsubscribe|delete|remove|destroy|checkout|cart|basket|submit|purchase)(?:\/|$)/i.test(
        path,
      ) &&
      !/\.(?:pdf|zip|png|jpe?g|gif|webp|svg|avif|mp4|mp3|css|js|json|xml|woff2?|ttf|ico)$/i.test(
        path,
      ) &&
      ![...url.searchParams.keys()].some((key) =>
        /^(?:action|do|delete|remove|logout|token|nonce|password|session|auth|submit|add-to-cart)$/i.test(
          key,
        ),
      )
    );
  } catch {
    return false;
  }
}
function download(value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "legibly-page-inspection.json";
  link.click();
  URL.revokeObjectURL(url);
}
async function data(response: Response) {
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(result?.error || `Request failed (${response.status}).`);
  return result;
}
async function waitForPoll(signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, 1500);
    if (signal.aborted) cancel();
    else signal.addEventListener("abort", cancel, { once: true });
  });
}

export default function WebsiteTool({
  slug: initialSlug,
  lang,
  initialReport,
  initialCapability,
  initialAuditSlug = "accessibility-scan",
  hideScanForm = false,
}: {
  slug: string;
  lang: "sv" | "en";
  initialReport?: ScanReport;
  initialCapability?: { jobId: string; token: string };
  initialAuditSlug?: string;
  hideScanForm?: boolean;
}) {
  const [auditView, setAuditView] = useState(initialAuditSlug);
  const auditWorkspace = initialSlug === "accessibility-scan";
  const slug = auditWorkspace ? auditView : initialSlug;
  const t = words[lang],
    sv = lang === "sv",
    workspace = useContext(WebsiteContext);
  const selectedReport = initialReport ?? workspace?.saved?.report;
  const [report, setReport] = useState<ScanReport | null>(
    selectedReport ?? null,
  );
  const [capability, setCapability] = useState<{
    jobId: string;
    token: string;
  } | null>(
    initialCapability ||
      (!initialReport && workspace?.saved?.jobId && workspace.saved.token
        ? { jobId: workspace.saved.jobId, token: workspace.saved.token }
        : null),
  );
  const [url, setUrl] = useState(selectedReport?.scope.selectedUrls[0] ?? "");
  const [viewport, setViewport] = useState<ViewportName>(
    selectedReport?.scope.viewports[0] ?? "desktop",
  );
  const [exampleNotice, setExampleNotice] = useState(false);
  const [pending, setPending] = useState(false),
    [progress, setProgress] = useState(""),
    [error, setError] = useState("");
  const [selected, setSelected] = useState<string[]>([]),
    [checks, setChecks] = useState<LinkCheckBatch | null>(null);
  const [text, setText] = useState(
    selectedReport?.pages[0]?.inspection?.mainText.slice(0, 50000) ?? "",
  );
  const [textLanguage, setTextLanguage] = useState(""),
    [reading, setReading] = useState<Record<string, unknown> | null>(null);
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const analysisLanguages = useMemo(
    () =>
      hydrated
        ? textLanguageOptions(lang)
        : [
            { tag: "en", label: "English" },
            { tag: "sv", label: "Svenska" },
          ],
    [hydrated, lang],
  );
  const [customTextLanguage, setCustomTextLanguage] = useState(false),
    [languageDraft, setLanguageDraft] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );
  const remember = workspace?.remember;
  useEffect(() => {
    if (report) remember?.({ report, ...(capability || {}) });
  }, [report, capability, remember]);
  const page = report?.pages[0],
    inspection = page?.inspection;
  const capturedLinks = inspection
    ? [
        ...new Map(
          inspection.links
            .filter((link) => selectableLink(link.href))
            .map((link) => {
              const target = new URL(link.href);
              target.hash = "";
              return [target.href, { ...link, href: target.href }];
            }),
        ).values(),
      ]
    : [];
  const busyMessage = pending
    ? progress === "links"
      ? uiCopy("tools-websitetool-checking-selected-links", sv)
      : progress === "queued"
        ? t.queued
        : t.running
    : "";

  function setCompletedReport(value: ScanReport) {
    setReport(value);
    setText(value.pages[0]?.inspection?.mainText.slice(0, 50000) || "");
    setSelected([]);
    setChecks(null);
    setReading(null);
    const result = value.pages[0],
      toolId = findTool(initialSlug)?.id || 22;
    if (result?.status === "completed")
      trackMetric({ event: "tool_success", locale: lang, toolId });
    else
      trackMetric({
        event: "tool_error",
        locale: lang,
        toolId,
        code:
          result?.status === "timeout"
            ? "timeout"
            : result?.status === "blocked"
              ? "blocked"
              : "unavailable",
      });
  }
  async function scan(event?: FormEvent, targetValue = url) {
    event?.preventDefault();
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    workspace?.remember(null);
    setError("");
    setPending(true);
    setProgress("queued");
    setChecks(null);
    setReport(null);
    setCapability(null);
    setReading(null);
    setSelected([]);
    let validated = false;
    let target = targetValue.trim();
    if (!/^[a-z][a-z\d+.-]*:/i.test(target)) target = `https://${target}`;
    try {
      const parsed = new URL(target);
      if (
        !["http:", "https:"].includes(parsed.protocol) ||
        parsed.username ||
        parsed.password ||
        target.length > 2048
      )
        throw new Error(
          uiCopy("tools-websitetool-enter-a-valid-public-website-url", sv),
        );
      validated = true;
      const signal = AbortSignal.any([
        current.signal,
        AbortSignal.timeout(300000),
      ]);
      const queued = await data(
        await fetch("/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: parsed.href, viewport }),
          signal,
        }),
      );
      if (queued.schemaVersion === 1 && Array.isArray(queued.pages)) {
        setCompletedReport(queued);
        setCapability(null);
        return;
      }
      if (typeof queued.jobId !== "string" || typeof queued.token !== "string")
        throw new Error(
          uiCopy(
            "tools-websitetool-the-scan-queue-returned-an-unreadable-response",
            sv,
          ),
        );
      const cap = {
        jobId: queued.jobId as string,
        token: queued.token as string,
      };
      setCapability(cap);
      while (!signal.aborted) {
        await waitForPoll(signal);
        const state = await data(
          await fetch(`/api/scan?id=${encodeURIComponent(cap.jobId)}`, {
            cache: "no-store",
            headers: { Authorization: `Bearer ${cap.token}` },
            signal,
          }),
        );
        if (state.status === "completed" && state.report?.schemaVersion === 1) {
          setCompletedReport(state.report);
          break;
        }
        if (state.status === "failed") throw new Error(state.error || t.error);
        setProgress(state.status);
      }
    } catch (failure) {
      if (!current.signal.aborted) {
        setError(failure instanceof Error ? failure.message : t.error);
        trackMetric({
          event: "tool_error",
          locale: lang,
          toolId: findTool(initialSlug)?.id || 22,
          code: !validated
            ? "invalid_input"
            : failure instanceof DOMException && failure.name === "TimeoutError"
              ? "timeout"
              : "unavailable",
        });
      }
    } finally {
      if (!current.signal.aborted) setPending(false);
    }
  }
  async function checkSelectedLinks() {
    if (!capability || !selected.length) return;
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setError("");
    setPending(true);
    setProgress("links");
    try {
      const result = await data(
        await fetch("/api/links", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jobId: capability.jobId,
            token: capability.token,
            urls: selected,
          }),
          signal: AbortSignal.any([current.signal, AbortSignal.timeout(30000)]),
        }),
      );
      if (!current.signal.aborted) setChecks(result);
    } catch (failure) {
      if (!current.signal.aborted)
        setError(failure instanceof Error ? failure.message : t.error);
    } finally {
      if (!current.signal.aborted) setPending(false);
    }
  }
  async function analyse() {
    setError("");
    try {
      if (text.length > 50000) throw new Error(t.textLimit);
      if (!textLanguage || !text.trim()) return;
      const engine = await import("@/lib/text");
      const analysis = engine.analyzeText(text, textLanguage);
      const info = textLanguageInfo(textLanguage);
      const readability =
        info.readability === "lix"
          ? engine.lix(text)
          : info.readability === "english"
            ? engine.englishReadability(text)
            : {};
      setReading({
        ...analysis,
        ...readability,
        language: info.canonical,
        effectiveSegmentation: info.segmentation.locale,
        fallback: info.fallback,
      });
      trackMetric({ event: "tool_success", locale: lang, toolId: 28 });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t.error);
    }
  }
  function nameSource(value: string) {
    return value === "browser"
      ? t.browser
      : value === "not exposed"
        ? t.unexposed
        : t.estimate;
  }
  const relevantRules: Record<string, string[]> = {
    "image-alternatives": [
      "image-alt",
      "input-image-alt",
      "role-img-alt",
      "svg-img-alt",
    ],
    "link-text": ["link-name", "identical-links-same-purpose"],
    "form-labels": [
      "label",
      "select-name",
      "button-name",
      "aria-input-field-name",
      "input-button-name",
    ],
    "page-metadata": ["document-title", "html-has-lang", "html-lang-valid"],
  };
  const failures =
    page?.violations.filter((finding) =>
      relevantRules[slug]?.includes(finding.id),
    ) || [];

  const pageTools = [
    ["heading-outline", t.headings],
    ["image-alternatives", t.images],
    ["link-text", t.links],
    ["form-labels", t.forms],
    ["page-metadata", t.metadata],
    ["page-readability", uiCopy("tools-websitetool-readability", sv)],
    ["broken-links", uiCopy("tools-websitetool-broken-links", sv)],
  ];
  const metadataLabels: Record<string, string> = uiCopy(
    "tools-websitetool-metadata-field-labels",
    sv,
  );
  function headingPrompt(message: string) {
    if (/No exposed headings/.test(message))
      return uiCopy(
        "tools-websitetool-no-headings-found-is-the-page-structure-clear",
        sv,
      );
    if (/No level-one/.test(message))
      return uiCopy(
        "tools-websitetool-no-main-heading-found-is-the-page-s-purpose-clear",
        sv,
      );
    if (/invalid or missing level/.test(message))
      return uiCopy(
        "tools-websitetool-the-heading-level-is-missing-or-invalid",
        sv,
      );
    if (/no captured text/.test(message))
      return uiCopy(
        "tools-websitetool-the-heading-has-no-text-check-its-name",
        sv,
      );
    const jump = message.match(/jumps from (\d+) to (\d+)/);
    return jump ? auditCopy.headingJump(lang, jump[1], jump[2]) : message;
  }
  return (
    <div className="tool-website" lang={lang}>
      {!auditWorkspace && (
        <nav
          aria-label={uiCopy("tools-websitetool-inspect-this-page", sv)}
          className="tool-buttons website-tool-tabs audit-tabs"
        >
          {pageTools.map(([value, label]) => (
            <PrimitiveButton
              key={value}
              asChild
              variant="outline"
              size="control"
            >
              <Link
                prefetch={false}
                href={`/tools/${value}`}
                aria-current={slug === value ? "page" : undefined}
                aria-disabled={pending || undefined}
                onClick={(event) => {
                  if (pending) event.preventDefault();
                }}
              >
                {label}
              </Link>
            </PrimitiveButton>
          ))}
        </nav>
      )}
      {!hideScanForm && (
        <Card asChild>
          <form onSubmit={scan} className="tool-panel" aria-busy={pending}>
            <Label className="tool-field" htmlFor="website-url">
              {t.url}
              <Input
                id="website-url"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setExampleNotice(false);
                }}
                required
                maxLength={2048}
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
              />
            </Label>
            <AuditRadioOptions
              label={t.viewport}
              name="website-viewport"
              value={viewport}
              onValueChange={(value) => setViewport(value as ViewportName)}
              options={(["desktop", "mobile"] as const).map((value) => ({
                value,
                label: t[value],
              }))}
            />
            <div className="tool-buttons audit-actions">
              <UIButton variant="default" disabled={pending}>
                {pending ? t.running : t.scan}
              </UIButton>
              <UIButton
                variant="outline"
                type="button"
                onClick={() => {
                  controller.current?.abort();
                  setPending(false);
                  setReport(null);
                  setCapability(null);
                  setUrl("");
                  setExampleNotice(false);
                  setText("");
                  setReading(null);
                  workspace?.remember(null);
                }}
              >
                {t.clear}
              </UIButton>
              <UIButton
                variant="outline"
                type="button"
                disabled={pending}
                onClick={() => {
                  setUrl(`${window.location.origin}/exempel/demosida`);
                  setExampleNotice(
                    window.location.protocol !== "https:" ||
                      !Object.values(PUBLIC_HOSTS)
                        .map(String)
                        .includes(window.location.hostname),
                  );
                }}
              >
                {uiCopy("tools-websitetool-try-an-example-page", sv)}
              </UIButton>
            </div>
            <p className="tool-muted audit-spaced">{t.load}</p>
            {exampleNotice && (
              <p className="tool-muted" role="status">
                {uiCopy(
                  "tools-websitetool-the-demo-can-be-scanned-once-it-is-public",
                  sv,
                )}
              </p>
            )}
          </form>
        </Card>
      )}
      {busyMessage && (
        <p className="audit-panel" role="status">
          {busyMessage}{" "}
          {!auditWorkspace &&
            uiCopy("tools-websitetool-wait-or-clear-this-view", sv)}
        </p>
      )}
      <p className="sr-only" role="status">
        {report ? uiCopy("tools-websitetool-the-check-is-complete", sv) : ""}
      </p>
      {error && (
        <p role="alert" className="scan-form-error">
          {error}
        </p>
      )}
      {report && page && (
        <section className="audit-panel" aria-label={t.results}>
          {auditWorkspace && page.status === "completed" && (
            <AuditToolPicker
              value={slug}
              onChange={(value) => {
                setAuditView(value);
                const tool = findTool(value);
                if (tool)
                  trackMetric({
                    event: "tool_open",
                    locale: lang,
                    toolId: tool.id,
                  });
              }}
              lang={lang}
            />
          )}
          <h2>{t.results}</h2>
          <Disclosure className="audit-disclosure-spaced">
            <DisclosureSummary>{t.scope}</DisclosureSummary>
            <dl className="report-metadata">
              <div>
                <dt>{sharedText["tools-websitetool-url"]}</dt>
                <dd className="audit-wrap" data-copy-exclude>
                  {page.url}
                </dd>
              </div>
              <div>
                <dt>{t.final}</dt>
                <dd className="audit-wrap" data-copy-exclude>
                  {page.finalUrl || t.unknown}
                </dd>
              </div>
              <div>
                <dt>{t.date}</dt>
                <dd data-copy-exclude>
                  {new Date(page.scannedAt).toLocaleString(
                    uiCopy("tools-websitetool-en-gb", lang === "sv"),
                  )}
                </dd>
              </div>
              <div>
                <dt>{t.viewport}</dt>
                <dd data-copy-exclude>
                  {page.viewport.width} × {page.viewport.height} ·{" "}
                  {page.state === "initial page state" ? t.initial : page.state}
                </dd>
              </div>
              <div>
                <dt>{uiCopy("tools-websitetool-engine", sv)}</dt>
                <dd data-copy-exclude>
                  {page.engine.name} {page.engine.version}
                </dd>
              </div>
            </dl>
            <p className="tool-muted">{t.stale}</p>
          </Disclosure>
          {page.status !== "completed" ? (
            <div className="report-notice">
              <p role="alert">{t.error}</p>
              <Disclosure>
                <DisclosureSummary>
                  {uiCopy("tools-websitetool-show-cause", sv)}
                </DisclosureSummary>
                <p data-copy-exclude>{page.error}</p>
              </Disclosure>
              <UIButton
                variant="default"
                type="button"
                disabled={pending}
                onClick={() => {
                  void scan(undefined, page.url);
                }}
              >
                {t.retry}
              </UIButton>
            </div>
          ) : slug === "accessibility-scan" ? (
            <ReportView report={report} lang={lang} />
          ) : slug === "contrast" ? (
            <section className="audit-panel">
              <h2>{uiCopy("tools-websitetool-check-a-colour-pair", sv)}</h2>
              <ColourTool slug="contrast" lang={lang} />
            </section>
          ) : !inspection ? (
            <div className="report-notice">
              <p role="alert">{t.notAvailable}</p>
              <UIButton
                variant="default"
                type="button"
                disabled={pending}
                onClick={() => {
                  void scan(undefined, page.url);
                }}
              >
                {t.retry}
              </UIButton>
            </div>
          ) : (
            <>
              {relevantRules[slug] && (
                <section className="audit-panel">
                  <h3>{t.failures}</h3>
                  {failures.length ? (
                    <ul>
                      {failures.map((finding) => (
                        <li key={finding.id}>
                          <a data-copy-exclude href={finding.helpUrl}>
                            {finding.title}
                          </a>
                          : <span data-copy-exclude>{finding.count}</span>
                          <Disclosure>
                            <DisclosureSummary>
                              {uiCopy("tools-websitetool-how-to-fix-it", sv)}
                            </DisclosureSummary>
                            <p>{finding.guidance[lang]}</p>
                          </Disclosure>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>{t.noFailures}</p>
                  )}
                </section>
              )}
              {slug === "heading-outline" && (
                <section className="audit-panel">
                  <h2>{t.headings}</h2>
                  {!inspection.headings.length ? (
                    <p>{t.none}</p>
                  ) : (
                    <div
                      className="audit-table-wrap"
                      tabIndex={0}
                      role="region"
                      aria-label={t.headings}
                    >
                      <Table container={false} className="audit-table">
                        <TableHeader>
                          <TableRow>
                            <TableHead className="audit-table-cell" scope="col">
                              #
                            </TableHead>
                            <TableHead className="audit-table-cell" scope="col">
                              {uiCopy("tools-websitetool-level", sv)}
                            </TableHead>
                            <TableHead className="audit-table-cell" scope="col">
                              {uiCopy("tools-websitetool-text", sv)}
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {inspection.headings.map((heading, index) => (
                            <TableRow key={`${heading.selector}-${index}`}>
                              <TableCell
                                className="audit-table-cell"
                                data-copy-exclude
                              >
                                {index + 1}
                              </TableCell>
                              <TableCell
                                className="audit-table-cell"
                                data-copy-exclude
                              >
                                {heading.level > 0 ? `h${heading.level}` : "?"}
                              </TableCell>
                              <TableCell className="audit-table-cell">
                                <span data-copy-exclude>
                                  {heading.text || "—"}
                                </span>
                                <Evidence
                                  selector={heading.selector}
                                  html={heading.html}
                                  label={t.code}
                                />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  <h3>{t.warnings}</h3>
                  <ul>
                    {headingWarnings(inspection.headings).map(
                      (warning, index) => (
                        <li key={index}>
                          {headingPrompt(warning.message)}
                          {warning.selector && (
                            <Disclosure>
                              <DisclosureSummary>{t.code}</DisclosureSummary>
                              <code data-copy-exclude>{warning.selector}</code>
                            </Disclosure>
                          )}
                        </li>
                      ),
                    )}
                  </ul>
                </section>
              )}
              {slug === "image-alternatives" && (
                <section className="audit-panel">
                  <h2>{t.images}</h2>
                  {!inspection.images.length ? (
                    <p>{t.none}</p>
                  ) : (
                    inspection.images.map((image, index) => (
                      <Card asChild key={`${image.selector}-${index}`}>
                        <div className="tool-panel audit-panel">
                          <p>
                            <strong>
                              {image.alt === null && image.tag !== "img"
                                ? uiCopy(
                                    "tools-websitetool-check-the-image-s-name",
                                    sv,
                                  )
                                : image.alt === null
                                  ? t.missingAlt
                                  : image.alt === ""
                                    ? t.emptyAlt
                                    : t.providedAlt}
                            </strong>
                          </p>
                          <dl>
                            <dt>{t.name}</dt>
                            <dd data-copy-exclude>{image.name || "—"}</dd>
                            <dt>{uiCopy("tools-websitetool-alt-text", sv)}</dt>
                            <dd data-copy-exclude>
                              {image.alt === null
                                ? t.unknown
                                : image.alt || "∅"}
                            </dd>
                          </dl>
                          <p>
                            {image.linked
                              ? uiCopy(
                                  "tools-websitetool-the-image-is-a-link",
                                  sv,
                                )
                              : uiCopy(
                                  "tools-websitetool-the-image-is-not-a-link",
                                  sv,
                                )}
                          </p>
                          {image.context && (
                            <p data-copy-exclude>{image.context}</p>
                          )}
                          <Disclosure>
                            <DisclosureSummary>
                              {uiCopy("tools-websitetool-image-url", sv)}
                            </DisclosureSummary>
                            <code className="audit-wrap" data-copy-exclude>
                              {image.src}
                            </code>
                          </Disclosure>
                          <Evidence
                            selector={image.selector}
                            html={image.html}
                            label={t.code}
                          />
                        </div>
                      </Card>
                    ))
                  )}
                </section>
              )}
              {slug === "link-text" && (
                <section className="audit-panel">
                  <h2>{t.links}</h2>
                  {!inspection.links.length ? (
                    <p>{t.none}</p>
                  ) : (
                    inspection.links.map((link, index) => (
                      <div
                        className="audit-panel"
                        key={`${link.selector}-${index}`}
                      >
                        <p>
                          <strong data-copy-exclude>
                            {link.name ||
                              uiCopy("tools-websitetool-no-name", sv)}
                          </strong>
                        </p>
                        <p>
                          {t.source}: {nameSource(link.nameSource)}
                        </p>
                        <code className="audit-wrap" data-copy-exclude>
                          {link.href || t.unknown}
                        </code>
                        {ambiguousLink(link.name) && (
                          <p className="report-notice">
                            {uiCopy(
                              "tools-websitetool-review-does-the-link-make-sense-on-its-own",
                              sv,
                            )}
                          </p>
                        )}
                        <Evidence
                          selector={link.selector}
                          html={link.html}
                          label={t.code}
                        />
                      </div>
                    ))
                  )}
                </section>
              )}
              {slug === "form-labels" && (
                <section className="audit-panel">
                  <h2>{t.forms}</h2>
                  {!inspection.forms.length ? (
                    <p>{t.none}</p>
                  ) : (
                    inspection.forms.map((control, index) => (
                      <div
                        className="audit-panel"
                        key={`${control.selector}-${index}`}
                      >
                        <h3 data-copy-exclude>
                          {control.tag} · {control.type}
                        </h3>
                        <dl>
                          <dt>{t.name}</dt>
                          <dd data-copy-exclude>{control.name || "—"}</dd>
                          <dt>{t.source}</dt>
                          <dd>{nameSource(control.nameSource)}</dd>
                          <dt>{t.labels}</dt>
                          <dd data-copy-exclude>
                            {control.labels.join(" · ") || "—"}
                          </dd>
                          <dt>{uiCopy("tools-websitetool-description", sv)}</dt>
                          <dd data-copy-exclude>
                            {control.description || "—"}
                          </dd>
                        </dl>
                        <p>
                          {control.required || control.ariaRequired === "true"
                            ? t.required
                            : t.optional}
                        </p>
                        <Evidence
                          selector={control.selector}
                          html={control.html}
                          label={t.code}
                        />
                      </div>
                    ))
                  )}
                </section>
              )}
              {slug === "page-metadata" && (
                <section className="audit-panel">
                  <h2>{t.metadata}</h2>
                  <dl className="report-metadata">
                    {Object.entries(inspection.metadata).map(([key, value]) => (
                      <div key={key}>
                        <dt>{metadataLabels[key] || key}</dt>
                        <dd className="audit-wrap" data-copy-exclude>
                          {Array.isArray(value)
                            ? value.join(" · ") || t.unknown
                            : value || t.unknown}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {inspection.metadata.canonical.length > 1 && (
                    <p className="report-notice">
                      {uiCopy(
                        "tools-websitetool-several-main-urls-found-which-one-should-apply",
                        sv,
                      )}
                    </p>
                  )}
                </section>
              )}
              {slug === "page-readability" && (
                <section className="audit-panel">
                  <h2>{t.text}</h2>
                  <Label className="tool-field">
                    {uiCopy("tools-websitetool-review-and-edit-the-text", sv)}
                    <Textarea
                      size="editor"
                      className="audit-textarea"
                      dir="auto"
                      lang={textLanguage || undefined}
                      value={text}
                      onChange={(event) => {
                        setText(event.target.value);
                        setReading(null);
                      }}
                      maxLength={50000}
                    />
                  </Label>
                  <Label className="tool-field">
                    {t.language}
                    <AuditSelect
                      value={customTextLanguage ? "__custom" : textLanguage}
                      onValueChange={(value) => {
                        if (value === "__custom") {
                          setCustomTextLanguage(true);
                          setTextLanguage("");
                        } else {
                          setTextLanguage(value);
                          setCustomTextLanguage(false);
                        }
                        setReading(null);
                      }}
                    >
                      <AuditSelectOption value="">
                        {t.chooseLanguage}
                      </AuditSelectOption>
                      {textLanguage &&
                        !analysisLanguages.some(
                          (language) => language.tag === textLanguage,
                        ) && (
                          <AuditSelectOption value={textLanguage}>
                            {textLanguage}
                          </AuditSelectOption>
                        )}
                      {analysisLanguages.map((language) => (
                        <AuditSelectOption
                          key={language.tag}
                          value={language.tag}
                        >
                          {("nativeLabel" in language &&
                            language.nativeLabel) ||
                            language.label}
                        </AuditSelectOption>
                      ))}
                      <AuditSelectOption value="__custom">
                        {uiCopy("tools-websitetool-other-language", sv)}
                      </AuditSelectOption>
                    </AuditSelect>
                  </Label>
                  {customTextLanguage && (
                    <Card asChild>
                      <div className="tool-panel">
                        <Label className="tool-field">
                          {uiCopy(
                            "tools-websitetool-language-code-such-as-de",
                            sv,
                          )}
                          <Input
                            value={languageDraft}
                            maxLength={256}
                            spellCheck={false}
                            onChange={(event) =>
                              setLanguageDraft(event.target.value)
                            }
                          />
                        </Label>
                        <UIButton
                          variant="default"
                          type="button"
                          onClick={() => {
                            try {
                              setTextLanguage(
                                canonicalTextLanguage(languageDraft),
                              );
                              setCustomTextLanguage(false);
                              setError("");
                            } catch {
                              setError(
                                uiCopy(
                                  "tools-websitetool-enter-a-valid-language-code",
                                  sv,
                                ),
                              );
                            }
                          }}
                        >
                          {uiCopy("tools-websitetool-use-language", sv)}
                        </UIButton>
                      </div>
                    </Card>
                  )}
                  <UIButton
                    variant="default"
                    type="button"
                    disabled={!text.trim() || !textLanguage}
                    onClick={analyse}
                  >
                    {t.analyse}
                  </UIButton>
                  {reading && (
                    <div className="audit-panel" role="status">
                      <ReadabilityValues values={reading} lang={lang} />
                    </div>
                  )}
                </section>
              )}
              {slug === "broken-links" && (
                <section className="audit-panel">
                  <h2>{t.selected}</h2>
                  <p>{t.maxLinks}</p>
                  {capturedLinks.length === 0 ? (
                    <p>{t.none}</p>
                  ) : (
                    <fieldset className="audit-fieldset">
                      <legend>
                        <span data-copy-exclude>{selected.length}</span> / 20
                      </legend>
                      {capturedLinks.map((link) => (
                        <Label className="audit-link-choice" key={link.href}>
                          <Checkbox
                            checked={selected.includes(link.href)}
                            disabled={
                              !selected.includes(link.href) &&
                              selected.length >= 20
                            }
                            onCheckedChange={(value) =>
                              setSelected((current) =>
                                value === true
                                  ? [...current, link.href]
                                  : current.filter(
                                      (value) => value !== link.href,
                                    ),
                              )
                            }
                          />
                          <span data-copy-exclude>
                            {link.name || link.text || "—"}
                            <br />
                            <code>{link.href}</code>
                          </span>
                        </Label>
                      ))}
                    </fieldset>
                  )}
                  <UIButton
                    variant="default"
                    type="button"
                    disabled={!selected.length || pending || !capability}
                    onClick={checkSelectedLinks}
                  >
                    {t.checkLinks}
                  </UIButton>
                  {checks && (
                    <div className="audit-panel">
                      <p data-copy-exclude>{checks.checkedAt}</p>
                      {checks.results.map((result) => (
                        <div className="audit-panel" key={result.url}>
                          <strong>
                            {result.status === "http-failure"
                              ? t.failure
                              : result.status === "restricted"
                                ? t.restricted
                                : result.status === "reachable"
                                  ? t.reachable
                                  : result.status === "skipped"
                                    ? t.skipped
                                    : t.unavailable}
                            <span data-copy-exclude>
                              {result.httpStatus
                                ? ` · HTTP ${result.httpStatus}`
                                : ""}
                            </span>
                          </strong>
                          <p className="audit-wrap" data-copy-exclude>
                            {result.url}
                          </p>
                          <Disclosure>
                            <DisclosureSummary>
                              {uiCopy("tools-websitetool-show-cause", sv)}
                            </DisclosureSummary>
                            <p data-copy-exclude>{result.reason}</p>
                            {result.finalUrl &&
                              result.finalUrl !== result.url && (
                                <p className="audit-wrap" data-copy-exclude>
                                  {result.finalUrl}
                                </p>
                              )}
                          </Disclosure>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
          <div className="tool-buttons audit-actions audit-actions-separated">
            <UIButton
              variant="outline"
              type="button"
              onClick={() => download(report)}
            >
              {t.download}
            </UIButton>
            {!auditWorkspace && (
              <Link
                href="/"
                onClick={() =>
                  workspace?.setScannerDraft({
                    url: page.url,
                    viewport: page.viewport.name,
                  })
                }
              >
                {t.fullScan}
              </Link>
            )}
          </div>
        </section>
      )}
      <Disclosure className="tool-method audit-panel">
        <DisclosureSummary>{t.method}</DisclosureSummary>
        <ul>
          <li>
            {uiCopy(
              "tools-websitetool-we-read-the-first-page-view-we-open-no-menus-and-submit-no-forms",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-websitetool-embedded-pages-and-some-custom-page-parts-are-not-included",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-websitetool-engine-findings-are-separate-from-review-prompts-judge-headings-image-purpose",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-websitetool-links-are-checked-only-when-you-select-them-blocked-pages-and-timeouts-do-not",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-websitetool-you-can-edit-the-page-text-before-analysis-choose-its-language-swedish-and-en",
              sv,
            )}
          </li>
        </ul>
        <p>
          {uiCopy(
            "tools-websitetool-results-cover-only-the-tested-page-and-view-they-do-not-certify-full-accessib",
            sv,
          )}
        </p>
        {inspection && (
          <Disclosure>
            <DisclosureSummary>
              {uiCopy("tools-websitetool-technical-details-and-limits", sv)}
            </DisclosureSummary>
            <ul>
              {[...inspection.truncated, ...inspection.limitations].map(
                (limitation, index) => (
                  <li key={index}>{limitation}</li>
                ),
              )}
            </ul>
            <p>
              {uiCopy(
                "tools-websitetool-text-analysis-includes-up-to-50-000-characters-the-json-file-contains-all-cap",
                sv,
              )}
            </p>
          </Disclosure>
        )}
      </Disclosure>
    </div>
  );
}

function Evidence({
  selector,
  html,
  label,
}: {
  selector: string;
  html: string;
  label: string;
}) {
  return (
    <Disclosure className="audit-spaced">
      <DisclosureSummary className="audit-radio-choice">
        {label}
      </DisclosureSummary>
      <code className="audit-wrap" data-copy-exclude>
        {selector}
      </code>
      <pre className="audit-code" data-copy-exclude tabIndex={0}>
        {html}
      </pre>
    </Disclosure>
  );
}
function ReadabilityValues({
  values,
  lang,
}: {
  values: Record<string, unknown>;
  lang: "sv" | "en";
}) {
  const labels: Record<string, string> = uiCopy(
    "tools-websitetool-text-metric-labels",
    lang === "sv",
  );
  return (
    <dl className="report-metadata">
      {Object.entries(labels)
        .filter(
          ([key]) => typeof values[key] === "number" || values[key] === null,
        )
        .map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              {typeof values[key] === "number"
                ? Number(values[key]).toLocaleString(
                    uiCopy("tools-websitetool-en-gb", lang === "sv"),
                    { maximumFractionDigits: 2 },
                  )
                : "—"}
            </dd>
          </div>
        ))}
    </dl>
  );
}

"use client";
import { Button as PrimitiveButton } from "@/components/ui/button";
import { uiCopy } from "@/lib/i18n/ui-copy";

import { Button } from "@/components/ui/button";
import { ScanDisclosure } from "@/components/patterns/scan-disclosure";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ReportView from "@/components/ReportView";
import dynamic from "next/dynamic";
import {
  publicReportPath,
  readPublicScan,
  readPublicScanAccess,
  startPublicScan,
  waitForPublicScan,
  type PublicScanAccess,
} from "@/lib/public-scan";
import type { ScanReport, ViewportName } from "@/lib/scan-types";
import "@/components/patterns/scan-journey.css";

const WebsiteTool = dynamic(() => import("@/components/tools/WebsiteTool"));

type Phase =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "pending"; status: "queued" | "running"; access: PublicScanAccess }
  | { kind: "complete"; report: ScanReport; access: PublicScanAccess }
  | { kind: "error"; message: string; access?: PublicScanAccess };

export default function ScanJourney({
  jobId,
  lang,
}: {
  jobId: string;
  lang: "sv" | "en";
}) {
  const sv = lang === "sv";
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const rescanLock = useRef(false),
    auditPanel = useRef<HTMLDivElement>(null);
  const [auditOpen, setAuditOpen] = useState(false),
    [auditSlug, setAuditSlug] = useState("heading-outline");
  const [reload, setReload] = useState(0),
    [rescanPending, setRescanPending] = useState(false),
    [rescanError, setRescanError] = useState(""),
    [shareNotice, setShareNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(300000),
    ]);
    async function resume() {
      const access = readPublicScanAccess(jobId, window.location.hash);
      if (!access) {
        setPhase({ kind: "missing" });
        return;
      }
      setPhase({ kind: "pending", status: "queued", access });
      try {
        while (!signal.aborted) {
          const current = await readPublicScan(access, { signal });
          if (controller.signal.aborted) return;
          if (current.status === "completed") {
            setPhase({ kind: "complete", report: current.report, access });
            return;
          }
          if (current.status === "failed") {
            setPhase({ kind: "error", message: current.error, access });
            return;
          }
          setPhase({ kind: "pending", status: current.status, access });
          await waitForPublicScan(1500, signal);
        }
      } catch (issue) {
        if (controller.signal.aborted) return;
        setPhase({
          kind: "error",
          access,
          message: signal.aborted
            ? uiCopy(
                "scanjourney-the-result-is-not-ready-yet-check-its-status-again-without-starting-a-new-scan",
                sv,
              )
            : issue instanceof Error
              ? issue.message
              : uiCopy("scanjourney-the-report-could-not-be-loaded", sv),
        });
      }
    }
    void resume();
    const onHashChange = () => setReload((value) => value + 1);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      controller.abort();
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [jobId, reload, sv]);

  async function rescan(url: string, viewport: ViewportName) {
    if (rescanLock.current) return;
    rescanLock.current = true;
    setRescanPending(true);
    setRescanError("");
    try {
      const access = await startPublicScan(url, viewport, {
        signal: AbortSignal.timeout(20000),
      });
      window.location.assign(publicReportPath(access));
    } catch (issue) {
      rescanLock.current = false;
      setRescanPending(false);
      setRescanError(
        issue instanceof Error
          ? issue.message
          : uiCopy("scanjourney-a-new-scan-could-not-be-started", sv),
      );
    }
  }
  function openAuditTool(slug: string) {
    setAuditSlug(slug);
    setAuditOpen(true);
    requestAnimationFrame(() => {
      auditPanel.current
        ?.querySelector<HTMLElement>("[data-slot=collapsible-trigger]")
        ?.focus({ preventScroll: true });
      auditPanel.current?.scrollIntoView({ block: "start", behavior: "auto" });
    });
  }
  async function share() {
    if (!("access" in phase) || !phase.access) return;
    const href = `${window.location.origin}${publicReportPath(phase.access)}`;
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(href);
      setShareNotice(
        uiCopy(
          "scanjourney-private-report-link-copied-share-it-only-with-people-authorised-to-read-the-evidenc",
          sv,
        ),
      );
    } catch {
      setShareNotice(
        uiCopy(
          "scanjourney-copy-the-full-address-from-your-browser-s-address-bar-including-the-part-after",
          sv,
        ),
      );
    }
  }

  if (phase.kind === "missing")
    return (
      <main className="lg-scan-journey lg-scan-access-message">
        <h1>
          {uiCopy("scanjourney-report-link-is", sv)}{" "}
          <mark className="lg-highlight">
            {uiCopy("scanjourney-incomplete", sv)}
          </mark>
        </h1>
        <p>
          {uiCopy(
            "scanjourney-open-the-full-private-link-including-the-part-after-no-new-scan-has-been-started",
            sv,
          )}
        </p>
        <PrimitiveButton asChild variant="default" size="control">
          <Link href="/">{uiCopy("scanjourney-scan-a-page", sv)}</Link>
        </PrimitiveButton>
      </main>
    );

  const access = "access" in phase ? phase.access : undefined;
  const report = phase.kind === "complete" ? phase.report : null;
  const source = report?.scope.selectedUrls[0] || access?.url;
  const viewport = report?.scope.viewports[0] || access?.viewport;
  const busy = phase.kind === "pending" || phase.kind === "loading";
  const queued = phase.kind === "pending" && phase.status === "queued";
  const running = phase.kind === "pending" && phase.status === "running";
  const stepLabels = uiCopy("scanjourney-progress-stages", sv);
  return (
    <main className="lg-scan-journey" aria-busy={busy}>
      <p className="sr-only" role="status">
        {report
          ? uiCopy(
              "scanjourney-your-report-is-ready-findings-and-checks-requiring-review-are-shown-below",
              sv,
            )
          : ""}
      </p>
      {!report && (
        <div className="lg-scan-report-context">
          {!report && (
            <p>
              {uiCopy("scanjourney-private-report", sv)}
              {viewport &&
                ` · ${viewport === "mobile" ? uiCopy("scanjourney-mobile-390-844", sv) : uiCopy("scanjourney-desktop-1280-800", sv)}`}
            </p>
          )}
          {source && !report && (
            <p className="lg-scan-target">
              {source.replace(/^https?:\/\//, "")}
            </p>
          )}
          <div className="lg-scan-report-actions">
            {access && (
              <Button
                size="control"
                variant="outline"
                type="button"
                onClick={share}
              >
                {uiCopy("scanjourney-copy-report-link", sv)}
              </Button>
            )}
            {phase.kind === "error" && source && viewport && (
              <Button
                size="control"
                variant="default"
                type="button"
                disabled={rescanPending}
                onClick={() => void rescan(source, viewport)}
              >
                {rescanPending
                  ? uiCopy("scanjourney-starting-new-scan", sv)
                  : uiCopy("scanjourney-rescan", sv)}
              </Button>
            )}
          </div>
          <p className="lg-scan-privacy">
            {uiCopy(
              "scanjourney-anyone-with-this-link-can-read-the-report-free-reports-expire-24-hours-after-start",
              sv,
            )}
          </p>
          {shareNotice && (
            <p className="lg-scan-notice" role="status">
              {shareNotice}
            </p>
          )}
          {rescanError && (
            <p className="lg-scan-error" role="alert">
              {rescanError}
            </p>
          )}
        </div>
      )}
      {busy && (
        <div className="lg-scan-running-grid">
          <section
            className="lg-scan-progress-card"
            aria-labelledby="scan-progress-title"
          >
            <h1 id="scan-progress-title">
              {phase.kind === "loading"
                ? uiCopy("scanjourney-opening", sv)
                : queued
                  ? uiCopy("scanjourney-waiting-to", sv)
                  : uiCopy("scanjourney-checking", sv)}{" "}
              <mark className="lg-highlight">
                {phase.kind === "loading"
                  ? uiCopy("scanjourney-report", sv)
                  : queued
                    ? uiCopy("scanjourney-scan", sv)
                    : uiCopy("scanjourney-the-page", sv)}
              </mark>
            </h1>
            <div
              className="lg-scan-progress-track"
              role="progressbar"
              aria-label={uiCopy("scanjourney-scan-status", sv)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext={
                phase.kind === "loading"
                  ? uiCopy("scanjourney-opening-the-report-link", sv)
                  : queued
                    ? uiCopy("scanjourney-queued", sv)
                    : uiCopy(
                        "scanjourney-scan-running-percentage-is-unavailable",
                        sv,
                      )
              }
            >
              <span />
            </div>
            <ol
              className="lg-scan-step-list"
              aria-live="polite"
              aria-atomic="true"
            >
              {stepLabels.map((label, index) => (
                <li key={label}>
                  <span
                    aria-hidden="true"
                    className={
                      index === 0 && running
                        ? "lg-scan-step-icon lg-scan-spinning"
                        : "lg-scan-step-icon"
                    }
                  />
                  <span>{label}</span>
                  <span className="lg-scan-step-state">
                    {index === 0 && running
                      ? uiCopy("scanjourney-running", sv)
                      : uiCopy("scanjourney-awaiting-results", sv)}
                  </span>
                </li>
              ))}
            </ol>
            <p className="lg-scan-privacy">
              {uiCopy(
                "scanjourney-results-appear-here-when-the-page-check-finishes-refreshing-or-sharing-this-link-do",
                sv,
              )}
            </p>
          </section>
          <section
            className="lg-scan-preview"
            aria-label={uiCopy("scanjourney-page-illustration", sv)}
          >
            <div className="lg-scan-preview-bar" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div className="lg-scan-preview-content" aria-hidden="true">
              <div>
                <b />
                <i />
                <i />
                <div className="lg-scan-preview-image" />
              </div>
              <div>
                <div className="lg-scan-preview-field" />
                <div className="lg-scan-preview-field" />
                <div className="lg-scan-preview-button" />
                <i />
                <i />
              </div>
            </div>
            <p className="lg-scan-privacy">
              {uiCopy(
                "scanjourney-schematic-illustration-not-a-screenshot-of-the-scanned-page",
                sv,
              )}
            </p>
          </section>
        </div>
      )}
      {phase.kind === "error" && (
        <section className="lg-scan-error-card" role="alert">
          <h1>
            {uiCopy("scanjourney-the-scan-could-not", sv)}{" "}
            <mark className="lg-highlight">
              {uiCopy("scanjourney-complete", sv)}
            </mark>
          </h1>
          <p>{phase.message}</p>
          <p>
            {uiCopy(
              "scanjourney-this-provides-no-conclusion-about-the-page-s-accessibility-the-report-may-also-have",
              sv,
            )}
          </p>
          <Button
            size="control"
            variant="outline"
            type="button"
            onClick={() => setReload((value) => value + 1)}
          >
            {uiCopy("scanjourney-check-status-again", sv)}
          </Button>
        </section>
      )}
      {report && (
        <>
          {rescanError && (
            <p className="lg-scan-error" role="alert">
              {rescanError}
            </p>
          )}
          <ReportView
            report={report}
            lang={lang}
            onRescan={
              source && viewport
                ? () => void rescan(source, viewport)
                : undefined
            }
            rescanPending={rescanPending}
            onToolOpen={openAuditTool}
            onShare={() => void share()}
            shareNotice={shareNotice}
          />
          <ScanDisclosure
            title={
              <>{uiCopy("scanjourney-apply-tools-to-this-captured-page", sv)}</>
            }
            ref={auditPanel}
            open={auditOpen}
            onOpenChange={setAuditOpen}
            className="lg-scan-audit-tools"
          >
            <p className="lg-scan-privacy">
              {uiCopy(
                "scanjourney-the-same-evidence-is-reused-switching-tools-does-not-start-a-new-scan",
                sv,
              )}
            </p>
            <WebsiteTool
              key={auditSlug}
              slug="accessibility-scan"
              lang={lang}
              initialReport={report}
              initialCapability={
                access
                  ? { jobId: access.jobId, token: access.token }
                  : undefined
              }
              initialAuditSlug={auditSlug}
              hideScanForm
            />
          </ScanDisclosure>
        </>
      )}
    </main>
  );
}

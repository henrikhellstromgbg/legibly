"use client";
import { Button as PrimitiveButton } from "@/components/ui/button";
import { sharedText } from "@/lib/i18n/shared-text";
import { uiCopy } from "@/lib/i18n/ui-copy";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import ReportView from "@/components/ReportView";
import type { ScanReport, ViewportName } from "@/lib/scan-types";

type ResultState =
  | { status: "loading"; message?: string }
  | { status: "completed"; report: ScanReport }
  | { status: "failed"; error: string };

function isReport(value: unknown): value is ScanReport {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<ScanReport>;
  return (
    data.schemaVersion === 1 &&
    Array.isArray(data.pages) &&
    Array.isArray(data.groups) &&
    !!data.summary &&
    !!data.scope
  );
}

async function responseData(response: Response) {
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(data?.error || `Scan request failed (${response.status}).`);
  return data;
}

async function wait(milliseconds: number, signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, milliseconds);
    if (signal.aborted) cancel();
    else signal.addEventListener("abort", cancel, { once: true });
  });
}

async function requestReport(
  url: string,
  viewport: ViewportName,
  signal: AbortSignal,
  onProgress: (message: string) => void,
): Promise<ScanReport> {
  const response = await fetch("/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, viewport }),
    signal,
  });
  const initial = await responseData(response);
  if (isReport(initial)) return initial;
  if (
    response.status !== 202 ||
    typeof initial?.jobId !== "string" ||
    typeof initial?.token !== "string"
  )
    throw new Error("The scan returned an unreadable report.");

  const query = new URLSearchParams({ id: initial.jobId });
  while (!signal.aborted) {
    await wait(1500, signal);
    const current = await responseData(
      await fetch(`/api/scan?${query}`, {
        signal,
        cache: "no-store",
        headers: { Authorization: `Bearer ${initial.token}` },
      }),
    );
    if (isReport(current)) return current;
    if (current.status === "completed" && isReport(current.report))
      return current.report;
    if (current.status === "failed")
      throw new Error(current.error || "The scan could not be completed.");
    onProgress(current.status === "running" ? "running" : "queued");
  }
  throw signal.reason;
}

function ScanResult({
  url,
  viewport,
  lang,
}: {
  url: string;
  viewport: ViewportName;
  lang: "sv" | "en";
}) {
  const [result, setResult] = useState<ResultState>({ status: "loading" });
  const sv = lang === "sv";
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(300000),
    ]);
    void requestReport(url, viewport, signal, (message) => {
      if (!controller.signal.aborted) setResult({ status: "loading", message });
    })
      .then((report) => {
        if (!controller.signal.aborted)
          setResult({ status: "completed", report });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const message = signal.aborted
          ? uiCopy(
              "results-page-the-scan-took-too-long-please-try-again-later",
              sv,
            )
          : error instanceof Error
            ? error.message
            : uiCopy("results-page-the-scan-could-not-be-completed", sv);
        setResult({ status: "failed", error: message });
      });
    return () => controller.abort();
  }, [url, viewport, sv]);

  if (result.status === "completed")
    return <ReportView report={result.report} lang={lang} />;
  if (result.status === "failed")
    return (
      <section className="report-status report-error" role="alert">
        <h1>{uiCopy("results-page-the-scan-could-not-be-completed-2", sv)}</h1>
        <p>{result.error}</p>
        <p>
          {uiCopy(
            "results-page-this-provides-no-conclusion-about-the-page-s-accessibility",
            sv,
          )}
        </p>
        <PrimitiveButton asChild variant="outline" size="control">
          <Link href={`/?lang=${lang}`}>
            {uiCopy("results-page-try-scanning-a-page-again", sv)}
          </Link>
        </PrimitiveButton>
      </section>
    );
  return (
    <section className="report-status" aria-live="polite" aria-busy="true">
      <span className="scan-spinner" aria-hidden="true" />
      <h1>
        {result.message === "queued"
          ? uiCopy("results-page-your-scan-is-queued", sv)
          : uiCopy("results-page-scanning-the-page", sv)}
      </h1>
      <p className="report-url">{url}</p>
      <p>
        {uiCopy(
          "results-page-we-examine-the-initial-page-state-no-buttons-are-clicked-and-no-forms-are-submitte",
          sv,
        )}
      </p>
      <p className="report-muted">
        {uiCopy(
          "results-page-this-may-take-a-moment-results-or-an-explicit-error-will-appear-here",
          sv,
        )}
      </p>
    </section>
  );
}

function ResultsContent() {
  const params = useSearchParams();
  const url = params.get("url")?.trim() || "";
  const viewport = params.get("viewport") === "mobile" ? "mobile" : "desktop";
  const lang = params.get("lang") === "en" ? "en" : "sv";
  return (
    <div lang={lang}>
      <a className="legibly-skip-link" href="#report-main">
        {uiCopy("results-page-skip-to-results", lang === "sv")}
      </a>

      <main id="report-main" className="legibly-shell" tabIndex={-1}>
        {url ? (
          <ScanResult
            key={`${url}-${viewport}-${lang}`}
            url={url}
            viewport={viewport}
            lang={lang}
          />
        ) : (
          <section className="report-status">
            <h1>
              {uiCopy("results-page-choose-a-page-to-scan", lang === "sv")}
            </h1>
            <p>
              {uiCopy(
                "results-page-no-website-url-was-provided",
                lang === "sv",
              )}
            </p>
            <PrimitiveButton asChild variant="default" size="control">
              <Link href={`/?lang=${lang}`}>
                {uiCopy("results-page-go-to-the-scanner", lang === "sv")}
              </Link>
            </PrimitiveButton>
          </section>
        )}
      </main>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense
      fallback={
        <main className="legibly-shell report-status" aria-busy="true">
          <p role="status">
            {sharedText["results-page-laddar-rapport-loading-report"]}
          </p>
        </main>
      }
    >
      <ResultsContent />
    </Suspense>
  );
}

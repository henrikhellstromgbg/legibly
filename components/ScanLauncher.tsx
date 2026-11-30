"use client";
import { scanRequestMessage } from "@/lib/i18n/scan-copy";
import { uiCopy } from "@/lib/i18n/ui-copy";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import "@/components/patterns/scan-controls.css";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { VIEWPORTS, type ViewportName } from "@/lib/scan-types";
import {
  normaliseScanUrl,
  publicReportPath,
  startPublicScan,
} from "@/lib/public-scan";
import { trackMetric } from "@/lib/analytics";
import { WebsiteContext } from "@/components/tools/WebsiteWorkspace";
import "@/components/patterns/scan-journey.css";

export default function ScanLauncher({
  lang,
  initialUrl = "",
  initialViewport = "desktop",
  compact = false,
}: {
  lang: "sv" | "en";
  initialUrl?: string;
  initialViewport?: ViewportName;
  compact?: boolean;
}) {
  const sv = lang === "sv",
    id = useId(),
    workspace = useContext(WebsiteContext);
  const [url, setUrl] = useState(
      initialUrl || workspace?.scannerDraft?.url || "",
    ),
    [viewport, setViewport] = useState(
      initialUrl
        ? initialViewport
        : workspace?.scannerDraft?.viewport || initialViewport,
    );
  const clearDraft = workspace?.setScannerDraft;
  useEffect(() => {
    clearDraft?.(null);
  }, [clearDraft]);
  const [submitting, setSubmitting] = useState(false),
    [error, setError] = useState("");
  const request = useRef<AbortController | null>(null),
    locked = useRef(false);
  useEffect(() => () => request.current?.abort(), []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (locked.current) return;
    let target: string;
    try {
      target = normaliseScanUrl(url);
    } catch {
      setError(uiCopy("scanlauncher-enter-a-valid-public-website-url", sv));
      return;
    }
    locked.current = true;
    setSubmitting(true);
    setError("");
    const controller = new AbortController();
    request.current = controller;
    try {
      const access = await startPublicScan(target, viewport, {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(20000),
        ]),
      });
      trackMetric({ event: "tool_start", locale: lang, toolId: 22 });
      // A new document also removes any consented public-page analytics listeners.
      window.location.assign(publicReportPath(access));
    } catch (issue) {
      if (controller.signal.aborted) return;
      setError(scanRequestMessage(issue, lang));
      trackMetric({
        event: "tool_error",
        locale: lang,
        toolId: 22,
        code:
          issue instanceof DOMException && issue.name === "TimeoutError"
            ? "timeout"
            : "unavailable",
      });
      locked.current = false;
      setSubmitting(false);
    }
  }
  return (
    <div
      className={`lg-scan-launch${compact ? " lg-scan-launch-compact" : ""}`}
    >
      <form
        className="lg-scan-form"
        onSubmit={submit}
        aria-describedby={`${id}-privacy`}
        aria-busy={submitting}
      >
        <Label className="lg-scan-label" htmlFor={`${id}-url`}>
          {uiCopy("scanlauncher-page-url", sv)}
        </Label>
        <div className="lg-scan-input-row">
          <Input
            className="scan-url-field"
            scale="hero"
            id={`${id}-url`}
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={2048}
            required
            value={url}
            disabled={submitting}
            onChange={(event) => setUrl(event.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-error` : undefined}
          />
          <Button
            variant="default"
            size="hero"
            className="lg-scan-submit"
            type="submit"
            disabled={submitting}
          >
            {uiCopy("scanlauncher-check-the-page", sv)}
          </Button>
        </div>
        <fieldset className="lg-scan-viewport" disabled={submitting}>
          <legend id={`${id}-viewport`}>
            {uiCopy("scanlauncher-viewport", sv)}
          </legend>
          <RadioGroup
            className="scan-viewport-options"
            name="viewport"
            value={viewport}
            onValueChange={(value) => setViewport(value as ViewportName)}
            disabled={submitting}
            aria-labelledby={`${id}-viewport`}
          >
            <Label className="scan-viewport-option" htmlFor={`${id}-desktop`}>
              <RadioGroupItem id={`${id}-desktop`} value="desktop" />
              {uiCopy("scanlauncher-desktop", sv)} {VIEWPORTS.desktop.width}
            </Label>
            <Label className="scan-viewport-option" htmlFor={`${id}-mobile`}>
              <RadioGroupItem id={`${id}-mobile`} value="mobile" />
              {uiCopy("scanlauncher-mobile", sv)} {VIEWPORTS.mobile.width}
            </Label>
          </RadioGroup>
        </fieldset>
        <span className="sr-only" role="status">
          {submitting
            ? uiCopy(
                "scanlauncher-starting-the-scan-your-report-will-open-shortly",
                sv,
              )
            : ""}
        </span>
        {error && (
          <p id={`${id}-error`} className="lg-scan-error" role="alert">
            {error}
          </p>
        )}
      </form>
      <p id={`${id}-privacy`} className="lg-scan-privacy">
        {uiCopy(
          "scanlauncher-we-open-no-menus-click-no-buttons-and-submit-no-forms-reports-are-stored-privately",
          sv,
        )}
      </p>
    </div>
  );
}

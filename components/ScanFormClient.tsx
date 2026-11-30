"use client";
import { uiCopy } from "@/lib/i18n/ui-copy";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import "@/components/patterns/scan-controls.css";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { VIEWPORTS, type ViewportName } from "@/lib/scan-types";

export default function ScanFormClient({
  lang = "sv",
}: {
  lang?: "sv" | "en";
}) {
  const [url, setUrl] = useState("");
  const [viewport, setViewport] = useState<ViewportName>("desktop");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputId = useId();
  const router = useRouter();
  const sv = lang === "sv";

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    let cleanUrl = url.trim();
    if (!/^[a-z][a-z\d+.-]*:/i.test(cleanUrl)) cleanUrl = `https://${cleanUrl}`;
    try {
      const target = new URL(cleanUrl);
      if (
        !["http:", "https:"].includes(target.protocol) ||
        target.username ||
        target.password
      )
        throw new Error("Invalid URL");
      setLoading(true);
      router.push(
        `/results?${new URLSearchParams({ url: target.href, viewport, lang })}`,
      );
    } catch {
      setError(
        uiCopy(
          "scanformclient-enter-a-valid-http-or-https-url-without-login-credentials",
          sv,
        ),
      );
      setLoading(false);
    }
  }

  return (
    <form
      className="scan-form"
      action="/results"
      method="get"
      onSubmit={handleSubmit}
    >
      <Input type="hidden" name="lang" value={lang} />
      <Label htmlFor={inputId}>{uiCopy("scanformclient-page-url", sv)}</Label>
      <div className="scan-form-row">
        <Input
          id={inputId}
          className="scan-form-url"
          type="text"
          inputMode="url"
          name="url"
          required
          maxLength={2048}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ""}`}
        />
        <Button
          size="control"
          variant="default"
          type="submit"
          disabled={loading}
        >
          {loading
            ? uiCopy("scanformclient-opening-scan", sv)
            : uiCopy("scanformclient-scan-page", sv)}
        </Button>
      </div>
      <fieldset className="scan-viewport">
        <legend id={`${inputId}-viewport`}>
          {uiCopy("scanformclient-viewport-to-test", sv)}
        </legend>
        <RadioGroup
          className="scan-viewport-options"
          name="viewport"
          value={viewport}
          onValueChange={(value) => setViewport(value as ViewportName)}
          aria-labelledby={`${inputId}-viewport`}
        >
          {(["desktop", "mobile"] as const).map((value) => (
            <Label
              className="scan-viewport-option"
              key={value}
              htmlFor={`${inputId}-${value}`}
            >
              <RadioGroupItem id={`${inputId}-${value}`} value={value} />
              <span>
                {uiCopy(
                  value === "desktop"
                    ? "scanlauncher-desktop"
                    : "scanlauncher-mobile",
                  sv,
                )}{" "}
                · {VIEWPORTS[value].width} × {VIEWPORTS[value].height}
              </span>
            </Label>
          ))}
        </RadioGroup>
      </fieldset>
      <p id={`${inputId}-hint`} className="scan-form-hint">
        {uiCopy(
          "scanformclient-one-public-page-in-its-initial-state-no-email-address-needed-read-only-scanning-",
          sv,
        )}
      </p>
      {error && (
        <p id={`${inputId}-error`} className="scan-form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

"use client";
import { COLOUR_EXAMPLES } from "@/lib/colour-examples";
import { sharedText } from "@/lib/i18n/shared-text";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Label } from "@/components/ui/label";
import { ColourSample } from "@/components/patterns/colour-presentation";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import Link from "next/link";
import { contrastRatio } from "@/lib/contrast";
export default function ContrastTool({ lang }: { lang: "sv" | "en" }) {
  const sv = lang === "sv";
  const [foreground, setForeground] = useState<string>(
      COLOUR_EXAMPLES.legacyContrast.foreground,
    ),
    [background, setBackground] = useState<string>(
      COLOUR_EXAMPLES.legacyContrast.background,
    );
  const valid =
    /^#[\da-f]{6}$/i.test(foreground) && /^#[\da-f]{6}$/i.test(background);
  const ratio = valid ? contrastRatio(foreground, background) : null;
  return (
    <main className="legibly-shell" lang={lang}>
      <div className="legibly-content legibly-stack">
        <h1>{uiCopy("contrasttool-check-text-contrast", sv)}</h1>
        <p>
          {sharedText["contrasttool-wcag-2-2-aa-srgb"]}
          {uiCopy("contrasttool-opaque-colours", sv)}
        </p>
        <Label className="colour-stack">
          {uiCopy("contrasttool-text-colour", sv)}
          <Input
            value={foreground}
            onChange={(e) => setForeground(e.target.value)}
            spellCheck={false}
          />
        </Label>
        <Label className="colour-stack">
          {uiCopy("contrasttool-background", sv)}
          <Input
            value={background}
            onChange={(e) => setBackground(e.target.value)}
            spellCheck={false}
          />
        </Label>
        <div aria-live="polite">
          {ratio === null ? (
            <p>{uiCopy("contrasttool-enter-a-colour-such-as-123456", sv)}</p>
          ) : (
            <>
              <ColourSample foreground={foreground} background={background} />
              <p className="colour-legacy-ratio">{ratio.toFixed(2)}:1</p>
              <p>
                {ratio >= 4.5 ? "✓" : "×"}{" "}
                {uiCopy("contrasttool-normal-text", sv)} · 4.5:1
              </p>
              <p>
                {ratio >= 3 ? "✓" : "×"} {uiCopy("contrasttool-large-text", sv)}{" "}
                · 3:1
              </p>
            </>
          )}
        </div>
        <p>
          {uiCopy(
            "contrasttool-large-text-is-at-least-18pt-or-14pt-bold-this-result-applies-to-this-colour-pair-n",
            sv,
          )}
        </p>
        <a href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html">
          {sharedText["contrasttool-wcag-contrast-minimum"]}
        </a>
        <Link href="/guides">{uiCopy("contrasttool-guides", sv)}</Link>
      </div>
    </main>
  );
}

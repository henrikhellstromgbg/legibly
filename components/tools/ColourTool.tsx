"use client";
import { COLOUR_EXAMPLES } from "@/lib/colour-examples";
import { sharedText } from "@/lib/i18n/shared-text";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Button as UIButton } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ColourAction as Button,
  ColourMore as More,
  ColourMethod as Method,
  ColourLocalisedResult as Result,
  ColourErrorMessage as ErrorMessage,
  ColourField,
  ColourNumberField as NumberField,
  ColourRangeField as RangeField,
  ColourDisclosure,
  ColourSwatch as Swatch,
  ColourSelect,
  ColourSample,
  ColourPalettePreview,
  ColourVisionSwatch,
  ColourImageFigure,
  ColourTypographyPreview,
} from "@/components/patterns/colour-presentation";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableCaption,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  buildPalette,
  checkPalette,
  contrastPair,
  formatHex,
  formatHsl,
  formatRgb,
  isLargeText,
  parseColour,
  suggestContrast,
} from "@/lib/colour";
import { trackMetric } from "@/lib/analytics";
import type { VisionType } from "@/lib/colour-vision";
import {
  roleLabels,
  visionLabels,
  typographyFontOptions,
} from "@/lib/i18n/colour-copy";
import type {
  VisionPaletteAnalysis,
  VisionPairWarning,
} from "@/lib/colour-distinction";

type Language = "sv" | "en";
type Settings = {
  foreground?: string;
  background?: string;
  canvas?: string;
  brand?: string;
};
type Props = { slug: string; lang: Language; initialSettings?: Settings };
const ratio = (value: number, lang: Language) =>
  value.toLocaleString(uiCopy("tools-colourtool-en-gb", lang === "sv"), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
const threshold = (value: number, lang: Language) =>
  String(value).replace(".", uiCopy("tools-colourtool", lang === "sv"));
function useDebounced<T>(value: T) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 150);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}
function useLiveMetric(
  valid: boolean,
  revision: string,
  lang: Language,
  toolId: number,
) {
  const edited = useRef(false),
    measured = useRef(false);
  useEffect(() => {
    if (valid && edited.current && !measured.current)
      measured.current = trackMetric({
        event: "tool_success",
        locale: lang,
        toolId,
      });
  }, [valid, revision, lang, toolId]);
  return () => {
    edited.current = true;
  };
}
function useCopy(lang: Language) {
  const [notice, setNotice] = useState("");
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(uiCopy("tools-colourtool-copied", lang === "sv"));
    } catch {
      setNotice(
        uiCopy(
          "tools-colourtool-could-not-copy-select-the-text-and-copy-it",
          lang === "sv",
        ),
      );
    }
  }
  return { copy, notice };
}
function download(text: string, name: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type })),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function colourList(value: string) {
  const colours = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (colours.length > 12) throw new Error("Too many colours.");
  return colours;
}

/** Both public routes use the same inputs, verdicts and bounded suggestion engine. */
function ContrastView({
  lang,
  initialSettings,
  suggestionMode = false,
}: Omit<Props, "slug"> & { suggestionMode?: boolean }) {
  const sv = lang === "sv";
  const [foreground, setForeground] = useState(
    initialSettings?.foreground ||
      (suggestionMode
        ? COLOUR_EXAMPLES.contrastFixer.foreground
        : COLOUR_EXAMPLES.contrast.foreground),
  );
  const [background, setBackground] = useState(
      initialSettings?.background || COLOUR_EXAMPLES.contrast.background,
    ),
    [canvas, setCanvas] = useState(
      initialSettings?.canvas || COLOUR_EXAMPLES.contrast.canvas,
    );
  const [size, setSize] = useState("16"),
    [weight, setWeight] = useState("400"),
    [target, setTarget] = useState("4.5");
  const [lock, setLock] = useState<"foreground" | "background">("background"),
    [showSuggestion, setShowSuggestion] = useState(suggestionMode);
  const fg = useDebounced(foreground),
    bg = useDebounced(background),
    base = useDebounced(canvas),
    px = useDebounced(size),
    bold = useDebounced(weight),
    goal = useDebounced(target),
    locked = useDebounced(lock);
  const settled =
    fg === foreground &&
    bg === background &&
    base === canvas &&
    px === size &&
    bold === weight &&
    goal === target &&
    locked === lock;
  const calculation = useMemo(() => {
    try {
      if (Number(px) < 1 || Number(px) > 200)
        throw new Error("Invalid text size.");
      const pair = contrastPair(fg, bg, base),
        large = isLargeText(Number(px), Number(bold));
      const suggestion = showSuggestion
        ? suggestContrast({
            foreground: fg,
            background: bg,
            canvas: base,
            lock: locked,
            target: Number(goal),
          })
        : null;
      return { pair, large, suggestion, error: "" };
    } catch {
      return {
        pair: null,
        large: false,
        suggestion: null,
        error: uiCopy(
          "tools-colourtool-enter-valid-colours-and-use-a-solid-base-colour",
          sv,
        ),
      };
    }
  }, [fg, bg, base, px, bold, locked, goal, showSuggestion, sv]);
  const { pair, large, suggestion, error } = calculation;
  const edited = useLiveMetric(
    !!pair && settled,
    `${fg}|${bg}|${base}|${px}|${bold}|${goal}|${locked}`,
    lang,
    suggestionMode ? 16 : 15,
  );
  const { copy, notice } = useCopy(lang);
  function share() {
    if (!pair || !settled) return;
    const url = new URL(location.href);
    url.pathname = "/tools/contrast";
    url.search = "";
    url.hash = "";
    url.searchParams.set("foreground", fg);
    url.searchParams.set("background", bg);
    url.searchParams.set("canvas", base);
    void copy(url.href);
  }
  function sample(fore: string, back: string) {
    const colours = contrastPair(fore, back, base);
    return (
      <ColourSample
        foreground={formatRgb(colours.foreground)}
        background={formatRgb(colours.background)}
        size={Number(px)}
        weight={Number(bold)}
      />
    );
  }
  return (
    <div
      className="colour-stack"
      onChangeCapture={edited}
      onPointerDownCapture={edited}
      onKeyDownCapture={edited}
    >
      <div className="colour-grid">
        <ColourField
          label={uiCopy("tools-colourtool-text-colour", sv)}
          value={foreground}
          onChange={setForeground}
          lang={lang}
        />
        <ColourField
          label={uiCopy("tools-colourtool-background", sv)}
          value={background}
          onChange={setBackground}
          lang={lang}
        />
      </div>
      <Result lang={lang}>
        <ErrorMessage message={error} />
        {pair && (
          <>
            <p className="colour-ratio">{ratio(pair.ratio, lang)}:1</p>
            <p>
              {uiCopy("tools-colourtool-body-text", sv)}:{" "}
              <strong>
                {pair.aa
                  ? uiCopy("tools-colourtool-pass", sv)
                  : uiCopy("tools-colourtool-fail", sv)}
              </strong>
              , {uiCopy("tools-colourtool-needs", sv)}{" "}
              {uiCopy("tools-colourtool-4-5", sv)}:1
            </p>
            <p>
              {uiCopy("tools-colourtool-large-text", sv)}:{" "}
              <strong>
                {pair.aaLarge
                  ? uiCopy("tools-colourtool-pass", sv)
                  : uiCopy("tools-colourtool-fail", sv)}
              </strong>
              , {uiCopy("tools-colourtool-needs", sv)} 3:1
            </p>
            {!suggestionMode && sample(fg, bg)}
            {!showSuggestion && !pair.aa && (
              <div>
                <Button onClick={() => setShowSuggestion(true)}>
                  {uiCopy("tools-colourtool-suggest-a-passing-colour", sv)}
                </Button>
              </div>
            )}
            {showSuggestion &&
              (suggestion ? (
                <div className="colour-stack">
                  <div className="colour-grid">
                    <div className="colour-stack">
                      <h3>{uiCopy("tools-colourtool-before", sv)}</h3>
                      <p>
                        <Swatch colour={locked === "background" ? fg : bg} /> ·{" "}
                        {ratio(pair.ratio, lang)}:1
                      </p>
                      {sample(fg, bg)}
                    </div>
                    <div className="colour-stack">
                      <h3>{uiCopy("tools-colourtool-after", sv)}</h3>
                      <p>
                        <Swatch colour={suggestion.colour} /> ·{" "}
                        {ratio(suggestion.ratio, lang)}:1
                      </p>
                      {sample(suggestion.foreground, suggestion.background)}
                    </div>
                  </div>
                  <div className="colour-row">
                    <Button
                      disabled={!settled}
                      onClick={() => void copy(suggestion.colour)}
                    >
                      {uiCopy("tools-colourtool-copy-colour", sv)}
                    </Button>
                    <Button
                      disabled={!settled}
                      secondary
                      onClick={() => {
                        setForeground(suggestion.foreground);
                        setBackground(suggestion.background);
                      }}
                    >
                      {uiCopy("tools-colourtool-apply", sv)}
                    </Button>
                  </div>
                </div>
              ) : (
                <p>
                  {uiCopy(
                    "tools-colourtool-no-colour-meets-this-target-try-another-base-or-level",
                    sv,
                  )}
                </p>
              ))}
            <More lang={lang} levels>
              <ul className="colour-list">
                <li>
                  {sharedText["tools-colourtool-aaa"]}
                  {uiCopy("tools-colourtool-body-text-2", sv)}:{" "}
                  {pair.aaa ? "✓" : "✗"}, 7:1
                </li>
                <li>
                  {sharedText["tools-colourtool-aaa"]}
                  {uiCopy("tools-colourtool-large-text-2", sv)}:{" "}
                  {pair.aaaLarge ? "✓" : "✗"},{" "}
                  {uiCopy("tools-colourtool-4-5", sv)}:1
                </li>
                <li>
                  {uiCopy(
                    "tools-colourtool-parts-of-controls-and-graphics",
                    sv,
                  )}
                  : {pair.nonText ? "✓" : "✗"}, 3:1
                </li>
              </ul>
            </More>
            <div>
              <UIButton
                variant="link"
                type="button"
                disabled={!settled}
                onClick={share}
              >
                {uiCopy("tools-colourtool-copy-a-link-to-this-pair", sv)}
              </UIButton>
            </div>
          </>
        )}
        <p role="status">{notice}</p>
      </Result>
      <More lang={lang}>
        <ColourField
          label={uiCopy("tools-colourtool-base-under-a-see-through-colour", sv)}
          value={canvas}
          onChange={setCanvas}
          lang={lang}
        />
        <div className="colour-grid">
          <NumberField
            label={uiCopy("tools-colourtool-text-size-px", sv)}
            value={size}
            onChange={setSize}
            min={1}
            max={200}
          />
          <NumberField
            label={uiCopy("tools-colourtool-font-weight", sv)}
            value={weight}
            onChange={setWeight}
            min={1}
            max={1000}
          />
        </div>
        <Label className="colour-row">
          <Checkbox
            checked={Number(weight) >= 700}
            onCheckedChange={(checked) =>
              setWeight(checked === true ? "700" : "400")
            }
          />
          {uiCopy("tools-colourtool-bold-text", sv)}
        </Label>
        {pair && (
          <p>
            {uiCopy("tools-colourtool-chosen-text-size", sv)}:{" "}
            {large
              ? uiCopy("tools-colourtool-large", sv)
              : uiCopy("tools-colourtool-normal", sv)}
            .
          </p>
        )}
        <ColourSelect
          label={uiCopy("tools-colourtool-keep", sv)}
          value={lock}
          onValueChange={(value) => setLock(value as typeof lock)}
          options={[
            {
              value: "background",
              label: uiCopy("tools-colourtool-background-2", sv),
            },
            {
              value: "foreground",
              label: uiCopy("tools-colourtool-text-colour-2", sv),
            },
          ]}
        />
        <ColourSelect
          label={uiCopy("tools-colourtool-suggestion-target", sv)}
          value={target}
          onValueChange={setTarget}
          options={[3, 4.5, 7].map((value) => ({
            value: String(value),
            label: `${threshold(value, lang)}:1`,
          }))}
        />
      </More>
      <Method lang={lang}>
        <ul className="colour-list">
          <li>
            {uiCopy(
              "tools-colourtool-body-text-needs-4-5-1-large-text-needs-3-1-a-passing-pair-does-not-certify-the",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-large-text-is-at-least-24-px-or-18-67-px-at-weight-700-logos-and-some-other-te",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-we-place-the-background-over-the-solid-base-then-the-text-over-that-background",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-suggestions-keep-hue-saturation-and-alpha-we-test-2-049-lightness-steps-and-ch",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-technical-detail-distance-is-euclidean-in-linear-srgb-not-a-search-of-all-colo",
              sv,
            )}
          </li>
        </ul>
        <a href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html">
          {sharedText["tools-colourtool-w3c-contrast-minimum"]}
        </a>
        <a href="https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html">
          {sharedText["tools-colourtool-w3c-non-text-contrast"]}
        </a>
      </Method>
    </div>
  );
}

function PaletteCheckerView({ lang }: { lang: Language }) {
  const sv = lang === "sv",
    [raw, setRaw] = useState(COLOUR_EXAMPLES.palette.join("\n")),
    [onlyPassing, setOnlyPassing] = useState(false),
    settled = useDebounced(raw);
  const calculation = useMemo(() => {
    try {
      return { result: checkPalette(colourList(settled)), error: "" };
    } catch {
      return {
        result: null,
        error: uiCopy(
          "tools-colourtool-enter-2-12-solid-colours-one-per-line",
          sv,
        ),
      };
    }
  }, [settled, sv]);
  const { result, error } = calculation,
    edited = useLiveMetric(!!result && raw === settled, settled, lang, 17);
  function changeColour(index: number, value: string) {
    const values = colourList(raw);
    values[index] = value;
    setRaw(values.join("\n"));
  }
  return (
    <div
      className="colour-stack"
      onChangeCapture={edited}
      onPointerDownCapture={edited}
      onKeyDownCapture={edited}
    >
      <Label className="colour-stack">
        {uiCopy("tools-colourtool-your-palette-one-colour-per-line", sv)}
        <Textarea
          className="colour-textarea"
          value={raw}
          maxLength={2000}
          onChange={(event) => setRaw(event.target.value)}
          spellCheck={false}
        />
      </Label>
      <Result lang={lang}>
        <ErrorMessage message={error} />
        {result && (
          <>
            <Label className="colour-row">
              <Checkbox
                checked={onlyPassing}
                onCheckedChange={(checked) => setOnlyPassing(checked === true)}
              />
              {uiCopy(
                "tools-colourtool-show-only-pairs-that-pass-for-body-text",
                sv,
              )}
            </Label>
            <div
              className="colour-scroll"
              role="region"
              tabIndex={0}
              aria-label={uiCopy("tools-colourtool-contrast-matrix", sv)}
            >
              <Table container={false} className="colour-matrix">
                <TableCaption>
                  {uiCopy("tools-colourtool-body-text-needs-4-5-1", sv)}
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">
                      {uiCopy("tools-colourtool-colour-pair", sv)}
                    </TableHead>
                    {result.colours.map((colour, index) => (
                      <TableHead scope="col" key={index}>
                        <Swatch
                          colour={colour}
                          label={`${index + 1}: ${colour}`}
                        />
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.colours.map((colour, i) => (
                    <TableRow key={i}>
                      <TableHead scope="row">
                        <Swatch colour={colour} label={`${i + 1}: ${colour}`} />
                      </TableHead>
                      {result.colours.map((_, j) => {
                        const pair = result.pairs.find(
                            (value) =>
                              value.i === Math.min(i, j) &&
                              value.j === Math.max(i, j),
                          ),
                          hidden = onlyPassing && pair && !pair.aa;
                        return (
                          <TableCell
                            key={j}
                            aria-label={
                              i === j
                                ? uiCopy("tools-colourtool-same-colour", sv)
                                : hidden
                                  ? uiCopy(
                                      "tools-colourtool-hidden-pair-below-target",
                                      sv,
                                    )
                                  : undefined
                            }
                          >
                            {!pair || hidden ? (
                              "·"
                            ) : (
                              <>
                                <span
                                  aria-label={
                                    pair.aa
                                      ? uiCopy("tools-colourtool-pass", sv)
                                      : uiCopy("tools-colourtool-fail", sv)
                                  }
                                >
                                  {pair.aa ? "✓" : "✗"}
                                </span>{" "}
                                {ratio(pair.ratio, lang)}:1
                              </>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </Result>
      {result && (
        <More lang={lang}>
          <div className="colour-grid">
            {result.colours.map((colour, index) => (
              <ColourField
                key={index}
                label={`${uiCopy("tools-colourtool-colour", sv)} ${index + 1}`}
                value={colour}
                onChange={(value) => changeColour(index, value)}
                lang={lang}
              />
            ))}
          </div>
        </More>
      )}
      <Method lang={lang}>
        <ul className="colour-list">
          <li>
            {uiCopy(
              "tools-colourtool-we-compare-each-pair-in-both-directions-we-skip-a-colour-paired-with-itself",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-a-check-mark-means-the-unrounded-ratio-reaches-4-5-1-the-filter-hides-other-pa",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-the-matrix-needs-solid-colours-use-the-contrast-tool-for-see-through-pairs-and",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-a-palette-does-not-make-a-whole-page-accessible-also-test-focus-links-and-cont",
              sv,
            )}
          </li>
        </ul>
        <a href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html">
          {sharedText["tools-colourtool-w3c-contrast-minimum"]}
        </a>
      </Method>
    </div>
  );
}

function PaletteBuilderView({ lang, initialSettings }: Omit<Props, "slug">) {
  const sv = lang === "sv",
    [brand, setBrand] = useState(
      initialSettings?.brand || COLOUR_EXAMPLES.brand,
    ),
    settled = useDebounced(brand);
  const calculation = useMemo(() => {
    try {
      return { result: buildPalette(settled), error: "" };
    } catch {
      return {
        result: null,
        error: uiCopy("tools-colourtool-choose-a-solid-colour", sv),
      };
    }
  }, [settled, sv]);
  const { result, error } = calculation,
    edited = useLiveMetric(!!result && brand === settled, settled, lang, 18);
  return (
    <div
      className="colour-stack"
      onChangeCapture={edited}
      onPointerDownCapture={edited}
      onKeyDownCapture={edited}
    >
      <ColourField
        label={uiCopy("tools-colourtool-your-brand-colour", sv)}
        value={brand}
        onChange={setBrand}
        lang={lang}
      />
      <Result lang={lang}>
        <ErrorMessage message={error} />
        {result && (
          <>
            <ColourPalettePreview
              colours={result.colours}
              title={uiCopy("tools-colourtool-how-to-use-the-colours", sv)}
              tintedLabel={uiCopy("tools-colourtool-a-tinted-surface", sv)}
              buttonLabel={uiCopy("tools-colourtool-button", sv)}
              hoverLabel={uiCopy("tools-colourtool-button-on-hover", sv)}
              linkLabel={uiCopy("tools-colourtool-example-link", sv)}
            />
            <dl id="palette-roles" className="colour-grid">
              {Object.entries(result.colours).map(([role, value]) => (
                <div key={role}>
                  <dt>{roleLabels[role][lang]}</dt>
                  <dd>
                    <Swatch colour={value} />
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="colour-list">
              {result.checks.map((check) => (
                <li key={`${check.foreground}-${check.background}`}>
                  {check.ratio >= check.required ? "✓" : "✗"}{" "}
                  {roleLabels[check.foreground][lang]} /{" "}
                  {roleLabels[check.background][lang]}:{" "}
                  {ratio(check.ratio, lang)}:1
                </li>
              ))}
            </ul>
            <div className="colour-row">
              <Button
                disabled={brand !== settled}
                onClick={() =>
                  download(result.css, "legibly-palette.css", "text/css")
                }
              >
                {uiCopy("tools-colourtool-download-css", sv)}
              </Button>
              <Button
                disabled={brand !== settled}
                secondary
                onClick={() =>
                  download(
                    result.json,
                    "legibly-palette.json",
                    "application/json",
                  )
                }
              >
                {uiCopy("tools-colourtool-download-json", sv)}
              </Button>
            </div>
            <ColourDisclosure title={uiCopy("tools-colourtool-show-css", sv)}>
              <pre
                data-copy-exclude
                tabIndex={0}
                className="colour-panel colour-scroll"
              >
                {result.css}
              </pre>
            </ColourDisclosure>
          </>
        )}
      </Result>
      <Method lang={lang}>
        <ul className="colour-list">
          <li>
            {uiCopy(
              "tools-colourtool-we-keep-your-brand-colour-we-choose-black-or-white-button-text-by-contrast",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-link-and-hover-colours-use-the-contrast-tool-s-search-we-check-every-shown-pai",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-these-targets-apply-to-this-view-test-other-surfaces-focus-and-controls-where-",
              sv,
            )}
          </li>
        </ul>
      </Method>
    </div>
  );
}

function ConverterView({ lang }: { lang: Language }) {
  const sv = lang === "sv",
    [value, setValue] = useState<string>(COLOUR_EXAMPLES.conversion),
    settled = useDebounced(value);
  const calculation = useMemo(() => {
    try {
      const colour = parseColour(settled);
      return {
        colour,
        output: {
          HEX: formatHex(colour),
          RGB: formatRgb(colour),
          HSL: formatHsl(colour),
        },
        error: "",
      };
    } catch {
      return {
        colour: null,
        output: null,
        error: uiCopy("tools-colourtool-enter-a-hex-rgb-or-hsl-colour", sv),
      };
    }
  }, [settled, sv]);
  const { output, colour, error } = calculation,
    edited = useLiveMetric(!!output && value === settled, settled, lang, 19),
    { copy, notice } = useCopy(lang);
  return (
    <div
      className="colour-stack"
      onChangeCapture={edited}
      onPointerDownCapture={edited}
      onKeyDownCapture={edited}
    >
      <ColourField
        label={uiCopy("tools-colourtool-your-colour", sv)}
        value={value}
        onChange={setValue}
        lang={lang}
        placeholder={uiCopy(
          "tools-colourtool-005fcc-rgb-0-95-204-or-hsl-212-100-40",
          sv,
        )}
      />
      <Result lang={lang}>
        <ErrorMessage message={error} />
        {output && colour && (
          <>
            <Swatch
              colour={formatRgb(colour)}
              label={uiCopy("tools-colourtool-your-colour", sv)}
            />
            <dl className="colour-stack">
              {Object.entries(output).map(([name, text]) => (
                <div key={name} className="colour-stack">
                  <dt>{name}</dt>
                  <dd className="colour-row colour-definition">
                    <code data-copy-exclude className="colour-code">
                      {text}
                    </code>
                    <Button
                      disabled={value !== settled}
                      secondary
                      onClick={() => void copy(text)}
                    >
                      {uiCopy("tools-colourtool-copy", sv)} {name}
                    </Button>
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
        <p role="status">{notice}</p>
      </Result>
      <Method lang={lang}>
        <ul className="colour-list">
          <li>
            {uiCopy(
              "tools-colourtool-enter-hex-rgb-or-hsl-with-or-without-alpha",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-we-do-not-support-colour-names-css-variables-or-other-colour-spaces",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-technical-detail-hex-rounds-to-8-bits-per-channel-rgb-and-hsl-use-up-to-four-d",
              sv,
            )}
          </li>
        </ul>
      </Method>
    </div>
  );
}

function VisionView({ lang }: { lang: Language }) {
  const sv = lang === "sv",
    [raw, setRaw] = useState(COLOUR_EXAMPLES.visionPalette.join("\n")),
    [type, setType] = useState<VisionType>("protan"),
    [severity, setSeverity] = useState("1");
  const [error, setError] = useState(""),
    [paletteError, setPaletteError] = useState(""),
    [palette, setPalette] = useState<VisionPaletteAnalysis | null>(null);
  const [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(""),
    [imageInfo, setImageInfo] = useState("");
  const inputRef = useRef<HTMLInputElement>(null),
    originalCanvas = useRef<HTMLCanvasElement>(null),
    simulatedCanvas = useRef<HTMLCanvasElement>(null);
  const edited = useRef(false),
    measured = useRef(false),
    { copy, notice } = useCopy(lang);
  const distance = (value: number) =>
    value.toLocaleString(uiCopy("tools-colourtool-en-gb", sv), {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
  const warningPairs = useMemo(() => {
    const pairs = new Map<
      string,
      {
        first: number;
        second: number;
        normalDistance: number;
        warnings: VisionPairWarning[];
      }
    >();
    for (const warning of palette?.warnings || []) {
      const key = `${warning.first}:${warning.second}`;
      const pair = pairs.get(key) || {
        first: warning.first,
        second: warning.second,
        normalDistance: warning.normalDistance,
        warnings: [],
      };
      pair.warnings.push(warning);
      pairs.set(key, pair);
    }
    return [...pairs.values()];
  }, [palette]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const engine = await import("@/lib/colour-distinction");
          if (!active) return;
          if (!severity.trim()) throw new Error("Missing strength.");
          const result = engine.analyseVisionPalette(
            colourList(raw).map(parseColour),
            Number(severity),
          );
          setPalette(result);
          setPaletteError("");
          if (edited.current && !measured.current)
            measured.current = trackMetric({
              event: "tool_success",
              locale: lang,
              toolId: 20,
            });
        } catch {
          if (active) {
            setPalette(null);
            setPaletteError(
              uiCopy("tools-colourtool-enter-1-12-colours-one-per-line", sv),
            );
          }
        }
      })();
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [raw, severity, lang, sv]);
  async function imageRun() {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      trackMetric({
        event: "tool_error",
        locale: lang,
        toolId: 20,
        code: "invalid_input",
      });
      setError(uiCopy("tools-colourtool-select-a-png-or-jpeg-image", sv));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      trackMetric({
        event: "tool_error",
        locale: lang,
        toolId: 20,
        code: "invalid_input",
      });
      setError(
        uiCopy("tools-colourtool-the-image-must-be-no-larger-than-5-mb", sv),
      );
      return;
    }
    setBusy(true);
    setError("");
    setProgress(uiCopy("tools-colourtool-checking-image-locally", sv));
    setImageInfo("");
    let bitmap: ImageBitmap | undefined;
    try {
      const engine = await import("@/lib/colour-vision");
      if (!severity.trim())
        throw new Error("Enter simulation strength from 0 to 1.");
      engine.simulateColour(parseColour("#000000"), type, Number(severity));
      engine.inspectImageHeader(new Uint8Array(await file.arrayBuffer()));
      bitmap = await createImageBitmap(file);
      const dimensions = engine.checkImageDimensions(
          bitmap.width,
          bitmap.height,
        ),
        before = originalCanvas.current!,
        after = simulatedCanvas.current!;
      before.width = after.width = dimensions.outputWidth;
      before.height = after.height = dimensions.outputHeight;
      const beforeContext = before.getContext("2d", {
          willReadFrequently: true,
        }),
        afterContext = after.getContext("2d");
      if (!beforeContext || !afterContext)
        throw new Error("Canvas is unavailable.");
      beforeContext.drawImage(bitmap, 0, 0, before.width, before.height);
      const pixels = beforeContext.getImageData(
          0,
          0,
          before.width,
          before.height,
        ),
        data = pixels.data;
      for (let start = 0; start < data.length; start += 32768) {
        const end = Math.min(data.length, start + 32768);
        for (let i = start; i < end; i += 4) {
          const colour = engine.simulateColour(
            {
              r: data[i],
              g: data[i + 1],
              b: data[i + 2],
              a: data[i + 3] / 255,
            },
            type,
            Number(severity),
          );
          data[i] = colour.r;
          data[i + 1] = colour.g;
          data[i + 2] = colour.b;
        }
        setProgress(`${Math.round((end / data.length) * 100)}%`);
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
      }
      afterContext.putImageData(pixels, 0, 0);
      setImageInfo(
        `${visionLabels[type][lang]} · ${dimensions.width} × ${dimensions.height} → ${before.width} × ${before.height} px`,
      );
      trackMetric({ event: "tool_success", locale: lang, toolId: 20 });
      setProgress(uiCopy("tools-colourtool-the-image-is-ready", sv));
    } catch {
      trackMetric({
        event: "tool_error",
        locale: lang,
        toolId: 20,
        code: "unavailable",
      });
      setError(
        uiCopy(
          "tools-colourtool-could-not-read-the-image-see-the-limits-under-how-we-calculate",
          sv,
        ),
      );
      setProgress("");
    } finally {
      bitmap?.close();
      setBusy(false);
    }
  }
  return (
    <div
      className="colour-stack"
      onChangeCapture={() => {
        edited.current = true;
      }}
      onPointerDownCapture={() => {
        edited.current = true;
      }}
      onKeyDownCapture={() => {
        edited.current = true;
      }}
    >
      <div className="tool-vision-workspace">
        <div className="tool-vision-controls colour-stack">
          <RangeField
            label={uiCopy("tools-colourtool-strength", sv)}
            value={severity}
            onChange={setSeverity}
            min={0}
            max={1}
            step={0.1}
            lang={lang}
            disabled={busy}
          />
          <Label className="colour-stack">
            {uiCopy("tools-colourtool-your-palette-one-colour-per-line", sv)}
            <Textarea
              className="colour-textarea"
              value={raw}
              maxLength={2000}
              onChange={(event) => setRaw(event.target.value)}
              disabled={busy}
              spellCheck={false}
            />
          </Label>
        </div>
        <Result lang={lang}>
          <ErrorMessage message={paletteError} />
          {palette && (
            <>
              <p>
                {uiCopy(
                  "tools-colourtool-click-a-colour-to-copy-its-rgb-value",
                  sv,
                )}
              </p>
              <div
                className="colour-scroll"
                role="region"
                tabIndex={0}
                aria-label={uiCopy(
                  "tools-colourtool-palette-in-four-views",
                  sv,
                )}
              >
                <Table
                  container={false}
                  data-vision-grid
                  className="colour-vision-matrix"
                >
                  <TableCaption>
                    {uiCopy(
                      "tools-colourtool-the-same-colours-in-four-views",
                      sv,
                    )}
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">
                        {uiCopy("tools-colourtool-colour-vision", sv)}
                      </TableHead>
                      {palette.rows[0].colours.map((_, index) => (
                        <TableHead scope="col" key={index}>
                          {uiCopy("tools-colourtool-colour", sv)} {index + 1}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {palette.rows.map((view) => (
                      <TableRow key={view.id} data-vision-row={view.id}>
                        <TableHead scope="row">
                          {view.id === "normal"
                            ? uiCopy("tools-colourtool-normal-2", sv)
                            : visionLabels[view.id][lang]}
                        </TableHead>
                        {view.colours.map((colour, index) => (
                          <TableCell key={index}>
                            <ColourVisionSwatch
                              rgb={formatRgb(colour)}
                              hex={formatHex(colour)}
                              label={`${uiCopy("tools-colourtool-copy-rgb", sv)}, ${view.id === "normal" ? uiCopy("tools-colourtool-normal-2", sv) : visionLabels[view.id][lang]}, ${uiCopy("tools-colourtool-colour-2", sv)} ${index + 1}`}
                              onCopy={() => void copy(formatRgb(colour))}
                            />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p role="status">{notice}</p>
              {warningPairs.length > 0 ? (
                <section data-vision-warnings className="colour-stack">
                  <h3>
                    {uiCopy("tools-colourtool-colours-that-may-look-alike", sv)}
                  </h3>
                  <ul className="colour-stack colour-list">
                    {warningPairs.map((pair) => (
                      <li
                        key={`${pair.first}:${pair.second}`}
                        className="colour-stack"
                      >
                        <div className="colour-row">
                          <Swatch
                            colour={formatRgb(
                              palette.rows[0].colours[pair.first],
                            )}
                            label={`${uiCopy("tools-colourtool-colour", sv)} ${pair.first + 1}`}
                          />
                          <span aria-hidden="true">+</span>
                          <Swatch
                            colour={formatRgb(
                              palette.rows[0].colours[pair.second],
                            )}
                            label={`${uiCopy("tools-colourtool-colour", sv)} ${pair.second + 1}`}
                          />
                        </div>
                        <p>
                          {uiCopy(
                            "tools-colourtool-these-colours-differ-normally-but-look-alike-in-this-view",
                            sv,
                          )}
                        </p>
                        <p>
                          {uiCopy("tools-colourtool-normal-difference", sv)}:{" "}
                          {distance(pair.normalDistance)}.
                        </p>
                        <ul className="colour-list">
                          {pair.warnings.map((warning) => (
                            <li key={warning.type}>
                              {visionLabels[warning.type][lang]}:{" "}
                              {distance(warning.simulatedDistance)}.
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                  <p>
                    {uiCopy(
                      "tools-colourtool-add-text-an-icon-or-a-pattern-do-not-use-colour-alone-to-carry-the-message",
                      sv,
                    )}
                  </p>
                  <p>
                    {uiCopy(
                      "tools-colourtool-this-is-a-prompt-to-review-not-a-confirmed-wcag-failure",
                      sv,
                    )}
                  </p>
                </section>
              ) : (
                <p data-vision-warnings>
                  {uiCopy(
                    "tools-colourtool-no-pairs-reach-our-warning-threshold-in-these-views-also-test-how-you-use-the-",
                    sv,
                  )}
                </p>
              )}
            </>
          )}
        </Result>
      </div>
      <section className="colour-stack colour-panel">
        <h2 className="colour-result-title">
          {uiCopy("tools-colourtool-try-an-image", sv)}
        </h2>
        <More lang={lang}>
          <ColourSelect
            label={uiCopy("tools-colourtool-colour-vision-for-the-image", sv)}
            value={type}
            onValueChange={(value) => setType(value as VisionType)}
            disabled={busy}
            options={Object.entries(visionLabels).map(([value, labels]) => ({
              value,
              label: labels[lang],
            }))}
          />
        </More>
        <Label className="colour-stack">
          {uiCopy("tools-colourtool-choose-image", sv)}
          <Input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg"
            disabled={busy}
            className="colour-file"
          />
        </Label>
        <p>{uiCopy("tools-colourtool-png-or-jpeg-up-to-5-mb", sv)}</p>
        <div>
          <Button disabled={busy} onClick={() => void imageRun()}>
            {uiCopy("tools-colourtool-simulate-image", sv)}
          </Button>
        </div>
        <ErrorMessage message={error} />
        <p role="status">{progress}</p>
        {imageInfo && <p>{imageInfo}</p>}
        <div className="colour-grid">
          <ColourImageFigure visible={!!imageInfo}>
            <canvas
              ref={originalCanvas}
              width={1}
              height={1}
              role="img"
              aria-label={uiCopy("tools-colourtool-your-image", sv)}
              className="colour-image-canvas"
            />
            <figcaption>{uiCopy("tools-colourtool-original", sv)}</figcaption>
          </ColourImageFigure>
          <ColourImageFigure visible={!!imageInfo}>
            <canvas
              ref={simulatedCanvas}
              width={1}
              height={1}
              role="img"
              aria-label={uiCopy("tools-colourtool-simulated-image", sv)}
              className="colour-image-canvas"
            />
            <figcaption>{uiCopy("tools-colourtool-simulation", sv)}</figcaption>
          </ColourImageFigure>
        </div>
        {imageInfo && (
          <div>
            <Button
              onClick={() =>
                simulatedCanvas.current?.toBlob((blob) => {
                  if (!blob) return;
                  const url = URL.createObjectURL(blob),
                    link = document.createElement("a");
                  link.href = url;
                  link.download = "legibly-simulation.png";
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                })
              }
            >
              {uiCopy("tools-colourtool-download-png", sv)}
            </Button>
          </div>
        )}
      </section>
      <Method lang={lang}>
        <ul className="colour-list">
          <li>
            {uiCopy(
              "tools-colourtool-your-image-and-colours-stay-in-your-browser-all-swatches-use-a-white-backgroun",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-we-compare-all-pairs-in-oklab-a-warning-needs-at-least-0-20-in-the-normal-view",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-see-through-colours-are-placed-on-white-when-we-measure-their-difference-too-s",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-images-allow-up-to-4-096-pixels-per-side-and-4-million-pixels-we-check-format-",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-technical-detail-brettel-1997-in-linear-srgb-from-libdaltonlens-with-alpha-pre",
              sv,
            )}
          </li>
        </ul>
        <a href="https://daltonlens.org/understanding-cvd-simulation/">
          {
            sharedText[
              "tools-colourtool-daltonlens-understanding-colour-vision-simulation"
            ]
          }
        </a>
        <a href="https://github.com/DaltonLens/libDaltonLens">
          {sharedText["tools-colourtool-libdaltonlens"]}
        </a>
        <a href="https://bottosson.github.io/posts/oklab/">
          {sharedText["tools-colourtool-bj-rn-ottosson-oklab"]}
        </a>
      </Method>
    </div>
  );
}

function TypographyView({ lang }: { lang: Language }) {
  const sv = lang === "sv",
    [text, setText] = useState(
      uiCopy(
        "tools-colourtool-good-typography-makes-text-easier-to-follow-try-size-line-height-and-line-leng",
        sv,
      ),
    );
  const [size, setSize] = useState("18"),
    [lineHeight, setLineHeight] = useState("1.6"),
    [lineLength, setLineLength] = useState("65"),
    [spacing, setSpacing] = useState("0"),
    [paragraph, setParagraph] = useState("1"),
    [scale, setScale] = useState("1.2"),
    [font, setFont] = useState("system-ui, sans-serif");
  const valid =
    text.length <= 20000 &&
    Number(size) >= 12 &&
    Number(size) <= 48 &&
    Number(lineHeight) >= 1 &&
    Number(lineHeight) <= 2.5 &&
    Number(lineLength) >= 20 &&
    Number(lineLength) <= 100 &&
    Number(spacing) >= 0 &&
    Number(spacing) <= 0.3 &&
    Number(paragraph) >= 0 &&
    Number(paragraph) <= 3 &&
    Number(scale) >= 1 &&
    Number(scale) <= 1.5;
  const css = `font-family: ${font};\nfont-size: ${size}px;\nline-height: ${lineHeight};\nmax-width: ${lineLength}ch;\nletter-spacing: ${spacing}em;\n/* Paragraph margin: ${paragraph}em; scale ratio: ${scale} */`;
  return (
    <div className="colour-stack">
      <Label className="colour-stack">
        {uiCopy("tools-colourtool-your-text", sv)}
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={40000}
          className="colour-textarea"
        />
      </Label>
      <Result lang={lang}>
        {valid ? (
          <ColourTypographyPreview
            text={text}
            font={font}
            size={Number(size)}
            lineHeight={Number(lineHeight)}
            lineLength={Number(lineLength)}
            spacing={Number(spacing)}
            paragraph={Number(paragraph)}
            scale={Number(scale)}
            heading={uiCopy("tools-colourtool-heading-in-the-chosen-size", sv)}
            empty={uiCopy("tools-colourtool-enter-text-to-see-the-result", sv)}
          />
        ) : (
          <ErrorMessage
            message={uiCopy("tools-colourtool-use-up-to-20-000-characters", sv)}
          />
        )}
      </Result>
      <div className="colour-grid">
        <RangeField
          label={uiCopy("tools-colourtool-text-size", sv)}
          value={size}
          onChange={setSize}
          min={12}
          max={48}
          unit=" px"
          lang={lang}
        />
        <RangeField
          label={uiCopy("tools-colourtool-line-height", sv)}
          value={lineHeight}
          onChange={setLineHeight}
          min={1}
          max={2.5}
          step={0.1}
          lang={lang}
        />
        <RangeField
          label={uiCopy("tools-colourtool-line-length", sv)}
          value={lineLength}
          onChange={setLineLength}
          min={20}
          max={100}
          unit={uiCopy("tools-colourtool-characters", sv)}
          lang={lang}
        />
        <RangeField
          label={uiCopy("tools-colourtool-letter-spacing", sv)}
          value={spacing}
          onChange={setSpacing}
          min={0}
          max={0.3}
          step={0.01}
          lang={lang}
        />
        <RangeField
          label={uiCopy("tools-colourtool-paragraph-spacing", sv)}
          value={paragraph}
          onChange={setParagraph}
          min={0}
          max={3}
          step={0.1}
          lang={lang}
        />
        <RangeField
          label={uiCopy("tools-colourtool-heading-size", sv)}
          value={scale}
          onChange={setScale}
          min={1}
          max={1.5}
          step={0.01}
          lang={lang}
        />
      </div>
      <More lang={lang}>
        <ColourSelect
          label={uiCopy("tools-colourtool-font", sv)}
          value={font}
          onValueChange={setFont}
          options={typographyFontOptions}
        />
      </More>
      <div>
        <Button
          disabled={!valid}
          onClick={() => {
            download(css, "legibly-typography.css", "text/css");
            trackMetric({ event: "tool_success", locale: lang, toolId: 21 });
          }}
        >
          {uiCopy("tools-colourtool-download-css", sv)}
        </Button>
      </div>
      <Method lang={lang}>
        <ul className="colour-list">
          <li>
            {uiCopy(
              "tools-colourtool-the-sliders-let-you-try-text-styles-they-do-not-give-an-automatic-access-verdi",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-line-length-uses-rough-character-widths-the-number-of-letters-per-line-depends",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-heading-size-changes-a-scale-the-heading-uses-two-steps-from-the-base-text-siz",
              sv,
            )}
          </li>
          <li>
            {uiCopy(
              "tools-colourtool-also-test-a-narrow-screen-200-percent-zoom-and-custom-text-settings-the-previe",
              sv,
            )}
          </li>
        </ul>
        <a href="https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html">
          {sharedText["tools-colourtool-w3c-text-spacing"]}
        </a>
        <a href="https://www.w3.org/WAI/WCAG22/Understanding/reflow.html">
          {sharedText["tools-colourtool-w3c-reflow"]}
        </a>
      </Method>
    </div>
  );
}

export default function ColourTool({ slug, lang, initialSettings }: Props) {
  switch (slug) {
    case "contrast":
      return <ContrastView lang={lang} initialSettings={initialSettings} />;
    case "contrast-fixer":
      return (
        <ContrastView
          lang={lang}
          initialSettings={initialSettings}
          suggestionMode
        />
      );
    case "palette-checker":
      return <PaletteCheckerView lang={lang} />;
    case "palette-builder":
      return (
        <PaletteBuilderView lang={lang} initialSettings={initialSettings} />
      );
    case "colour-converter":
      return <ConverterView lang={lang} />;
    case "colour-vision":
      return <VisionView lang={lang} />;
    case "typography":
      return <TypographyView lang={lang} />;
    default:
      return (
        <p role="alert">
          {uiCopy("tools-colourtool-tool-not-found", lang === "sv")}
        </p>
      );
  }
}

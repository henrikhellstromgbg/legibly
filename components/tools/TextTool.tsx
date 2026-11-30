"use client";
import { sharedText } from "@/lib/i18n/shared-text";
import { Progress } from "@/components/ui/progress";
import { SingleChoice } from "@/components/patterns/single-choice";
import {
  TextCheckbox,
  TextStats,
  TextDisclosure,
  TextSelect,
  TextScaleMarker,
  TextFrequencyBar,
  TextPrivacy,
  useTextSettingsDesktop,
} from "@/components/patterns/text-tool-presentation";
import { cn } from "@/lib/utils";
import {
  textMethodPoints,
  textQualityLabel,
  textTechnicalLabels,
  textGradeLabel,
} from "@/lib/i18n/text-copy";
import {
  Highlights,
  MarkedText,
  type TextMark,
} from "@/components/patterns/text-tool-highlights";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button as UIButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableCaption,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  analyzeText,
  lix,
  englishReadability,
  readingTime,
  textQuality,
  phraseFrequency,
  getDefaultStopwords,
  convertCase,
  cleanText,
  inspectInvisibles,
  removeDuplicateLines,
  sortLines,
  extractPlainText,
  TEXT_LIMIT,
} from "@/lib/text";
import type { CaseMode, CleanOptions, TextLocale } from "@/lib/text";
import Link from "next/link";
import "@/components/patterns/text-tool-layout.css";
import {
  detectTextToolLanguage,
  textToolLanguage,
} from "@/lib/text-tool-language";
import { canonicalTextLanguage, textLanguageInfo } from "@/lib/text-languages";
import { LIX_BANDS, readabilityBand } from "@/lib/readability-bands";
import {
  cleaningSummary,
  duplicateLineDetails,
  detectPlainTextFormat,
  durationLabel,
  longWordFrequency,
  qualityMessage,
  countedLabel,
  textLineCount,
  changedLineCount,
  cleanerSummaryLabel,
} from "@/lib/text-tool-presentation";
import { TOOL_EXAMPLES, type TextToolSlug } from "@/lib/tool-examples";
import { diffText } from "@/lib/text-diff";
import { trackMetric } from "@/lib/analytics";
import { findTool } from "@/lib/tool-registry";
import { useTextWorkspace } from "./TextWorkspace";

const emptyAnalysis = analyzeText("");
const countSlugs = new Set([
  "word-counter",
  "character-counter",
  "reading-time",
  "speaking-time",
  "compare",
]);
const transformSlugs = new Set([
  "case-converter",
  "text-cleaner",
  "duplicate-lines",
  "line-sorter",
  "plain-text",
]);
function useDebounced(text: string) {
  const [value, setValue] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setValue(text), 250);
    return () => clearTimeout(timer);
  }, [text]);
  return value;
}
export default function TextTool(props: { slug: string; lang: "sv" | "en" }) {
  return <TextToolEditor key={props.slug} {...props} />;
}
function TextToolEditor({ slug, lang }: { slug: string; lang: "sv" | "en" }) {
  const sv = lang === "sv",
    workspace = useTextWorkspace(),
    id = useId();
  const toolExample = TOOL_EXAMPLES[slug as TextToolSlug]?.[lang];
  const [handoff] = useState(() =>
    workspace?.handoff?.slug === slug ? workspace.handoff : null,
  );
  const clearHandoff = workspace?.clearHandoff;
  useEffect(() => {
    if (handoff) clearHandoff?.(handoff);
  }, [handoff, clearHandoff]);
  const [localText, setLocalText] = useState(handoff?.text ?? ""),
    [other, setOther] = useState(handoff?.other ?? "");
  const text = workspace?.retain ? workspace.text : localText;
  const [localLocale, setLocalLocale] = useState<TextLocale | null>(
    handoff?.language ?? null,
  );
  const override = workspace?.retain ? workspace.language : localLocale;
  const locale = textToolLanguage(slug, text, lang, override);
  function setLocale(value: string | null) {
    setLocalLocale(value);
    if (workspace?.retain) workspace.setLanguage(value);
  }
  const languageInfo = useMemo(() => textLanguageInfo(locale), [locale]);
  const [languageTag, setLanguageTag] = useState(""),
    [languageError, setLanguageError] = useState("");
  const hasLanguageChoice =
    transformSlugs.has(slug) ||
    ["word-counter", "text-quality", "frequency", "compare"].includes(slug);
  const detectedLanguage = detectTextToolLanguage(text);
  const wrongLanguage =
    text.trim().split(/\s+/u).length >= 8 &&
    ((slug === "lix" && detectedLanguage === "en") ||
      (slug === "readability" && detectedLanguage === "sv"));
  const [pace, setPace] = useState(slug === "speaking-time" ? "130" : "200");
  const [phraseSize, setPhraseSize] = useState(1),
    [useStops, setUseStops] = useState(true),
    [customStops, setCustomStops] = useState("");
  const [caseMode, setCaseMode] = useState<CaseMode>("sentence"),
    [preserveAcronyms, setPreserveAcronyms] = useState(true);
  const [cleanOptions, setCleanOptions] = useState<CleanOptions>({
    collapseSpaces: true,
    trimLineEdges: true,
    replaceNbsp: true,
    removeZeroWidth: true,
    maxBlankLines: 1,
  });
  const [caseSensitive, setCaseSensitive] = useState(false),
    [trimLines, setTrimLines] = useState(true),
    [keepEmpty, setKeepEmpty] = useState(false);
  const [descending, setDescending] = useState(false),
    [emptyLines, setEmptyLines] = useState<
      "keep" | "first" | "last" | "remove"
    >("remove");
  const [removeSortDuplicates, setRemoveSortDuplicates] = useState(false);
  const [formatOverride, setFormatOverride] = useState<
      "html" | "markdown" | null
    >(null),
    [formatOpen, setFormatOpen] = useState(false),
    [keepUrls, setKeepUrls] = useState(false),
    [showInvisibles, setShowInvisibles] = useState(false);
  const format = formatOverride ?? detectPlainTextFormat(text);
  const [diffMode, setDiffMode] = useState<"word" | "line">("word");
  const [dismissed, setDismissed] = useState<string[]>([]),
    [undo, setUndo] = useState<string | null>(null),
    [appliedValue, setAppliedValue] = useState<string | null>(null),
    [status, setStatus] = useState("");
  useEffect(() => {
    if (undo === null) return;
    const timer = setTimeout(() => {
      setUndo(null);
      setAppliedValue(null);
    }, 10000);
    return () => clearTimeout(timer);
  }, [undo]);
  const debounced = useDebounced(text),
    debouncedOther = useDebounced(other);
  const analysis = useMemo(
    () =>
      countSlugs.has(slug) ? analyzeText(debounced, locale) : emptyAnalysis,
    [slug, debounced, locale],
  );
  const lixResult = useMemo(
    () =>
      languageInfo.readability === "lix" &&
      (slug === "lix" || slug === "compare")
        ? lix(debounced)
        : null,
    [slug, debounced, languageInfo],
  );
  const english = useMemo(
    () =>
      languageInfo.readability === "english" &&
      (slug === "readability" || slug === "compare")
        ? englishReadability(debounced)
        : null,
    [slug, debounced, languageInfo],
  );
  const suggestions = useMemo(
    () =>
      slug === "text-quality" && languageInfo.styleSupported
        ? textQuality(debounced, locale)
        : [],
    [slug, debounced, locale, languageInfo],
  );
  const frequency = useMemo(
    () =>
      slug === "frequency"
        ? phraseFrequency(debounced, {
            locale,
            size: phraseSize,
            stopwords: [
              ...(useStops ? getDefaultStopwords(locale) : []),
              ...customStops.split(/[,\n]/).map((word) => word.trim()),
            ],
          })
        : [],
    [slug, debounced, locale, phraseSize, useStops, customStops],
  );
  const comparison = useMemo(() => {
    if (slug !== "compare") return { parts: [], error: "" };
    try {
      return {
        parts: diffText(debounced, debouncedOther, diffMode),
        error: "",
      };
    } catch {
      return {
        parts: [],
        error: uiCopy(
          "tools-texttool-this-comparison-is-too-large-choose-line-diff-or-compare-shorter-sections-both-o",
          sv,
        ),
      };
    }
  }, [slug, debounced, debouncedOther, diffMode, sv]);
  const otherAnalysis = useMemo(
    () => (slug === "compare" ? analyzeText(debouncedOther, locale) : null),
    [slug, debouncedOther, locale],
  );
  const output = useMemo(() => {
    if (slug === "case-converter")
      return convertCase(debounced, caseMode, locale, preserveAcronyms);
    if (slug === "text-cleaner") return cleanText(debounced, cleanOptions);
    if (slug === "duplicate-lines")
      return removeDuplicateLines(debounced, {
        caseSensitive,
        trim: trimLines,
        keepEmptyLines: keepEmpty,
        locale,
      });
    if (slug === "line-sorter")
      return sortLines(
        removeSortDuplicates
          ? removeDuplicateLines(debounced, {
              locale,
              caseSensitive,
              keepEmptyLines: emptyLines !== "remove",
            })
          : debounced,
        { locale, descending, caseSensitive, empty: emptyLines },
      );
    if (slug === "plain-text")
      return extractPlainText(debounced, format, {
        keepLinkAddresses: keepUrls,
      });
    return "";
  }, [
    slug,
    debounced,
    caseMode,
    locale,
    preserveAcronyms,
    cleanOptions,
    caseSensitive,
    trimLines,
    keepEmpty,
    descending,
    emptyLines,
    removeSortDuplicates,
    format,
    keepUrls,
  ]);
  const duplicateSummary = useMemo(
    () =>
      slug === "duplicate-lines"
        ? duplicateLineDetails(debounced, {
            caseSensitive,
            trim: trimLines,
            keepEmptyLines: keepEmpty,
            locale,
          })
        : null,
    [slug, debounced, caseSensitive, trimLines, keepEmpty, locale],
  );
  const cleanerSummary = useMemo(
    () =>
      slug === "text-cleaner" ? cleaningSummary(debounced, cleanOptions) : null,
    [slug, debounced, cleanOptions],
  );
  const lixDetails = useMemo(
    () => (slug === "lix" ? analyzeText(debounced, "sv") : emptyAnalysis),
    [slug, debounced],
  );
  const invisible = useMemo(
    () => (slug === "text-cleaner" ? inspectInvisibles(debounced) : []),
    [slug, debounced],
  );
  const measuredTool = useRef<string | null>(null);
  useEffect(() => {
    if (
      !debounced.trim() ||
      measuredTool.current === slug ||
      (slug === "compare" && (!debouncedOther.trim() || comparison.error)) ||
      (slug === "text-quality" && !languageInfo.styleSupported) ||
      (slug === "lix" && languageInfo.readability !== "lix") ||
      (slug === "readability" && languageInfo.readability !== "english") ||
      (["reading-time", "speaking-time"].includes(slug) &&
        !(Number(pace) >= 40 && Number(pace) <= 1000))
    )
      return;
    const tool = findTool(slug);
    if (
      tool &&
      trackMetric({ event: "tool_success", locale: lang, toolId: tool.id })
    )
      measuredTool.current = slug;
  }, [
    debounced,
    debouncedOther,
    comparison.error,
    languageInfo,
    pace,
    slug,
    lang,
  ]);

  const number = (value: number | null, digits = 1) =>
    value === null
      ? "—"
      : new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(
          value,
        );
  function update(value: string, clearUndo = true) {
    if (value.length > TEXT_LIMIT) {
      setStatus(
        uiCopy(
          "tools-texttool-limit-50-000-characters-your-text-is-unchanged",
          sv,
        ),
      );
      return;
    }
    if (clearUndo) {
      setUndo(null);
      setAppliedValue(null);
    }
    setLocalText(value);
    if (workspace?.retain) workspace.setText(value);
  }
  function updateOther(value: string) {
    if (value.length > TEXT_LIMIT) {
      setStatus(
        uiCopy(
          "tools-texttool-the-second-text-exceeds-the-limit-the-original-is-preserved",
          sv,
        ),
      );
      return;
    }
    setOther(value);
  }
  function example(uppercase = false) {
    if (!toolExample) return;
    setLocale(toolExample.language);
    setFormatOverride(toolExample.format ?? null);
    update(
      uppercase
        ? (toolExample.uppercaseCase ?? toolExample.initial)
        : toolExample.initial,
    );
    setDismissed([]);
    setUndo(null);
    setAppliedValue(null);
    if (slug === "compare") setOther(toolExample.compareAfter ?? "");
    setStatus(uiCopy("tools-texttool-example-added", sv));
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(uiCopy("tools-texttool-copied", sv));
    } catch {
      setStatus(
        uiCopy("tools-texttool-select-the-text-and-copy-it-yourself", sv),
      );
    }
  }
  function download(value: string) {
    const url = URL.createObjectURL(
      new Blob([value], { type: "text/plain;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `legibly-${slug}.txt`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(uiCopy("tools-texttool-the-text-file-was-prepared-locally", sv));
  }
  const stats = (items: [string, number | string][]) => (
    <TextStats items={items} />
  );
  const checkbox = (
    label: string,
    checked: boolean,
    change: (value: boolean) => void,
    disabled = false,
  ) => (
    <TextCheckbox
      label={label}
      checked={checked}
      onChange={change}
      disabled={disabled}
    />
  );
  const matched = text === debounced;
  const method = textMethodPoints(slug, sv);
  const activeSuggestions = suggestions.filter(
    (item) => !dismissed.includes(item.id),
  );
  const suggestionGroups = [
    ...new Set(activeSuggestions.map((item) => item.kind)),
  ].map((kind) => ({
    kind,
    items: activeSuggestions.filter((item) => item.kind === kind),
  }));
  const lixBand = readabilityBand(lixResult?.score ?? null, "lix"),
    fleschBand = readabilityBand(english?.flesch ?? null, "flesch");
  const beforeScore =
    languageInfo.readability === "lix"
      ? (lixResult?.score ?? null)
      : (english?.flesch ?? null);
  const afterScore =
    slug === "compare"
      ? languageInfo.readability === "lix"
        ? lix(debouncedOther).score
        : englishReadability(debouncedOther).flesch
      : null;
  const compareKind = languageInfo.readability === "lix" ? "lix" : "flesch";
  const grade = english?.grade ?? null;
  const beforeInput = (
    <div className="tool-text-input">
      <Label htmlFor={`${id}-text`}>
        {slug === "compare"
          ? uiCopy("tools-texttool-before", sv)
          : slug === "duplicate-lines"
            ? uiCopy("tools-texttool-your-list", sv)
            : uiCopy("tools-texttool-your-text", sv)}
      </Label>
      <Textarea
        id={`${id}-text`}
        className="ui-text-editor"
        dir="auto"
        lang={locale}
        value={text}
        onChange={(event) => update(event.target.value)}
        aria-describedby={`${id}-privacy${text.length >= TEXT_LIMIT * 0.9 ? ` ${id}-limit` : ""}`}
        spellCheck={false}
      />
      {text.length >= TEXT_LIMIT * 0.9 && (
        <p id={`${id}-limit`} className="tool-muted" role="status">
          {uiCopy("tools-texttool-limit-50-000-characters", sv)}
        </p>
      )}
      {slug === "plain-text" && (
        <p className="tool-muted">
          {uiCopy("tools-texttool-this-code-does-not-run", sv)}
        </p>
      )}
      {slug === "text-cleaner" && showInvisibles && (
        <div>
          <h3 className="tool-text-subheading">
            {uiCopy("tools-texttool-your-text-with-marks", sv)}
          </h3>
          <MarkedText
            text={debounced}
            normalize={false}
            marks={invisibleMarks(debounced, invisible)}
          />
        </div>
      )}
    </div>
  );
  const isTransform = transformSlugs.has(slug);
  const desktopSettings = useTextSettingsDesktop();
  const hasInput = text.length > 0,
    hasOutput = matched && !!output.trim();
  const privacy = (
    <TextPrivacy id={`${id}-privacy`}>
      {uiCopy("tools-texttool-your-text-stays-in-your-browser", sv)}
    </TextPrivacy>
  );
  const toolbar = (
    <div
      className={isTransform ? "tool-transform-toolbar" : "tool-text-actions"}
      data-transform-toolbar={isTransform || undefined}
    >
      <UIButton variant="outline" type="button" onClick={() => example()}>
        {uiCopy("tools-texttool-show-example", sv)}
      </UIButton>
      {toolExample?.uppercaseCase && (
        <UIButton variant="outline" type="button" onClick={() => example(true)}>
          {uiCopy("tools-texttool-show-uppercase-example", sv)}
        </UIButton>
      )}
      <UIButton
        variant="outline"
        type="button"
        disabled={isTransform && !hasInput}
        onClick={() => {
          update("");
          setOther("");
          setDismissed([]);
          setStatus(uiCopy("tools-texttool-text-cleared", sv));
        }}
      >
        {uiCopy("tools-texttool-clear", sv)}
      </UIButton>
      {privacy}
    </div>
  );
  const retention =
    workspace &&
    checkbox(
      uiCopy("tools-texttool-keep-text-when-switching-tools", sv),
      workspace.retain,
      (enabled) => {
        setLocalText(text);
        setLocalLocale(override);
        if (enabled) {
          workspace.setText(text);
          workspace.setLanguage(localLocale);
          workspace.setRetain(true);
        } else workspace.clear();
      },
    );
  const languageEditor = hasLanguageChoice && (
    <div className="tool-text-settings" id={`${id}-language-options`}>
      <Label className="tool-field">
        {uiCopy("tools-texttool-text-language", sv)}
        <TextSelect
          value={
            languageTag || (locale !== "sv" && locale !== "en")
              ? "__custom"
              : locale
          }
          onValueChange={(value) => {
            setLanguageError("");
            if (value === "__custom")
              setLanguageTag(
                locale === "sv" || locale === "en" ? "de" : locale,
              );
            else {
              setLocale(value);
              setLanguageTag("");
            }
          }}
          options={[
            { value: "sv", label: uiCopy("tools-texttool-swedish", sv) },
            { value: "en", label: uiCopy("tools-texttool-english", sv) },
            {
              value: "__custom",
              label: uiCopy("tools-texttool-another-language", sv),
            },
          ]}
        />
      </Label>
      {(languageTag || (locale !== "sv" && locale !== "en")) && (
        <div className="ui-text-row">
          <Label className="tool-field" htmlFor={`${id}-language-tag`}>
            {uiCopy("tools-texttool-language-code-for-example-de", sv)}
            <Input
              id={`${id}-language-tag`}
              value={languageTag}
              maxLength={256}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setLanguageTag(event.target.value)}
            />
          </Label>
          <UIButton
            type="button"
            onClick={() => {
              try {
                setLocale(canonicalTextLanguage(languageTag));
                setLanguageTag("");
                setLanguageError("");
              } catch {
                setLanguageError(
                  uiCopy(
                    "tools-texttool-check-the-language-code-for-example-de",
                    sv,
                  ),
                );
              }
            }}
          >
            {uiCopy("tools-texttool-use-language", sv)}
          </UIButton>
        </div>
      )}
      <UIButton
        variant="outline"
        type="button"
        onClick={() => {
          setLocale(null);
          setLanguageTag("");
          setLanguageError("");
        }}
      >
        {uiCopy("tools-texttool-detect-language", sv)}
      </UIButton>
      {languageError && <p role="alert">{languageError}</p>}
    </div>
  );
  const languageSettings = hasLanguageChoice && (
    <TextDisclosure title={<>{uiCopy("tools-texttool-text-language", sv)}</>}>
      {languageEditor}
    </TextDisclosure>
  );
  const transformSummary = !matched
    ? uiCopy("tools-texttool-updating-result", sv)
    : !text.trim()
      ? ""
      : duplicateSummary
        ? `${countedLabel(duplicateSummary.inputLines, lang, uiCopy("tools-texttool-line", sv), uiCopy("tools-texttool-lines", sv))} ${uiCopy("tools-texttool-became", sv)} ${duplicateSummary.outputLines}: ${countedLabel(duplicateSummary.duplicates, lang, uiCopy("tools-texttool-duplicate", sv), uiCopy("tools-texttool-duplicates", sv))} ${uiCopy("tools-texttool-and", sv)} ${countedLabel(duplicateSummary.blankLines, lang, uiCopy("tools-texttool-blank-line", sv), uiCopy("tools-texttool-blank-lines", sv))} ${uiCopy("tools-texttool-removed", sv)}.`
        : cleanerSummary
          ? cleanerSummaryLabel(cleanerSummary, lang)
          : slug === "case-converter"
            ? `${countedLabel(changedLineCount(debounced, output), lang, uiCopy("tools-texttool-line", sv), uiCopy("tools-texttool-lines", sv))} ${uiCopy("tools-texttool-changed", sv)}.`
            : slug === "plain-text"
              ? `${countedLabel(textLineCount(debounced), lang, uiCopy("tools-texttool-line", sv), uiCopy("tools-texttool-lines", sv))} ${uiCopy("tools-texttool-became", sv)} ${countedLabel(textLineCount(output), lang, uiCopy("tools-texttool-line-of-plain-text", sv), uiCopy("tools-texttool-lines-of-plain-text", sv))}.`
              : `${countedLabel(textLineCount(debounced), lang, uiCopy("tools-texttool-line", sv), uiCopy("tools-texttool-lines", sv))} ${uiCopy("tools-texttool-became", sv)} ${countedLabel(textLineCount(output), lang, uiCopy("tools-texttool-line-in-the-chosen-order", sv), uiCopy("tools-texttool-lines-in-the-chosen-order", sv))}.`;
  const statusMessage = (
    <p
      role="status"
      className={
        status === uiCopy("tools-texttool-example-added", sv) || !status
          ? "tool-text-sr-only"
          : "tool-muted"
      }
    >
      {status}
    </p>
  );
  const transformSettings = (
    <div className="tool-transform-settings" data-transform-settings>
      {text.length >= TEXT_LIMIT * 0.9 && (
        <p id={`${id}-limit`} className="tool-muted" role="status">
          {uiCopy("tools-texttool-limit-50-000-characters", sv)}
        </p>
      )}
      {slug === "plain-text" && (
        <p className="tool-muted">
          {uiCopy("tools-texttool-this-code-does-not-run", sv)}
        </p>
      )}
      <TextDisclosure
        className="tool-transform-options"
        forceOpen={desktopSettings}
        title={<>{uiCopy("tools-texttool-settings", sv)}</>}
      >
        <div className="tool-text-settings">
          {slug === "case-converter" &&
            checkbox(
              uiCopy("tools-texttool-keep-acronyms-such-as-eu-and-sms", sv),
              preserveAcronyms,
              setPreserveAcronyms,
            )}
          {slug === "text-cleaner" && (
            <>
              {(
                [
                  [
                    "collapseSpaces",
                    uiCopy("tools-texttool-merge-repeated-spaces", sv),
                  ],
                  [
                    "trimLineEdges",
                    uiCopy(
                      "tools-texttool-remove-spaces-at-the-start-and-end-of-lines",
                      sv,
                    ),
                  ],
                  [
                    "replaceNbsp",
                    uiCopy("tools-texttool-replace-non-breaking-spaces", sv),
                  ],
                  [
                    "removeZeroWidth",
                    uiCopy("tools-texttool-remove-invisible-characters", sv),
                  ],
                  [
                    "joinWrappedLines",
                    uiCopy(
                      "tools-texttool-join-lines-within-paragraphs-useful-for-text-from-pdfs",
                      sv,
                    ),
                  ],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  {checkbox(label, !!cleanOptions[key], (value) =>
                    setCleanOptions((current) => ({
                      ...current,
                      [key]: value,
                    })),
                  )}
                </div>
              ))}
              <Label className="tool-transform-small-field">
                {uiCopy("tools-texttool-maximum-blank-lines-in-a-row", sv)}
                <Input
                  type="number"
                  min="0"
                  max="10"
                  value={cleanOptions.maxBlankLines ?? 1}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (Number.isInteger(value) && value >= 0 && value <= 10)
                      setCleanOptions((current) => ({
                        ...current,
                        maxBlankLines: value,
                      }));
                  }}
                />
              </Label>
              <UIButton
                variant="outline"
                type="button"
                className="tool-invisible-toggle"
                aria-pressed={showInvisibles}
                aria-controls={`${id}-marked-input`}
                onClick={() => setShowInvisibles(!showInvisibles)}
              >
                {showInvisibles
                  ? uiCopy("tools-texttool-hide-invisible-characters", sv)
                  : uiCopy("tools-texttool-show-invisible-characters", sv)}{" "}
                ({invisible.length}
                {invisible.length === 200 ? " +" : ""})
              </UIButton>
            </>
          )}
          {slug === "duplicate-lines" && (
            <>
              {checkbox(
                uiCopy("tools-texttool-match-letter-case", sv),
                caseSensitive,
                setCaseSensitive,
              )}
              {checkbox(
                uiCopy("tools-texttool-ignore-spaces-before-and-after", sv),
                trimLines,
                setTrimLines,
              )}
              {checkbox(
                uiCopy("tools-texttool-remove-blank-lines", sv),
                !keepEmpty,
                (value) => setKeepEmpty(!value),
              )}
            </>
          )}
          {slug === "line-sorter" && (
            <>
              {checkbox(
                uiCopy("tools-texttool-match-letter-case", sv),
                caseSensitive,
                setCaseSensitive,
              )}
              {checkbox(
                uiCopy("tools-texttool-remove-duplicates", sv),
                removeSortDuplicates,
                setRemoveSortDuplicates,
              )}
              <SingleChoice
                label={uiCopy("tools-texttool-blank-lines-2", sv)}
                value={emptyLines}
                onChange={(value) => setEmptyLines(value as typeof emptyLines)}
                options={[
                  {
                    value: "remove",
                    label: uiCopy("tools-texttool-remove", sv),
                  },
                  { value: "last", label: uiCopy("tools-texttool-last", sv) },
                  { value: "first", label: uiCopy("tools-texttool-first", sv) },
                ]}
              />
            </>
          )}
          {slug === "plain-text" && (
            <>
              <div className="tool-text-language">
                <span>
                  {formatOverride
                    ? textTechnicalLabels.format
                    : uiCopy("tools-texttool-detected", sv)}
                  :{" "}
                  {format === "html"
                    ? textTechnicalLabels.html
                    : textTechnicalLabels.markdown}
                </span>
                <UIButton
                  variant="link"
                  type="button"
                  size="inline"
                  className="tool-text-link"
                  aria-expanded={formatOpen}
                  aria-controls={`${id}-format`}
                  onClick={() => setFormatOpen(!formatOpen)}
                >
                  {uiCopy("tools-texttool-change", sv)}
                </UIButton>
              </div>
              {formatOpen && (
                <Label>
                  {uiCopy("tools-texttool-source-format", sv)}
                  <TextSelect
                    id={`${id}-format`}
                    value={formatOverride ?? "auto"}
                    onValueChange={(value) =>
                      setFormatOverride(
                        value === "auto"
                          ? null
                          : (value as "html" | "markdown"),
                      )
                    }
                    options={[
                      {
                        value: "auto",
                        label: uiCopy("tools-texttool-detect-format", sv),
                      },
                      { value: "html", label: textTechnicalLabels.html },
                      {
                        value: "markdown",
                        label: textTechnicalLabels.markdown,
                      },
                    ]}
                  />
                </Label>
              )}
              {checkbox(
                uiCopy("tools-texttool-keep-link-addresses", sv),
                keepUrls,
                setKeepUrls,
              )}
            </>
          )}
          {slug === "text-cleaner" && (
            <div id={`${id}-marked-input`} hidden={!showInvisibles}>
              <h3 className="tool-text-subheading">
                {uiCopy("tools-texttool-your-text-with-marks", sv)}
              </h3>
              <MarkedText
                text={debounced}
                normalize={false}
                marks={invisibleMarks(debounced, invisible)}
              />
            </div>
          )}
          {languageSettings}
          <div className="tool-transform-retention">{retention}</div>
        </div>
      </TextDisclosure>
    </div>
  );
  const transformWorkspace = (
    <div className="tool-text-workspace tool-transform-workspace">
      <div className="tool-text-input tool-transform-input">
        <Label htmlFor={`${id}-text`}>
          {slug === "duplicate-lines"
            ? uiCopy("tools-texttool-your-list", sv)
            : uiCopy("tools-texttool-your-text", sv)}
        </Label>
        <Textarea
          id={`${id}-text`}
          data-transform-input
          className="ui-text-editor"
          dir="auto"
          lang={locale}
          value={text}
          onChange={(event) => update(event.target.value)}
          aria-describedby={`${id}-privacy${text.length >= TEXT_LIMIT * 0.9 ? ` ${id}-limit` : ""}`}
          spellCheck={false}
        />
      </div>
      <section
        className="tool-result tool-text-result tool-transform-result"
        data-tool-result
        aria-busy={!matched}
      >
        <h2 id={`${id}-result-title`}>{uiCopy("tools-texttool-result", sv)}</h2>
        <Textarea
          id={`${id}-output`}
          data-transform-output
          placeholder={uiCopy("tools-texttool-the-result-appears-here", sv)}
          aria-labelledby={`${id}-result-title`}
          className="ui-text-editor ui-text-editor-result"
          dir="auto"
          lang={locale}
          value={output}
          readOnly
        />
        <div className="tool-transform-result-footer">
          <p
            className={
              transformSummary ? "tool-transform-summary" : "tool-text-sr-only"
            }
            role="status"
          >
            {transformSummary}
          </p>
          <div className="tool-transform-result-actions">
            <UIButton
              type="button"
              disabled={!hasOutput}
              onClick={() => copy(output)}
            >
              {uiCopy("tools-texttool-copy", sv)}
            </UIButton>
            <UIButton
              variant="outline"
              type="button"
              disabled={!hasOutput}
              onClick={() => download(output)}
            >
              {uiCopy("tools-texttool-download", sv)}
            </UIButton>
            <UIButton
              variant="link"
              type="button"
              size="inline"
              className="tool-text-link"
              disabled={
                !hasOutput || output.length > TEXT_LIMIT || output === text
              }
              onClick={() => {
                setUndo(text);
                setAppliedValue(output);
                update(output, false);
                setStatus("");
              }}
            >
              {uiCopy("tools-texttool-continue-with-result", sv)}
            </UIButton>
          </div>
          {undo !== null && text === appliedValue && (
            <div className="tool-text-notice" role="status">
              <p>{uiCopy("tools-texttool-text-replaced", sv)}</p>
              <UIButton
                variant="link"
                type="button"
                size="inline"
                className="tool-text-link"
                onClick={() => {
                  const previous = undo;
                  update(previous);
                  setStatus(uiCopy("tools-texttool-text-restored", sv));
                }}
              >
                {uiCopy("tools-texttool-undo", sv)}
              </UIButton>
            </div>
          )}
          {output.length > TEXT_LIMIT && (
            <p>
              {uiCopy(
                "tools-texttool-the-result-is-too-long-for-this-field-download-it",
                sv,
              )}
            </p>
          )}
          {hasInput && duplicateSummary && duplicateSummary.duplicates > 0 && (
            <TextDisclosure
              title={
                <>
                  {uiCopy("tools-texttool-show-removed", sv)} (
                  {duplicateSummary.duplicates})
                </>
              }
            >
              <ol className="tool-removed-lines">
                {duplicateSummary.removed
                  .filter((item) => !item.blank)
                  .map((item) => (
                    <li key={item.line} value={item.line}>
                      <span data-copy-exclude>{item.text}</span>
                    </li>
                  ))}
              </ol>
            </TextDisclosure>
          )}
          {hasInput &&
            output.trim() &&
            slug === "duplicate-lines" &&
            workspace && (
              <Link
                href="/tools/line-sorter"
                aria-disabled={!matched}
                tabIndex={matched ? 0 : -1}
                onClick={(event) => {
                  if (!matched) {
                    event.preventDefault();
                    return;
                  }
                  workspace.sendTo({
                    slug: "line-sorter",
                    text: output,
                    language: locale,
                  });
                }}
              >
                {uiCopy("tools-texttool-sort-the-result", sv)}
              </Link>
            )}
          {statusMessage}
        </div>
      </section>
      {transformSettings}
    </div>
  );
  return (
    <div
      className={`tool-editor tool-text-frame${isTransform ? " is-transform" : ""}`}
      lang={lang}
      data-tool-copy
    >
      {isTransform && (
        <>
          {toolbar}
          <div className="tool-transform-mode-row">
            {slug === "case-converter" && (
              <SingleChoice
                label={uiCopy("tools-texttool-case", sv)}
                value={caseMode}
                onChange={(value) => setCaseMode(value as CaseMode)}
                options={[
                  {
                    value: "lower",
                    label: uiCopy("tools-texttool-lowercase", sv),
                  },
                  {
                    value: "upper",
                    label: uiCopy("tools-texttool-uppercase", sv),
                  },
                  {
                    value: "sentence",
                    label: uiCopy("tools-texttool-sentence-case", sv),
                  },
                  {
                    value: "title",
                    label: uiCopy("tools-texttool-capitalise-each-word", sv),
                  },
                ]}
              />
            )}
            {slug === "line-sorter" && (
              <SingleChoice
                label={uiCopy("tools-texttool-order", sv)}
                value={descending ? "descending" : "ascending"}
                onChange={(value) => setDescending(value === "descending")}
                options={[
                  {
                    value: "ascending",
                    label: uiCopy("tools-texttool-a-to-z", sv),
                  },
                  {
                    value: "descending",
                    label: uiCopy("tools-texttool-z-to-a", sv),
                  },
                ]}
              />
            )}
          </div>
        </>
      )}
      {isTransform ? (
        transformWorkspace
      ) : (
        <div className="tool-text-workspace">
          {slug === "compare" ? (
            <div className="tool-text-compare-inputs">
              {beforeInput}
              <div className="tool-text-input">
                <Label htmlFor={`${id}-other`}>
                  {uiCopy("tools-texttool-after", sv)}
                </Label>
                <Textarea
                  id={`${id}-other`}
                  className="ui-text-editor"
                  dir="auto"
                  lang={locale}
                  value={other}
                  onChange={(event) => updateOther(event.target.value)}
                  spellCheck={false}
                />
              </div>
            </div>
          ) : (
            beforeInput
          )}
          {(slug === "word-counter" || slug === "character-counter") && (
            <section
              className={cn("tool-result tool-text-result", "ui-text-panel")}
              data-tool-result
              aria-label={uiCopy("tools-texttool-result", sv)}
            >
              <h2>{uiCopy("tools-texttool-result", sv)}</h2>
              <div aria-live="polite" aria-atomic="true">
                <p className="tool-text-big-value">
                  <strong>
                    {number(
                      slug === "word-counter"
                        ? analysis.words
                        : analysis.characters,
                      0,
                    )}
                  </strong>{" "}
                  {slug === "word-counter"
                    ? uiCopy("tools-texttool-words", sv)
                    : uiCopy("tools-texttool-characters", sv)}
                </p>
                {slug === "word-counter" ? (
                  <>
                    {stats([
                      [
                        uiCopy("tools-texttool-characters-2", sv),
                        analysis.characters,
                      ],
                      [
                        uiCopy("tools-texttool-sentences", sv),
                        analysis.sentences,
                      ],
                      [
                        uiCopy("tools-texttool-paragraphs", sv),
                        analysis.paragraphs,
                      ],
                      [
                        uiCopy("tools-texttool-reading-time", sv),
                        durationLabel(
                          readingTime(debounced, 200, locale) * 60,
                          lang,
                        ),
                      ],
                    ])}
                    <p className="tool-muted">
                      {analysis.uniqueWords}{" "}
                      {uiCopy("tools-texttool-unique-words", sv)} ·{" "}
                      {analysis.lines} {uiCopy("tools-texttool-lines", sv)}
                    </p>
                  </>
                ) : (
                  <p>
                    {number(analysis.charactersWithoutWhitespace, 0)}{" "}
                    {uiCopy("tools-texttool-without-spaces", sv)}
                  </p>
                )}
              </div>
              {slug === "word-counter" &&
                analysis.longestSentence.words > 0 && (
                  <TextDisclosure
                    title={
                      <>
                        {uiCopy("tools-texttool-longest-sentence", sv)} (
                        {analysis.longestSentence.words}{" "}
                        {uiCopy("tools-texttool-words", sv)})
                      </>
                    }
                  >
                    <p data-copy-exclude className="ui-text-wrap">
                      {analysis.longestSentence.text}
                    </p>
                  </TextDisclosure>
                )}
              {slug === "character-counter" && (
                <>
                  <div className="tool-character-guides">
                    <h3>{uiCopy("tools-texttool-rough-guides", sv)}</h3>
                    {[
                      {
                        label: uiCopy("tools-texttool-page-title", sv),
                        max: 60,
                      },
                      {
                        label: uiCopy("tools-texttool-meta-description", sv),
                        max: 155,
                      },
                      { label: "SMS", max: 160 },
                    ].map((item) => (
                      <div key={item.label}>
                        <p id={`${id}-guide-${item.max}-label`}>
                          {item.label}: {uiCopy("tools-texttool-about", sv)}{" "}
                          {item.max}
                        </p>
                        <Progress
                          aria-labelledby={`${id}-guide-${item.max}-label`}
                          id={`${id}-guide-${item.max}`}
                          value={Math.min(analysis.characters, item.max)}
                          max={item.max}
                        >
                          {number(analysis.characters, 0)} / {item.max}
                        </Progress>
                      </div>
                    ))}
                  </div>
                  <TextDisclosure
                    title={
                      <>{uiCopy("tools-texttool-technical-details", sv)}</>
                    }
                  >
                    {stats([
                      [
                        uiCopy("tools-texttool-code-points", sv),
                        analysis.codePoints,
                      ],
                      ["UTF-8 bytes", analysis.utf8Bytes],
                    ])}
                  </TextDisclosure>
                </>
              )}
            </section>
          )}
          {(slug === "reading-time" || slug === "speaking-time") && (
            <section
              className={cn("tool-result tool-text-result", "ui-text-panel")}
              data-tool-result
            >
              <h2>{uiCopy("tools-texttool-result", sv)}</h2>
              {Number(pace) >= 40 &&
              Number(pace) <= 1000 &&
              Number.isFinite(Number(pace)) ? (
                <p className="tool-text-big-value" role="status">
                  {durationLabel(
                    readingTime(debounced, Number(pace), locale) * 60,
                    lang,
                  )}
                </p>
              ) : (
                <p role="alert">
                  {uiCopy("tools-texttool-choose-40-1000-words-per-minute", sv)}
                </p>
              )}
            </section>
          )}
          {slug === "lix" && (
            <section
              className={cn("tool-result tool-text-result", "ui-text-panel")}
              data-tool-result
            >
              <h2>{uiCopy("tools-texttool-result", sv)}</h2>
              <div aria-live="polite" aria-atomic="true">
                <p className="tool-text-big-value">
                  <strong>{number(lixResult?.score ?? null)}</strong>{" "}
                  {sharedText["tools-texttool-lix"]}
                </p>
                {lixBand && (
                  <p className="tool-text-interpretation">
                    {lixBand.label[lang]}.{" "}
                    <span className="tool-muted">
                      {uiCopy("tools-texttool-example", sv)}{" "}
                      {lixBand.example?.[lang]}.
                    </span>
                  </p>
                )}
              </div>
              <div className="tool-lix-scale" aria-hidden="true">
                {LIX_BANDS.map((band) => (
                  <span key={band.min} title={band.range[lang]} />
                ))}
                {lixResult?.score !== null &&
                  lixResult?.score !== undefined && (
                    <TextScaleMarker position={lixMarker(lixResult.score)} />
                  )}
              </div>
              <p className="tool-muted">
                {uiCopy("tools-texttool-legibly-s-rough-scale", sv)}
              </p>
              {stats([
                [uiCopy("tools-texttool-words-2", sv), lixResult?.words ?? 0],
                [
                  uiCopy("tools-texttool-sentences", sv),
                  lixResult?.sentences ?? 0,
                ],
                [
                  uiCopy("tools-texttool-long-words", sv),
                  lixResult?.longWords ?? 0,
                ],
              ])}
              {debounced && (
                <TextDisclosure
                  title={
                    <>{uiCopy("tools-texttool-what-raises-the-score", sv)}</>
                  }
                >
                  <Highlights text={debounced} sv={sv} />
                  <h3>
                    {uiCopy("tools-texttool-the-three-longest-sentences", sv)}
                  </h3>
                  <ol>
                    {[...lixDetails.sentenceList]
                      .sort((a, b) => b.words - a.words)
                      .slice(0, 3)
                      .map((sentence) => (
                        <li key={sentence.index}>
                          <span>
                            {sentence.words}{" "}
                            {uiCopy("tools-texttool-words", sv)}:{" "}
                          </span>
                          <span data-copy-exclude>{sentence.text}</span>
                        </li>
                      ))}
                  </ol>
                  <h3>{uiCopy("tools-texttool-common-long-words", sv)}</h3>
                  <ul>
                    {longWordFrequency(lixResult?.longWordList ?? []).map(
                      (item) => (
                        <li key={item.word}>
                          <span data-copy-exclude>{item.word}</span>:{" "}
                          {item.count}
                        </li>
                      ),
                    )}
                  </ul>
                </TextDisclosure>
              )}
              {workspace && (
                <Link
                  href="/tools/compare"
                  onClick={() =>
                    workspace.sendTo({ slug: "compare", text, language: "sv" })
                  }
                >
                  {uiCopy(
                    "tools-texttool-compare-with-a-rewritten-version",
                    sv,
                  )}
                </Link>
              )}
            </section>
          )}
          {slug === "readability" && (
            <section
              className={cn("tool-result tool-text-result", "ui-text-panel")}
              data-tool-result
            >
              <h2>{uiCopy("tools-texttool-result", sv)}</h2>
              <div aria-live="polite" aria-atomic="true">
                {stats([
                  [
                    textTechnicalLabels.readingEase,
                    number(english?.flesch ?? null),
                  ],
                  [textTechnicalLabels.gradeLevel, number(grade)],
                ])}
                {fleschBand && (
                  <p className="tool-text-interpretation">
                    {fleschBand.label[lang]}
                  </p>
                )}
                {grade !== null && (
                  <p>
                    {grade >= 1 && grade <= 12
                      ? textGradeLabel(grade, sv)
                      : grade < 1
                        ? uiCopy(
                            "tools-texttool-below-the-usual-school-grade-scale",
                            sv,
                          )
                        : uiCopy(
                            "tools-texttool-above-the-usual-school-grade-scale",
                            sv,
                          )}{" "}
                    {Math.round(grade) === 8 &&
                      uiCopy(
                        "tools-texttool-students-there-are-usually-aged-13-14",
                        sv,
                      )}
                  </p>
                )}
              </div>
            </section>
          )}
          {slug === "text-quality" && (
            <section
              className={cn("tool-result tool-text-result", "ui-text-panel")}
              data-tool-result
            >
              <h2>
                {uiCopy("tools-texttool-suggestions", sv)} (
                {activeSuggestions.length})
              </h2>
              {!languageInfo.styleSupported ? (
                <p>
                  {uiCopy(
                    "tools-texttool-style-checks-are-available-for-swedish-and-english",
                    sv,
                  )}
                </p>
              ) : (
                <>
                  <p className="tool-text-sr-only" role="status">
                    {activeSuggestions.length}{" "}
                    {uiCopy("tools-texttool-suggestions-2", sv)}
                  </p>
                  {!activeSuggestions.length ? (
                    <p>{uiCopy("tools-texttool-no-suggestions", sv)}</p>
                  ) : (
                    <>
                      <TextDisclosure
                        title={
                          <>
                            {uiCopy(
                              "tools-texttool-show-matches-in-the-text",
                              sv,
                            )}
                          </>
                        }
                      >
                        <MarkedText
                          text={debounced}
                          marks={activeSuggestions.map((item) => ({
                            start: item.index,
                            end: item.index + item.excerpt.length,
                            label: textQualityLabel(item.kind, sv),
                          }))}
                        />
                      </TextDisclosure>
                      {suggestionGroups.map((group) => (
                        <section key={group.kind}>
                          <h3 className="tool-text-subheading">
                            {textQualityLabel(group.kind, sv)} (
                            {group.items.length})
                          </h3>
                          <ul className="ui-text-suggestion-list">
                            {group.items.map((item) => (
                              <li key={item.id} className="ui-text-suggestion">
                                <p>{qualityMessage(item, lang)}</p>
                                <blockquote data-copy-exclude>
                                  {item.excerpt}
                                </blockquote>
                                <UIButton
                                  variant="outline"
                                  type="button"
                                  onClick={() => {
                                    setDismissed((current) => [
                                      ...current,
                                      item.id,
                                    ]);
                                    setStatus(
                                      uiCopy(
                                        "tools-texttool-suggestion-hidden",
                                        sv,
                                      ),
                                    );
                                  }}
                                >
                                  {uiCopy("tools-texttool-hide", sv)}
                                </UIButton>
                              </li>
                            ))}
                          </ul>
                        </section>
                      ))}
                    </>
                  )}
                  {dismissed.length > 0 && (
                    <UIButton
                      variant="outline"
                      type="button"
                      onClick={() => setDismissed([])}
                    >
                      {uiCopy("tools-texttool-show-hidden-suggestions", sv)}
                    </UIButton>
                  )}
                </>
              )}
            </section>
          )}
          {slug === "frequency" && (
            <section
              className={cn("tool-result tool-text-result", "ui-text-panel")}
              data-tool-result
            >
              <h2>{uiCopy("tools-texttool-result", sv)}</h2>
              <p className="tool-text-sr-only" role="status">
                {frequency.length}{" "}
                {uiCopy("tools-texttool-words-and-phrases", sv)}
              </p>
              {frequency.length ? (
                <div className="ui-text-scroll">
                  <Table container={false} className="tool-frequency-table">
                    <TableCaption>
                      {uiCopy("tools-texttool-frequency-in-your-text", sv)}
                    </TableCaption>
                    <TableHeader>
                      <TableRow>
                        <TableHead scope="col">
                          {uiCopy("tools-texttool-word-or-phrase", sv)}
                        </TableHead>
                        <TableHead scope="col">
                          {uiCopy("tools-texttool-count", sv)}
                        </TableHead>
                        <TableHead scope="col">
                          {uiCopy("tools-texttool-share", sv)}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {frequency.map((item) => (
                        <TableRow key={item.phrase}>
                          <TableHead
                            data-copy-exclude
                            scope="row"
                            className="ui-text-wrap"
                          >
                            {item.phrase}
                          </TableHead>
                          <TableCell>{item.count}</TableCell>
                          <TableCell>
                            {number(item.share * 100)}%
                            <TextFrequencyBar share={item.share} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p>
                  {uiCopy("tools-texttool-no-words-or-phrases-to-show", sv)}
                </p>
              )}
            </section>
          )}
          {slug === "compare" && (
            <section
              className={cn("tool-result tool-text-result", "ui-text-panel")}
              data-tool-result
            >
              <h2>{uiCopy("tools-texttool-result", sv)}</h2>
              {languageInfo.readability && (
                <p className="tool-score-change" role="status">
                  {compareKind === "lix"
                    ? textTechnicalLabels.lix
                    : textTechnicalLabels.flesch}{" "}
                  {number(beforeScore)}{" "}
                  {readabilityBand(beforeScore, compareKind)?.label[lang]}{" "}
                  <span aria-label={uiCopy("tools-texttool-changed-to", sv)}>
                    →
                  </span>{" "}
                  {number(afterScore)}{" "}
                  {readabilityBand(afterScore, compareKind)?.label[lang]}
                </p>
              )}
              {comparison.error ? (
                <p role="alert">{comparison.error}</p>
              ) : (
                <div data-copy-exclude className="ui-text-preserve">
                  {comparison.parts.map((part, index) =>
                    part.type === "added" ? (
                      <ins key={index} className="ui-text-diff-added">
                        <span aria-label={uiCopy("tools-texttool-added", sv)}>
                          ＋
                        </span>
                        {part.text}
                      </ins>
                    ) : part.type === "removed" ? (
                      <del key={index} className="ui-text-diff-removed">
                        <span
                          aria-label={uiCopy("tools-texttool-removed-2", sv)}
                        >
                          −
                        </span>
                        {part.text}
                      </del>
                    ) : (
                      <span key={index}>{part.text}</span>
                    ),
                  )}
                </div>
              )}
              {otherAnalysis && (
                <p className="tool-muted">
                  {analysis.words} {uiCopy("tools-texttool-words-before", sv)} ·{" "}
                  {otherAnalysis.words}{" "}
                  {uiCopy("tools-texttool-words-after", sv)}
                </p>
              )}
            </section>
          )}
        </div>
      )}
      {!isTransform && toolbar}
      {wrongLanguage && workspace && (
        <div className="tool-text-notice">
          <p>
            {slug === "lix"
              ? uiCopy("tools-texttool-the-text-seems-to-be-in-english", sv)
              : uiCopy("tools-texttool-the-text-seems-to-be-in-swedish", sv)}
          </p>
          <Link
            href={`/tools/${slug === "lix" ? "readability" : "lix"}`}
            onClick={() =>
              workspace.sendTo({
                slug: slug === "lix" ? "readability" : "lix",
                text,
                language: slug === "lix" ? "en" : "sv",
              })
            }
          >
            {slug === "lix"
              ? uiCopy("tools-texttool-try-english-readability", sv)
              : uiCopy("tools-texttool-try-the-lix-calculator", sv)}
          </Link>
        </div>
      )}
      {!isTransform && languageSettings}
      {!isTransform && retention}
      {(slug === "reading-time" || slug === "speaking-time") && (
        <div className="tool-text-settings">
          <SingleChoice
            label={uiCopy("tools-texttool-pace", sv)}
            value={pace}
            onChange={setPace}
            options={
              slug === "reading-time"
                ? [
                    {
                      value: "150",
                      label: uiCopy("tools-texttool-slow-150", sv),
                    },
                    {
                      value: "200",
                      label: uiCopy("tools-texttool-normal-200", sv),
                    },
                    {
                      value: "250",
                      label: uiCopy("tools-texttool-fast-250", sv),
                    },
                  ]
                : [
                    {
                      value: "120",
                      label: uiCopy("tools-texttool-calm-120", sv),
                    },
                    {
                      value: "140",
                      label: uiCopy("tools-texttool-normal-140", sv),
                    },
                    {
                      value: "160",
                      label: uiCopy("tools-texttool-fast-160", sv),
                    },
                  ]
            }
          />
          <Label>
            {uiCopy("tools-texttool-custom-pace-words-per-minute", sv)}
            <Input
              type="number"
              min="40"
              max="1000"
              step="1"
              value={pace}
              onChange={(event) => setPace(event.target.value)}
            />
          </Label>
        </div>
      )}
      {slug === "frequency" && (
        <div className="tool-text-settings">
          <SingleChoice
            label={uiCopy("tools-texttool-words-per-phrase", sv)}
            value={String(phraseSize)}
            onChange={(value) => setPhraseSize(Number(value))}
            options={[
              { value: "1", label: uiCopy("tools-texttool-single-words", sv) },
              { value: "2", label: uiCopy("tools-texttool-2-words", sv) },
              { value: "3", label: uiCopy("tools-texttool-3-words", sv) },
            ]}
          />
          {checkbox(
            uiCopy("tools-texttool-exclude-common-words", sv),
            useStops && getDefaultStopwords(locale).length > 0,
            setUseStops,
            getDefaultStopwords(locale).length === 0,
          )}
          <TextDisclosure
            title={<>{uiCopy("tools-texttool-more-settings", sv)}</>}
          >
            <div className="tool-text-settings">
              <Label>
                {uiCopy("tools-texttool-longer-phrases", sv)}
                <TextSelect
                  value={phraseSize > 3 ? String(phraseSize) : ""}
                  onValueChange={(value) => {
                    if (value) setPhraseSize(Number(value));
                  }}
                  options={[
                    { value: "4", label: uiCopy("tools-texttool-4-words", sv) },
                    { value: "5", label: uiCopy("tools-texttool-5-words", sv) },
                  ]}
                  placeholder={uiCopy("tools-texttool-choose-length", sv)}
                />
              </Label>
              <Label>
                {uiCopy(
                  "tools-texttool-more-words-to-exclude-one-per-line",
                  sv,
                )}
                <Textarea
                  className="ui-text-editor ui-text-editor-compact"
                  value={customStops}
                  onChange={(event) => {
                    if (event.target.value.length <= 5000)
                      setCustomStops(event.target.value);
                    else
                      setStatus(
                        uiCopy(
                          "tools-texttool-limit-5000-characters-in-this-list",
                          sv,
                        ),
                      );
                  }}
                />
              </Label>
            </div>
          </TextDisclosure>
        </div>
      )}
      {slug === "compare" && (
        <SingleChoice
          label={uiCopy("tools-texttool-compare-by", sv)}
          value={diffMode}
          onChange={(value) => setDiffMode(value as "word" | "line")}
          options={[
            { value: "word", label: uiCopy("tools-texttool-words-2", sv) },
            { value: "line", label: uiCopy("tools-texttool-lines-2", sv) },
          ]}
        />
      )}
      <TextDisclosure
        className="tool-text-method"
        title={<>{uiCopy("tools-texttool-how-we-count", sv)}</>}
      >
        <ul>
          {method.map((point) => (
            <li key={point}>{point}</li>
          ))}
          <li>
            {uiCopy(
              "tools-texttool-technical-detail-the-limit-counts-utf-16-code-units-some-visible-characters-use-",
              sv,
            )}
            {languageInfo.fallback &&
              uiCopy(
                "tools-texttool-your-browser-falls-back-to-another-language-when-full-support-is-unavailable",
                sv,
              )}
          </li>
        </ul>
        <p>
          {uiCopy(
            "tools-texttool-the-result-is-a-measurement-not-proof-that-the-text-is-clear-or-meets-the-law",
            sv,
          )}
        </p>
        {slug === "lix" && (
          <a href="https://www.lix.se/">{textTechnicalLabels.lix}</a>
        )}
        {slug === "readability" && (
          <>
            <a href="https://support.microsoft.com/en-us/office/get-your-document-s-readability-and-level-statistics-85b4969e-e80a-4777-8dd3-f7fc3c8b3fd2">
              {textTechnicalLabels.formulas}
            </a>
            <a href="https://ogg.osu.edu/media/documents/health_lit/HO_Flesch_Reading_Ease_Scale.html">
              {uiCopy("tools-texttool-reading-ease-scale", sv)}
            </a>
            <a href="https://www.orangeusd.org/enrollment/age-chart">
              {uiCopy("tools-texttool-u-s-school-years-and-ages", sv)}
            </a>
          </>
        )}
        {slug === "character-counter" && (
          <a href="https://www.twilio.com/docs/glossary/what-sms-character-limit">
            {uiCopy("tools-texttool-sms-length-and-characters", sv)}
          </a>
        )}
      </TextDisclosure>

      {!isTransform && statusMessage}
    </div>
  );
}

function invisibleMarks(
  text: string,
  invisible: ReturnType<typeof inspectInvisibles>,
): TextMark[] {
  const offsets: number[] = [];
  let offset = 0;
  for (const character of text) {
    offsets.push(offset);
    offset += character.length;
  }
  return invisible.map((item) => ({
    start: offsets[item.index],
    end: offsets[item.index] + item.character.length,
    label: item.codePoint,
    display: `[${item.codePoint}]`,
  }));
}
function lixMarker(score: number) {
  const index = Math.max(
      0,
      LIX_BANDS.findLastIndex((band) => score >= band.min),
    ),
    band = LIX_BANDS[index],
    next = LIX_BANDS[index + 1]?.min ?? 80;
  return Math.min(
    100,
    Math.max(
      0,
      ((index +
        Math.min(1, Math.max(0, (score - band.min) / (next - band.min)))) /
        LIX_BANDS.length) *
        100,
    ),
  );
}

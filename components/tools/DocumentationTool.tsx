"use client";
import { AuditSelectOption } from "@/components/patterns/audit-controls";
import { Progress } from "@/components/ui/progress";
import { Card } from "@/components/ui/card";
import { statusText, checklistSummary, auditCopy } from "@/lib/i18n/audit-copy";
import { uiCopy } from "@/lib/i18n/ui-copy";
import {
  AuditDisclosure as Disclosure,
  AuditDisclosureSummary as DisclosureSummary,
  AuditSelect,
  AuditRadioOptions,
  AuditSpacingPreview,
  AuditRange,
} from "@/components/patterns/audit-controls";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button as UIButton } from "@/components/ui/button";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { trackMetric } from "@/lib/analytics";
import {
  CHECKLIST,
  DEFAULT_SPACING,
  DOCUMENTATION_LIMITS,
  DOCUMENTATION_SOURCES,
  EMPTY_INFORMATION,
  REFLOW_WIDTH,
  SPACING_RANGES,
  applySpacingPreset,
  buildChecklistReport,
  checklistMarkdown,
  generateInformationDraft,
  hasPreviewOverflow,
  spacingStyles,
} from "@/lib/documentation";
import type {
  AssessmentStatus,
  CheckStatus,
  ChecklistReport,
  DocumentationLocale,
  InformationDraft,
  InformationInput,
  InformationKind,
  SpacingSettings,
} from "@/lib/documentation";

type Props = { slug: string; lang: DocumentationLocale };

function download(value: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
function Sources({ sources }: { sources: { title: string; url: string }[] }) {
  return (
    <ul className="audit-list">
      {sources.map((source) => (
        <li key={source.url}>
          <a href={source.url} rel="noreferrer">
            {source.title}
          </a>
        </li>
      ))}
    </ul>
  );
}
function Privacy({ lang }: { lang: DocumentationLocale }) {
  return (
    <p className="tool-muted">
      {uiCopy(
        "tools-documentationtool-your-input-stays-in-this-browser",
        lang === "sv",
      )}
    </p>
  );
}
function Method({
  lang,
  children,
  spacing = false,
}: {
  lang: DocumentationLocale;
  children: ReactNode;
  spacing?: boolean;
}) {
  return (
    <Disclosure>
      <DisclosureSummary>
        {auditCopy.method[lang][spacing ? "spacing" : "calculation"]}
      </DisclosureSummary>
      <div className="audit-explanation">{children}</div>
    </Disclosure>
  );
}

function SpacingTool({ lang }: { lang: DocumentationLocale }) {
  const sv = lang === "sv",
    id = useId();
  const sample = uiCopy(
    "tools-documentationtool-a-clear-page-helps-more-people-read-and-understand-adjust-the-spacing-a",
    sv,
  );
  const [text, setText] = useState(sample),
    [settings, setSettings] = useState<SpacingSettings>({ ...DEFAULT_SPACING });
  const [wrap, setWrap] = useState(true),
    [measurement, setMeasurement] = useState({ width: 0, overflow: false });
  const [message, setMessage] = useState("");
  const preview = useRef<HTMLElement>(null);
  const styles = spacingStyles(settings);
  useEffect(() => {
    const element = preview.current;
    if (!element) return;
    const measure = () =>
      setMeasurement({
        width: Math.round(element.clientWidth),
        overflow: hasPreviewOverflow(element.clientWidth, element.scrollWidth),
      });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const frame = requestAnimationFrame(measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [settings, text, wrap]);
  const labels: Record<keyof SpacingSettings, string> = {
    fontSize: uiCopy("tools-documentationtool-text-size-px", sv),
    width: uiCopy("tools-documentationtool-width-px", sv),
    lineHeight: uiCopy("tools-documentationtool-line-spacing", sv),
    paragraphSpacing: uiCopy(
      "tools-documentationtool-space-after-paragraphs",
      sv,
    ),
    letterSpacing: uiCopy("tools-documentationtool-letter-spacing", sv),
    wordSpacing: uiCopy("tools-documentationtool-word-spacing", sv),
  };
  return (
    <Card asChild>
      <section className="tool-panel audit-stack">
        <Label className="audit-field" htmlFor={`${id}-text`}>
          {uiCopy("tools-documentationtool-your-text", sv)}
          <Textarea
            size="editor"
            id={`${id}-text`}
            rows={5}
            maxLength={DOCUMENTATION_LIMITS.preview}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </Label>
        <section className="tool-result audit-inset" data-tool-result>
          <h2 className="audit-heading">
            {uiCopy("tools-documentationtool-result", sv)}
          </h2>
          <p role="status">
            {measurement.overflow
              ? uiCopy(
                  "tools-documentationtool-the-text-extends-past-the-box",
                  sv,
                )
              : uiCopy("tools-documentationtool-no-text-is-cut-off", sv)}
          </p>
          <div
            className="audit-scroll"
            tabIndex={measurement.overflow ? 0 : undefined}
            aria-label={uiCopy("tools-documentationtool-text-preview", sv)}
          >
            <AuditSpacingPreview
              ref={preview}
              lang={lang}
              values={styles}
              wrap={wrap}
              text={text}
              emptyLabel={uiCopy(
                "tools-documentationtool-enter-text-to-see-the-result",
                sv,
              )}
            />
          </div>
        </section>
        <div className="tool-grid audit-fields-grid">
          {(Object.keys(SPACING_RANGES) as (keyof SpacingSettings)[]).map(
            (key) => (
              <AuditRange
                key={key}
                id={`${id}-${key}`}
                label={labels[key]}
                value={settings[key]}
                min={SPACING_RANGES[key].min}
                max={SPACING_RANGES[key].max}
                step={SPACING_RANGES[key].step}
                locale={lang}
                onValueChange={(value) =>
                  setSettings((current) => ({ ...current, [key]: value }))
                }
              />
            ),
          )}
        </div>
        <Label className="audit-checkbox-label">
          <Checkbox
            checked={wrap}
            onCheckedChange={(value) => setWrap(value === true)}
          />
          {uiCopy("tools-documentationtool-wrap-long-words-too", sv)}
        </Label>
        <div className="tool-buttons audit-row">
          <UIButton
            variant="default"
            type="button"
            onClick={() => {
              setSettings((current) => applySpacingPreset(current));
              trackMetric({ event: "tool_success", locale: lang, toolId: 30 });
              setMessage(
                uiCopy("tools-documentationtool-text-spacing-changed", sv),
              );
            }}
          >
            {uiCopy("tools-documentationtool-try-wcag-spacing", sv)}
          </UIButton>
          <UIButton
            variant="outline"
            type="button"
            onClick={() => {
              setSettings((current) => ({ ...current, width: REFLOW_WIDTH }));
              trackMetric({ event: "tool_success", locale: lang, toolId: 30 });
              setMessage(
                uiCopy(
                  "tools-documentationtool-the-box-is-now-320-pixels-wide",
                  sv,
                ),
              );
            }}
          >
            {uiCopy("tools-documentationtool-try-a-narrow-screen", sv)}
          </UIButton>
          <UIButton
            variant="outline"
            type="button"
            onClick={() => {
              setSettings({ ...DEFAULT_SPACING });
              setMessage(uiCopy("tools-documentationtool-settings-reset", sv));
            }}
          >
            {uiCopy("tools-documentationtool-reset", sv)}
          </UIButton>
        </div>
        <p role="status">{message}</p>
        <Privacy lang={lang} />
        <Method lang={lang} spacing>
          <ul className="audit-list">
            <li>
              {uiCopy(
                "tools-documentationtool-look-for-text-that-is-cut-off-or-overlaps-check-that-you-can-reach-all-",
                sv,
              )}
            </li>
            <li>
              {uiCopy(
                "tools-documentationtool-test-the-real-page-too-this-box-contains-only-your-text-not-the-page-s-",
                sv,
              )}
            </li>
            <li>
              {uiCopy(
                "tools-documentationtool-the-narrow-screen-setting-uses-320-css-pixels-this-is-like-1280-pixels-",
                sv,
              )}
            </li>
            <li>
              {uiCopy(
                "tools-documentationtool-wcag-1-4-12-requires-content-to-tolerate-changed-spacing-not-use-these-",
                sv,
              )}
            </li>
            <li>{auditCopy.spacingDetail(lang, measurement.width)}</li>
          </ul>
          <Sources
            sources={[
              DOCUMENTATION_SOURCES.spacing,
              DOCUMENTATION_SOURCES.reflow,
            ]}
          />
        </Method>
      </section>
    </Card>
  );
}

function ChecklistTool({ lang }: { lang: DocumentationLocale }) {
  const sv = lang === "sv",
    id = useId();
  const [scope, setScope] = useState(""),
    [reviewedOn, setReviewedOn] = useState(""),
    [environment, setEnvironment] = useState("");
  const [observations, setObservations] = useState(() =>
    CHECKLIST.map((item) => ({
      id: item.id,
      status: "not-tested" as CheckStatus,
      notes: "",
    })),
  );
  const [report, setReport] = useState<ChecklistReport | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const tested = observations.filter(
    (item) => item.status !== "not-tested",
  ).length;
  function update(
    itemId: string,
    input: { status?: CheckStatus; notes?: string },
  ) {
    setObservations((current) =>
      current.map((item) =>
        item.id === itemId ? { ...item, ...input } : item,
      ),
    );
    setMessage("");
  }
  function exportReport(format: "json" | "markdown") {
    setError("");
    try {
      const next = buildChecklistReport(
        { scope, reviewedOn, environment, observations },
        lang,
      );
      setReport(next);
      download(
        format === "json"
          ? JSON.stringify(next, null, 2)
          : checklistMarkdown(next),
        `legibly-checklist.${format === "json" ? "json" : "md"}`,
        format === "json" ? "application/json" : "text/markdown;charset=utf-8",
      );
      trackMetric({ event: "tool_success", locale: lang, toolId: 31 });
      setMessage(
        uiCopy("tools-documentationtool-your-check-record-was-exported", sv),
      );
    } catch (issue) {
      trackMetric({
        event: "tool_error",
        locale: lang,
        toolId: 31,
        code: "invalid_input",
      });
      setError(
        issue instanceof Error
          ? issue.message
          : uiCopy("tools-documentationtool-check-your-input", sv),
      );
    }
  }
  return (
    <Card asChild>
      <section className="tool-panel audit-stack">
        <div data-tool-result className="tool-result">
          <p role="status" id={`${id}-progress`}>
            {auditCopy.tested(lang, tested, CHECKLIST.length)}
          </p>
          <Progress
            className="audit-full-width"
            aria-labelledby={`${id}-progress`}
            value={tested}
            max={CHECKLIST.length}
          />
        </div>
        <Label className="audit-field" htmlFor={`${id}-scope`}>
          {uiCopy("tools-documentationtool-what-are-you-testing", sv)}
          <Textarea
            id={`${id}-scope`}
            rows={2}
            maxLength={DOCUMENTATION_LIMITS.field}
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          />
        </Label>
        <div className="tool-grid audit-fields-grid">
          <Label className="audit-field" htmlFor={`${id}-date`}>
            {uiCopy("tools-documentationtool-test-date-optional", sv)}
            <Input
              id={`${id}-date`}
              type="date"
              value={reviewedOn}
              onChange={(event) => setReviewedOn(event.target.value)}
            />
          </Label>
          <Label className="audit-field" htmlFor={`${id}-environment`}>
            {uiCopy("tools-documentationtool-browser-and-assistive-tools", sv)}
            <Input
              id={`${id}-environment`}
              maxLength={DOCUMENTATION_LIMITS.field}
              value={environment}
              onChange={(event) => setEnvironment(event.target.value)}
            />
          </Label>
        </div>
        {CHECKLIST.map((item, index) => (
          <fieldset className="audit-inset" key={item.id}>
            <legend className="audit-legend">
              {index + 1}. {item.title[lang]}
            </legend>
            <div className="audit-stack">
              <p>{checklistSummary[item.id][lang]}</p>
              <div className="audit-row">
                <Label
                  className="audit-field"
                  htmlFor={`${id}-${item.id}-status`}
                >
                  {uiCopy("tools-documentationtool-your-result", sv)}
                  <AuditSelect
                    id={`${id}-${item.id}-status`}
                    value={observations[index].status}
                    onValueChange={(value) =>
                      update(item.id, { status: value as CheckStatus })
                    }
                  >
                    {(Object.keys(statusText) as CheckStatus[]).map(
                      (status) => (
                        <AuditSelectOption key={status} value={status}>
                          {statusText[status][lang]}
                        </AuditSelectOption>
                      ),
                    )}
                  </AuditSelect>
                </Label>
              </div>
              <Label className="audit-field" htmlFor={`${id}-${item.id}-notes`}>
                {uiCopy("tools-documentationtool-notes", sv)}
                <Textarea
                  id={`${id}-${item.id}-notes`}
                  rows={2}
                  maxLength={DOCUMENTATION_LIMITS.notes}
                  value={observations[index].notes}
                  onChange={(event) =>
                    update(item.id, { notes: event.target.value })
                  }
                />
              </Label>
              <Disclosure>
                <DisclosureSummary>
                  {uiCopy("tools-documentationtool-how-to-do-it", sv)}
                </DisclosureSummary>
                <div className="audit-explanation">
                  <p>{item.procedure[lang]}</p>
                  <p>{item.evidence[lang]}</p>
                </div>
              </Disclosure>
            </div>
          </fieldset>
        ))}
        <div className="tool-buttons audit-row">
          <UIButton
            variant="default"
            type="button"
            onClick={() => exportReport("markdown")}
          >
            {uiCopy("tools-documentationtool-download-text", sv)}
          </UIButton>
          <UIButton
            variant="outline"
            type="button"
            onClick={() => exportReport("json")}
          >
            {uiCopy("tools-documentationtool-download-json", sv)}
          </UIButton>
          <UIButton
            variant="outline"
            type="button"
            onClick={() => {
              setObservations(
                CHECKLIST.map((item) => ({
                  id: item.id,
                  status: "not-tested",
                  notes: "",
                })),
              );
              setReport(null);
              setMessage(
                uiCopy(
                  "tools-documentationtool-the-checklist-has-been-reset",
                  sv,
                ),
              );
            }}
          >
            {uiCopy("tools-documentationtool-reset-checklist", sv)}
          </UIButton>
        </div>
        {error && (
          <p className="audit-error" role="alert">
            {error}
          </p>
        )}
        <p role="status">{message}</p>
        <Privacy lang={lang} />
        <Method lang={lang}>
          <p>
            {uiCopy(
              "tools-documentationtool-choose-not-tested-when-you-have-not-tried-an-item-ok-means-you-saw-no-i",
              sv,
            )}
          </p>
          <p>
            {uiCopy(
              "tools-documentationtool-record-what-you-tried-your-tools-and-what-you-saw-an-empty-list-is-not-",
              sv,
            )}
          </p>
          <p>
            {report
              ? report.limitation
              : uiCopy(
                  "tools-documentationtool-these-are-your-own-tests-this-list-does-not-decide-whether-the-whole-si",
                  sv,
                )}
          </p>
          <Sources
            sources={[
              DOCUMENTATION_SOURCES.checks,
              DOCUMENTATION_SOURCES.spacing,
              DOCUMENTATION_SOURCES.reflow,
            ]}
          />
        </Method>
      </section>
    </Card>
  );
}

type Choice = "" | "yes" | "no" | "unsure";
function InformationTool({ lang }: { lang: DocumentationLocale }) {
  const sv = lang === "sv",
    id = useId();
  const [input, setInput] = useState<InformationInput>({
    ...EMPTY_INFORMATION,
  });
  const [draft, setDraft] = useState<InformationDraft | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [dirty, setDirty] = useState(false);
  const [publicAnswer, setPublicAnswer] = useState<Choice>(""),
    [serviceAnswer, setServiceAnswer] = useState<Choice>("");
  function change<K extends keyof InformationInput>(
    key: K,
    value: InformationInput[K],
  ) {
    setInput((current) => ({ ...current, [key]: value }));
    setDirty(true);
    setMessage("");
  }
  function answer(publicValue: Choice, serviceValue: Choice) {
    setPublicAnswer(publicValue);
    setServiceAnswer(serviceValue);
    if (publicValue === "yes") change("kind", "public-sector");
    else if (publicValue === "no" && serviceValue === "yes")
      change("kind", "eaa-service");
    else if (publicValue === "no" && serviceValue === "no")
      change("kind", "voluntary");
  }
  function generate(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      setDraft(generateInformationDraft(input, lang));
      trackMetric({ event: "tool_success", locale: lang, toolId: 32 });
      setDirty(false);
      setMessage(
        uiCopy(
          "tools-documentationtool-your-draft-is-ready-read-it-before-you-publish",
          sv,
        ),
      );
    } catch (issue) {
      trackMetric({
        event: "tool_error",
        locale: lang,
        toolId: 32,
        code: "invalid_input",
      });
      setError(
        issue instanceof Error
          ? issue.message
          : uiCopy("tools-documentationtool-check-your-input", sv),
      );
    }
  }
  function textField(
    key: keyof Omit<
      InformationInput,
      "kind" | "assessmentStatus" | "assessmentConfirmed"
    >,
    label: string,
    rows = 3,
    required = false,
  ) {
    return (
      <Label className="audit-field" key={key} htmlFor={`${id}-${key}`}>
        {label}
        {required ? uiCopy("tools-documentationtool-required", sv) : ""}
        <Textarea
          id={`${id}-${key}`}
          rows={rows}
          maxLength={DOCUMENTATION_LIMITS.field}
          value={input[key]}
          aria-required={required}
          onChange={(event) => change(key, event.target.value)}
        />
      </Label>
    );
  }
  const types: { value: InformationKind; title: string; help: string }[] = [
    {
      value: "public-sector",
      title: uiCopy("tools-documentationtool-public-sector", sv),
      help: uiCopy(
        "tools-documentationtool-for-a-swedish-public-website-or-app",
        sv,
      ),
    },
    {
      value: "eaa-service",
      title: uiCopy("tools-documentationtool-service-under-the-eaa", sv),
      help: uiCopy(
        "tools-documentationtool-for-a-service-covered-by-the-act",
        sv,
      ),
    },
    {
      value: "voluntary",
      title: uiCopy("tools-documentationtool-voluntary-information", sv),
      help: uiCopy(
        "tools-documentationtool-describe-your-work-and-known-issues",
        sv,
      ),
    },
  ];
  function question(
    label: string,
    value: Choice,
    onChange: (value: Choice) => void,
    name: string,
  ) {
    return (
      <AuditRadioOptions
        label={label}
        name={`${id}-${name}`}
        value={value}
        onValueChange={(next) => onChange(next as Choice)}
        options={(["yes", "no", "unsure"] as const).map((choice) => ({
          value: choice,
          label:
            choice === "yes"
              ? uiCopy("tools-documentationtool-yes", sv)
              : choice === "no"
                ? uiCopy("tools-documentationtool-no", sv)
                : uiCopy("tools-documentationtool-unsure", sv),
        }))}
      />
    );
  }
  return (
    <Card asChild>
      <section className="tool-panel audit-stack">
        <form className="audit-stack" onSubmit={generate} noValidate>
          <AuditRadioOptions
            label={uiCopy("tools-documentationtool-choose-a-document", sv)}
            name={`${id}-kind`}
            value={input.kind}
            onValueChange={(value) => change("kind", value as InformationKind)}
            options={types.map((type) => ({
              value: type.value,
              label: <strong>{type.title}</strong>,
              description: type.help,
            }))}
            className="audit-fields-grid"
          />
          <Disclosure>
            <DisclosureSummary>
              {uiCopy(
                "tools-documentationtool-unsure-answer-two-questions",
                sv,
              )}
            </DisclosureSummary>
            <div className="audit-explanation">
              {question(
                uiCopy(
                  "tools-documentationtool-are-you-a-public-authority-or-a-publicly-owned-company",
                  sv,
                ),
                publicAnswer,
                (value) => answer(value, serviceAnswer),
                "public",
              )}
              {question(
                uiCopy(
                  "tools-documentationtool-do-you-sell-a-service-covered-by-the-european-accessibility-act-eaa",
                  sv,
                ),
                serviceAnswer,
                (value) => answer(publicAnswer, value),
                "service",
              )}
              <p role="status">
                {publicAnswer === "unsure" || serviceAnswer === "unsure"
                  ? uiCopy(
                      "tools-documentationtool-check-which-rules-apply-before-you-choose-a-document",
                      sv,
                    )
                  : uiCopy(
                      "tools-documentationtool-your-answers-help-choose-a-template-check-that-the-law-applies-to-you",
                      sv,
                    )}
              </p>
            </div>
          </Disclosure>
          {textField(
            "organisation",
            uiCopy("tools-documentationtool-organisation-name", sv),
            1,
            true,
          )}
          {textField(
            "scope",
            uiCopy(
              "tools-documentationtool-which-pages-or-apps-does-this-cover",
              sv,
            ),
            2,
            true,
          )}
          {textField(
            "contact",
            uiCopy("tools-documentationtool-how-can-people-contact-you", sv),
            2,
            true,
          )}
          {textField(
            "feedbackUrl",
            uiCopy("tools-documentationtool-link-to-your-feedback-form", sv),
            1,
            input.kind === "public-sector",
          )}
          {input.kind === "eaa-service" && (
            <>
              {textField(
                "serviceDescription",
                uiCopy(
                  "tools-documentationtool-describe-the-service-and-how-to-use-it",
                  sv,
                ),
                4,
                true,
              )}
              {textField(
                "requirements",
                uiCopy("tools-documentationtool-which-rules-apply", sv),
                4,
                true,
              )}
              {textField(
                "howMet",
                uiCopy("tools-documentationtool-how-do-you-meet-the-rules", sv),
                4,
                true,
              )}
              {textField(
                "qualityAssurance",
                uiCopy("tools-documentationtool-how-do-you-check-this", sv),
                4,
                true,
              )}
            </>
          )}
          {textField(
            "limitations",
            uiCopy("tools-documentationtool-known-issues-and-reasons", sv),
            4,
          )}
          {textField(
            "alternatives",
            uiCopy(
              "tools-documentationtool-what-other-ways-can-people-get-help",
              sv,
            ),
            3,
          )}
          {input.kind !== "voluntary" &&
            textField(
              "exemptions",
              uiCopy(
                "tools-documentationtool-exceptions-you-rely-on-and-why",
                sv,
              ),
              3,
            )}
          <Label className="audit-field" htmlFor={`${id}-reviewDate`}>
            {uiCopy("tools-documentationtool-date-of-your-review", sv)}
            {input.kind === "public-sector"
              ? uiCopy("tools-documentationtool-required", sv)
              : ""}
            <Input
              id={`${id}-reviewDate`}
              type="date"
              aria-required={input.kind === "public-sector"}
              value={input.reviewDate}
              onChange={(event) => change("reviewDate", event.target.value)}
            />
          </Label>
          {textField(
            "method",
            uiCopy(
              "tools-documentationtool-what-did-you-test-how-and-by-whom",
              sv,
            ),
            3,
            input.kind === "public-sector",
          )}
          {input.kind === "public-sector" && (
            <>
              <Label className="audit-field" htmlFor={`${id}-updatedDate`}>
                {uiCopy(
                  "tools-documentationtool-date-the-statement-was-reviewed-required",
                  sv,
                )}
                <Input
                  id={`${id}-updatedDate`}
                  type="date"
                  aria-required
                  value={input.updatedDate}
                  onChange={(event) =>
                    change("updatedDate", event.target.value)
                  }
                />
              </Label>
              <Label className="audit-field" htmlFor={`${id}-assessmentStatus`}>
                {uiCopy("tools-documentationtool-your-own-assessment", sv)}
                <AuditSelect
                  id={`${id}-assessmentStatus`}
                  value={input.assessmentStatus}
                  onValueChange={(value) => {
                    change("assessmentStatus", value as AssessmentStatus);
                    change("assessmentConfirmed", false);
                  }}
                >
                  <AuditSelectOption value="not-assessed">
                    {uiCopy(
                      "tools-documentationtool-no-assessment-supplied",
                      sv,
                    )}
                  </AuditSelectOption>
                  <AuditSelectOption value="partial">
                    {uiCopy(
                      "tools-documentationtool-partly-meets-the-rules",
                      sv,
                    )}
                  </AuditSelectOption>
                  <AuditSelectOption value="not-conformant">
                    {uiCopy(
                      "tools-documentationtool-does-not-meet-the-rules",
                      sv,
                    )}
                  </AuditSelectOption>
                  <AuditSelectOption value="conformant">
                    {uiCopy(
                      "tools-documentationtool-meets-the-rules-in-your-assessment",
                      sv,
                    )}
                  </AuditSelectOption>
                </AuditSelect>
              </Label>
              <Label className="audit-checkbox-label audit-checkbox-start">
                <Checkbox
                  className="audit-checkbox-offset"
                  checked={input.assessmentConfirmed}
                  onCheckedChange={(value) =>
                    change("assessmentConfirmed", value === true)
                  }
                />
                <span>
                  {uiCopy(
                    "tools-documentationtool-the-status-method-and-dates-come-from-our-own-review",
                    sv,
                  )}
                </span>
              </Label>
            </>
          )}
          <UIButton variant="default" type="submit">
            {uiCopy("tools-documentationtool-create-draft", sv)}
          </UIButton>
        </form>
        {error && (
          <p className="audit-error" role="alert">
            {error}
          </p>
        )}
        <p role="status">{message}</p>
        {draft && (
          <section className="tool-result audit-result" data-tool-result>
            <h2 className="audit-heading">
              {uiCopy("tools-documentationtool-your-draft", sv)}
            </h2>
            {dirty && (
              <p>
                {uiCopy(
                  "tools-documentationtool-your-input-has-changed-create-a-new-draft-before-you-download",
                  sv,
                )}
              </p>
            )}
            <pre
              className="audit-text-evidence"
              data-copy-exclude
              tabIndex={0}
              aria-label={uiCopy("tools-documentationtool-draft-text", sv)}
            >
              {draft.markdown}
            </pre>
            <div className="audit-row">
              <UIButton
                variant="default"
                type="button"
                disabled={dirty}
                onClick={() => {
                  download(
                    draft.markdown,
                    "legibly-accessibility-draft.md",
                    "text/markdown;charset=utf-8",
                  );
                  setMessage(
                    uiCopy(
                      "tools-documentationtool-your-draft-was-downloaded",
                      sv,
                    ),
                  );
                }}
              >
                {uiCopy("tools-documentationtool-download-text", sv)}
              </UIButton>
              <UIButton
                variant="outline"
                type="button"
                disabled={dirty}
                onClick={() => {
                  download(
                    JSON.stringify(draft, null, 2),
                    "legibly-accessibility-draft.json",
                    "application/json",
                  );
                  setMessage(
                    uiCopy(
                      "tools-documentationtool-your-draft-and-input-were-downloaded",
                      sv,
                    ),
                  );
                }}
              >
                {uiCopy("tools-documentationtool-download-json", sv)}
              </UIButton>
            </div>
            <Disclosure>
              <DisclosureSummary>
                {uiCopy("tools-documentationtool-check-before-you-publish", sv)}
              </DisclosureSummary>
              <ul className="audit-list">
                {draft.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </Disclosure>
          </section>
        )}
        <Privacy lang={lang} />
        <Method lang={lang}>
          <p>
            {input.kind === "public-sector"
              ? uiCopy(
                  "tools-documentationtool-this-template-is-for-swedish-bodies-covered-by-the-dos-act-digg-require",
                  sv,
                )
              : input.kind === "eaa-service"
                ? uiCopy(
                    "tools-documentationtool-this-template-follows-swedish-pts-guidance-the-eaa-covers-certain-servi",
                    sv,
                  )
                : uiCopy(
                    "tools-documentationtool-voluntary-information-describes-your-work-and-known-issues-it-does-not-",
                    sv,
                  )}
          </p>
          <p>
            {uiCopy(
              "tools-documentationtool-check-each-claim-against-your-evidence-legibly-has-not-checked-your-ass",
              sv,
            )}
          </p>
          <p>
            {uiCopy(
              "tools-documentationtool-empty-fields-become-not-supplied-never-no-issues-up-to-4-000-characters",
              sv,
            )}
          </p>
          <p>
            {uiCopy(
              "tools-documentationtool-arrange-accessible-publication-and-real-contact-routes-eaa-information-",
              sv,
            )}
          </p>
          <Sources
            sources={[
              DOCUMENTATION_SOURCES.publicStatement,
              DOCUMENTATION_SOURCES.eaaInformation,
              DOCUMENTATION_SOURCES.eaaScope,
            ]}
          />
        </Method>
      </section>
    </Card>
  );
}

export default function DocumentationTool({ slug, lang }: Props) {
  if (slug === "text-spacing") return <SpacingTool lang={lang} />;
  if (slug === "testing-checklist") return <ChecklistTool lang={lang} />;
  if (slug === "accessibility-information")
    return <InformationTool lang={lang} />;
  return (
    <p>
      {uiCopy(
        "tools-documentationtool-this-tool-does-not-exist",
        lang === "sv",
      )}
    </p>
  );
}

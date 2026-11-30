"use client";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import "@/components/patterns/audit-layout.css";

import { useId } from "react";
import { TOOLS } from "@/lib/tool-registry";

export default function AuditToolPicker({
  value,
  onChange,
  lang,
}: {
  value: string;
  onChange: (value: string) => void;
  lang: "sv" | "en";
}) {
  const id = useId(),
    sv = lang === "sv";
  const labels: Record<string, string> = uiCopy(
    "tools-audittoolpicker-section-labels",
    sv,
  );
  const views = TOOLS.filter(
    (tool) => tool.kind === "website" || tool.slug === "contrast",
  ).sort(
    (a, b) =>
      (a.slug === "contrast" ? 100 : a.id) -
      (b.slug === "contrast" ? 100 : b.id),
  );
  return (
    <fieldset className="audit-tool-picker">
      <legend id={`${id}-legend`}>
        {uiCopy("tools-audittoolpicker-inspect-this-page", sv)}
      </legend>
      <RadioGroup
        className="audit-tool-options"
        name={id}
        value={value}
        onValueChange={onChange}
        aria-labelledby={`${id}-legend`}
      >
        {views.map((tool) => (
          <Label
            htmlFor={`${id}-${tool.slug}`}
            key={tool.slug}
            className={
              value === tool.slug
                ? "audit-tool-choice is-selected"
                : "audit-tool-choice"
            }
          >
            <RadioGroupItem
              id={`${id}-${tool.slug}`}
              value={tool.slug}
              data-value={tool.slug}
            />
            {labels[tool.slug] || tool.title[lang]}
          </Label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

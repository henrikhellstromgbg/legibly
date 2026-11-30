"use client";

import * as React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import "./audit-layout.css";

export function AuditDisclosureSummary({
  children,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <>{children}</>;
}

/** Shared composition of the canonical shadcn Accordion for single optional explanations. */
export function AuditDisclosure({
  children,
  className,
  ...props
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
  "aria-label"?: string;
}) {
  const parts = React.Children.toArray(children);
  const summary = parts.find(
    (
      child,
    ): child is React.ReactElement<{
      children: React.ReactNode;
      className?: string;
    }> => React.isValidElement(child) && child.type === AuditDisclosureSummary,
  );
  return (
    <Accordion
      type="single"
      collapsible
      className={cn("audit-disclosure", className)}
      {...props}
    >
      <AccordionItem value="content">
        <AccordionTrigger className={summary?.props.className}>
          {summary?.props.children}
        </AccordionTrigger>
        <AccordionContent forceMount>
          {parts.filter((child) => child !== summary)}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export function AuditSelectOption(props: {
  value: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return <SelectItem {...props} />;
}

type SelectOption = React.ReactElement<{
  value?: string;
  children: React.ReactNode;
  disabled?: boolean;
}>;
function selectOptions(children: React.ReactNode): SelectOption[] {
  return React.Children.toArray(children).flatMap((child) =>
    React.isValidElement(child) && child.type === React.Fragment
      ? selectOptions((child.props as { children: React.ReactNode }).children)
      : React.isValidElement(child) && child.type === AuditSelectOption
        ? [child as SelectOption]
        : [],
  );
}
/** The placeholder option remains a selectable reset choice, represented by an internal nonempty value. */
export function AuditSelect({
  children,
  id,
  value,
  onValueChange,
  className,
  ...props
}: {
  children: React.ReactNode;
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-required"?: boolean;
}) {
  const emptyValue = "__legibly_empty_choice__";
  return (
    <Select
      value={value || emptyValue}
      onValueChange={(next) => onValueChange(next === emptyValue ? "" : next)}
      disabled={props.disabled}
    >
      <SelectTrigger
        id={id}
        className={cn("audit-select", className)}
        aria-label={props["aria-label"]}
        aria-required={props["aria-required"]}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {selectOptions(children).map((option) => (
          <SelectItem
            key={option.props.value || emptyValue}
            value={option.props.value || emptyValue}
            disabled={option.props.disabled}
          >
            {option.props.children}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function AuditRadioOptions({
  label,
  name,
  value,
  onValueChange,
  options,
  className,
}: {
  label: React.ReactNode;
  name: string;
  value: string;
  onValueChange: (value: string) => void;
  options: {
    value: string;
    label: React.ReactNode;
    description?: React.ReactNode;
  }[];
  className?: string;
}) {
  const id = React.useId();
  return (
    <fieldset className="audit-fieldset">
      <legend className="audit-legend" id={`${id}-label`}>
        {label}
      </legend>
      <RadioGroup
        name={name}
        value={value}
        onValueChange={onValueChange}
        aria-labelledby={`${id}-label`}
        data-group={name}
        className={cn("audit-radio-options", className)}
      >
        {options.map((option, index) => (
          <Label
            key={option.value}
            htmlFor={`${id}-${index}`}
            className={cn(
              "audit-radio-choice",
              option.description && "audit-radio-card",
            )}
            data-selected={value === option.value || undefined}
          >
            <RadioGroupItem
              id={`${id}-${index}`}
              value={option.value}
              data-value={option.value}
            />
            <span>
              {option.label}
              {option.description && (
                <span className="audit-choice-description">
                  {option.description}
                </span>
              )}
            </span>
          </Label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

type PreviewStyles = {
  width: string;
  fontSize: string;
  lineHeight: string | number;
  letterSpacing: string;
  wordSpacing: string;
  paragraphMargin: string;
};
export const AuditSpacingPreview = React.forwardRef<
  HTMLElement,
  {
    lang: string;
    values: PreviewStyles;
    wrap: boolean;
    text: string;
    emptyLabel: string;
  }
>(function AuditSpacingPreview({ lang, values, wrap, text, emptyLabel }, ref) {
  const style = {
    "--preview-width": values.width,
    "--preview-font-size": values.fontSize,
    "--preview-line-height": values.lineHeight,
    "--preview-letter-spacing": values.letterSpacing,
    "--preview-word-spacing": values.wordSpacing,
    "--preview-paragraph-spacing": values.paragraphMargin,
  } as React.CSSProperties;
  return (
    <article
      data-copy-exclude
      ref={ref}
      lang={lang}
      className="audit-spacing-preview"
      data-wrap={wrap || undefined}
      style={style}
    >
      {text.trim() ? (
        text
          .split(/\n\s*\n/)
          .map((paragraph, index) => <p key={index}>{paragraph}</p>)
      ) : (
        <p>{emptyLabel}</p>
      )}
    </article>
  );
});

export function AuditRange({
  id,
  label,
  value,
  min,
  max,
  step,
  locale,
  onValueChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  locale: string;
  onValueChange: (value: number) => void;
}) {
  return (
    <div className="audit-field">
      <Label id={`${id}-label`}>
        {label}: <output>{value.toLocaleString(locale)}</output>
      </Label>
      <Slider
        id={id}
        aria-labelledby={`${id}-label`}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(values) => onValueChange(values[0])}
      />
    </div>
  );
}

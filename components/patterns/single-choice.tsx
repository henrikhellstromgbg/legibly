"use client";

import { useId, type KeyboardEvent } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import "@/components/patterns/text-tool-layout.css";

export type SingleChoiceOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

/** An exclusive choice uses radio semantics, including arrow-key selection. */
export function SingleChoice({
  label,
  value,
  options,
  onChange,
  name,
  className,
  presentation = "field",
}: {
  label: string;
  value: string;
  options: SingleChoiceOption[];
  onChange: (value: string) => void;
  name?: string;
  className?: string;
  presentation?: "field" | "filter";
}) {
  const id = useId();
  function selectWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const keys = [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Home",
      "End",
    ];
    if (!keys.includes(event.key)) return;
    const target =
      event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('[role="radio"]')
        : null;
    const enabled = options.filter((option) => !option.disabled);
    const index = enabled.findIndex((option) => option.value === target?.value);
    if (index < 0 || !enabled.length) return;
    const backwards = event.key === "ArrowLeft" || event.key === "ArrowUp";
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? enabled.length - 1
          : (index + (backwards ? -1 : 1) + enabled.length) % enabled.length;
    // Radix owns focus. Update controlled selection on keydown too: its deferred
    // focus can occur after a quick keyup, which otherwise moves focus without checking.
    if (enabled[next].value !== value) onChange(enabled[next].value);
  }
  const group = (
    <RadioGroup
      name={name}
      value={value}
      onValueChange={onChange}
      aria-labelledby={presentation === "field" ? `${id}-label` : undefined}
      aria-label={presentation === "filter" ? label : undefined}
      onKeyDown={selectWithKeyboard}
      className={
        presentation === "filter" ? className : "ui-single-choice-options"
      }
    >
      {options.map((option, index) => (
        <Label
          key={option.value}
          htmlFor={`${id}-${index}`}
          className={
            presentation === "filter"
              ? "min-h-11 cursor-pointer gap-2 font-normal"
              : "ui-single-choice-option"
          }
        >
          <RadioGroupItem
            id={`${id}-${index}`}
            value={option.value}
            disabled={option.disabled}
          />
          <span>{option.label}</span>
        </Label>
      ))}
    </RadioGroup>
  );
  if (presentation === "filter") return group;
  return (
    <fieldset className={cn("ui-single-choice", className)}>
      <legend id={`${id}-label`}>{label}</legend>
      {group}
    </fieldset>
  );
}

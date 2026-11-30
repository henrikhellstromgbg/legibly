"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ContentSection } from "./content-section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import "@/components/patterns/text-tool-layout.css";

export function TextCheckbox({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="ui-text-checkbox">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onChange(value === true)}
      />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

export function TextStats({ items }: { items: [string, number | string][] }) {
  return (
    <dl className="ui-text-stats">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TextDisclosure({
  title,
  children,
  className,
}: {
  title: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <ContentSection
      title={title}
      className={cn("ui-text-disclosure", className)}
      data-text-disclosure
    >
      <div data-text-disclosure-content className="content-section-body">
        {children}
      </div>
    </ContentSection>
  );
}

export function TextSelect({
  value,
  onValueChange,
  options,
  placeholder,
  id,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  id?: string;
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger id={id} className="ui-text-select">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Only the captured numerical result becomes a style value. */
export function TextScaleMarker({ position }: { position: number }) {
  return (
    <i
      aria-hidden="true"
      style={
        {
          "--text-marker-position": `${Math.min(100, Math.max(0, position))}%`,
        } as CSSProperties
      }
    />
  );
}

export function TextFrequencyBar({ share }: { share: number }) {
  return (
    <span className="tool-frequency-bar" aria-hidden="true">
      <i
        style={
          {
            "--text-frequency-share": `${Math.min(1, Math.max(0, share)) * 100}%`,
          } as CSSProperties
        }
      />
    </span>
  );
}

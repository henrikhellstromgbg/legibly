"use client";

import {
  useId,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ChevronDown, LockKeyhole } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
  forceOpen = false,
}: {
  title: ReactNode;
  children: ReactNode;
  className?: string;
  forceOpen?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Collapsible
      open={forceOpen || expanded}
      onOpenChange={setExpanded}
      className={cn("ui-text-disclosure", className)}
      data-text-disclosure
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="ui-text-disclosure-trigger"
          data-text-disclosure-trigger
        >
          {title}
          <ChevronDown aria-hidden="true" />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent data-text-disclosure-content>
        {children}
      </CollapsibleContent>
    </Collapsible>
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

const textSettingsDesktopQuery = "(min-width: 900px)";
function subscribeTextSettingsDesktop(listener: () => void) {
  const media = window.matchMedia(textSettingsDesktopQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
export function useTextSettingsDesktop() {
  return useSyncExternalStore(
    subscribeTextSettingsDesktop,
    () => window.matchMedia(textSettingsDesktopQuery).matches,
    () => false,
  );
}

export function TextPrivacy({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <p id={id} className="tool-muted tool-transform-privacy">
      <LockKeyhole className="ui-text-privacy-icon" aria-hidden="true" />
      {children}
    </p>
  );
}

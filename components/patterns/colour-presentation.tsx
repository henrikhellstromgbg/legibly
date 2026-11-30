"use client";

import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { parseColour, formatHex } from "@/lib/colour";
import { Slider } from "@/components/ui/slider";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import "./colour-presentation.css";

/** Variable preview values become inline custom properties. Fixed layout lives in the library stylesheet. */
function colourProperties(
  values: Record<`--${string}`, string | number>,
): CSSProperties {
  return values as CSSProperties;
}

export function ColourDisclosure({
  title,
  children,
  method = false,
}: {
  title: string;
  children: ReactNode;
  method?: boolean;
}) {
  return (
    <Accordion
      type="single"
      collapsible
      className={
        method ? "colour-disclosure colour-method" : "colour-disclosure"
      }
    >
      <AccordionItem value="content">
        <AccordionTrigger>{title}</AccordionTrigger>
        <AccordionContent>
          <div className="colour-stack">{children}</div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
export function ColourResult({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Card data-tool-result className="colour-result" aria-live="polite">
      <h2 className="colour-result-title">{title}</h2>
      {children}
    </Card>
  );
}
export function ColourSwatch({
  colour,
  label,
}: {
  colour: string;
  label?: string;
}) {
  return (
    <span className="colour-swatch">
      <span
        aria-hidden="true"
        className="colour-swatch-chip"
        style={colourProperties({ "--swatch-colour": colour })}
      />
      {label || colour}
    </span>
  );
}
export function ColourPicker({
  value,
  background,
  label,
  onChange,
}: {
  value: string;
  background?: string;
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      type="color"
      className="colour-picker"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      style={
        background
          ? colourProperties({ "--picker-background": background })
          : undefined
      }
    />
  );
}
export function ColourSelect({
  label,
  value,
  onValueChange,
  options,
  disabled,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="colour-stack">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger id={id} className="colour-select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Deliberately failing chosen colours are a graphic, while verdict text remains readable outside it. */
export function ColourSample({
  foreground,
  background,
  size = 24,
  weight = 400,
}: {
  foreground: string;
  background: string;
  size?: number;
  weight?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let active = true;
    const draw = () => {
      if (!active) return;
      const width = Math.max(1, element.clientWidth),
        height = Math.max(1, element.clientHeight),
        scale = window.devicePixelRatio || 1;
      element.width = Math.ceil(width * scale);
      element.height = Math.ceil(height * scale);
      const context = element.getContext("2d");
      if (!context) return;
      context.scale(scale, scale);
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
      context.fillStyle = foreground;
      context.font = `${weight} ${size}px ${getComputedStyle(element).fontFamily}`;
      context.textBaseline = "middle";
      context.fillText("Aa", 16, height / 2);
    };
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    draw();
    void document.fonts.ready.then(draw);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [foreground, background, size, weight]);
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-contrast-sample
      className="colour-contrast-sample"
      style={colourProperties({ "--sample-size": `${size}px` })}
    />
  );
}

export function ColourPalettePreview({
  colours,
  title,
  tintedLabel,
  buttonLabel,
  hoverLabel,
  linkLabel,
}: {
  colours: Record<string, string>;
  title: string;
  tintedLabel: string;
  buttonLabel: string;
  hoverLabel: string;
  linkLabel: string;
}) {
  return (
    <div
      className="colour-palette-preview colour-stack colour-panel"
      style={colourProperties({
        "--palette-surface": colours.surface,
        "--palette-text": colours.text,
        "--palette-muted": colours.mutedSurface,
        "--palette-accent": colours.accent,
        "--palette-on-accent": colours.onAccent,
        "--palette-hover": colours.accentHover,
        "--palette-link": colours.link,
      })}
    >
      <h3>{title}</h3>
      <div className="colour-palette-tinted">{tintedLabel}</div>
      <div className="colour-row">
        <Button type="button" className="colour-palette-button">
          {buttonLabel}
        </Button>
        <Button
          type="button"
          className="colour-palette-button colour-palette-hover"
        >
          {hoverLabel}
        </Button>
        <a href="#palette-roles" className="colour-palette-link">
          {linkLabel}
        </a>
      </div>
    </div>
  );
}
export function ColourVisionSwatch({
  rgb,
  hex,
  label,
  onCopy,
}: {
  rgb: string;
  hex: string;
  label: string;
  onCopy: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="swatch"
      className="colour-vision-swatch"
      onClick={onCopy}
      aria-label={label}
    >
      <span aria-hidden="true" className="colour-vision-chip">
        <span style={colourProperties({ "--swatch-colour": rgb })} />
      </span>
      <code>{hex}</code>
    </Button>
  );
}
export function ColourImageFigure({
  visible,
  children,
}: {
  visible: boolean;
  children: ReactNode;
}) {
  return (
    <figure hidden={!visible} className="colour-image-figure">
      {children}
    </figure>
  );
}
export function ColourTypographyPreview({
  text,
  font,
  size,
  lineHeight,
  lineLength,
  spacing,
  paragraph,
  scale,
  heading,
  empty,
}: {
  text: string;
  font: string;
  size: number;
  lineHeight: number;
  lineLength: number;
  spacing: number;
  paragraph: number;
  scale: number;
  heading: string;
  empty: string;
}) {
  const properties = colourProperties({
    "--preview-font": font,
    "--preview-size": `${size}px`,
    "--preview-leading": lineHeight,
    "--preview-width": `${lineLength}ch`,
    "--preview-tracking": `${spacing}em`,
    "--preview-heading-size": `${size * scale ** 2}px`,
    "--preview-paragraph-gap": `${paragraph}em`,
  });
  return (
    <div className="colour-typography-preview" style={properties}>
      <h3>{heading}</h3>
      {text.trim() ? (
        <div data-copy-exclude>
          {text.split(/\n\s*\n/).map((content, index) => (
            <p key={index}>{content}</p>
          ))}
        </div>
      ) : (
        <p>{empty}</p>
      )}
    </div>
  );
}

type Language = "sv" | "en";

export function ColourAction({
  children,
  onClick,
  disabled = false,
  secondary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Button
      variant={secondary ? "outline" : "default"}
      type="button"
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  );
}
export function ColourMore({
  children,
  lang,
  levels = false,
}: {
  children: ReactNode;
  lang: Language;
  levels?: boolean;
}) {
  return (
    <ColourDisclosure
      title={
        levels
          ? uiCopy("tools-colourtool-more-levels", lang === "sv")
          : uiCopy("tools-colourtool-more-settings", lang === "sv")
      }
    >
      {children}
    </ColourDisclosure>
  );
}
export function ColourMethod({
  children,
  lang,
}: {
  children: ReactNode;
  lang: Language;
}) {
  return (
    <ColourDisclosure
      method
      title={uiCopy("tools-colourtool-how-we-calculate", lang === "sv")}
    >
      {children}
    </ColourDisclosure>
  );
}
export function ColourLocalisedResult({
  children,
  lang,
}: {
  children: ReactNode;
  lang: Language;
}) {
  return (
    <ColourResult title={uiCopy("tools-colourtool-result", lang === "sv")}>
      {children}
    </ColourResult>
  );
}
export function ColourErrorMessage({ message }: { message: string }) {
  return message ? <p role="alert">{message}</p> : null;
}
export function ColourField({
  label,
  value,
  onChange,
  lang,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  lang: Language;
  placeholder?: string;
}) {
  const id = useId();
  let picker = "#000000",
    alpha = 1,
    valid = false;
  try {
    const colour = parseColour(value);
    picker = formatHex({ ...colour, a: 1 });
    alpha = colour.a;
    valid = true;
  } catch {}
  return (
    <div className="colour-stack">
      <Label htmlFor={id}>{label}</Label>
      <div className="colour-field-grid">
        <ColourPicker
          label={`${label}: ${uiCopy("tools-colourtool-pick-colour", lang === "sv")}`}
          value={picker}
          background={valid ? value : undefined}
          onChange={(value) =>
            onChange(formatHex({ ...parseColour(value), a: alpha }))
          }
        />
        <Input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={160}
          spellCheck={false}
          autoCapitalize="none"
          aria-invalid={!valid}
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}
export function ColourNumberField({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
}) {
  const id = useId();
  return (
    <Label htmlFor={id} className="colour-stack">
      {label}
      <Input
        id={id}
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
      />
    </Label>
  );
}
export function ColourRangeField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = "",
  lang,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  lang: Language;
  disabled?: boolean;
}) {
  const id = useId(),
    shown =
      Number(value).toLocaleString(
        uiCopy("tools-colourtool-en-gb", lang === "sv"),
      ) + unit;
  return (
    <Label htmlFor={id} className="colour-stack">
      {label}: <output htmlFor={id}>{shown}</output>
      <Slider
        id={id}
        min={min}
        max={max}
        step={step}
        value={[Number(value)]}
        disabled={disabled}
        onValueChange={([next]) => onChange(String(next))}
        thumbLabel={label}
        thumbValueText={shown}
        className="colour-slider"
      />
    </Label>
  );
}

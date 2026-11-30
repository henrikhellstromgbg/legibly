/** Synthetic calculation inputs, independent of the interface colour tokens. */
export const COLOUR_EXAMPLES = {
  contrast: { foreground: "#8A8A8A", background: "#ffffff", canvas: "#ffffff" },
  contrastFixer: { foreground: "#F28C28" },
  legacyContrast: { foreground: "#333333", background: "#ffffff" },
  palette: ["#ffffff", "#171717", "#005fcc", "#f5a623", "#e8f0ff"],
  brand: "#2EC27E",
  conversion: "rgb(0 95 204 / 80%)",
  visionPalette: ["#d83038", "#14854b", "#005fcc", "#ffffff"],
} as const;

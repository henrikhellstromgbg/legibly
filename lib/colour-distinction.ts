import { composite, linearChannel, type Colour } from './colour.ts'
import { simulateColour, type VisionType } from './colour-vision.ts'

/** Product heuristics, not WCAG thresholds or a clinical measure. Distances use OKLab 0–1 L. */
export const VISION_DISTINCTION_THRESHOLDS = { normallyDistinct: 0.20, simulatedSimilar: 0.15 } as const
export const VISION_SIMULATIONS = ['protan', 'deutan', 'tritan'] as const
export type VisionPaletteRow = { id: 'normal' | VisionType; colours: Colour[] }
export type VisionPairWarning = { first: number; second: number; type: VisionType; normalDistance: number; simulatedDistance: number }
export type VisionPaletteAnalysis = { rows: VisionPaletteRow[]; warnings: VisionPairWarning[] }

/** Author's public-domain linear-sRGB→OKLab coefficients, https://bottosson.github.io/posts/oklab/ (checked 2026-11-30).
 * Alpha is composited on white before comparing, matching the tool's white-backed swatches.
 */
export function colourToOklab(colour: Colour): [number, number, number] {
  if (![colour.r, colour.g, colour.b, colour.a].every(Number.isFinite) || [colour.r, colour.g, colour.b].some(value => value < 0 || value > 255) || colour.a < 0 || colour.a > 1) throw new RangeError('Invalid colour.')
  const visible = composite(colour, { r: 255, g: 255, b: 255, a: 1 })
  const [r, g, b] = [visible.r, visible.g, visible.b].map(linearChannel)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]
}
export function oklabColourDistance(first: Colour, second: Colour): number {
  const a = colourToOklab(first), b = colourToOklab(second)
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

/** Compare bounded palette pairs across the existing, unchanged Brettel simulations. */
export function analyseVisionPalette(colours: readonly Colour[], severity = 1): VisionPaletteAnalysis {
  if (colours.length < 1 || colours.length > 12 || !Number.isFinite(severity) || severity < 0 || severity > 1) throw new RangeError('Use 1–12 colours and strength from 0 to 1.')
  colours.forEach(colourToOklab)
  const rows: VisionPaletteRow[] = [{ id: 'normal', colours: colours.map(colour => ({ ...colour })) }, ...VISION_SIMULATIONS.map(id => ({ id, colours: colours.map(colour => simulateColour(colour, id, severity)) }))]
  const warnings: VisionPairWarning[] = []
  for (let first = 0; first < colours.length; first++) for (let second = first + 1; second < colours.length; second++) {
    const normalDistance = oklabColourDistance(colours[first], colours[second])
    if (normalDistance < VISION_DISTINCTION_THRESHOLDS.normallyDistinct) continue
    for (const row of rows.slice(1)) {
      const simulatedDistance = oklabColourDistance(row.colours[first], row.colours[second])
      if (simulatedDistance < VISION_DISTINCTION_THRESHOLDS.simulatedSimilar) warnings.push({ first, second, type: row.id as VisionType, normalDistance, simulatedDistance })
    }
  }
  return { rows, warnings }
}

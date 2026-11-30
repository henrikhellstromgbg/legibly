/** Local sRGB colour calculations. Supported syntax: HEX 3/4/6/8, rgb[a], hsl[a], transparent. */
export type Colour = { r: number; g: number; b: number; a: number }
function numeric(value: string, max: number, percent = false) {
  if (!/^[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:%)?$/.test(value)) throw new Error('Invalid colour number.')
  const isPercent = value.endsWith('%')
  if (isPercent && !percent) throw new Error('Percentages are not supported here.')
  const raw = Number(value.replace('%', ''))
  const n = isPercent ? raw / 100 * max : raw
  if (!Number.isFinite(n) || n < 0 || n > max) throw new Error('Colour channel is outside its supported range.')
  return n
}
export function hslToColour(h: number, s: number, l: number, a = 1): Colour {
  if (![h, s, l, a].every(Number.isFinite) || s < 0 || s > 1 || l < 0 || l > 1 || a < 0 || a > 1) throw new Error('Invalid HSL colour.')
  h = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2
  const values = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return { r: (values[0] + m) * 255, g: (values[1] + m) * 255, b: (values[2] + m) * 255, a }
}
export function colourToHsl(colour: Colour) {
  const r = colour.r / 255, g = colour.g / 255, b = colour.b / 255
  const min = Math.min(r, g, b), max = Math.max(r, g, b), d = max - min, l = (max + min) / 2
  let h = 0
  if (d) h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4)
  return { h: (h + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l, a: colour.a }
}
export function parseColour(input: string): Colour {
  if (typeof input !== 'string' || !input.trim() || input.length > 160) throw new Error('Enter a supported HEX, RGB or HSL colour.')
  const value = input.trim().toLowerCase()
  if (value === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
  if (/^#[\da-f]{3,4}$/.test(value)) return parseColour('#' + [...value.slice(1)].map(c => c + c).join(''))
  if (/^#[\da-f]{6}(?:[\da-f]{2})?$/.test(value)) return { r: parseInt(value.slice(1, 3), 16), g: parseInt(value.slice(3, 5), 16), b: parseInt(value.slice(5, 7), 16), a: value.length === 9 ? parseInt(value.slice(7, 9), 16) / 255 : 1 }
  const match = value.match(/^(rgb|rgba|hsl|hsla)\(([^()]+)\)$/)
  if (!match) throw new Error('Use HEX, RGB or HSL; named colours, variables, calc() and other colour spaces are not supported.')
  const kind = match[1], raw = match[2].trim(), commas = raw.includes(',')
  if (commas && raw.includes('/')) throw new Error('Use comma syntax or space/slash syntax, not both.')
  const parts = commas ? raw.split(',').map(v => v.trim()) : raw.replace(/\s*\/\s*/, ' / ').split(/\s+/)
  let channels: string[], alpha: string | undefined
  if (commas) { if (parts.length < 3 || parts.length > 4) throw new Error('Expected three channels and optional alpha.'); channels = parts.slice(0, 3); alpha = parts[3] }
  else { const slash = parts.indexOf('/'); if (slash !== -1 && (slash !== 3 || parts.length !== 5) || slash === -1 && parts.length !== 3) throw new Error('Expected three channels and optional slash alpha.'); channels = parts.slice(0, 3); alpha = slash === 3 ? parts[4] : undefined }
  const a = alpha === undefined ? 1 : numeric(alpha, 1, true)
  if (kind.startsWith('rgb')) {
    if (commas && channels.some(c => c.endsWith('%')) && !channels.every(c => c.endsWith('%'))) throw new Error('Legacy RGB channels must use the same unit.')
    const [r, g, b] = channels.map(c => numeric(c, 255, true))
    return { r, g, b, a }
  }
  const hue = channels[0].replace(/deg$/, '')
  if (!/^[+-]?(?:\d*\.\d+|\d+\.?\d*)$/.test(hue) || !Number.isFinite(Number(hue)) || !channels[1].endsWith('%') || !channels[2].endsWith('%')) throw new Error('HSL requires a degree hue and percentage saturation/lightness.')
  return hslToColour(Number(hue), numeric(channels[1], 1, true), numeric(channels[2], 1, true), a)
}
function ensureColour(input: string | Colour): Colour {
  const c = typeof input === 'string' ? parseColour(input) : input
  if (![c.r, c.g, c.b, c.a].every(Number.isFinite) || [c.r, c.g, c.b].some(n => n < 0 || n > 255) || c.a < 0 || c.a > 1) throw new Error('Invalid colour channels.')
  return c
}
export function formatHex(input: string | Colour) {
  const c = ensureColour(input)
  return '#' + [c.r, c.g, c.b, ...(c.a < 1 ? [c.a * 255] : [])].map(n => Math.round(n).toString(16).padStart(2, '0')).join('')
}
const decimal = (n: number, digits = 4) => Number(n.toFixed(digits)).toString()
export function formatRgb(input: string | Colour) { const c = ensureColour(input); return `rgb(${decimal(c.r)} ${decimal(c.g)} ${decimal(c.b)}${c.a < 1 ? ` / ${decimal(c.a)}` : ''})` }
export function formatHsl(input: string | Colour) { const c = colourToHsl(ensureColour(input)); return `hsl(${decimal(c.h)} ${decimal(c.s * 100)}% ${decimal(c.l * 100)}%${c.a < 1 ? ` / ${decimal(c.a)}` : ''})` }
export function composite(foreground: Colour, background: Colour): Colour {
  const alpha = foreground.a + background.a * (1 - foreground.a)
  if (!alpha) return { r: 0, g: 0, b: 0, a: 0 }
  const channel = (key: 'r' | 'g' | 'b') => (foreground[key] * foreground.a + background[key] * background.a * (1 - foreground.a)) / alpha
  return { r: channel('r'), g: channel('g'), b: channel('b'), a: alpha }
}
export const linearChannel = (channel: number) => { const value = channel / 255; return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4 }
export function luminance(c: Colour) { return 0.2126 * linearChannel(c.r) + 0.7152 * linearChannel(c.g) + 0.0722 * linearChannel(c.b) }
export function contrastPair(foreground: string | Colour, background: string | Colour, canvas: string | Colour = '#ffffff') {
  const base = ensureColour(canvas)
  if (base.a !== 1) throw new Error('The underlying canvas must be opaque.')
  const bg = composite(ensureColour(background), base), fg = composite(ensureColour(foreground), bg)
  const a = luminance(fg), b = luminance(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  return { ratio, foreground: fg, background: bg, aa: ratio >= 4.5, aaLarge: ratio >= 3, aaa: ratio >= 7, aaaLarge: ratio >= 4.5, nonText: ratio >= 3 }
}
export const contrastRatio = (foreground: string | Colour, background: string | Colour, canvas?: string | Colour) => contrastPair(foreground, background, canvas).ratio
export function isLargeText(sizePx: number, weight: number) {
  if (!Number.isFinite(sizePx) || !Number.isFinite(weight) || sizePx < 0 || weight < 1 || weight > 1000) throw new Error('Enter a valid font size and weight.')
  return sizePx >= 24 || weight >= 700 && sizePx >= 56 / 3
}
export type ContrastSuggestion = { foreground: string; background: string; colour: string; ratio: number; distance: number; method: string }
export function suggestContrast(input: { foreground: string; background: string; canvas?: string; target?: number; lock?: 'foreground' | 'background' }): ContrastSuggestion | null {
  const { foreground, background, canvas = '#ffffff', target = 4.5, lock = 'background' } = input
  if (!Number.isFinite(target) || target < 1 || target > 21) throw new Error('Contrast target must be between 1 and 21.')
  const original = parseColour(lock === 'background' ? foreground : background), hsl = colourToHsl(original)
  const origin = [original.r, original.g, original.b].map(linearChannel)
  let best: ContrastSuggestion | null = null
  for (let step = 0; step <= 2048; step++) {
    // Bounded fixed-hue/saturation lightness search; every displayable 8-bit candidate is rechecked.
    const colour = formatHex(hslToColour(hsl.h, hsl.s, step / 2048, original.a)), candidate = parseColour(colour)
    const fg = lock === 'background' ? colour : foreground, bg = lock === 'foreground' ? colour : background
    const ratio = contrastPair(fg, bg, canvas).ratio
    if (ratio < target) continue
    const distance = Math.sqrt([candidate.r, candidate.g, candidate.b].map(linearChannel).reduce((sum, n, i) => sum + (n - origin[i]) ** 2, 0))
    if (!best || distance < best.distance) best = { colour, foreground: fg, background: bg, ratio, distance, method: 'Minimum Euclidean linear-sRGB distance among 2,049 fixed-hue/saturation HSL lightness samples; not a global perceptual optimum.' }
  }
  return best
}
export function checkPalette(values: string[]) {
  if (values.length < 2 || values.length > 12) throw new Error('Use 2 to 12 palette colours.')
  const colours = values.map(value => { const c = parseColour(value); if (c.a !== 1) throw new Error('Palette colours must be opaque; check alpha pairs with the contrast tool.'); return formatHex(c) })
  return { colours, pairs: colours.flatMap((foreground, i) => colours.flatMap((background, j) => { const result = contrastPair(foreground, background); return i < j ? [{ i, j, foreground, background, ratio: result.ratio, aa: result.aa, aaLarge: result.aaLarge, aaa: result.aaa }] : [] })) }
}
export function buildPalette(brand: string) {
  const parsed = parseColour(brand)
  if (parsed.a !== 1) throw new Error('Use an opaque brand colour.')
  const accent = formatHex(parsed), text = '#171717', surface = '#ffffff', mutedSurface = '#f5f5f5'
  const onAccent = contrastRatio('#ffffff', accent) >= contrastRatio('#000000', accent) ? '#ffffff' : '#000000'
  const hover = suggestContrast({ foreground: onAccent, background: accent, target: 7, lock: 'foreground' })?.background ?? accent
  const link = suggestContrast({ foreground: accent, background: surface, target: 4.5 })?.foreground ?? '#000000'
  const colours = { surface, text, mutedSurface, accent, onAccent, accentHover: hover, link, border: '#767676', focus: '#005fcc' }
  const pairs: [string, string][] = [['text', 'surface'], ['text', 'mutedSurface'], ['onAccent', 'accent'], ['onAccent', 'accentHover'], ['link', 'surface'], ['border', 'surface'], ['focus', 'surface']]
  const checks = pairs.map(([foreground, background]) => ({ foreground, background, ratio: contrastRatio(colours[foreground as keyof typeof colours], colours[background as keyof typeof colours]), required: ['border', 'focus'].includes(foreground) ? 3 : 4.5 }))
  return { colours, checks, css: ':root {\n' + Object.entries(colours).map(([key, value]) => `  --${key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())}: ${value};`).join('\n') + '\n}', json: JSON.stringify({ colours, checks }, null, 2) }
}

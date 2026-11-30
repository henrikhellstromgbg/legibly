import type { VisionType } from '@/lib/colour-vision'
type Language = 'sv' | 'en'

export const roleLabels: Record<string, Record<Language, string>> = {
  surface: { sv: 'Bakgrund', en: 'Background' }, text: { sv: 'Text', en: 'Text' }, mutedSurface: { sv: 'Tonad yta', en: 'Tinted surface' }, accent: { sv: 'Accent', en: 'Accent' }, onAccent: { sv: 'Text på accent', en: 'Text on accent' }, accentHover: { sv: 'Accent vid hovring', en: 'Accent on hover' }, link: { sv: 'Länk', en: 'Link' }, border: { sv: 'Kant', en: 'Border' }, focus: { sv: 'Fokus', en: 'Focus' },
}
export const visionLabels: Record<VisionType, Record<Language, string>> = {
  protan: { sv: 'Protanopi (svårt att se rött)', en: 'Protanopia (difficulty seeing red)' },
  deutan: { sv: 'Deuteranopi (svårt att se grönt)', en: 'Deuteranopia (difficulty seeing green)' },
  tritan: { sv: 'Tritanopi (svårt att se blått och gult)', en: 'Tritanopia (difficulty seeing blue and yellow)' },
}

export const typographyFontOptions = [{ value: 'system-ui, sans-serif', label: 'System sans-serif' }, { value: 'Georgia, serif', label: 'Georgia / serif' }, { value: 'ui-monospace, monospace', label: 'System monospace' }]

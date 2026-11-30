'use client'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'

import { useId } from 'react'
import { TOOLS } from '@/lib/tool-registry'

export default function AuditToolPicker({ value, onChange, lang }: { value: string; onChange: (value: string) => void; lang: 'sv' | 'en' }) {
  const id = useId(), sv = lang === 'sv'
  const labels: Record<string, string> = sv
    ? { 'accessibility-scan': 'Översikt', 'heading-outline': 'Rubriker', 'image-alternatives': 'Bilder', 'link-text': 'Länkar', 'form-labels': 'Formulär', 'page-metadata': 'Metadata', 'page-readability': 'Läsbarhet', 'broken-links': 'Trasiga länkar', contrast: 'Kontrast' }
    : { 'accessibility-scan': 'Overview', 'heading-outline': 'Headings', 'image-alternatives': 'Images', 'link-text': 'Links', 'form-labels': 'Forms', 'page-metadata': 'Metadata', 'page-readability': 'Readability', 'broken-links': 'Broken links', contrast: 'Contrast' }
  const views = TOOLS.filter(tool => tool.kind === 'website' || tool.slug === 'contrast')
    .sort((a, b) => (a.slug === 'contrast' ? 100 : a.id) - (b.slug === 'contrast' ? 100 : b.id))
  return <fieldset className="audit-tool-picker">
    <legend>{sv ? 'Granska samma sida' : 'Inspect this page'}</legend>
    <div className="audit-tool-options">{views.map(tool => <Label unstyled key={tool.slug} className={value === tool.slug ? 'audit-tool-choice is-selected' : 'audit-tool-choice'}>
      <Input unstyled type="radio" name={id} value={tool.slug} checked={value === tool.slug} onChange={() => onChange(tool.slug)} />
      {labels[tool.slug] || tool.title[lang]}
    </Label>)}</div>
  </fieldset>
}

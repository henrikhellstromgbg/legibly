'use client'

import { useId } from 'react'
import { TOOLS } from '@/lib/tool-registry'

export default function AuditToolPicker({ value, onChange, lang }: { value: string; onChange: (value: string) => void; lang: 'sv' | 'en' }) {
  const id = useId(), sv = lang === 'sv'
  const views = TOOLS.filter(tool => tool.kind === 'website' || tool.slug === 'contrast')
    .sort((a, b) => (a.slug === 'contrast' ? 100 : a.id) - (b.slug === 'contrast' ? 100 : b.id))
  return <fieldset className="audit-tool-picker">
    <legend>{sv ? 'Arbeta vidare med granskningen' : 'Work with this audit'}</legend>
    <p className="tool-muted">{sv ? 'Granska samma fångade sida med verktygen nedan. Att byta vy startar ingen ny skanning. Länkmål kontrolleras först när du ber om det; kontrastverktyget använder färger som du själv anger.' : 'Explore the same captured page below. Switching views does not start another scan. Link targets are checked only when requested; the contrast tool uses colours you enter yourself.'}</p>
    <div className="audit-tool-options">{views.map(tool => <label key={tool.slug} className={value === tool.slug ? 'audit-tool-choice is-selected' : 'audit-tool-choice'}>
      <input type="radio" name={id} value={tool.slug} checked={value === tool.slug} onChange={() => onChange(tool.slug)} />
      {tool.slug === 'accessibility-scan' ? (sv ? 'Översikt och fynd' : 'Overview and findings') : tool.title[lang]}
    </label>)}</div>
  </fieldset>
}

'use client'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { toolPath, CATEGORIES, type ToolDefinition, type ToolLocale, type ToolCategory } from '@/lib/tool-registry'

function Preview({ tool }: { tool: ToolDefinition; lang: ToolLocale }) {
  return <div className="lg-tool-mini lg-tool-mini-illustrated" aria-hidden="true">{tool.icon && <Image src={`/tool-icons/${tool.icon}`} width={240} height={100} alt="" aria-hidden="true" unoptimized draggable={false} />}</div>
}
export default function ToolsDirectory({ tools, lang }: { tools: ToolDefinition[]; lang: ToolLocale }) {
  const id = useId(), sv = lang === 'sv'
  const [query, setQuery] = useState(''), [category, setCategory] = useState('all')
  const filtered = useMemo(() => tools.filter(tool => (category === 'all' || tool.category === category) && `${tool.title[lang]} ${tool.description[lang]}`.toLocaleLowerCase(lang).includes(query.trim().toLocaleLowerCase(lang))), [tools, category, query, lang])
  return <section id="tool-directory" tabIndex={-1} className="lg-tools-directory" aria-label={sv ? 'Verktyg' : 'Tools'}>
    <div className="lg-catalogue-search lg-tools-search"><Label unstyled htmlFor={`${id}-query`}>{sv ? 'Hitta ett verktyg' : 'Find a tool'}<Input unstyled id={`${id}-query`} type="search" placeholder={sv ? 'Till exempel LIX eller kontrast' : 'For example LIX or contrast'} value={query} onChange={event => setQuery(event.target.value)} maxLength={100} /></Label></div>
    <div className="lg-filter-chips" role="group" aria-label={sv ? 'Typ av verktyg' : 'Tool type'}>{[['all', sv ? 'Alla' : 'All'], ['text', sv ? 'Text' : 'Text'], ['colour', sv ? 'Färg' : 'Colour'], ['website', sv ? 'Webbsida' : 'Web page'], ['documentation', sv ? 'Egna tester' : 'Your checks']].map(([value, label]) => <Button variant="unstyled" key={value} type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>{label}</Button>)}</div>
    <p className="lg-catalogue-count" role="status">{filtered.length} {sv ? 'verktyg' : 'tools'}</p>
    {!filtered.length ? <p className="lg-catalogue-empty">{sv ? 'Inga verktyg matchar. Prova ett annat ord eller en annan kategori.' : 'No tools match. Try another word or category.'}</p> : (Object.keys(CATEGORIES) as ToolCategory[]).map(group => {
      const entries = filtered.filter(tool => tool.category === group)
      return entries.length ? <section className="lg-tool-category" key={group} aria-labelledby={`${id}-${group}`}><h2 id={`${id}-${group}`}>{CATEGORIES[group][lang]}</h2><div className="lg-tool-cards">{entries.map(tool => <Link prefetch={false} href={toolPath(tool.slug)} key={tool.slug} className="lg-tool-card"><Preview tool={tool} lang={lang} /><div className="lg-tool-card-copy"><h3>{tool.title[lang]}</h3><p>{tool.description[lang]}</p></div></Link>)}</div></section> : null
    })}
  </section>
}

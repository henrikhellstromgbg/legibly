'use client'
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
  return <section className="lg-tools-directory" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>{sv ? 'Fler verktyg' : 'More tools'}</h2>
    <div className="lg-catalogue-search lg-tools-search"><label htmlFor={`${id}-query`}>{sv ? 'Hitta ett verktyg' : 'Find a tool'}<input id={`${id}-query`} type="search" placeholder={sv ? 'Till exempel LIX eller kontrast' : 'For example LIX or contrast'} value={query} onChange={event => setQuery(event.target.value)} maxLength={100} /></label><label htmlFor={`${id}-category`}>{sv ? 'Kategori' : 'Category'}<select id={`${id}-category`} value={category} onChange={event => setCategory(event.target.value)}><option value="all">{sv ? 'Alla verktyg' : 'All tools'}</option>{Object.entries(CATEGORIES).map(([category, labels]) => <option key={category} value={category}>{labels[lang]}</option>)}</select></label></div>
    <p className="lg-catalogue-count" role="status">{filtered.length} {sv ? 'verktyg' : 'tools'}</p>
    {!filtered.length ? <p className="lg-catalogue-empty">{sv ? 'Inga verktyg matchar. Prova ett annat ord eller en annan kategori.' : 'No tools match. Try another word or category.'}</p> : (Object.keys(CATEGORIES) as ToolCategory[]).map(group => {
      const entries = filtered.filter(tool => tool.category === group)
      return entries.length ? <section className="lg-tool-category" key={group} aria-labelledby={`${id}-${group}`}><h3 id={`${id}-${group}`}>{CATEGORIES[group][lang]}</h3><div className="lg-tool-cards">{entries.map(tool => <Link prefetch={false} href={toolPath(tool.slug)} key={tool.slug} className="lg-tool-card"><Preview tool={tool} lang={lang} /><div className="lg-tool-card-copy"><h4>{tool.title[lang]}</h4><p>{tool.description[lang]}</p></div></Link>)}</div></section> : null
    })}
  </section>
}

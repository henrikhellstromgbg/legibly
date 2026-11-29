'use client'
import {useMemo,useState} from 'react'
import Link from 'next/link'
import{toolPath,CATEGORIES,type ToolDefinition,type ToolLocale,type ToolCategory}from '@/lib/tool-registry'
export default function ToolsDirectory({tools,lang}:{tools:ToolDefinition[];lang:ToolLocale}){
 const[query,setQuery]=useState(''),[category,setCategory]=useState('all');const sv=lang==='sv'
 const filtered=useMemo(()=>tools.filter(tool=>(category==='all'||tool.category===category)&&`${tool.title[lang]} ${tool.description[lang]}`.toLocaleLowerCase(lang).includes(query.toLocaleLowerCase(lang))),[tools,category,query,lang])
 return <section className="tool-directory" aria-label={sv?'Verktygskatalog':'Tool catalogue'}><div className="tool-search"><label htmlFor="tool-search">{sv?'Hitta ett verktyg':'Find a tool'}<input id="tool-search" className="tool-input" type="search" placeholder={sv?'Till exempel LIX eller kontrast':'For example LIX or contrast'} value={query} onChange={e=>setQuery(e.target.value)} maxLength={100}/></label><label htmlFor="tool-category">{sv?'Kategori':'Category'}<select id="tool-category" className="tool-input" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">{sv?'Alla verktyg':'All tools'}</option>{Object.entries(CATEGORIES).map(([id,label])=><option key={id} value={id}>{label[lang]}</option>)}</select></label></div><p className="tool-muted">{filtered.length} {sv?'verktyg':'tools'}</p>{filtered.length===0?<p>{sv?'Inga verktyg matchar sökningen. Prova ett annat ord eller en annan kategori.':'No tools match. Try another word or category.'}</p>:(Object.keys(CATEGORIES)as ToolCategory[]).map(group=>{
 const entries=filtered.filter(tool=>tool.category===group);if(!entries.length)return null
 return<section className="tool-category" key={group}><h2>{CATEGORIES[group][lang]}</h2><div className="tool-cards">{entries.map(tool=><Link prefetch={false} href={toolPath(tool.slug)} key={tool.slug} className="tool-card"><h3>{tool.title[lang]}</h3><p>{tool.description[lang]}</p></Link>)}</div></section>
 })}</section>
}

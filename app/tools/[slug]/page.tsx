import { socialMetadata } from '@/lib/social'
import dynamic from 'next/dynamic'
import{headers}from'next/headers'
import{notFound}from'next/navigation'
import ToolShell from '@/components/tools/ToolShell'
import {findTool,urlToolsAvailable,toolPath}from '@/lib/tool-registry'
import {localeForHeaders,siteOrigin,publicDomainsReady}from '@/lib/site'
const TextTool=dynamic(()=>import('@/components/tools/TextTool'))
const ColourTool=dynamic(()=>import('@/components/tools/ColourTool'))
const WebsiteTool=dynamic(()=>import('@/components/tools/WebsiteTool'))
const DocumentationTool=dynamic(()=>import('@/components/tools/DocumentationTool'))
type Context={params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}
export async function generateMetadata({ params }: Context) {
  const { slug } = await params, tool = findTool(slug)
  if (!tool || !tool.ready) return { robots: { index: false, follow: false } }
  const lang = localeForHeaders(await headers())
  const title = `${tool.pageTitle?.[lang] ?? tool.title[lang]} – Legibly`, description = tool.intro?.[lang] ?? tool.description[lang]
  return { title, description, ...socialMetadata(lang, title, description, toolPath(slug)), alternates: { canonical: `${siteOrigin(lang)}${toolPath(slug)}`, languages: Object.fromEntries(publicDomainsReady().map(l => [l, `${siteOrigin(l)}${toolPath(slug)}`])) } }
}
export default async function Page({params,searchParams}:Context){
 const{slug}=await params,tool=findTool(slug);if(!tool?.ready||tool.dependency==='worker'&&!urlToolsAvailable())notFound()
 const lang=localeForHeaders(await headers()),query=await searchParams
 const settings=Object.fromEntries(['foreground','background','canvas','brand'].flatMap(key=>typeof query[key]==='string'&&query[key].length<=160?[[key,query[key]]]:[]))
 const data={ '@context':'https://schema.org','@type':'WebApplication',name:tool.title[lang],description:tool.description[lang],url:`${siteOrigin(lang)}${toolPath(slug)}`,applicationCategory:'UtilitiesApplication',operatingSystem:'Any',isAccessibleForFree:true }
 return<ToolShell tool={tool} lang={lang}><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,'\\u003c')}}/>{tool.kind==='text'?<TextTool slug={slug} lang={lang}/>:tool.kind==='colour'?<ColourTool slug={slug} lang={lang} initialSettings={settings}/>:tool.kind==='website'?<WebsiteTool slug={slug} lang={lang}/>:<DocumentationTool slug={slug} lang={lang}/>}</ToolShell>
}

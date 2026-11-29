import {headers} from 'next/headers'
import Link from 'next/link'
import ToolsDirectory from '@/components/ToolsDirectory'
import {availableTools} from '@/lib/tool-registry'
import {localeForHeaders,siteOrigin,publicDomainsReady} from '@/lib/site'
export async function generateMetadata(){const lang=localeForHeaders(await headers());return{title:lang==='sv'?'Gratis verktyg för text och tillgänglighet – Legibly':'Free readability and accessibility tools – Legibly',alternates:{canonical:`${siteOrigin(lang)}/tools`,languages:Object.fromEntries(publicDomainsReady().map(l=>[l,`${siteOrigin(l)}/tools`]))}}}
export default async function Page(){const lang=localeForHeaders(await headers()),sv=lang==='sv';return<main className="legibly-shell toolkit-shell" lang={lang}><header className="legibly-header"><Link href="/" className="legibly-brand">Legibly</Link><Link href={sv?'/guider':'/guides'}>{sv?'Guider':'Guides'}</Link></header><div className="legibly-content tool-page"><h1>{sv?'Verktyg för tydligare text och bättre webbplatser':'Tools for clearer writing and better websites'}</h1><p>{sv?'Praktiska verktyg utan konto. Lokal text- och färgbehandling stannar i din webbläsare.':'Practical tools without an account. Local text and colour processing stays in your browser.'}</p><ToolsDirectory tools={availableTools()} lang={lang}/></div></main>}

import Link from 'next/link'
import LanguageSwitch from '@/components/LanguageSwitch'
import PublicSponsorSlot from '@/components/PublicSponsorSlot'
import {publishedArticles,articlePath} from '@/lib/articles'
import type {ReactNode} from 'react'
import type {ToolDefinition,ToolLocale} from '@/lib/tool-registry'
export default function ToolShell({tool,lang,children}:{tool:ToolDefinition;lang:ToolLocale;children:ReactNode}){
 const sv=lang==='sv'
 const articles=publishedArticles(lang).filter(article=>article.relatedTools.includes(tool.slug)).slice(0,3)
 return <main className="legibly-shell toolkit-shell" lang={lang}><a className="legibly-skip-link" href="#tool-input">{sv?'Till verktyget':'Skip to tool'}</a><header className="legibly-header"><Link className="legibly-brand" href="/">Legibly</Link><nav className="legibly-nav" aria-label={sv?'Huvudmeny':'Main navigation'}><Link href="/tools">{sv?'Verktyg':'Tools'}</Link><Link href={sv?'/guider':'/guides'}>{sv?'Guider':'Guides'}</Link><LanguageSwitch lang={lang} path={`/tools/${tool.slug}`}/></nav></header><div className="legibly-content tool-page"><p className="tool-breadcrumb"><Link href="/tools">{sv?'Alla verktyg':'All tools'}</Link></p><h1>{tool.title[lang]}</h1><p className="tool-description">{tool.description[lang]}</p><div id="tool-input" tabIndex={-1}>{children}</div>{articles.length>0&&<section className="tool-panel"><h2>{sv?'Förklaringar och exempel':'Explanations and examples'}</h2><ul>{articles.map(article=><li key={article.id}><Link href={articlePath(article)}>{article.title}</Link></li>)}</ul></section>}<PublicSponsorSlot pathname={`/tools/${tool.slug}`} placement="tool-footer" locale={lang}/></div></main>
}

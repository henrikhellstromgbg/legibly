'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { AnalyticsArticle } from '@/lib/analytics'

type Props = { lang: 'sv' | 'en'; publicHost: boolean; articles?: AnalyticsArticle[] }
function languageLink(path: string, { lang, publicHost, articles = [] }: Props) {
  const other = lang === 'sv' ? 'en' : 'sv'
  const article = articles.find(item => item.locale === lang && item.path === path)
  let target = article ? articles.find(item => item.id === article.id && item.locale === other)?.path || (other === 'sv' ? '/guider' : '/guides') : path
  if (path === '/guides' || path === '/guider') target = other === 'sv' ? '/guider' : '/guides'
  if (/^\/(report|results|share|dashboard|verify-email)(\/|$)/.test(path)) target = '/'
  return publicHost ? `https://legibly.${other === 'sv' ? 'se' : 'eu'}${target}` : `${target}?lang=${other}`
}
export function SiteHeader(props: Props) {
  const path = usePathname(), sv = props.lang === 'sv'
  const section = path.startsWith('/tools') ? 'tools' : /^\/(guides|guider)/.test(path) ? 'guides' : path === '/pricing' ? 'pricing' : path === '/' || path.startsWith('/report/') ? 'scan' : ''
  return <>
    <a href="#legibly-main" className="legibly-skip-link" onClick={event => { event.preventDefault(); const target = document.getElementById('legibly-main'); target?.focus(); target?.scrollIntoView() }}>{sv ? 'Till innehållet' : 'Skip to content'}</a>
    <header className="lg-site-header"><nav className="lg-container lg-site-nav" aria-label={sv ? 'Huvudmeny' : 'Main navigation'}>
      <Link className="lg-logo" href="/" aria-label={sv ? 'Legibly, startsida' : 'Legibly, home'}><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="8" fill="currentColor"/><path d="M9 7v14h10" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg><span>legibly</span></Link>
      <div className="lg-nav-links">{[['scan', '/', sv ? 'Skanna' : 'Scan'], ['tools', '/tools', sv ? 'Verktyg' : 'Tools'], ['guides', sv ? '/guider' : '/guides', sv ? 'Guider' : 'Guides'], ['pricing', '/pricing', sv ? 'Priser' : 'Pricing']].map(([key, href, title]) => <Link key={key} href={href} aria-current={section === key ? 'page' : undefined}>{title}</Link>)}</div>
      <a className="lg-language" href={languageLink(path, props)} hrefLang={sv ? 'en' : 'sv'} lang={sv ? 'en' : 'sv'}>{sv ? 'English' : 'Svenska'}</a>
    </nav></header>
  </>
}
export function SiteFooter(props: Props) {
  const path = usePathname(), sv = props.lang === 'sv'
  const toolPage = path === '/tools' || path.startsWith('/tools/')
  return <footer className="lg-site-footer"><div className="lg-container lg-footer-inner">{!toolPage && <p>{sv ? 'En automatisk skanning testar ett sidtillstånd. Resultatet hjälper dig att åtgärda och granska, men intygar inte tillgänglighet eller juridisk efterlevnad.' : 'An automated scan tests one page state. Results support fixes and review but do not certify accessibility or legal compliance.'}</p>}<nav aria-label={sv ? 'Sidfot' : 'Footer'}><Link href="/privacy">{sv ? 'Integritet' : 'Privacy'}</Link><a href="mailto:info@legibly.eu">{sv ? 'Kontakt' : 'Contact'}</a><a href={languageLink(path, props)} hrefLang={sv ? 'en' : 'sv'} lang={sv ? 'en' : 'sv'}>{sv ? 'English' : 'Svenska'}</a></nav></div></footer>
}

import { headers } from 'next/headers'
import ToolsDirectory from '@/components/ToolsDirectory'
import { availableTools } from '@/lib/tool-registry'
import { localeForHeaders, siteOrigin, publicDomainsReady } from '@/lib/site'
import '@/components/catalogue-redesign.css'

export async function generateMetadata() {
  const lang = localeForHeaders(await headers())
  return { title: lang === 'sv' ? 'Gratis verktyg för text och tillgänglighet – Legibly' : 'Free readability and accessibility tools – Legibly', alternates: { canonical: `${siteOrigin(lang)}/tools`, languages: Object.fromEntries(publicDomainsReady().map(locale => [locale, `${siteOrigin(locale)}/tools`])) } }
}
export default async function Page() {
  const lang = localeForHeaders(await headers()), sv = lang === 'sv'
  return <main className="lg-catalogue-page" lang={lang}>
    <a className="legibly-skip-link" href="#tool-directory">{sv ? 'Till verktygen' : 'Skip to tools'}</a>
    <section className="lg-catalogue-intro lg-catalogue-container"><h1>{sv ? <>Gratis verktyg för text och <mark className="lg-highlight">tillgänglighet</mark></> : <>Free tools for text and <mark className="lg-highlight">accessibility</mark></>}</h1><p>{sv ? 'Textverktygen körs i din webbläsare. Inget sparas.' : 'Text tools run in your browser. Nothing is saved.'}</p></section>
    <div className="lg-catalogue-main lg-catalogue-container">
      <ToolsDirectory tools={availableTools()} lang={lang} />
    </div>
  </main>
}

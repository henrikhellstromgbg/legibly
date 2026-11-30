import { headers } from 'next/headers'
import ToolsDirectory from '@/components/ToolsDirectory'
import FeaturedContrast from '@/components/FeaturedContrast'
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
    <a className="legibly-skip-link" href="#contrast">{sv ? 'Till kontrastkontrollen' : 'Skip to contrast checker'}</a>
    <section className="lg-catalogue-intro lg-catalogue-container"><h1>{sv ? <>Verktyg för <mark className="lg-highlight">förbättringarna</mark></> : <>Tools for the <mark className="lg-highlight">fixes</mark></>}</h1><p>{sv ? 'Fria kontroller som fungerar på egen hand. Lokal text- och färgbehandling stannar i din webbläsare.' : 'Free checks you can run on their own. Local text and colour processing stays in your browser.'}</p></section>
    <div className="lg-catalogue-main lg-catalogue-container">
      <FeaturedContrast lang={lang} />
      <ToolsDirectory tools={availableTools()} lang={lang} />
    </div>
  </main>
}

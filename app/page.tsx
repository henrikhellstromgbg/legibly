import { headers } from 'next/headers'
import Link from 'next/link'
import ScanFormClient from '@/components/ScanFormClient'
import { LEGAL_COPY, LEGAL_SOURCES, siteLanguage } from '@/lib/site'

export default async function Home() {
  const lang = siteLanguage((await headers()).get('host') || '')
  const sv = lang === 'sv'
  return <main className="legibly-shell" lang={lang}>
    <a className="legibly-skip-link" href="#scan">{sv ? 'Till skanningen' : 'Skip to scan'}</a>
    <header className="legibly-header"><Link className="legibly-brand" href="/">Legibly</Link><nav className="legibly-nav" aria-label={sv ? 'Huvudmeny' : 'Main navigation'}><Link href="/guides">{sv ? 'Guider' : 'Guides'}</Link><Link href="/dashboard">{sv ? 'Mina webbplatser' : 'My websites'}</Link></nav></header>
    <div className="legibly-content legibly-stack">
      <section id="scan" className="legibly-stack" style={{ paddingTop: 'clamp(32px,8vw,88px)' }}>
        <p className="eyebrow">{sv ? 'Tillgänglighet, ett konkret steg i taget' : 'Accessibility, one practical step at a time'}</p>
        <h1>{sv ? 'Hitta tillgänglighetsproblem på din webbplats' : 'Find accessibility issues on your website'}</h1>
        <p className="body-large">{sv ? 'Skanna en sida efter vanliga tillgänglighetsproblem. Se vad som behöver åtgärdas och få vägledning om hur du gör.' : 'Scan a page for common accessibility problems. See what needs attention and get guidance on how to fix it.'}</p>
        <ScanFormClient lang={lang} />
        <p>{sv ? 'Gratis sidkontroll. Ingen e-post krävs. Du får resultaten direkt.' : 'Free page check. No email required. Get useful findings immediately.'}</p>
      </section>
      <section className="legibly-stack"><h2>{sv ? 'Ett underlag att arbeta vidare med' : 'Evidence you can act on'}</h2><p>{sv ? 'Se berörda element, kodexempel och hänvisningar till reglerna. Dela JSON-rapporten med din utvecklare. Kontroller som behöver bedömas vidare skiljs från automatiskt upptäckta fel.' : 'See affected elements, code snippets and rule references. Share the JSON report with your developer. Checks requiring review are separated from automatically detected violations.'}</p><p>{sv ? 'En sidkontroll omfattar den valda vyn och sidans ursprungliga tillstånd. Menyer som inte öppnats, inloggade sidor och andra sidor har inte testats. Inga automatiska fel betyder inte att sidan är fullt tillgänglig.' : 'A page check covers the selected viewport and initial page state. Unopened menus, authenticated areas and other pages are not tested. No automated violations does not mean the page is fully accessible.'}</p></section>
      <section className="legibly-stack"><h2>{sv ? 'Följ arbetet över tid' : 'Follow the work over time'}</h2><p>{sv ? 'För byråer som arbetar med flera kundwebbplatser bygger vi återkommande kontroller, sparade underlag och tydliga förändringar. Prova den lokala förhandsversionen av arbetsytan. Betald bevakning är ännu inte lanserad.' : 'For agencies managing client websites, we are building recurring checks, saved evidence and clear changes. Explore the local workspace preview. Paid monitoring has not launched.'}</p><Link href="/dashboard">{sv ? 'Öppna arbetsytan' : 'Open workspace'}</Link></section>
      <section className="legibly-stack" id="eaa"><h2>{sv ? 'Vad omfattar tillgänglighetslagen?' : 'What does the EAA cover?'}</h2><p>{LEGAL_COPY[lang]}</p><p>{sv ? 'Källor, kontrollerade 29 november 2026: ' : 'Sources, checked 29 November 2026: '}{LEGAL_SOURCES.map((source, i) => <span key={source.url}>{i > 0 ? ' · ' : ''}<a href={source.url} rel="noreferrer">{source.title}</a></span>)}</p></section>
      <footer><p>Legibly · {sv ? 'Automatiska kontroller med tydlig avgränsning.' : 'Automated checks with explicit scope.'}</p><Link href="/tools/contrast">{sv ? 'Kontrollera kontrast' : 'Check contrast'}</Link></footer>
    </div>
  </main>
}

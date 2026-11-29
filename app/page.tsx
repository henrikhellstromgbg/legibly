import { headers } from 'next/headers'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import LanguageSwitch from '@/components/LanguageSwitch'
import { urlToolsAvailable } from '@/lib/tool-registry'
import { localeForHeaders } from '@/lib/site'

const WebsiteTool = dynamic(() => import('@/components/tools/WebsiteTool'))

export async function generateMetadata() {
  const sv = localeForHeaders(await headers()) === 'sv'
  return {
    title: sv ? 'Hitta tillgänglighetsproblem på din webbplats – Legibly' : 'Find accessibility issues on your website – Legibly',
    description: sv ? 'Skanna en sida efter vanliga tillgänglighetsproblem. Se vad som behöver åtgärdas och använd verktygen för att undersöka resultatet.' : 'Scan a page for common accessibility problems. See what needs attention and use the tools to investigate your results.',
  }
}

export default async function Home() {
  const lang = localeForHeaders(await headers()), sv = lang === 'sv'
  return <main className="legibly-shell toolkit-shell" lang={lang}>
    <a className="legibly-skip-link" href="#website-scan">{sv ? 'Till skanningen' : 'Skip to scanner'}</a>
    <header className="legibly-header">
      <Link className="legibly-brand" href="/">Legibly</Link>
      <nav className="legibly-nav" aria-label={sv ? 'Huvudmeny' : 'Main navigation'}>
        <Link href="/tools">{sv ? 'Alla verktyg' : 'All tools'}</Link>
        <Link href={sv ? '/guider' : '/guides'}>{sv ? 'Guider' : 'Guides'}</Link>
        <LanguageSwitch lang={lang} />
      </nav>
    </header>
    <div className="legibly-content tool-page">
      <section className="scanner-intro">
        <h1>{sv ? 'Hitta tillgänglighetsproblem på din webbplats' : 'Find accessibility issues on your website'}</h1>
        <p className="tool-description">{sv ? 'Skanna en sida efter vanliga tillgänglighetsproblem. Se vad som behöver åtgärdas och få vägledning om hur du kan rätta till det.' : 'Scan a page for common accessibility problems. See what needs attention and get guidance on how to fix it.'}</p>
        <p className="tool-muted">{sv ? 'Börja med en gratis sidskanning, utan konto eller e-post. Undersök sedan rubriker, bildalternativ, formulär, länkar och text i samma granskning.' : 'Start with a free page scan, without an account or email. Then investigate headings, image alternatives, forms, links and text in the same audit.'}</p>
      </section>
      <section id="website-scan" tabIndex={-1} aria-label={sv ? 'Skanna och granska en sida' : 'Scan and review a page'}>
        {urlToolsAvailable() ? <WebsiteTool slug="accessibility-scan" lang={lang} /> : <p className="tool-panel">{sv ? 'Webbplatsskanningen förbereds i den här miljön. Text- och färgverktygen kan användas direkt.' : 'Website scanning is being prepared in this environment. Text and colour tools are available now.'} <Link href="/tools">{sv ? 'Öppna verktygen' : 'Open tools'}</Link></p>}
      </section>
      <section className="tool-panel">
        <h2>{sv ? 'Verktyg när du behöver dem' : 'Tools when you need them'}</h2>
        <p>{sv ? 'Webbplatsverktygen arbetar med din granskning. Du kan också använda text- och färgverktygen separat; lokal text och bilder stannar i din webbläsare.' : 'Website tools work with your audit. You can also use text and colour tools separately; local text and images stay in your browser.'}</p>
        <div className="tool-buttons"><Link href="/tools">{sv ? 'Utforska alla verktyg' : 'Explore all tools'}</Link><Link href={sv ? '/guider' : '/guides'}>{sv ? 'Läs praktiska guider' : 'Read practical guides'}</Link></div>
      </section>
      <footer className="tool-muted">{sv ? 'En automatisk skanning testar ett avgränsat sidtillstånd. Resultatet är ett underlag för åtgärder och vidare granskning, inte ett intyg om full tillgänglighet eller juridisk efterlevnad.' : 'An automated scan tests a limited page state. Results support fixes and further review; they do not certify full accessibility or legal compliance.'}</footer>
    </div>
  </main>
}

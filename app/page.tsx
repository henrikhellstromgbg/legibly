import { headers } from 'next/headers'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import LanguageSwitch from '@/components/LanguageSwitch'
import { localInterfaceMessages } from '@/lib/interface-translation'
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
  const copy = localInterfaceMessages(lang).messages
  return <main className="legibly-shell toolkit-shell" lang={lang}>
    <a className="legibly-skip-link" href="#website-scan">{copy['nav.skipScanner']}</a>
    <header className="legibly-header">
      <Link className="legibly-brand" href="/">Legibly</Link>
      <nav className="legibly-nav" aria-label={sv ? 'Huvudmeny' : 'Main navigation'}>
        <Link href="/tools">{copy['nav.tools']}</Link>
        <Link href={sv ? '/guider' : '/guides'}>{copy['nav.guides']}</Link>
        <LanguageSwitch lang={lang} />
      </nav>
    </header>
    <div className="legibly-content tool-page">
      <section className="scanner-intro">
        <h1>{copy['home.title']}</h1>
        <p className="tool-description">{copy['home.description']}</p>
        <p className="tool-muted">{copy['home.introduction']}</p>
      </section>
      <section id="website-scan" tabIndex={-1} aria-label={sv ? 'Skanna och granska en sida' : 'Scan and review a page'}>
        {urlToolsAvailable() ? <WebsiteTool slug="accessibility-scan" lang={lang} /> : <p className="tool-panel">{sv ? 'Webbplatsskanningen förbereds i den här miljön. Text- och färgverktygen kan användas direkt.' : 'Website scanning is being prepared in this environment. Text and colour tools are available now.'} <Link href="/tools">{sv ? 'Öppna verktygen' : 'Open tools'}</Link></p>}
      </section>
      <section className="tool-panel">
        <h2>{copy['home.toolsTitle']}</h2>
        <p>{copy['home.toolsDescription']}</p>
        <div className="tool-buttons"><Link href="/tools">{copy['home.exploreTools']}</Link><Link href={sv ? '/guider' : '/guides'}>{copy['home.readGuides']}</Link></div>
      </section>
      <footer className="tool-muted">{copy['home.scopeNotice']}</footer>
    </div>
  </main>
}

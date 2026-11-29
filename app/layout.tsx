import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { localeForHeaders, indexableHost, publicDomainsReady, siteOrigin } from '@/lib/site'
import './globals.css'
import {TextWorkspaceProvider} from '@/components/tools/TextWorkspace'
import {WebsiteWorkspaceProvider} from '@/components/tools/WebsiteWorkspace'

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get('host') || ''
  const lang = localeForHeaders(await headers())
  const index = indexableHost(host)
  return {
    title: lang === 'sv' ? 'Legibly – verktyg för tydligare text och bättre webbplatser' : 'Legibly – tools for clearer writing and better websites',
    description: lang === 'sv' ? 'Gratis verktyg för tillgänglighet, kontrast och tydlig text. Förbättra din text och hitta färger som fungerar tillsammans.' : 'Free tools for accessibility, contrast and clear writing. Check a page, improve your text or find colours that work together.',
    metadataBase: new URL(siteOrigin(lang)),
    verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined, other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined },
    alternates: { canonical: siteOrigin(lang), languages: Object.fromEntries(publicDomainsReady().map(locale=>[locale,siteOrigin(locale)])) },
    robots: { index: index, follow: index },
  }
}
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = localeForHeaders(await headers())
  return <html lang={lang}><body><TextWorkspaceProvider><WebsiteWorkspaceProvider>{children}</WebsiteWorkspaceProvider></TextWorkspaceProvider></body></html>
}

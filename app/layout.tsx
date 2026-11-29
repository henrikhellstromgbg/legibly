import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { siteLanguage, siteOrigin } from '@/lib/site'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get('host') || ''
  const lang = siteLanguage(host)
  const known = /^(www\.)?legibly\.(se|eu)(:\d+)?$/i.test(host)
  return {
    title: lang === 'sv' ? 'Legibly – hitta tillgänglighetsproblem på din webbplats' : 'Legibly – find accessibility issues on your website',
    description: lang === 'sv' ? 'Skanna en sida, se konkreta tillgänglighetsproblem och få vägledning för nästa åtgärd.' : 'Scan a page for common accessibility problems. See what needs attention and how to fix it.',
    metadataBase: new URL(siteOrigin(lang)),
    alternates: { canonical: siteOrigin(lang), languages: { sv: 'https://legibly.se', en: 'https://legibly.eu' } },
    robots: { index: known && process.env.LEGIBLY_INDEXABLE === 'true', follow: known && process.env.LEGIBLY_INDEXABLE === 'true' },
  }
}
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = siteLanguage((await headers()).get('host') || '')
  return <html lang={lang}><body>{children}</body></html>
}

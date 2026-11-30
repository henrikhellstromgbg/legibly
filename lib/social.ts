import type { Metadata } from 'next'
import { siteOrigin, type Language } from './site.ts'

/** Only public, canonical page paths are eligible; never include user input or report URLs. */
export function socialMetadata(locale: Language, title: string, description: string, path: string): Pick<Metadata, 'openGraph' | 'twitter'> {
  if (!/^(?:\/(?:tools(?:\/[a-z0-9-]+)?|guides(?:\/[a-z0-9-]+)?|guider(?:\/[a-z0-9-]+)?|pricing|privacy)?)$/.test(path)) return { openGraph: null, twitter: null }
  const origin = siteOrigin(locale)
  const image = {
    url: `${origin}/social/legibly-${locale}.png`, width: 1200, height: 630, type: 'image/png',
    alt: locale === 'sv' ? 'Legibly: hitta problem med tillgänglighet på din webbplats. Skanna en sida och se vad som behöver åtgärdas.' : 'Legibly: find accessibility issues on your website. Scan a page and see what needs attention.',
  }
  return {
    openGraph: { type: 'website', siteName: 'Legibly', title, description, url: `${origin}${path === '/' ? '' : path}`, locale: locale === 'sv' ? 'sv_SE' : 'en_GB', images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: image.url, alt: image.alt }] },
  }
}

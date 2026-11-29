/** Server-side configuration only. No campaign is configured or enabled by default. */
export type PublicSponsor = { name: string; text: string; url: string }
export type SponsorPlacement = 'article-footer' | 'tool-footer'

export function publicSponsor(pathname: string, placement: SponsorPlacement, env: Record<string, string | undefined> = process.env): PublicSponsor | null {
  if (env.LEGIBLY_SPONSORSHIP_ENABLED !== 'true') return null
  const article = /^\/(?:guides|guider)\/[a-z0-9-]+$/.test(pathname)
  const tool = /^\/tools\/[a-z0-9-]+$/.test(pathname)
  if (!(placement === 'article-footer' && article || placement === 'tool-footer' && tool)) return null
  const name = env.LEGIBLY_SPONSOR_NAME?.trim(), text = env.LEGIBLY_SPONSOR_TEXT?.trim()
  if (!name || name.length > 80 || !text || text.length > 240) return null
  try {
    const url = new URL(env.LEGIBLY_SPONSOR_URL || '')
    if (url.protocol !== 'https:' || url.username || url.password) return null
    return { name, text, url: url.href }
  } catch { return null }
}

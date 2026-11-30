import { safeFetch, type SafeFetchOptions, type SafeFetchResult } from './network.ts'

export type DiscoveredPage = { url: string; source: 'start' | 'sitemap' | 'link' }
export type Discovery = {
  pages: DiscoveredPage[]
  failures: { url: string; error: string }[]
  truncated: boolean
  notTested: string[]
}
type Fetcher = (url: string, options?: SafeFetchOptions) => Promise<SafeFetchResult>
type RobotsRule = { allow: boolean; path: string }
const unsafeSegments = /\/(?:logout|log-out|signout|sign-out|unsubscribe|delete|remove|destroy|checkout|cart|basket|submit|purchase)(?:\/|$)/i
const unsafeParameters = /^(?:action|do|delete|remove|logout|token|nonce|password|session|auth|submit|add-to-cart)$/i
const nonPage = /\.(?:pdf|zip|png|jpe?g|gif|webp|svg|avif|mp4|mp3|css|js|json|xml|woff2?|ttf|ico)$/i

/** Stable page identity, with no fragments, tracking parameters or obvious state-changing links. */
export function canonicalPageUrl(value: string, base?: string): string {
  const url = new URL(value, base)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
    (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80'))) throw new Error('Only public HTTP(S) pages on standard ports are supported.')
  let path: string
  try { path = decodeURIComponent(url.pathname) } catch { throw new Error('Invalid URL encoding.') }
  if (unsafeSegments.test(path) || nonPage.test(path)) throw new Error('This link is outside read-only page discovery.')
  for (const key of [...url.searchParams.keys()]) {
    if (unsafeParameters.test(key)) throw new Error('Action and credential links are not crawled.')
    if (/^(utm_.+|fbclid|gclid|msclkid|mc_cid|mc_eid)$/i.test(key)) url.searchParams.delete(key)
  }
  url.hash = ''
  url.searchParams.sort()
  return url.href
}

function decodeEntities(value: string): string {
  return value.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, entity => {
    const named: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>' }
    if (named[entity.toLowerCase()]) return named[entity.toLowerCase()]
    const code = entity[2]?.toLowerCase() === 'x' ? parseInt(entity.slice(3, -1), 16) : parseInt(entity.slice(2, -1), 10)
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })
}

function robotsPolicy(body: string): { rules: RobotsRule[]; sitemaps: string[] } {
  const groups: { agents: string[]; rules: RobotsRule[] }[] = []
  const sitemaps: string[] = []
  let current: { agents: string[]; rules: RobotsRule[] } | undefined
  for (const line of body.split(/\r?\n/)) {
    const match = line.replace(/#.*$/, '').match(/^\s*([^:]+):\s*(.*?)\s*$/)
    if (!match) continue
    const field = match[1].toLowerCase(), value = match[2]
    if (field === 'sitemap') { sitemaps.push(value); continue }
    if (field === 'user-agent') {
      if (!current || current.rules.length) { current = { agents: [], rules: [] }; groups.push(current) }
      if (value) current.agents.push(value.toLowerCase())
    } else if (current && ['allow', 'disallow'].includes(field) && value) {
      current.rules.push({ allow: field === 'allow', path: value })
    }
  }
  const specific = groups.filter(group => group.agents.some(agent => agent !== '*' && 'legibly'.includes(agent)))
  return { rules: (specific.length ? specific : groups.filter(group => group.agents.includes('*'))).flatMap(group => group.rules), sitemaps }
}

function allowedByRobots(value: string, rules: RobotsRule[]): boolean {
  const url = new URL(value)
  const target = url.pathname + url.search
  let selected: RobotsRule | undefined
  for (const rule of rules) {
    const pattern = rule.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')
    if (!new RegExp(`^${pattern}`).test(target)) continue
    if (!selected || rule.path.length > selected.path.length || (rule.path.length === selected.path.length && rule.allow)) selected = rule
  }
  return selected?.allow ?? true
}

/** Discovery only. No Chromium scan, scripts, forms, clicks, authentication or cross-origin fetches. */
export async function discoverPages(startUrl: string, options: { maxPages?: number; maxDepth?: number; fetcher?: Fetcher } = {}): Promise<Discovery> {
  const maxPages = options.maxPages ?? 25, maxDepth = options.maxDepth ?? 2
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100) throw new Error('Choose between 1 and 100 pages.')
  if (!Number.isInteger(maxDepth) || maxDepth < 0 || maxDepth > 2) throw new Error('Discovery depth must be between 0 and 2.')
  const start = canonicalPageUrl(startUrl), origin = new URL(start).origin
  const fetcher = options.fetcher ?? safeFetch
  const result: Discovery = {
    pages: [], failures: [], truncated: false,
    notTested: ['Discovery does not scan accessibility. Only explicitly selected pages will be scanned.', 'Authenticated pages, arbitrary interaction states, forms and off-site links are not tested.'],
  }
  const deadline = Date.now() + 20000
  let fetchCount = 0, bytes = 0
  const fetchLimit = maxPages + 4
  const fetchPage = async (value: string) => {
    if (new URL(value).origin !== origin) throw new Error('Cross-origin discovery is blocked.')
    if (fetchCount >= fetchLimit || Date.now() >= deadline || bytes >= 5 * 1024 * 1024) {
      result.truncated = true
      throw new Error('Discovery reached its request, time or byte budget.')
    }
    fetchCount++
    const response = await fetcher(value, {
      method: 'GET', maxBytes: 256 * 1024, maxRedirects: 3,
      timeoutMs: Math.min(5000, deadline - Date.now()), allowedOrigin: origin,
    })
    if (new URL(response.url).origin !== origin) throw new Error('Cross-origin redirect is outside this discovery scope.')
    bytes += Buffer.byteLength(response.body, 'utf8')
    return response
  }
  const fail = (url: string, error: unknown) => result.failures.push({ url, error: error instanceof Error ? error.message : 'Page could not be discovered.' })
  const robotsUrl = `${origin}/robots.txt`
  let policy: ReturnType<typeof robotsPolicy>
  try {
    const response = await fetchPage(robotsUrl)
    if (response.status >= 200 && response.status < 300) policy = robotsPolicy(response.body)
    else if (response.status === 404 || response.status === 410) policy = { rules: [], sitemaps: [] }
    else throw new Error(`robots.txt returned ${response.status}; discovery stopped.`)
  } catch (error) {
    fail(robotsUrl, error)
    result.notTested.push('Discovery stopped because robots.txt could not be checked safely.')
    return result
  }
  const candidates = new Map<string, { source: DiscoveredPage['source']; depth: number }>()
  const add = (value: string, source: DiscoveredPage['source'], depth: number, base = start) => {
    let url: string
    try { url = canonicalPageUrl(value, base) } catch { return }
    if (new URL(url).origin !== origin || !allowedByRobots(url, policy.rules) || candidates.has(url)) return
    if (candidates.size >= maxPages) { result.truncated = true; return }
    candidates.set(url, { source, depth })
    result.pages.push({ url, source })
  }
  add(start, 'start', 0)
  if (!candidates.has(start)) {
    fail(start, new Error('The start page is disallowed by robots.txt.'))
    return result
  }

  const sitemapQueue = [...policy.sitemaps, `${origin}/sitemap.xml`].map(url => ({ url, depth: 0 }))
  const seenSitemaps = new Set<string>()
  while (sitemapQueue.length && seenSitemaps.size < 3) {
    const next = sitemapQueue.shift()!
    let sitemap: URL
    try { sitemap = new URL(next.url, origin) } catch { continue }
    if (sitemap.origin !== origin || !['http:', 'https:'].includes(sitemap.protocol) || sitemap.username || sitemap.password || seenSitemaps.has(sitemap.href)) continue
    seenSitemaps.add(sitemap.href)
    try {
      const response = await fetchPage(sitemap.href)
      if (response.status === 404 || response.status === 410) continue
      if (response.status < 200 || response.status >= 300) throw new Error(`Sitemap returned ${response.status}.`)
      if (/<!DOCTYPE|<!ENTITY/i.test(response.body)) throw new Error('Sitemaps with document types or entities are not processed.')
      const index = /<sitemapindex(?:\s|>)/i.test(response.body)
      const locations = [...response.body.matchAll(/<loc(?:\s[^>]*)?>([\s\S]*?)<\/loc>/gi)]
      for (const match of locations) {
        const location = decodeEntities(match[1].replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, '$1').trim())
        if (index && next.depth < 1) sitemapQueue.push({ url: location, depth: next.depth + 1 })
        else if (!index) add(location, 'sitemap', 1, response.url)
      }
    } catch (error) { fail(sitemap.href, error) }
  }
  if (sitemapQueue.length) result.truncated = true

  const visited = new Set<string>()
  for (const [url, candidate] of candidates) {
    if (visited.has(url) || candidate.depth > maxDepth) continue
    visited.add(url)
    try {
      const response = await fetchPage(url)
      if (response.status < 200 || response.status >= 300) throw new Error(`Page returned ${response.status}.`)
      const type = response.headers['content-type'] || ''
      if (type && !/text\/html|application\/xhtml\+xml/i.test(type)) throw new Error('This resource is not an HTML page.')
      if (candidate.depth >= maxDepth) continue
      for (const match of response.body.matchAll(/<a\b[^>]*?\s+href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
        add(decodeEntities(match[1] ?? match[2] ?? match[3]), 'link', candidate.depth + 1, response.url)
      }
    } catch (error) { fail(url, error) }
  }
  if (result.truncated) result.notTested.push('Discovery was capped; additional pages may exist outside this selection.')
  return result
}

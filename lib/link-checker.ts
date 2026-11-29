import { safeFetch, type SafeFetchOptions, type SafeFetchResult, NetworkPolicyError } from './network.ts'
import { canonicalPageUrl } from './crawl.ts'
import type { ScanReport } from './scan-types.ts'

export type LinkCheck = { url: string; finalUrl: string | null; httpStatus: number | null; status: 'reachable' | 'http-failure' | 'restricted' | 'unavailable' | 'skipped'; reason: string }
export type LinkCheckBatch = { checkedAt: string; results: LinkCheck[]; limits: { links: number; concurrency: number; redirects: number; timeoutMs: number }; methodology: string[] }
export type LinkFetcher = (url: string, options?: SafeFetchOptions) => Promise<SafeFetchResult>
export const LINK_CHECK_LIMIT = 20

/** Keep original query values; canonicalPageUrl is only used to reject action/file/credential URLs. */
export function checkableLink(value: string): string {
  if (value.length > 2048) throw new Error('The URL is too long.')
  canonicalPageUrl(value)
  const url = new URL(value)
  url.hash = ''
  return url.href
}
export function selectCapturedLinks(report: ScanReport, selection: string[]): string[] {
  if (!selection.length || selection.length > LINK_CHECK_LIMIT) throw new Error(`Choose between 1 and ${LINK_CHECK_LIMIT} captured links.`)
  const captured = new Set(report.pages.flatMap(page => page.inspection?.links.flatMap(link => { try { return [checkableLink(link.href)] } catch { return [] } }) || []))
  return [...new Set(selection.map(value => { const normalized = checkableLink(value); if (!captured.has(normalized)) throw new Error('The selection contains a link outside the captured report.'); return normalized }))]
}

export function classifyLink(url: string, response: SafeFetchResult): LinkCheck {
  const status = response.status
  if (status >= 200 && status < 300) return { url, finalUrl: response.url, httpStatus: status, status: 'reachable', reason: 'The server accepted this bounded read-only request. Page content and every link state were not verified.' }
  if ([401, 403, 407, 429, 451].includes(status)) return { url, finalUrl: response.url, httpStatus: status, status: 'restricted', reason: 'Authentication, access restrictions, bot protection, rate limiting or legal restrictions may apply. This is not proof of a broken link.' }
  if (status >= 400) return { url, finalUrl: response.url, httpStatus: status, status: 'http-failure', reason: `The destination returned HTTP ${status} to this request. Verify the result in a normal browser; bot-dependent responses can differ.` }
  return { url, finalUrl: response.url, httpStatus: status, status: 'unavailable', reason: 'The response did not establish a reachable destination within the redirect policy.' }
}
export async function checkLinks(input: string[], options: { fetcher?: LinkFetcher; deadlineMs?: number } = {}): Promise<LinkCheckBatch> {
  if (!Array.isArray(input) || !input.length || input.length > LINK_CHECK_LIMIT || input.some(value => typeof value !== 'string')) throw new Error(`Choose between 1 and ${LINK_CHECK_LIMIT} captured links.`)
  const unique = [...new Set(input)]
  const results = new Array<LinkCheck>(unique.length)
  const deadlineMs = Math.min(Math.max(options.deadlineMs ?? 25000, 1), 25000)
  const deadline = Date.now() + deadlineMs
  const fetcher = options.fetcher ?? safeFetch
  const validateTarget = (url: URL) => {
    try { checkableLink(url.href) } catch { throw new NetworkPolicyError('The target or redirect is outside the read-only page-link policy.') }
  }
  let next = 0
  async function work() {
    while (next < unique.length) {
      const index = next++, raw = unique[index]
      let url: string
      try { url = checkableLink(raw) } catch {
        results[index] = { url: raw.slice(0, 2048), finalUrl: null, httpStatus: null, status: 'skipped', reason: 'Non-page, action, credential, unsupported or invalid link. It was not requested.' }; continue
      }
      const remaining = deadline - Date.now()
      if (remaining <= 0) { results[index] = { url, finalUrl: null, httpStatus: null, status: 'unavailable', reason: 'The batch time budget was exhausted before this link could be requested.' }; continue }
      try {
        // A HEAD failure can reflect server support, not a broken page. Only then
        // try a bounded GET; it carries no cookies, auth or submitted form data.
        let response = await fetcher(url, { method: 'HEAD', validateTarget, maxBytes: 65536, timeoutMs: Math.min(5000, remaining), maxRedirects: 3 })
        if ([405, 501].includes(response.status)) {
          if (Date.now() >= deadline) throw new Error('Batch time budget exhausted.')
          response = await fetcher(url, { method: 'GET', validateTarget, maxBytes: 65536, timeoutMs: Math.min(5000, deadline - Date.now()), maxRedirects: 3 })
        }
        results[index] = classifyLink(url, response)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'The destination could not be checked.'
        results[index] = { url, finalUrl: null, httpStatus: null, status: 'unavailable', reason: error instanceof NetworkPolicyError ? `Network policy or resource bound: ${message}` : /timeout|timed out|budget/i.test(message) ? 'A timeout or resource budget prevented a conclusion. This is not proof of a broken link.' : 'A network/TLS error prevented a conclusion. This is not proof of a broken link.' }
      }
    }
  }
  await Promise.all([work(), work()])
  return { checkedAt: new Date().toISOString(), results, limits: { links: LINK_CHECK_LIMIT, concurrency: 2, redirects: 3, timeoutMs: deadlineMs }, methodology: ['Only explicitly selected captured HTTP(S) page links are checked.', 'HEAD first; bounded GET only if HEAD is not supported (405/501). No cookies or authentication.', 'Every network hop uses the shared public-only DNS-pinned fetch boundary.', 'Fragments, downloadable assets, obvious logout/action/credential links and unsupported schemes are not tested.', 'Results describe the response to this request, not a universal verdict about a destination.'] }
}

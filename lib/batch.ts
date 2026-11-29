import axe from 'axe-core'
import { scanAccessibility } from './scanner.ts'
import { createReport } from './report.ts'
import { canonicalPageUrl } from './crawl.ts'
import { RULE_TAGS, VIEWPORTS, type PageScan, type ScanOptions, type ScanReport, type ViewportName } from './scan-types.ts'

type Scanner = (url: string, options?: ScanOptions) => Promise<PageScan>

function failedPage(url: string, viewport: ViewportName, error: unknown, durationMs: number): PageScan {
  const message = error instanceof Error ? error.message.slice(0, 300) : 'This page could not be scanned.'
  const timeout = error instanceof Error && (/timeout/i.test(error.name) || /timed?\s*out|timeout/i.test(message))
  const blocked = error instanceof Error && (error.name === 'NetworkPolicyError' || /blocked|private|public.*only/i.test(message))
  return {
    schemaVersion: 1, url, finalUrl: null, scannedAt: new Date().toISOString(),
    status: timeout ? 'timeout' : blocked ? 'blocked' : 'failed', error: message,
    viewport: VIEWPORTS[viewport], state: 'initial page state',
    engine: { name: 'axe-core', version: axe.version, tags: RULE_TAGS.filter(tag => axe.getRules().some(rule => rule.tags.includes(tag))) },
    violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0,
    notTested: ['This page and viewport did not complete. Its findings cannot be treated as resolved.'],
    durationMs, metrics: { requests: 0, bytes: 0 },
  }
}

/** Only explicitly selected URLs run. Each page × viewport is one execution unit, even on failure. */
export async function runSelectedPages(urls: string[], viewports: ViewportName[], options: { scan?: Scanner; maxPages?: number } = {}): Promise<ScanReport> {
  const maxPages = options.maxPages ?? 25
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100) throw new Error('Choose a page limit between 1 and 100.')
  if (!Array.isArray(urls) || urls.length < 1 || urls.length > 100) throw new Error('Select between 1 and 100 pages.')
  if (!Array.isArray(viewports) || viewports.length < 1 || viewports.length > 2 || viewports.some(value => !['desktop', 'mobile'].includes(value))) throw new Error('Choose desktop, mobile, or both viewports.')
  const selected = [...new Set(urls.map(value => canonicalPageUrl(value)))]
  if (selected.length > maxPages) throw new Error(`This scan allows at most ${maxPages} selected pages.`)
  const origin = new URL(selected[0]).origin
  if (selected.some(value => new URL(value).origin !== origin)) throw new Error('Selected pages must have the same origin.')
  const selectedViewports = [...new Set(viewports)]
  const scan = options.scan ?? scanAccessibility
  const pages: PageScan[] = []
  // Sequential dispatch bounds memory and preserves predictable per-account cost. Workers can scale later.
  for (const url of selected) {
    for (const viewport of selectedViewports) {
      const started = Date.now()
      try {
        const page = await scan(url, { viewport, allowedOrigin: origin, includeInspection: false })
        if (page.finalUrl && new URL(page.finalUrl).origin !== origin) {
          pages.push(failedPage(url, viewport, new Error('Cross-origin redirect is outside the selected site scope.'), Date.now() - started))
        } else {
          pages.push(page)
        }
      } catch (error) {
        pages.push(failedPage(url, viewport, error, Date.now() - started))
      }
    }
  }
  return createReport(pages, selected, selectedViewports)
}

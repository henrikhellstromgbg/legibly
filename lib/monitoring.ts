import type { Finding, PageScan, ScanReport } from './scan-types.ts'

export type FindingChange = {
  key: string
  url: string
  viewport: string
  state: string
  ruleId: string
  title: string
  status: 'baseline' | 'new' | 'recurring' | 'reappeared' | 'no-longer-detected'
  affectedElements: number
  previousAffectedElements?: number
  affectedElementDelta?: number
}
export type Comparison = {
  changes: FindingChange[]
  unavailable: { url: string; viewport: string; state: string; reason: string }[]
  baselineChanged: boolean
  meaningful: boolean
}

const pageKey = (page: PageScan) => JSON.stringify([page.url, page.viewport.name, page.state])
const configuration = (page: PageScan) => JSON.stringify([
  page.engine.name, page.engine.version, [...page.engine.tags].sort(),
  page.viewport.width, page.viewport.height, page.state, page.finalUrl,
])
const findingKey = (page: PageScan, finding: Finding) => JSON.stringify([pageKey(page), finding.id])
const completeBaseline = (page: PageScan) => page.status === 'completed' && page.coverage !== 'partial'

// Compare observed rule/page tasks, not unobserved nodes omitted from a sampled evidence bundle.
// "No longer detected" is deliberately narrower than "fixed" or "compliant".
export function compareReports(previous: ScanReport | null, current: ScanReport, history: ScanReport[] = []): Comparison {
  const result: Comparison = { changes: [], unavailable: [], baselineChanged: false, meaningful: false }
  const before = new Map(previous?.pages.map(page => [pageKey(page), page]) ?? [])
  const currentKeys = new Set(current.pages.map(pageKey))
  const seenBefore = new Set(history.flatMap(report => report.pages
    .filter(page => page.status === 'completed')
    .flatMap(page => page.violations.map(finding => findingKey(page, finding)))))
  for (const page of current.pages) {
    const immediate = before.get(pageKey(page))
    const old = immediate && completeBaseline(immediate) ? immediate : history.flatMap(report => report.pages)
      .find(candidate => pageKey(candidate) === pageKey(page) && completeBaseline(candidate)) ?? immediate
    if (page.status !== 'completed') {
      result.unavailable.push({ url: page.url, viewport: page.viewport.name, state: page.state, reason: page.error || page.status })
      continue
    }
    const partial = page.coverage === 'partial'
    if (partial) result.unavailable.push({ url: page.url, viewport: page.viewport.name, state: page.state, reason: 'Some page resources were not tested. Missing findings and lower counts are not treated as improvements.' })
    const compatible = !!old && completeBaseline(old) && configuration(old) === configuration(page)
    if (old && !compatible) {
      result.baselineChanged = true
      result.unavailable.push({ url: page.url, viewport: page.viewport.name, state: page.state, reason: !completeBaseline(old) ? 'Previous scan did not have complete resource coverage; new baseline.' : 'Engine, configuration or final URL changed; new baseline.' })
    }
    const oldFindings = new Map(compatible ? old.violations.map(finding => [finding.id, finding]) : [])
    const newIds = new Set(page.violations.map(finding => finding.id))
    for (const finding of page.violations) {
      const key = findingKey(page, finding)
      result.changes.push({ key, url: page.url, viewport: page.viewport.name, state: page.state,
        ruleId: finding.id, title: finding.title, affectedElements: finding.count,
        ...(compatible ? { previousAffectedElements: oldFindings.get(finding.id)?.count ?? 0,
          ...(!partial || finding.count >= (oldFindings.get(finding.id)?.count ?? 0)
            ? { affectedElementDelta: finding.count - (oldFindings.get(finding.id)?.count ?? 0) } : {}) } : {}),
        status: !compatible ? 'baseline' : oldFindings.has(finding.id) ? 'recurring' : seenBefore.has(key) ? 'reappeared' : 'new' })
    }
    if (compatible && !partial) for (const finding of old.violations) {
      if (page.incomplete.some(review => review.id === finding.id)) {
        result.unavailable.push({ url: page.url, viewport: page.viewport.name, state: page.state, reason: `${finding.id} requires further review; its previous failure is not treated as resolved.` })
        continue
      }
      if (!newIds.has(finding.id)) result.changes.push({ key: findingKey(page, finding), url: page.url,
        viewport: page.viewport.name, state: page.state, ruleId: finding.id, title: finding.title,
        affectedElements: 0, previousAffectedElements: finding.count, affectedElementDelta: -finding.count, status: 'no-longer-detected' })
    }
  }
  for (const page of previous?.pages ?? []) if (!currentKeys.has(pageKey(page))) {
    result.unavailable.push({ url: page.url, viewport: page.viewport.name, state: page.state, reason: 'Page or state was not tested in the current report.' })
  }
  // Each scope establishes its own baseline. An engine change on one page must not
  // suppress a genuine change observed in another compatible page/viewport/state.
  result.meaningful = Boolean(previous) && result.changes.some(change =>
    change.status === 'new' || change.status === 'reappeared' || change.status === 'no-longer-detected' ||
    change.status === 'recurring' && change.affectedElementDelta !== undefined && change.affectedElementDelta !== 0)
  return result
}

import assert from 'node:assert/strict'
import test from 'node:test'
import { compareReports } from './monitoring.ts'
import { VIEWPORTS, type Finding, type PageScan, type ScanReport } from './scan-types.ts'

const finding: Finding = { id: 'label', title: 'Label controls', description: 'A name is missing.', impact: 'serious', helpUrl: 'https://dequeuniversity.com/rules/axe/4.11/label', tags: ['wcag2a'], count: 1, nodes: [{ html: '<input>', target: ['input'], failureSummary: 'Missing label.' }], guidance: { en: 'Add a label.', sv: 'Lägg till etikett.' } }
function page(overrides: Partial<PageScan> = {}): PageScan {
  return { schemaVersion: 1, url: 'https://example.com/', finalUrl: 'https://example.com/', scannedAt: new Date().toISOString(), status: 'completed', viewport: VIEWPORTS.desktop, state: 'initial', engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] }, violations: [finding], incomplete: [], passes: [], failedRuleCount: 1, affectedElementCount: 1, notTested: ['Interaction states'], durationMs: 10, metrics: { requests: 1, bytes: 100 }, ...overrides }
}
function report(...pages: PageScan[]): ScanReport {
  return { schemaVersion: 1, createdAt: new Date().toISOString(), scope: { selectedUrls: pages.map(p => p.url), viewports: ['desktop'], states: ['initial'], notTested: [] }, pages, groups: [], summary: { completed: pages.filter(p => p.status === 'completed').length, failed: pages.filter(p => p.status !== 'completed').length, failedRules: pages.reduce((sum, p) => sum + p.violations.length, 0), affectedElements: 1, reviewChecks: 0, passedChecks: 0 } }
}

test('compatible successful rescans distinguish new, recurring and no-longer-detected', () => {
  const first = report(page())
  assert.equal(compareReports(null, first).changes[0].status, 'baseline')
  assert.equal(compareReports(null, first).meaningful, false)
  assert.equal(compareReports(first, report(page())).changes[0].status, 'recurring')
  const corrected = report(page({ violations: [], failedRuleCount: 0, affectedElementCount: 0 }))
  const diff = compareReports(first, corrected)
  assert.equal(diff.changes[0].status, 'no-longer-detected')
  assert.equal(diff.meaningful, true)
})

test('failures and omitted pages never count as fixes', () => {
  const first = report(page())
  for (const next of [report(page({ status: 'timeout', error: 'Timeout', violations: [] })), report()]) {
    const diff = compareReports(first, next)
    assert.deepEqual(diff.changes, [])
    assert.equal(diff.unavailable.length, 1)
    assert.equal(diff.meaningful, false)
  }
})

test('partial resource coverage never resolves missing findings or advertises lower counts', () => {
  const previous = report(page({ violations: [{ ...finding, count: 10 }] }))
  for (const violations of [[], [{ ...finding, count: 1 }]]) {
    const current = report(page({ coverage: 'partial', violations, notTested: ['A script failed to load.'] }))
    const diff = compareReports(previous, current)
    assert.ok(!diff.changes.some(change => change.status === 'no-longer-detected'))
    assert.ok(diff.changes.every(change => change.affectedElementDelta === undefined))
    assert.match(diff.unavailable[0].reason, /resources/)
    assert.equal(diff.meaningful, false)
  }
})

test('observed regressions remain visible when other page resources are incomplete', () => {
  const previous = report(page({ violations: [{ ...finding, count: 1 }] }))
  const current = report(page({ coverage: 'partial', violations: [{ ...finding, count: 3 }, { ...finding, id: 'image-alt' }] }))
  const diff = compareReports(previous, current)
  assert.equal(diff.changes.find(change => change.ruleId === finding.id)?.affectedElementDelta, 2)
  assert.equal(diff.changes.find(change => change.ruleId === 'image-alt')?.status, 'new')
  assert.equal(diff.unavailable.length, 1)
  assert.equal(diff.meaningful, true)
})

test('partial pages are not a clean baseline and recovery compares the last complete scope', () => {
  const original = report(page())
  const partial = report(page({ coverage: 'partial', violations: [] }))
  const recovered = report(page({ coverage: 'complete' }))
  const withoutHistory = compareReports(partial, recovered)
  assert.equal(withoutHistory.changes[0].status, 'baseline')
  assert.equal(withoutHistory.meaningful, false)
  const withHistory = compareReports(partial, recovered, [original])
  assert.equal(withHistory.changes[0].status, 'recurring')
  assert.equal(withHistory.meaningful, false)
})

test('new engine/configuration/final destination establishes baseline, not a regression', () => {
  const first = report(page())
  for (const next of [page({ engine: { name: 'axe-core', version: '4.12.0', tags: ['wcag2a'] } }), page({ viewport: { ...VIEWPORTS.desktop, width: 1440 } }), page({ finalUrl: 'https://example.com/new' })]) {
    const diff = compareReports(first, report(next))
    assert.equal(diff.baselineChanged, true)
    assert.equal(diff.meaningful, false)
    assert.ok(diff.changes.every(change => change.status === 'baseline'))
    assert.ok(!diff.changes.some(change => change.status === 'new' || change.status === 'no-longer-detected'))
  }
})

test('reappeared issues use older evidence and do not confuse a load failure with a fix', () => {
  const original = report(page()), corrected = report(page({ violations: [], failedRuleCount: 0, affectedElementCount: 0 }))
  assert.equal(compareReports(corrected, original, [original]).changes[0].status, 'reappeared')
  const failed = report(page({ status: 'failed', violations: [], error: 'Blocked' }))
  const diff = compareReports(failed, original, [original])
  assert.equal(diff.changes[0].status, 'recurring')
  assert.equal(diff.meaningful, false)
})

test('an inconclusive rule does not resolve its previous deterministic failure', () => {
  const diff = compareReports(report(page()), report(page({ violations: [], incomplete: [finding] })))
  assert.deepEqual(diff.changes, [])
  assert.match(diff.unavailable[0].reason, /further review/)
})

test('mobile and hidden state findings remain distinct scopes', () => {
  const first = report(page())
  const current = report(page({ viewport: VIEWPORTS.mobile }), page({ state: 'opened-menu' }))
  const diff = compareReports(first, current)
  assert.equal(diff.changes.length, 2)
  assert.ok(diff.changes.every(change => change.status === 'baseline'))
  assert.equal(diff.unavailable.length, 1)
})

test('a mixed report preserves real regressions in compatible scopes alongside changed baselines', () => {
  const previous = report(
    page({ violations: [], failedRuleCount: 0, affectedElementCount: 0 }),
    page({ viewport: VIEWPORTS.mobile }),
  )
  const current = report(
    page(),
    page({ viewport: VIEWPORTS.mobile, engine: { name: 'axe-core', version: '4.12.0', tags: ['wcag2a'] } }),
  )
  const diff = compareReports(previous, current)
  assert.equal(diff.baselineChanged, true)
  assert.equal(diff.changes.find(change => change.viewport === 'desktop')?.status, 'new')
  assert.equal(diff.changes.find(change => change.viewport === 'mobile')?.status, 'baseline')
  assert.equal(diff.meaningful, true)
})

test('a first successful scope never implies a new regression even when other pages have history', () => {
  const previous = report(page())
  const current = report(page(), page({ url: 'https://example.com/contact', finalUrl: 'https://example.com/contact' }))
  const diff = compareReports(previous, current)
  assert.deepEqual(diff.changes.map(change => change.status), ['recurring', 'baseline'])
  assert.equal(diff.meaningful, false)
})

test('compatible recurring rules report meaningful increases and decreases in affected counts', () => {
  const previous = report(page({ violations: [{ ...finding, count: 10 }] }))
  for (const [nextCount, expectedDelta] of [[100, 90], [1, -9]]) {
    const diff = compareReports(previous, report(page({ violations: [{ ...finding, count: nextCount }] })))
    assert.equal(diff.changes[0].status, 'recurring')
    assert.equal(diff.changes[0].previousAffectedElements, 10)
    assert.equal(diff.changes[0].affectedElements, nextCount)
    assert.equal(diff.changes[0].affectedElementDelta, expectedDelta)
    assert.equal(diff.meaningful, true)
  }
  assert.equal(compareReports(previous, previous).meaningful, false)
})

test('affected count changes under a new engine remain a baseline, never a regression alert', () => {
  const previous = report(page())
  const current = report(page({ engine: { name: 'axe-core', version: '4.12.0', tags: ['wcag2a'] }, violations: [{ ...finding, count: 100 }] }))
  const diff = compareReports(previous, current)
  assert.equal(diff.changes[0].status, 'baseline')
  assert.equal(diff.changes[0].affectedElements, 100)
  assert.equal(diff.changes[0].previousAffectedElements, undefined)
  assert.equal(diff.changes[0].affectedElementDelta, undefined)
  assert.equal(diff.meaningful, false)
})

test('new and no-longer-detected findings carry explicit count deltas within comparable scope', () => {
  const empty = report(page({ violations: [], failedRuleCount: 0, affectedElementCount: 0 }))
  const observed = report(page())
  const added = compareReports(empty, observed).changes[0]
  assert.equal(added.previousAffectedElements, 0)
  assert.equal(added.affectedElementDelta, 1)
  const removed = compareReports(observed, empty).changes[0]
  assert.equal(removed.affectedElements, 0)
  assert.equal(removed.previousAffectedElements, 1)
  assert.equal(removed.affectedElementDelta, -1)
})

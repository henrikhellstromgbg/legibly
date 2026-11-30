import assert from 'node:assert/strict'
import test from 'node:test'
import { publishedArticles, articlePath } from './articles.ts'
import { REPORT_AREAS, reportArea, reportAreaCounts, reportGuidePath, reportSeverityCounts, reportToolPath } from './report-presentation.ts'
import type { FindingGroup } from './scan-types.ts'

const group = (ruleId: string, impact: FindingGroup['impact'], elements = 4): FindingGroup => ({ key: `rule:${ruleId}`, ruleId, title: ruleId, impact, guidance: { sv: 'Rätta underlaget', en: 'Fix captured evidence' }, helpUrl: 'https://example.test/rule', tags: [], affectedElements: elements, occurrences: [] })

test('area filters account for every grouped rule exactly once, including unknown and ARIA rules', () => {
  const groups = [group('label', 'critical'), group('image-alt', 'serious'), group('color-contrast', 'serious'), group('link-name', 'moderate'), group('empty-heading', 'minor'), group('aria-valid-attr-value', 'critical'), group('new-engine-rule', null)]
  const counts = reportAreaCounts(groups)
  assert.equal(counts.all, 7)
  assert.equal(REPORT_AREAS.reduce((sum, area) => sum + counts[area], 0), counts.all)
  assert.equal(counts.other, 2)
  assert.equal(reportArea('button-name'), 'forms')
  assert.equal(reportArea('svg-img-alt'), 'images')
  assert.equal(reportArea('html-has-lang'), 'text')
})

test('severity tiles count rule groups independently of affected-element counts', () => {
  const counts = reportSeverityCounts([group('label', 'critical', 20), group('image-alt', 'serious', 50), group('aria-valid-attr-value', 'minor'), group('unknown', null)])
  assert.deepEqual(counts, { critical: 1, serious: 1, moderate: 0, minor: 1, unknown: 1 })
})

test('fix links resolve to actual published localised guides, and relevant tools retain their existing URLs', () => {
  for (const locale of ['sv', 'en'] as const) {
    const paths = new Set(publishedArticles(locale).map(articlePath))
    for (const rule of ['color-contrast', 'label', 'image-alt', 'aria-valid-attr-value', 'new-rule']) assert.ok(paths.has(reportGuidePath(rule, locale)))
  }
  assert.equal(reportToolPath('color-contrast'), '/tools/contrast')
  assert.equal(reportToolPath('label'), '/tools/form-labels')
  assert.equal(reportToolPath('aria-valid-attr-value'), null)
})

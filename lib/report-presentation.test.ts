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

test('known scope and failure messages are localised without rewriting technical evidence', async () => {
  const { reportScopeText } = await import('./report-presentation.ts')
  const message = 'The page could not be tested. It was unavailable, blocked or exceeded the bounded scan limits.'
  assert.equal(reportScopeText(message, 'sv'), 'Sidan var otillgänglig, blockerad eller överskred skanningens gränser.')
  assert.equal(reportScopeText(message, 'en'), message)
  assert.equal(reportScopeText('net::ERR_CONNECTION_REFUSED', 'sv'), 'net::ERR_CONNECTION_REFUSED')
  assert.equal(reportScopeText('Other URLs, authenticated content and personalised content', 'sv'), 'Andra adresser, inloggat och personanpassat innehåll')
})


test('safe scanner failure reasons retain their distinction in Swedish', async () => {
  const { reportScopeText } = await import('./report-presentation.ts')
  const messages = [
    ['The page returned HTTP 403.', 'Sidan svarade med HTTP 403.'],
    ['The page returned HTTP 503.', 'Sidan svarade med HTTP 503.'],
    ['The page exceeded the scan time limit.', 'Sidan överskred skanningens tidsgräns.'],
    ['Lighthouse reached its bounded execution limit.', 'Lighthouse nådde skanningens tids- eller resursgräns.'],
    ['The page exceeded the scan resource budget.', 'Sidan överskred skanningens resursgräns.'],
    ['The page was blocked by the public-network safety policy.', 'Sidan blockerades av säkerhetspolicyn för offentliga nätverksadresser.'],
    ['The page could not be loaded through the isolated fetch gateway.', 'Sidan kunde inte läsas in genom den isolerade nätverksgatewayen.'],
    ['The page did not finish loading a testable document.', 'Sidan läste inte färdigt något dokument som kunde testas.'],
  ]
  for (const [source, translated] of messages) {
    assert.equal(reportScopeText(source, 'sv'), translated)
    assert.equal(reportScopeText(source, 'en'), source)
  }
  for (const evidence of ['The page returned HTTP 403. extra', 'The page returned HTTP 4030.', 'The page returned HTTP <script>.']) {
    assert.equal(reportScopeText(evidence, 'sv'), evidence)
  }
})

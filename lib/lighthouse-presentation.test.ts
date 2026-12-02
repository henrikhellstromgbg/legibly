import assert from 'node:assert/strict'
import test from 'node:test'
import { lighthouseCopy, lighthouseDateLabel, lighthouseMetricLabel, lighthouseScoreLabel } from './i18n/lighthouse-copy.ts'

for (const lang of ['sv', 'en'] as const) {
  test(`${lang}: Lighthouse scores preserve real zero and unknown values`, () => {
    assert.equal(lighthouseScoreLabel(0, lang), '0')
    assert.equal(lighthouseScoreLabel(100, lang), '100')
    for (const value of [null, NaN, Infinity, -1, 101]) assert.equal(lighthouseScoreLabel(value, lang), '—')
  })
  test(`${lang}: Lighthouse lab metrics keep null distinct from zero and use correct units`, () => {
    assert.equal(lighthouseMetricLabel({ id: 'total-blocking-time', value: 0, unit: 'millisecond' }, lang), '0 s')
    assert.equal(lighthouseMetricLabel({ id: 'largest-contentful-paint', value: 1250, unit: 'millisecond' }, lang), lang === 'sv' ? '1,25 s' : '1.25 s')
    assert.equal(lighthouseMetricLabel({ id: 'cumulative-layout-shift', value: 0.125, unit: 'unitless' }, lang), lang === 'sv' ? '0,125' : '0.125')
    for (const value of [null, NaN, Infinity, -1]) assert.equal(lighthouseMetricLabel({ id: 'first-contentful-paint', value, unit: 'millisecond' }, lang), '—')
  })
  test(`${lang}: Lighthouse dates use explicit UTC and missing metadata stays unknown`, () => {
    assert.equal(lighthouseDateLabel('not-a-date', lang), lighthouseCopy[lang].unknown)
    assert.match(lighthouseDateLabel('2026-12-01T10:15:00Z', lang), /10:15 UTC$/)
  })
}

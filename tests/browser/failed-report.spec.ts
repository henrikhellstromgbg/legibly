import { expect, test } from '@playwright/test'
import { createReport } from '../../lib/report'
import type { PageScan } from '../../lib/scan-types'

const failed: PageScan = {
  schemaVersion: 1, url: 'https://fixture.example/', finalUrl: 'https://www.fixture.example/',
  scannedAt: '2026-12-01T10:15:00Z', status: 'failed',
  viewport: { name: 'desktop', width: 1280, height: 800 }, state: 'initial page state',
  engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] },
  violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0,
  error: 'The page could not be tested. It was unavailable, blocked or exceeded the bounded scan limits.',
  notTested: ['This page failed to load or complete testing.', 'Other URLs, authenticated content and personalised content'],
  durationMs: 100, metrics: { requests: 1, bytes: 100 },
  lighthouse: {
    status: 'unavailable', version: '13.6.0', fetchedAt: '2026-12-01T10:15:00Z',
    requestedUrl: 'https://fixture.example/', finalUrl: null, viewport: 'desktop',
    environment: 'isolated-gateway-lab', throttlingMethod: 'provided', categories: [], metrics: [], diagnostics: [], warnings: [],
    error: 'The page did not complete scanning; no Lighthouse result is available.',
  },
}

for (const lang of ['sv', 'en']) {
  test(`${lang}: failed report has one useful failure without empty results or repeated scope`, async ({ page }) => {
    let posts = 0
    await page.route('**/api/scan**', route => {
      if (route.request().method() === 'POST') posts++
      return route.fulfill({ json: { status: 'completed', report: createReport([failed]) } })
    })
    await page.goto(`/report/failed-fixture?lang=${lang}#token=fixture-private-token-0123456789`)
    const report = page.locator('.lg-report')
    await expect(report).toBeVisible()
    await expect(report.locator('.lg-report-tiles, .lg-report-areas, .lg-report-issues, .lg-report-export, [data-lighthouse-results]')).toHaveCount(0)
    await expect(page.locator('.lg-scan-audit-tools')).toHaveCount(0)
    expect(posts).toBe(0)
    await expect(report.getByText(lang === 'sv' ? 'Sidan kunde inte testas' : 'Page could not be tested', { exact: true })).toHaveCount(1)
    await expect(report).toContainText(lang === 'sv' ? 'Sidan var otillgänglig, blockerad eller överskred skanningens gränser.' : failed.error!)
    await expect(report).not.toContainText('Other URLs, authenticated content and personalised content')
    await expect(report).not.toContainText('This page failed to load or complete testing.')
    await expect(report.getByText('https://fixture.example/', { exact: true })).toBeVisible()
    await expect(report.getByText('https://www.fixture.example/', { exact: true })).toBeVisible()
    await expect(report.getByRole('button', { name: lang === 'sv' ? 'Ladda ned JSON' : 'Download JSON' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
  })
}

test('successful report keeps scope evidence once and localises owned scope labels', async ({ page }) => {
  const completed = { ...failed, status: 'completed' as const, error: undefined, passes: [{ id: 'html-has-lang', title: 'Page has a language' }] }
  await page.route('**/api/scan**', route => route.fulfill({ json: { status: 'completed', report: createReport([completed]) } }))
  await page.goto('/report/scope-fixture?lang=sv#token=fixture-private-token-0123456789')
  const report = page.locator('.lg-report')
  await expect(report.locator('.lg-report-tiles, .lg-report-tile')).toHaveCount(0)
  await expect(report).not.toContainText('Page has a language')
  await expect(report).not.toContainText('Godkända kontroller i testat läge')
  await expect(report.getByText('Andra adresser, inloggat och personanpassat innehåll', { exact: true })).toHaveCount(1)
  await expect(report.locator('.lg-report-export')).toHaveCount(0)
  await expect(report).not.toContainText('Other URLs, authenticated content and personalised content')
})

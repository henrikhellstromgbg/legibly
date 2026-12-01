import { expect, test } from '@playwright/test'
import { createReport } from '../../lib/report'
import type { PageScan } from '../../lib/scan-types'

const failed: PageScan = {
  schemaVersion: 1, url: 'https://fixture.example/', finalUrl: null,
  scannedAt: '2026-12-01T10:15:00Z', status: 'failed',
  viewport: { name: 'desktop', width: 1280, height: 800 }, state: 'initial page state',
  engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] },
  violations: [], incomplete: [], passes: [], failedRuleCount: 0, affectedElementCount: 0,
  error: 'The page could not be tested. It was unavailable, blocked or exceeded the bounded scan limits.',
  notTested: [], durationMs: 100, metrics: { requests: 1, bytes: 100 },
}

for (const lang of ['sv', 'en']) {
  test(`${lang}: failed report has no captured tools and a rejected rescan is localized`, async ({ page }) => {
    let posts = 0
    await page.route('**/api/scan**', async route => {
      if (route.request().method() === 'POST') {
        posts++
        await route.fulfill({ status: 429, json: { error: 'Scan allowance reached. Please wait for the next allowance period.' } })
      } else await route.fulfill({ json: { status: 'completed', report: createReport([failed]) } })
    })
    await page.goto(`/report/feedback-fixture?lang=${lang}#token=fixture-private-token-0123456789`)
    await expect(page.locator('.lg-report')).toBeVisible()
    await expect(page.locator('.lg-scan-audit-tools')).toHaveCount(0)
    expect(posts).toBe(0)
    await page.getByRole('button', { name: lang === 'sv' ? 'Skanna igen' : 'Rescan', exact: true }).click()
    await expect(page.locator('.lg-scan-error')).toHaveText(lang === 'sv' ? 'Gränsen för kostnadsfria skanningar är nådd. Försök igen senare.' : 'The free scan limit has been reached. Please try again later.')
    expect(posts).toBe(1)
    await expect(page.locator('.lg-scan-audit-tools')).toHaveCount(0)
  })
}

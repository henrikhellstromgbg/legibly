import { expect, test } from '@playwright/test'
import { createReport } from '../../lib/report'
import type { PageScan } from '../../lib/scan-types'
import type { LighthouseResult } from '../../lib/lighthouse-types'

const result: LighthouseResult = {
  status: 'completed', version: '13.6.0', fetchedAt: '2026-12-01T10:15:00Z',
  requestedUrl: 'https://fixture.example/start', finalUrl: 'https://fixture.example/a/long/path?description=synthetic-fixture-not-a-customer-result',
  viewport: 'desktop', environment: 'isolated-gateway-lab', throttlingMethod: 'provided',
  categories: [
    { id: 'performance', score: 0 }, { id: 'accessibility', score: 100 },
    { id: 'best-practices', score: 88 }, { id: 'seo', score: null },
  ],
  metrics: [
    { id: 'first-contentful-paint', value: 1250, unit: 'millisecond' },
    { id: 'largest-contentful-paint', value: null, unit: 'millisecond' },
    { id: 'speed-index', value: 500, unit: 'millisecond' },
    { id: 'total-blocking-time', value: 0, unit: 'millisecond' },
    { id: 'cumulative-layout-shift', value: 0.125, unit: 'unitless' },
  ],
  diagnostics: [{ id: 'fixture', score: 0, title: 'Captured fixture guidance', description: 'Read [the audit guide](https://developer.chrome.com/docs/lighthouse/seo/meta-description) for `<meta>` guidance. [Unsafe](javascript:alert(1)) and [credentials](https://user:password@example.com/) stay text. <img src=x onerror="window.__unsafeLH=true"> is escaped evidence.', displayValue: 'Synthetic detail' }],
  warnings: ['Synthetic gateway-lab warning'],
}
const pageScan: PageScan = {
  schemaVersion: 1, url: result.requestedUrl, finalUrl: result.finalUrl,
  scannedAt: result.fetchedAt, status: 'completed', coverage: 'complete',
  viewport: { name: 'desktop', width: 1280, height: 800 }, state: 'initial page state',
  engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] },
  violations: [], incomplete: [], passes: [{ id: 'html-has-lang', title: 'Page has a language' }],
  failedRuleCount: 0, affectedElementCount: 0, notTested: ['Other states'], durationMs: 100,
  metrics: { requests: 1, bytes: 100 }, lighthouse: result,
  inspection: {
    version: 1,
    headings: [1, 2, 2].map((level, index) => ({ level, text: 'Captured English heading with metadata, redirects and third-party resource details', selector: `main > section[data-fixture="captured-evidence-with-a-long-selector-${index}"] > h${level}`, html: `<h${level} data-fixture="captured-evidence-with-long-attribute-${index}">Captured English heading with metadata, redirects and third-party resource details</h${level}>` })),
    images: [], links: [], forms: [],
    metadata: { title: 'Captured English metadata with redirect and loading details', description: ['Original synthetic report fixture'], language: 'en', canonical: [result.finalUrl!], viewport: ['width=device-width, initial-scale=1'], robots: [] },
    mainText: 'Original synthetic captured text.', textSource: 'main',
    totals: { headings: 3, images: 0, links: 0, forms: 0 }, truncated: [], limitations: [],
  },
}
const report = createReport([
  pageScan,
  { ...pageScan, url: 'https://fixture.example/timeout', lighthouse: { ...result, status: 'unavailable', requestedUrl: 'https://fixture.example/timeout', finalUrl: null, version: null, error: 'Synthetic Lighthouse timeout', categories: result.categories.map(category => ({ ...category, score: null })), metrics: result.metrics.map(metric => ({ ...metric, value: null })), diagnostics: [] } },
])

for (const lang of ['sv', 'en']) for (const width of [390, 1280]) {
  test(`${lang}/${width}: Lighthouse is separate, null-safe, escaped and bounded`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    let posts = 0
    await page.route('**/api/scan**', async route => {
      if (route.request().method() === 'POST') posts++
      await route.fulfill({ json: { status: 'completed', report } })
    })
    await page.goto(`/report/lighthouse-fixture?lang=${lang}#token=fixture-private-token-0123456789`)
    const section = page.locator('[data-lighthouse-results]')
    await expect(section).toBeVisible()
    await expect(section.getByRole('heading', { name: 'Lighthouse', exact: true })).toBeVisible()
    await expect(section.locator('[data-lighthouse-category=performance] strong')).toHaveText('0')
    await expect(section.locator('[data-lighthouse-category=accessibility] strong')).toHaveText('100')
    await expect(section.locator('[data-lighthouse-category=seo] strong')).toHaveText('—')
    await expect(section.locator('[data-lighthouse-metric=largest-contentful-paint] dd')).toHaveText('—')
    await expect(section.locator('[data-lighthouse-metric=total-blocking-time] dd')).toHaveText('0 s')
    await expect(section.locator('[data-lighthouse-metric=first-contentful-paint] dd')).toHaveText(lang === 'sv' ? '1,25 s' : '1.25 s')
    await expect(section.locator('[data-lighthouse-status=unavailable]')).toContainText('Synthetic Lighthouse timeout')
    await expect(section.locator('[data-lighthouse-status=unavailable] [data-lighthouse-category]')).toHaveCount(0)
    await expect(section).toContainText('13.6.0')
    await expect(section).toContainText('10:15 UTC')
    await expect(section).toContainText(lang === 'sv' ? 'inte besöksdata' : 'not visitor data')
    await expect(section).toContainText(lang === 'sv' ? 'inte full tillgänglighet' : 'not full accessibility')
    await expect(section.getByRole('img')).toHaveCount(0)
    await expect(section.getByRole('link', { name: 'the audit guide', exact: true })).toHaveAttribute('href', 'https://developer.chrome.com/docs/lighthouse/seo/meta-description')
    await expect(section.getByRole('link', { name: 'the audit guide', exact: true })).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(section.locator('a[href^="javascript:"], a[href*="user:password"]')).toHaveCount(0)
    await expect(section.locator('code')).toHaveText('<meta>')
    expect(await page.evaluate(() => (window as unknown as { __unsafeLH?: boolean }).__unsafeLH)).toBeUndefined()
    expect(await section.locator('p,li,dt,dd').evaluateAll(elements => elements.every(element => parseFloat(getComputedStyle(element).fontSize) >= 16))).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    if (width === 390) {
      const captured = page.locator('.lg-scan-audit-tools');
      await expect(captured.locator('.audit-code')).toHaveCount(3);
      expect(await captured.evaluate(element => element.getBoundingClientRect().right <= innerWidth)).toBe(true);
      expect(await captured.locator('.audit-table-wrap').evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
    }
    await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run: (element: Element, options: unknown) => Promise<{ violations: { id: string }[] }> } }).axe
      return (await axe.run(document.querySelector('[data-lighthouse-results]')!, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(item => item.id)
    })
    expect(violations).toEqual([])
    expect(posts).toBe(0)
    const scoreTops = await section.locator('[data-lighthouse-category] dd').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top))
    const columns = width >= 900 ? 4 : 2
    for (let index = 0; index < scoreTops.length; index += columns) expect(Math.max(...scoreTops.slice(index, index + columns)) - Math.min(...scoreTops.slice(index, index + columns))).toBeLessThanOrEqual(2)
    await expect(section.locator('[data-lighthouse-category=performance] strong')).toHaveCSS('font-family', /Arial/)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    // Keep unrelated fixed chrome out of this component crop; accessibility checks above use the unmodified page.
    await test.info().attach(`lighthouse-${lang}-${width}`, { body: await section.screenshot({ style: '.legibly-skip-link { visibility: hidden; }' }), contentType: 'image/png' })
  })
}

test('reports without Lighthouse keep their existing presentation', async ({ page }) => {
  const legacyPage = { ...pageScan }
  delete legacyPage.lighthouse
  const legacyReport = createReport([legacyPage])
  await page.route('**/api/scan**', route => route.fulfill({ json: { status: 'completed', report: legacyReport } }))
  await page.goto('/report/legacy-fixture?lang=en#token=fixture-private-token-0123456789')
  await expect(page.locator('.lg-report')).toBeVisible()
  await expect(page.locator('[data-lighthouse-results]')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Automatically detected violations', exact: true })).toBeVisible()
})

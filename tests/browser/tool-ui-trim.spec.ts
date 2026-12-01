import { expect, test } from '@playwright/test';
import { TOOLS } from '../../lib/tool-registry';

for (const locale of ['sv', 'en']) for (const width of [390, 1280]) {
  test(`${locale}/${width}: all tools avoid repeated introductory and method UI`, async ({ page, context, baseURL }) => {
    test.setTimeout(120000);
    await context.addCookies([{ name: 'legibly_analytics_consent_v1', value: 'denied', url: baseURL!, sameSite: 'Lax' }]);
    await page.setViewportSize({ width, height: 844 });
    for (const tool of TOOLS) {
      const response = await page.goto(`/tools/${tool.slug}?lang=${locale}`);
      expect(response?.status(), tool.slug).toBe(200);
      await expect(page.locator('.lg-catalogue-intro > p'), tool.slug).toHaveCount(0);
      await expect(page.locator('.tool-text-method,.colour-method,.tool-method'), tool.slug).toHaveCount(0);
      await expect(page.locator('h1'), tool.slug).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), tool.slug).toBe(false);
      if (['text-cleaner', 'plain-text'].includes(tool.slug)) {
        await expect(page.locator('[data-text-language-picker]'), tool.slug).toHaveCount(0);
      }
      if (tool.slug === 'line-sorter') await expect(page.locator('[data-text-language-picker]')).toBeVisible();
    }
  });
}

for (const slug of ['case-converter', 'duplicate-lines']) {
  test(`${slug}: compact language choice preserves Turkish results`, async ({ page }) => {
    await page.goto(`/tools/${slug}?lang=sv`);
    await expect(page.getByRole('heading', { name: 'Textens språk', exact: true })).toHaveCount(0);
    const picker = page.locator('[data-text-language-picker]');
    await expect(picker.locator(':scope > button')).toHaveCount(0);
    await picker.getByRole('combobox').click();
    await page.getByPlaceholder('Sök språk').fill('Turkish');
    await page.getByRole('option', { name: 'turkiska', exact: true }).click();
    if (slug === 'case-converter') await page.locator('[role=radio][value=upper]').click();
    await page.locator('[data-transform-input]').fill(slug === 'case-converter' ? 'istanbul' : 'I\nı');
    await expect(page.locator('[data-transform-output]')).toHaveValue(slug === 'case-converter' ? 'İSTANBUL' : 'I');
  });
}

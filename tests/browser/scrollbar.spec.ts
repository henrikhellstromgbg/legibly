import { expect, test } from "@playwright/test";
for (const width of [390, 1280]) {
  test(`${width}: changing scrollbar visibility keeps the header in place`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/?lang=en");
    await expect(page.locator("html")).toHaveCSS("scrollbar-gutter", "stable");
    const x = () =>
      page.locator(".lg-logo").evaluate((el) => el.getBoundingClientRect().x);
    await page.evaluate(() => {
      document.documentElement.style.overflowY = "hidden";
    });
    const hidden = await x();
    await page.evaluate(() => {
      document.documentElement.style.overflowY = "scroll";
    });
    expect(Math.abs((await x()) - hidden)).toBeLessThanOrEqual(1);
  });
}

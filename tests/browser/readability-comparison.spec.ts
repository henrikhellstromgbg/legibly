import { expect, test } from "@playwright/test";
import { TOOL_EXAMPLES } from "../../lib/tool-examples";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([
    {
      name: "legibly_analytics_consent_v1",
      value: "denied",
      url: baseURL!,
      sameSite: "Lax",
    },
  ]);
});
for (const locale of ["sv", "en"] as const)
  for (const slug of ["lix", "readability"] as const)
    for (const width of [390, 1280]) {
      test(`${locale}/${slug}/${width}: before and after are the default`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(`/tools/${slug}?lang=${locale}`);
        const before = page.locator('textarea[id$="-text"]'),
          after = page.locator('textarea[id$="-other"]');
        await expect(before).toBeVisible();
        await expect(after).toBeVisible();
        await expect(before).toHaveValue("");
        await expect(after).toHaveValue("");
        await expect(page.locator("[data-tool-result]")).toHaveCount(0);
        const a = (await before.boundingBox())!,
          b = (await after.boundingBox())!;
        if (width >= 900) expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(2);
        else expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
        await page
          .getByRole("button", {
            name: locale === "sv" ? "Visa exempel" : "Show example",
            exact: true,
          })
          .click();
        await expect(before).toHaveValue(TOOL_EXAMPLES[slug][locale].initial);
        await expect(after).toHaveValue(
          TOOL_EXAMPLES[slug][locale].compareAfter!,
        );
        await expect(before).toHaveAttribute(
          "lang",
          slug === "lix" ? "sv" : "en",
        );
        const scores = page.locator(".tool-score-change");
        await expect(scores.first()).toContainText(
          slug === "lix"
            ? locale === "sv"
              ? "70,5"
              : "70.5"
            : locale === "sv"
              ? "21,9"
              : "21.9",
        );
        await expect(scores.first()).toContainText(
          slug === "lix" ? "38" : locale === "sv" ? "67,7" : "67.7",
        );
        if (slug === "readability") {
          await expect(scores.nth(1)).toContainText(
            locale === "sv" ? "17,8" : "17.8",
          );
          await expect(scores.nth(1)).toContainText(
            locale === "sv" ? "6,2" : "6.2",
          );
        }
        expect(await page.locator("[data-tool-result] ins.ui-text-diff-added").count()).toBeGreaterThan(
          0,
        );
        expect(await page.locator("[data-tool-result] del.ui-text-diff-removed").count()).toBeGreaterThan(
          0,
        );
        await before.fill("");
        await expect(scores.first()).toContainText("—");
        await expect(after).not.toHaveValue("");
        await page
          .getByRole("button", {
            name: locale === "sv" ? "Töm" : "Clear",
            exact: true,
          })
          .click();
        await expect(before).toHaveValue("");
        await expect(after).toHaveValue("");
        await expect(page.locator("[data-tool-result]")).toHaveCount(0);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
        ).toBe(false);
      });
    }

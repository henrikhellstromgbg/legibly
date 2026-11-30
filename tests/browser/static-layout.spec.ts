import { expect, test } from "@playwright/test";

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

for (const locale of ["sv", "en"])
  for (const width of [390, 1280]) {
    test(`${locale}/${width}: stable scrollbar, meaningful focus and empty cleared results`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/tools/character-counter?lang=${locale}`);
      await expect(page.locator("html")).toHaveCSS(
        "scrollbar-gutter",
        "stable",
      );
      const position = () =>
        page
          .locator(".lg-catalogue-intro h1")
          .evaluate((el) => el.getBoundingClientRect().x);
      await page.evaluate(() => {
        document.documentElement.style.overflowY = "hidden";
      });
      const withoutScrollbar = await position();
      await page.evaluate(() => {
        document.documentElement.style.overflowY = "scroll";
      });
      expect(
        Math.abs((await position()) - withoutScrollbar),
      ).toBeLessThanOrEqual(1);
      await page.evaluate(() => {
        document.documentElement.style.removeProperty("overflow-y");
      });
      const header = (await page.locator(".lg-site-header").boundingBox())!;
      const title = (await page
        .locator(".lg-catalogue-intro h1")
        .boundingBox())!;
      expect(title.y - header.y - header.height).toBeLessThanOrEqual(33);
      const intro = (await page
        .locator(".lg-catalogue-intro > p")
        .boundingBox())!;
      const label = (await page
        .locator(".tool-text-input > label")
        .boundingBox())!;
      expect(label.y - intro.y - intro.height).toBeLessThanOrEqual(24);
      await page.keyboard.press("Tab");
      await page.locator("#tool-input").focus();
      await expect(page.locator("#tool-input")).toHaveCSS(
        "outline-style",
        "none",
      );
      await page.locator("#tool-input textarea").first().focus();
      await expect(page.locator("#tool-input textarea").first()).toHaveCSS(
        "outline-style",
        "solid",
      );
      await page
        .getByRole("button", {
          name: locale === "sv" ? "Visa exempel" : "Show example",
          exact: true,
        })
        .click();
      const count = page.locator(".tool-text-big-value strong");
      await expect(count).toBeVisible();
      await expect(count).not.toHaveText("0");
      await expect(count).toHaveCSS("font-family", /Arial/);
      await page
        .getByRole("button", {
          name: locale === "sv" ? "Töm" : "Clear",
          exact: true,
        })
        .click();
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
          ),
      );
      expect(await page.locator("[data-tool-result]").count()).toBe(0);
      await expect(page.locator("#tool-input textarea").first()).toHaveValue(
        "",
      );
      await expect(page.locator(".tool-transform-privacy")).toHaveCount(0);
      await expect(
        page.getByRole("heading", {
          name: locale === "sv" ? "Teknisk info" : "Technical details",
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(
        page.locator(
          "#tool-input [data-slot=accordion-trigger], #tool-input [data-slot=collapsible-trigger], #tool-input [data-text-disclosure-trigger]",
        ),
      ).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
    });
  }

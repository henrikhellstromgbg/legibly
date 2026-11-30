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
    test(`${locale}/${width}: shared controls retain visible styles and correct semantics`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/?lang=${locale}`);
      await expect(
        page.locator('.lg-site-header a[href="/pricing"]'),
      ).toHaveCount(0);
      await expect(page.locator(".lg-home-price-grid,.lg-example")).toHaveCount(
        0,
      );
      const allTools = page.locator(".ui-section-action a");
      await expect(allTools).toHaveText(
        locale === "sv" ? "Alla verktyg" : "All tools",
      );
      const button = await allTools.evaluate((element) => {
        const style = getComputedStyle(element),
          rect = element.getBoundingClientRect();
        return {
          colour: style.color,
          background: style.backgroundColor,
          padding: parseFloat(style.paddingLeft),
          height: rect.height,
          fontSize: parseFloat(style.fontSize),
          fontWeight: Number(style.fontWeight),
          centre: rect.x + rect.width / 2,
        };
      });
      expect(button.colour).toBe("rgb(255, 255, 255)");
      expect(button.background).not.toBe(button.colour);
      expect(button.fontSize).toBe(16);
      expect(button.fontWeight).toBe(700);
      expect(button.padding).toBeGreaterThanOrEqual(12);
      expect(button.height).toBeGreaterThanOrEqual(44);
      const actionCentre = await page
        .locator(".ui-section-action")
        .evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.x + r.width / 2;
        });
      expect(Math.abs(button.centre - actionCentre)).toBeLessThanOrEqual(2);
      expect(
        await page
          .locator("a.lg-card")
          .first()
          .evaluate((el) => getComputedStyle(el).boxShadow),
      ).not.toBe("none");
      expect(
        await page
          .locator(".lg-check-card")
          .first()
          .evaluate((el) => getComputedStyle(el).boxShadow),
      ).toBe("none");
      const cardGeometry = await page
        .locator(".lg-check-card")
        .evaluateAll((cards) =>
          cards.map((card) => {
            const visual = card.querySelector(".lg-mini")!,
              copy = card.querySelector(".lg-check-copy")!;
            return {
              top:
                visual.getBoundingClientRect().top -
                card.getBoundingClientRect().top,
              gap:
                copy.getBoundingClientRect().top -
                visual.getBoundingClientRect().bottom,
            };
          }),
        );
      expect(cardGeometry).toHaveLength(5);
      for (const card of cardGeometry) {
        expect(card.top).toBeLessThanOrEqual(1);
        expect(card.gap).toBe(0);
      }
      await expect(
        page.locator(".lg-scan-input-row input"),
      ).not.toHaveAttribute("placeholder");
      const settings = page.getByRole("button", {
        name: locale === "sv" ? "Cookieinställningar" : "Cookie settings",
        exact: true,
      });
      await expect(
        page.locator(".lg-site-footer nav .legibly-consent-settings"),
      ).toHaveCount(1);
      const linkStyle = await page
        .locator(".lg-site-footer nav > a")
        .last()
        .evaluate((el) => ({
          colour: getComputedStyle(el).color,
          decoration: getComputedStyle(el).textDecorationLine,
        }));
      expect(
        await settings.evaluate((el) => ({
          colour: getComputedStyle(el).color,
          decoration: getComputedStyle(el).textDecorationLine,
        })),
      ).toEqual(linkStyle);
      const footerLinks = page.locator(".lg-site-footer nav > a");
      for (const link of await footerLinks.all())
        await expect(link).toHaveAttribute("data-variant", "footer");
      await expect(settings).toHaveAttribute("data-variant", "footer");
      const hoverColour = await page
        .locator("body")
        .evaluate((el) => getComputedStyle(el).color);
      await footerLinks.last().hover();
      await expect(footerLinks.last()).toHaveCSS("color", hoverColour);
      await settings.hover();
      await expect(settings).toHaveCSS("color", hoverColour);
      await settings.click();
      await expect(page.locator("#legibly-analytics-consent")).toBeVisible();
      await expect(page.locator(".legibly-consent-preview")).toHaveCount(0);
      await page
        .getByRole("button", {
          name: locale === "sv" ? "Avvisa analys" : "Reject analytics",
          exact: true,
        })
        .click();
      await expect(settings).toBeFocused();
      await page.goto(`/pricing?lang=${locale}`);
      await expect(
        page.locator(
          ".lg-faq-list [data-slot=accordion-trigger], .lg-faq-list [data-slot=collapsible-trigger]",
        ),
      ).toHaveCount(0);
      const answers = page.locator(".lg-faq-list p");
      expect(await answers.count()).toBeGreaterThan(0);
      for (const answer of await answers.all())
        await expect(answer).toBeVisible();
      await page.goto(`/tools/reading-time?lang=${locale}`);
      await expect(
        page.locator(".tool-text-actions .tool-text-language"),
      ).toHaveCount(0);
      const group = page.getByRole("radiogroup", {
        name: locale === "sv" ? "Tempo" : "Pace",
        exact: true,
      });
      await expect(group.getByRole("radio")).toHaveCount(3);
      for (const radio of await group.getByRole("radio").all()) {
        const box = (await radio.boundingBox())!;
        expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
        expect(box.width).toBeGreaterThanOrEqual(16);
        expect(box.width).toBeLessThanOrEqual(20);
      }
      await group.getByRole("radio").last().click();
      await expect(page.locator("input[type=number]")).toHaveValue("250");
      await page.keyboard.press("ArrowLeft");
      await expect(page.locator("input[type=number]")).toHaveValue("200");
      await expect(group.getByRole("radio").nth(1)).toBeChecked();
      const custom = page.locator("input[type=number]");
      expect((await custom.boundingBox())!.width).toBeLessThanOrEqual(321);
      await custom.fill("177");
      await expect(group.locator("[aria-checked=true]")).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
    });
  }

import { expect, test } from "@playwright/test";
import { uiCopy } from "../../lib/i18n/ui-copy";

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
    test(`${locale}/${width}: readable language names, keyboard choice and bounded button`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/tools/word-counter?lang=${locale}`);
      const picker = page.locator("[data-text-language-picker]"),
        trigger = picker.getByRole("combobox");
      const detect = picker.locator(":scope > button");
      await expect(trigger).toBeVisible();
      await expect(detect).toHaveCount(0);
      await expect(page.locator('input[id$="-language-tag"]')).toHaveCount(0);
      const headerX = () =>
        page
          .locator(".lg-catalogue-intro h1")
          .evaluate((el) => el.getBoundingClientRect().x);
      const closedX = await headerX();
      await trigger.click();
      const search = page.getByPlaceholder(
        uiCopy("language-picker-search", locale === "sv"),
      );
      await expect(search).toBeFocused();
      await expect(search).toHaveCSS("outline-style", "none");
      await expect(search).toHaveCSS("box-shadow", "none");
      await expect(search).toHaveCSS("border-radius", "0px");
      const searchRow = page.locator('[data-slot="command-input-wrapper"]');
      const focusColour = await page.locator('html').evaluate(el => getComputedStyle(el).getPropertyValue('--ring').trim());
      const dividerColour = await searchRow.evaluate((el, colour) => {
        const probe = document.createElement('span'); probe.style.color = colour; el.append(probe);
        const expected = getComputedStyle(probe).color; probe.remove();
        return { actual: getComputedStyle(el).borderBottomColor, expected };
      }, focusColour);
      expect(dividerColour.actual).toBe(dividerColour.expected);
      expect(Math.abs((await headerX()) - closedX)).toBeLessThanOrEqual(1);
      await search.fill("Deutsch");
      const german = page.getByRole("option", {
        name: locale === "sv" ? "tyska" : "German",
        exact: true,
      });
      await expect(german).toBeVisible();
      const listId = await page.getByRole("listbox").getAttribute("id");
      await expect(trigger).toHaveAttribute("aria-controls", listId!);
      await expect(search).toHaveAttribute("aria-controls", listId!);
      await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
      const violations = await page.evaluate(async () => {
        const axe = (
          window as unknown as {
            axe: {
              run: (
                context: Element,
                options: unknown,
              ) => Promise<{ violations: { id: string }[] }>;
            };
          }
        ).axe;
        return (
          await axe.run(
            document.querySelector("[data-slot=popover-content]")!,
            {
              runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
              },
            },
          )
        ).violations.map((v) => v.id);
      });
      expect(violations).toEqual([]);
      await page.keyboard.press("Enter");
      await expect(trigger).toContainText(locale === "sv" ? "tyska" : "German");
      await expect(detect).toHaveCount(0);
      expect((await trigger.boundingBox())!.width).toBeLessThanOrEqual(320);
      await expect(page.locator('textarea[id$="-text"]')).toHaveAttribute(
        "lang",
        "de",
      );
      await trigger.click();
      await search.fill("Ghotuo");
      await page.getByRole("option", { name: "Ghotuo", exact: true }).click();
      await expect(trigger).toContainText("Ghotuo");
      await trigger.click();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      await trigger.click();
      await page.getByRole("option", { name: uiCopy("tools-texttool-detect-language", locale === "sv"), exact: true }).click();
      await expect(detect).toHaveCount(0);
      await expect(trigger).toContainText(locale === "sv" ? "svenska" : "English");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
    });
  }

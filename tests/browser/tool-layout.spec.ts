import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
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
const transformTools = [
  "case-converter",
  "text-cleaner",
  "duplicate-lines",
  "line-sorter",
  "plain-text",
];
const artifactDir = path.resolve("docs/tool-layout/screenshots");
fs.mkdirSync(artifactDir, { recursive: true });
async function screenshot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  const filename = path.join(artifactDir, `${name}.png`);
  await page.screenshot({ path: filename });
  await test.info().attach(name, { path: filename, contentType: "image/png" });
}
for (const locale of ["sv", "en"] as const)
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    for (const slug of transformTools)
      test(`${locale}/${slug}/${viewport.width}: aligned inputs and contextual controls`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        const response = await page.goto(`/tools/${slug}?lang=${locale}`);
        expect(response?.status()).toBe(200);
        const input = page.locator("[data-transform-input]"),
          output = page.locator("[data-transform-output]");
        const settings = page.locator(".tool-transform-settings"),
          disclosure = page.locator(".tool-transform-options");
        await expect(input).toBeVisible();
        await expect(output).toHaveAttribute("readonly", "");
        await expect(output).toHaveAttribute(
          "placeholder",
          locale === "sv"
            ? "Resultatet visas här."
            : "The result appears here.",
        );
        const names =
          locale === "sv" ? ["Kopiera", "Ladda ned"] : ["Copy", "Download"];
        await expect(
          page.getByRole("button", {
            name:
              locale === "sv"
                ? "Fortsätt med resultatet"
                : "Continue with result",
            exact: true,
          }),
        ).toHaveCount(0);
        for (const name of names)
          await expect(
            page.getByRole("button", { name, exact: true }),
          ).toBeDisabled();
        await expect(
          page.getByRole("link", {
            name: locale === "sv" ? "Sortera resultatet" : "Sort the result",
            exact: true,
          }),
        ).toHaveCount(0);
        for (const state of ["empty", "example"]) {
          if (state === "example") {
            await page
              .getByRole("button", {
                name: locale === "sv" ? "Visa exempel" : "Show example",
                exact: true,
              })
              .click();
            await expect(output).not.toHaveValue("");
            await expect(
              page.getByRole("button", { name: names[0], exact: true }),
            ).toBeEnabled();
          }
          await expect(
            disclosure.locator(":scope > [data-text-disclosure-content]"),
          ).toBeVisible();
          await expect(
            page.locator(
              "#tool-input [data-text-disclosure-trigger], #tool-input [data-slot=collapsible-trigger], #tool-input [data-slot=accordion-trigger]",
            ),
          ).toHaveCount(0);
          if (viewport.width >= 900) {
            const left = (await input.boundingBox())!,
              right = (await output.boundingBox())!;
            expect(
              Math.abs(left.y - right.y),
              "textarea tops align within 2px",
            ).toBeLessThanOrEqual(2);
            expect(
              Math.abs(left.height - right.height),
              "textarea heights match",
            ).toBeLessThanOrEqual(2);
            expect(
              Math.abs(right.x - left.x - left.width - 32),
              "column gap is 32px",
            ).toBeLessThanOrEqual(1);
            expect(
              await output.evaluate(
                (el) => getComputedStyle(el).backgroundColor,
              ),
            ).not.toBe(
              await input.evaluate(
                (el) => getComputedStyle(el).backgroundColor,
              ),
            );
            const controls = (await settings.boundingBox())!;
            expect(
              controls.y - left.y - left.height,
              "settings directly follow the input",
            ).toBeLessThanOrEqual(24);
            const boxes = await Promise.all(
              names.map((name) =>
                page.getByRole("button", { name, exact: true }).boundingBox(),
              ),
            );
            expect(
              Math.max(...boxes.map((b) => b!.y)) -
                Math.min(...boxes.map((b) => b!.y)),
              "result actions share a row",
            ).toBeLessThanOrEqual(2);
          } else {
            const left = (await input.boundingBox())!,
              right = (await output.boundingBox())!;
            expect(right.y).toBeGreaterThan(left.y + left.height);
            expect((await settings.boundingBox())!.y).toBeGreaterThan(
              right.y + right.height,
            );
          }
          const fields = await settings
            .locator("select,input[type=number],[role=combobox]")
            .evaluateAll((elements) =>
              elements
                .filter((el) => !!el.getClientRects().length)
                .map((el) => el.getBoundingClientRect().width),
            );
          for (const width of fields) expect(width).toBeLessThanOrEqual(321);
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth > innerWidth,
            ),
          ).toBe(false);
          await screenshot(
            page,
            `${slug}-${locale}-${viewport.width}-${state}`,
          );
        }
      });
    test(`${locale}/colour-vision/${viewport.width}: all simulated views and real pair warnings`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/tools/colour-vision?lang=${locale}`);
      const palette = page.locator("#tool-input textarea");
      const example = await palette.inputValue();
      await palette.fill("");
      await expect(page.locator("[data-vision-grid]")).toHaveCount(0);
      await screenshot(page, `colour-vision-${locale}-${viewport.width}-empty`);
      await palette.fill(example);
      await expect(page.locator("[data-vision-grid] tbody tr")).toHaveCount(4);
      await expect(page.locator("[data-vision-warnings]")).toContainText(
        "Deuter",
      );
      await expect(page.locator("[data-vision-warnings]")).toContainText(
        locale === "sv" ? "mönster" : "pattern",
      );
      const swatches = await page
        .locator("[data-vision-grid] button > span")
        .evaluateAll((elements) =>
          elements.map((el) => ({
            width: el.getBoundingClientRect().width,
            height: el.getBoundingClientRect().height,
          })),
        );
      expect(swatches.length).toBeGreaterThanOrEqual(4);
      for (const swatch of swatches) {
        expect(swatch.width).toBeGreaterThanOrEqual(48);
        expect(swatch.height).toBeGreaterThanOrEqual(48);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      if (viewport.width >= 900) {
        const lastRow = (await page
          .locator("[data-vision-row=tritan]")
          .boundingBox())!;
        expect(
          lastRow.y + lastRow.height,
          "all four views fit on desktop",
        ).toBeLessThanOrEqual(viewport.height);
      }
      await screenshot(
        page,
        `colour-vision-${locale}-${viewport.width}-example`,
      );
    });
    test(`${locale}/tools/${viewport.width}: filters and edge-to-edge cards`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/tools?lang=${locale}`);
      await expect(page.locator("input[type=search]")).toHaveCount(0);
      await expect(page.locator(".lg-filter-chips")).toBeVisible();
      const insets = await page
        .locator(".lg-tool-card")
        .evaluateAll((cards) =>
          cards.map(
            (card) =>
              card.querySelector(".lg-tool-mini")!.getBoundingClientRect().top -
              card.getBoundingClientRect().top,
          ),
        );
      for (const inset of insets) expect(inset).toBeLessThanOrEqual(1);
      await screenshot(page, `directory-${locale}-${viewport.width}`);
    });
  }

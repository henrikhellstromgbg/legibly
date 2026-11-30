import { expect, test } from "@playwright/test";

for (const locale of ["sv", "en"]) {
  test(`${locale}: category filters share immediate radio keyboard selection`, async ({
    page,
  }) => {
    await page.goto(`/tools?lang=${locale}`);
    const group = page.getByRole("radiogroup", {
      name: locale === "sv" ? "Typ av verktyg" : "Tool type",
      exact: true,
    });
    const radios = group.getByRole("radio");
    await radios.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(radios.nth(1)).toBeChecked();
    await expect(page.locator(".lg-tool-category")).toHaveCount(1);
    await page.keyboard.press("End");
    await expect(radios.last()).toBeChecked();
    await expect(page.locator(".lg-tool-category")).toHaveCount(1);
    await page.keyboard.press("Home");
    await expect(radios.first()).toBeChecked();
    expect(await page.locator(".lg-tool-category").count()).toBeGreaterThan(1);
  });
}

/** Local UI regression: duplicate counts, blank lines, options, replacement and undo. */
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
const base = process.env.LEGIBLY_REDESIGN_ORIGIN || "http://127.0.0.1:3080";
const origin = new URL(base);
if (
  origin.protocol !== "http:" ||
  !["localhost", "127.0.0.1"].includes(origin.hostname) ||
  origin.origin !== base
)
  throw new Error("Use a local review server.");
const browser = await puppeteer.launch({
  headless: true,
  executablePath:
    process.env.PUPPETEER_EXECUTABLE_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  for (const lang of ["sv", "en"]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    await page.setViewport({ width: lang === "sv" ? 390 : 1280, height: 900 });
    await page.goto(`${base}/tools/duplicate-lines?lang=${lang}`, {
      waitUntil: "networkidle0",
    });
    const sv = lang === "sv";
    const button = (text) => ({
      click: () =>
        page.evaluate((text) => {
          const button = [...document.querySelectorAll("button")].find(
            (el) => el.textContent === text,
          );
          if (!button || button.disabled)
            throw new Error("Expected enabled button");
          button.click();
        }, text),
    });
    const toggle = (text) =>
      page.evaluate((text) => {
        const label = [...document.querySelectorAll("label")].find((el) =>
          el.textContent.includes(text),
        );
        const input = label?.htmlFor
          ? document.getElementById(label.htmlFor)
          : label?.querySelector("[role=checkbox]");
        if (!input) throw new Error("Checkbox not found");
        input.click();
      }, text);
    const checkResult = async (value, message) => {
      await page.waitForFunction(
        (value, message) => {
          const section = document.querySelector(".tool-result");
          return (
            section?.querySelector("textarea")?.value === value &&
            section
              .querySelector("[role=status]")
              ?.textContent.includes(message)
          );
        },
        {},
        value,
        message,
      );
    };
    await button(sv ? "Visa exempel" : "Show example").click();
    const original =
      "anna@example.com\nkim@example.com\nAnna@example.com\nsam@example.com \n\nkim@example.com\nlo@example.com\nsam@example.com";
    const cleaned =
      "anna@example.com\nkim@example.com\nsam@example.com \nlo@example.com";
    await checkResult(
      cleaned,
      sv ? "3 dubbletter och 1 tom rad" : "3 duplicates and 1 blank line",
    );
    assert.equal(
      await page.$eval("textarea:not([readonly])", (el) => el.value),
      original,
    );
    assert.equal(
      await page.$$eval(
        ".tool-transform-result-actions button",
        (buttons) => buttons.length,
      ),
      2,
    );
    assert.equal(
      await page.$eval("textarea:not([readonly])", (el) => el.value),
      original,
    );
    assert.ok(await page.$eval('.tool-transform-options [data-text-disclosure-content]', el => el.getClientRects().length > 0), 'settings are always visible');
    assert.equal(await page.$$eval('[data-text-disclosure-trigger]', els => els.length), 0);
    await page.locator("textarea:not([readonly])").fill("Anna\nanna\n\nAnna");
    await checkResult(
      "Anna",
      sv ? "2 dubbletter och 1 tom rad" : "2 duplicates and 1 blank line",
    );
    await toggle(sv ? "Skilj på stora" : "Match letter");
    await checkResult(
      "Anna\nanna",
      sv ? "1 dubblett och 1 tom rad" : "1 duplicate and 1 blank line",
    );
    await toggle(sv ? "Ta bort tomma" : "Remove blank");
    await checkResult(
      "Anna\nanna\n",
      sv ? "1 dubblett och 0 tomma rader" : "1 duplicate and 0 blank lines",
    );
    await page.locator("textarea:not([readonly])").fill("  Anna  \nAnna");
    await checkResult("  Anna  ", sv ? "1 dubblett" : "1 duplicate");
    await toggle(sv ? "Ignorera mellanslag" : "Ignore spaces");
    await checkResult("  Anna  \nAnna", sv ? "0 dubbletter" : "0 duplicates");
    // Hold this fixture’s debounce to make the pending window deterministic on slower machines.
    await page.evaluate(() => {
      const original = window.setTimeout;
      window.__restoreTextTimer = () => {
        window.setTimeout = original;
      };
      window.setTimeout = (callback, delay, ...args) =>
        original(callback, delay === 250 ? 1000 : delay, ...args);
    });
    await page
      .locator("textarea:not([readonly])")
      .fill("Newest\nNewest\nCurrent");
    assert.equal(
      await page.$eval('a[href="/tools/line-sorter"]', (el) =>
        el.getAttribute("aria-disabled"),
      ),
      "true",
    );
    await page.evaluate(() =>
      document.querySelector('a[href="/tools/line-sorter"]').click(),
    );
    assert.equal(
      new URL(page.url()).pathname,
      "/tools/duplicate-lines",
      "pending result cannot transfer an older list",
    );
    await page.evaluate(() => window.__restoreTextTimer());
    await checkResult("Newest\nCurrent", sv ? "1 dubblett" : "1 duplicate");
    assert.equal(
      await page.$eval('a[href="/tools/line-sorter"]', (el) =>
        el.getAttribute("aria-disabled"),
      ),
      "false",
    );
    await page.click('a[href="/tools/line-sorter"]');
    await page.waitForFunction(
      () =>
        document.querySelector("textarea:not([readonly])")?.value ===
        "Newest\nCurrent",
    );
    assert.ok(
      !page.url().includes("Newest"),
      "sort transfer never exposes text in the URL",
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    const columns = await page.$eval(
      ".tool-text-workspace",
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
    assert.equal(columns, lang === "sv" ? 1 : 2);
    assert.ok(await page.$eval('.tool-text-method [data-text-disclosure-content]', el => el.getClientRects().length > 0));
    await page.goto(`${base}/tools/lix?lang=${lang}`, {
      waitUntil: "networkidle0",
    });
    const english =
      "The text is short and you can read it with us. We have a clear plan for the next step.";
    await page.locator("textarea").fill(english);
    await page.waitForSelector('a[href="/tools/readability"]');
    await page.click('a[href="/tools/readability"]');
    await page.waitForFunction(
      (value) => document.querySelector("textarea")?.value === value,
      {},
      english,
    );
    assert.equal(new URL(page.url()).searchParams.has("text"), false);
    assert.equal(
      await page.$$eval("#tool-input select", (els) => els.length),
      0,
      "fixed English readability has no language selector",
    );
    console.log(
      `${lang}: example, unchanged input, copy/download-only actions, case, whitespace, blank counts, layout, scoped methods and memory-only language handoff passed`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}

// Only successful assertions reach this branch; release idle Node25 transport handles.
process.exit(0);

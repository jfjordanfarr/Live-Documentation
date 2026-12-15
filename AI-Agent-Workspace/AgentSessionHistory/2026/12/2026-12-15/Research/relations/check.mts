/** Check both matrices agree on the selected pair at desktop and phone widths. */
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
const url = (path: string) => pathToFileURL(resolve(path)).href;
const { browserLaunchOptions } = await import(url("tests/e2e/browser-launch.ts"));
const browser = await chromium.launch(browserLaunchOptions());
const errors = [];
try {
  for (const width of [1366, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.setDefaultTimeout(4000);
    await page.goto(url("dist/Relations/Alignment.html"));
    const check = async (i, j, n, m) => {
      const current = page.locator("#maps button[aria-pressed=true]");
      assert.deepEqual(await current.allTextContents(), [n || "·", m || "·"].map(String));
      assert.equal(
        await page.locator('#maps button[aria-pressed=true][data-i="' + i + '"][data-j="' + j + '"]').count(),
        2,
      );
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    };
    await check(0, 4, 7, 0);
    await page.screenshot({ path: "dist/Relations/Alignment" + width + ".png", fullPage: true });
    await page.locator('#direct button[data-i="0"][data-j="1"]').click();
    await check(0, 1, 3, 1);
    await page.locator("nav button").nth(2).click();
    await check(4, 5, 0, 3);
    await page.locator("nav button").last().click();
    await check(1, 7, 16, 0);
    await page.screenshot({ path: "dist/Relations/Copy" + width + ".png", fullPage: true });
    await page.locator('#similar button[data-i="1"][data-j="0"]').focus();
    await page.keyboard.press("Enter");
    await check(1, 0, 3, 0);
    await page.locator("#copy").click();
    await check(1, 0, 3, 0);
    await page.close();
    console.log(width, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

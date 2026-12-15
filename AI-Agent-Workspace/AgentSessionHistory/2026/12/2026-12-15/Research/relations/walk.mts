/** Follow a private helper, a local namesake and the hand-checked payment example at reading speed. */
import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { renameSync } from "node:fs";
const path = (p: string) => pathToFileURL(resolve(p)).href;
const { browserLaunchOptions } = await import(path("tests/e2e/browser-launch.ts"));
const dir = "dist/Relations/";
const browser = await chromium.launch(browserLaunchOptions());
try {
  const size = { width: 1160, height: 780 };
  const page = await browser.newPage({ viewport: size, recordVideo: { dir, size } });
  const wait = (n = 1450) => page.waitForTimeout(n);
  const video = page.video()!;
  await page.goto(path(dir + "Inside.html"));
  await wait();
  await page.locator("#toggle").click();
  await wait(2550);
  for (const item of [0, 1, 2, 4, 3]) {
    await page.locator("nav button").nth(item).click();
    await wait(item === 4 ? 2500 : 1450);
  }
  await page.locator("#links .own").click();
  await wait(1750);
  await page.goto(path(dir + "Alignment.html"));
  await wait(2400);
  for (const index of [1, 2, 4]) {
    await page.locator("nav button").nth(index).click();
    await wait(1850);
  }
  await page.close();
  renameSync(await video.path(), dir + "Inside.webm");
} finally {
  await browser.close();
}

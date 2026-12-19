/** Follow a visible payment door into its file and back, without using search or clicking through a selector. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch.ts";

const [origin, out] = process.argv.slice(2);
const world = readFileSync("README.md", "utf8").match(/\[Open the World Map\]\(https:\/\/[^?]+(\?s=[^)]+)\)/u)?.[1];
if (!world) throw new Error("Check the World Map link in README.md.");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(browserLaunchOptions());
try {
  const viewport = { width: 1366, height: 768 };
  const page = await browser.newPage({ viewport, recordVideo: { dir: join(out, "film"), size: viewport } });
  page.on("pageerror", e => console.error(e.message));
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
    const pointer = document.createElement("div");
    pointer.style.cssText = "position:fixed;width:16px;height:16px;border-radius:50%;border:2px solid white;box-shadow:0 0 0 1px black;pointer-events:none;z-index:70000;left:-50px;top:-50px";
    document.body.append(pointer);
    addEventListener("pointermove", e => {
      pointer.style.left = (e.clientX - 10) + "px";
      pointer.style.top = (e.clientY - 10) + "px";
    }, true);
    addEventListener("pointerdown", () => { pointer.style.background = "white"; }, true);
    addEventListener("pointerup", () => { pointer.style.background = "transparent"; }, true);
  }));
  await page.goto(origin + "/samples/estate/" + world);
  await page.waitForTimeout(2410);
  for (const [name, x, y] of [
    ["connections", 708, 727], ["inspect", 407, 245], ["gateway", 407, 245], ["symbol", 124, 726],
    ["back", 29, 25], ["forward", 61, 25]
  ]) {
    console.log(name, x, y);
    await page.mouse.move(x, y, { steps: 16 });
    await page.waitForTimeout(420);
    if (name !== "inspect") {
      await page.mouse.down();
      await page.waitForTimeout(95);
      await page.mouse.up();
    }
    await page.waitForTimeout(1410);
    await page.screenshot({ path: join(out, name + ".png") });
    writeFileSync(join(out, name + ".url"), page.url());
  }
  await page.context().close();
} finally {
  await browser.close();
}

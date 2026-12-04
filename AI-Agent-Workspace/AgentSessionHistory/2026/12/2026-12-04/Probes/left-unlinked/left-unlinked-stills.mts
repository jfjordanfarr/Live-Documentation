// The stills of what a file left unlinked, from one built Explorer bundle: a file pinned and read, its reasons folded and
// its first opened, and Knowledge Sources' count by reason with its first reason opened, on each palette asked for.
// Run through the browser lane, the bundle built first:
//   node scripts/browser-lane.mjs --label census -- npx tsx --tsconfig ./tsconfig.base.json <this> <bundle> <out dir> <file> <palette>...
import { chromium, type Page } from "@playwright/test";
import * as fs from "node:fs/promises";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapStill } from "../../../../../../../tests/e2e/still-picture";

const [bundle, out, pinned, ...palettes] = process.argv.slice(2);
const ORIGIN = "http://stills.local";
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch(browserLaunchOptions());
const shoot = async (page: Page, name: string, panel?: string): Promise<void> => {
  // The pointer off the panels, so that no row is taken in its hover state.
  await page.mouse.move(700, 450);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, `${name}-page.png`) });
  // Knowledge Sources scrolls within its own view, which an element's picture would crop: its page is the still.
  if (panel) await page.locator(panel).screenshot({ path: path.join(out, `${name}-panel.png`) });
  console.log("wrote", name);
};
try {
  for (const palette of palettes) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.route(`${ORIGIN}/**`, async (route) => {
      let file = path.join(bundle, decodeURIComponent(new URL(route.request().url()).pathname));
      try {
        if ((await fs.stat(file)).isDirectory()) file = path.join(file, "index.html");
        await route.fulfill({ body: await fs.readFile(file), contentType: TYPES[path.extname(file)] ?? "application/octet-stream" });
      } catch {
        await route.fulfill({ status: 404, body: "" });
      }
    });
    await context.addInitScript(`window.localStorage.setItem(${JSON.stringify(PERSISTED_UI_KEY)}, ${JSON.stringify(JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { appearance: { palette } } }))});`);
    const page = await context.newPage();
    page.on("crash", () => console.error("the page crashed"));
    page.on("pageerror", (error) => console.error("page error:", error.message));

    // The reader: the file's reasons folded beneath its true lines, then its first reason opened.
    await page.goto(`${ORIGIN}/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, selectedNodeId: pinned, inspection: { kind: "file", nodeId: pinned } })}`);
    await localMapStill(page);
    await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelector(".dep-unlinked")?.scrollIntoView({ block: "center" }));
    await shoot(page, `reader-${palette}`, "#detail-panel");
    await page.locator("details.dep-unlinked summary").first().click();
    await page.evaluate(() => document.querySelector(".dep-unlinked")?.scrollIntoView({ block: "center" }));
    await shoot(page, `reader-open-${palette}`, "#detail-panel");

    // Knowledge Sources: the count by reason, then its first reason opened to its files, and the first file to its names.
    await page.goto(`${ORIGIN}/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "sources" })}`);
    await page.waitForSelector("[data-list='left-unlinked']", { timeout: 120_000 });
    await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector("[data-list='left-unlinked']")?.previousElementSibling?.scrollIntoView({ block: "start" }));
    await shoot(page, `sources-${palette}`);
    await page.locator("[data-list='left-unlinked'] > details > summary").first().click();
    await page.locator("[data-list='left-unlinked'] > details[open] details > summary .sources-count").first().click();
    await page.evaluate(() => document.querySelector("[data-list='left-unlinked']")?.previousElementSibling?.scrollIntoView({ block: "start" }));
    await shoot(page, `sources-open-${palette}`);
    await context.close();
  }
} finally {
  await browser.close();
}

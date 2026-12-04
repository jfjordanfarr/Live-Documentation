// The stills of a file pinned on the Local Map with its reader panel open, matched to the census's stills of the trial
// "one of these" (same viewport, same pinned file, same palettes, the pointer off the reader), for a bundle built from a
// scan: the whole page and the reader panel alone. Run through the browser lane:
//   node scripts/browser-lane.mjs --label sql -- npx tsx --tsconfig ./tsconfig.base.json <this> <bundle> <out dir> <form name> <file> <palette>...
// 2026-12-04, builder sql; adapted from the census's one-of-stills.mts of the same day.
import { chromium } from "@playwright/test";
import * as fs from "node:fs/promises";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapStill } from "../../../../../../../tests/e2e/still-picture";

const [bundle, out, form, pinned, ...palettes] = process.argv.slice(2);
const ORIGIN = "http://stills.local";
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch(browserLaunchOptions());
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
    const state = compressSnapshot({ ...DEFAULT_SNAPSHOT, selectedNodeId: pinned, inspection: { kind: "file", nodeId: pinned } });
    await page.goto(`${ORIGIN}/?s=${state}`);
    await localMapStill(page);
    await page.waitForTimeout(800);
    // Scroll the reader to the file's dependencies, as the census's stills scroll to its rows beside the true lines.
    await page.evaluate(() => document.querySelector("[data-reader-section='dependencies']")?.scrollIntoView({ block: "start" }));
    // The pointer off the reader, so that no row is taken in its hover state.
    await page.mouse.move(700, 450);
    await page.waitForTimeout(300);
    const name = `${form}-${palette}`;
    await page.screenshot({ path: path.join(out, `${name}-page.png`) });
    await page.locator("#detail-panel").screenshot({ path: path.join(out, `${name}-reader.png`) });
    console.log("wrote", name);
    await context.close();
  }
} finally {
  await browser.close();
}

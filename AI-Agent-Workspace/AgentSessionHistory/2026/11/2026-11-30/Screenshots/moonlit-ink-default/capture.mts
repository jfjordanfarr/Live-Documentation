// The pictures of this folder that the contact sheet does not draw (2026-11-30): a documented and test-backed subject
// with a pin at the 2D map's three looks, and the scanning page, each in the default palette or in one named.
// Run from the repository root after `npm run build` and `npm run e2e:bundles`, through the browser lane:
//   node scripts/browser-lane.mjs --label palette -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out> looks|scanner [palette]
import { chromium, type BrowserContext, type Page } from "@playwright/test";
import * as fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { customProperties, PALETTES } from "../../../../../../../packages/explorer/src/client/palette";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapSettled, localMapStill } from "../../../../../../../tests/e2e/still-picture";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../../../..");
const [out, which, palette] = process.argv.slice(2);
const ORIGIN = "http://sheet.local";
const BUNDLE = path.join(REPO, "dist/explorer");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".md": "text/markdown" };

/** Answers the page's requests from the built Explorer, as the contact sheet does. */
async function serve(context: BrowserContext): Promise<void> {
  await context.route(`${ORIGIN}/**`, async route => {
    let file = path.join(BUNDLE, decodeURIComponent(new URL(route.request().url()).pathname));
    try {
      if ((await fs.stat(file)).isDirectory()) file = path.join(file, "index.html");
      await route.fulfill({ body: await fs.readFile(file), contentType: TYPES[path.extname(file)] ?? "application/octet-stream" });
    } catch { await route.fulfill({ status: 404, body: "" }); }
  });
}

/** A palette named is the viewer's saved choice, written before the page loads; none named, the page draws its default. */
async function seed(context: BrowserContext): Promise<void> {
  if (!palette) return;
  await context.addInitScript(`localStorage.setItem(${JSON.stringify(PERSISTED_UI_KEY)}, ${JSON.stringify(JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { appearance: { palette } } }))});`);
}

const tag = palette ?? "default";
const shot = async (page: Page, name: string): Promise<void> => { await page.screenshot({ path: path.join(out, `${name}--${tag}.png`) }); console.log(`${name}--${tag}`); };
const press = async (page: Page, name: string, times: number): Promise<void> => {
  const button = page.getByRole("button", { name, exact: true });
  for (let i = 0; i < times && await button.isEnabled(); i++) { await button.click(); await localMapSettled(page, 60_000); await localMapStill(page); }
};

await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch(browserLaunchOptions());
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await serve(context);
  await seed(context);
  const page = await context.newPage();
  if (which === "looks") {
    // palette.ts, test-backed and documented, the subject; types.ts pinned beside it.
    const subject = "packages/explorer/src/client/palette.ts", pin = "packages/explorer/src/client/types.ts";
    const address = `?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: subject, pinSet: { entries: [{ nodeId: pin, symbol: "*" }] } })}`;
    await page.goto(`${ORIGIN}/${address}`);
    await page.locator(`#map-container .node-card[data-id="${subject}"]`).waitFor({ timeout: 90_000 });
    await localMapSettled(page, 150_000);
    await localMapStill(page);
    const look = async (): Promise<void> => {
      await page.mouse.move(5, 895);
      await page.waitForTimeout(600);
      await shot(page, `2d-subject-pinned-${await page.locator("#map-container").getAttribute("data-look")}`);
    };
    await look();
    await press(page, "Zoom In", 4);
    await look();
    await press(page, "Zoom Out", 14);
    await look();
  } else if (which === "scanner") {
    // The scanning page draws in the build's default palette until a scan mounts the Explorer; another palette is set
    // on its root as the Explorer sets a chosen one (dom.ts, applyPalette).
    await page.goto(pathToFileURL(path.join(REPO, "dist/scanner/live-documentation-scanner.html")).href);
    await page.locator("#scanner-shell").waitFor();
    if (palette) await page.evaluate(properties => { for (const [name, value] of properties) document.documentElement.style.setProperty(name, value); }, customProperties(PALETTES[palette as keyof typeof PALETTES]));
    await page.waitForTimeout(800);
    await shot(page, "scanner");
  } else {
    throw new Error(`Name looks or scanner, not ${which}.`);
  }
  await context.close();
} finally {
  await browser.close();
}

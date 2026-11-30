// The press timer of 2026-11-30: how long one press's task holds the page on this repository's 2D map, and the longest
// task of landing on one declared entry among its neighbours. It joins the root's two probes of the same morning and the
// day before (../move-seen/move-seen.mts, ../../../2026-11-29/Probes/landing-time/landing-time.mts) and adds the Pin.
// Run from the repository's root, after `npm run build` and `npm run e2e:bundles`, through the browser lane:
//   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file>
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapStill, localRetainUrl } from "../../../../../../../tests/e2e/still-picture";

const PORT = 47913;
const origin = `http://localhost:${PORT}`;
const LIVE_DOCS = "packages/engine/src/live-docs";
const GRAPH = `${LIVE_DOCS}/graph.ts`;
const httpServer = createRequire(import.meta.url).resolve("http-server/bin/http-server");
const server = spawn(process.execPath, [httpServer, "dist/explorer", "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));
const storageState = { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } }) }] }] };

/** Presses inside the page, so that the press and the task it runs share one clock; then the frames until the picture is still. */
async function press(page: Page, selector: string): Promise<{ task: number; layoutMs: number; frames: number }> {
  return page.evaluate(selector => new Promise(resolve => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed")!;
    const before = performance.now();
    document.querySelector<HTMLElement>(selector)!.click();
    const task = performance.now() - before;
    let still = 0, frames = 0;
    const tick = (): void => {
      const moving = root.dataset.moving === "true";
      if (moving) frames++;
      still = moving ? 0 : still + 1;
      if (still < 20) requestAnimationFrame(tick);
      else resolve({ task: Math.round(task), layoutMs: Number(root.dataset.layoutMs), frames });
    };
    requestAnimationFrame(tick);
  }), selector);
}

const browser = await chromium.launch(browserLaunchOptions());
try {
  const context = await browser.newContext({ viewport: { width: 1800, height: 1100 }, storageState });
  const page = await context.newPage();
  await page.addInitScript("globalThis.__name = value => value");
  await page.goto(`${origin}${localRetainUrl("/", [GRAPH, "packages/explorer/src/shared/staticBuilder.ts"])}`);
  await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
  await localMapStill(page);
  const handle = `#map-container .local-directory-label[data-directory="${LIVE_DOCS}"]`;
  const pin = `#map-container .node-card[data-id="${LIVE_DOCS}/document.ts"] .local-file-pin`;
  for (let round = 1; round <= 3; round++) {
    for (const [name, selector] of [["Open", `${handle} .local-directory-open`], ["Pin", pin], ["Unpin", pin], ["Close", `${handle} .local-directory-close`]]) {
      const result = await press(page, selector);
      console.log(`${name}, round ${round}: press's task ${result.task} ms (page's layout ${result.layoutMs} ms); frames while moving ${result.frames}; load ${os.loadavg()[0].toFixed(1)}`);
      await localMapStill(page);
    }
  }
  await context.close();

  // Landing on graph.ts as the one declared entry, the bundle rewritten as the browser case does (explorer-navigation.spec.ts).
  for (let round = 1; round <= 3; round++) {
    const landing = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState });
    const tab = await landing.newPage();
    await tab.addInitScript(() => {
      (window as unknown as { __long: number[] }).__long = [];
      new PerformanceObserver(list => { for (const entry of list.getEntries()) (window as unknown as { __long: number[] }).__long.push(Math.round(entry.duration)); }).observe({ type: "longtask", buffered: true });
    });
    await tab.route("**/explorer-data.json", async route => {
      const response = await route.fetch();
      const bundle = await response.json() as { graph: { files: Record<string, { entries: unknown[] }> }; board?: unknown };
      delete bundle.board;
      for (const file of Object.values(bundle.graph.files)) file.entries = [];
      bundle.graph.files[GRAPH].entries = [{ reason: "command", command: "graph", declarer: { label: "package.json", link: "../../../../package.json.mdmd.md" } }];
      await route.fulfill({ response, json: bundle });
    });
    await tab.goto(`${origin}/`);
    await tab.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
    await localMapStill(tab);
    const { long, layoutMs, cards } = await tab.evaluate(() => ({
      long: (window as unknown as { __long: number[] }).__long,
      layoutMs: Number(document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.layoutMs),
      cards: document.querySelectorAll("#map-container .node-card").length
    }));
    console.log(`Landing on one entry, round ${round}: ${cards} cards; longest task ${Math.max(...long)} ms (page's layout ${layoutMs} ms); load ${os.loadavg()[0].toFixed(1)}`);
    await landing.close();
  }
} finally {
  await browser.close();
  server.kill();
}

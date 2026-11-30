// Where the time goes when the Explorer lands on one declared entry point, against landing on the root, with the
// bundle passed through the same rewrite the browser case uses (tests/e2e/explorer-navigation.spec.ts). Root's own
// measurement of 2026-11-30, on a private port, with the suite's launch and seed. Run from the repository's root, after
// the builds, through the browser lane: see the README beside it.
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";

const PORT = 47811;
const origin = `http://localhost:${PORT}`;
const httpServer = createRequire(import.meta.url).resolve("http-server/bin/http-server");
const server = spawn(process.execPath, [httpServer, "dist/explorer", "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));

const browser = await chromium.launch(browserLaunchOptions());
try {
  for (const kind of ["one entry", "root", "one entry", "root", "one entry", "root"]) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } }) }] }] }
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      (window as unknown as { __long: number[][] }).__long = [];
      new PerformanceObserver(list => { for (const entry of list.getEntries()) (window as unknown as { __long: number[][] }).__long.push([Math.round(entry.startTime), Math.round(entry.duration)]); }).observe({ type: "longtask", buffered: true });
    });
    const marks: Record<string, number> = {};
    const start = Date.now();
    await page.route("**/explorer-data.json", async route => {
      marks.asked = Date.now() - start;
      const response = await route.fetch();
      marks.fetched = Date.now() - start;
      const bundle = await response.json() as { graph: { files: Record<string, { entries: unknown[] }> }; board?: unknown };
      delete bundle.board;
      if (kind === "one entry") {
        for (const file of Object.values(bundle.graph.files)) file.entries = [];
        bundle.graph.files["packages/engine/src/live-docs/graph.ts"].entries = [{ reason: "command", command: "graph", declarer: { label: "package.json", link: "../../../../package.json.mdmd.md" } }];
      }
      marks.rewritten = Date.now() - start;
      await route.fulfill({ response, json: bundle });
      marks.fulfilled = Date.now() - start;
    });
    await page.goto(`${origin}/`);
    marks.gotoReturned = Date.now() - start;
    await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
    marks.placed = Date.now() - start;
    const cards = await page.locator("#map-container .node-card").count();
    const long = await page.evaluate(() => (window as unknown as { __long: number[][] }).__long);
    console.log(`${kind}: ${JSON.stringify(marks)}; wait after goto ${marks.placed - marks.gotoReturned} ms; cards ${cards}; long tasks [start,ms] ${JSON.stringify(long.filter(entry => entry[1] >= 200))}`);
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}

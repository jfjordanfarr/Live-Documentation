// When does `localMapSettled` return on a landing with the continuing search on, and what does the search do after?
// A builder's probe of the night of 2026-11-30 (run on 2026-12-01 UTC), asked after `search-bar.spec.ts:109` ran out of
// its 30 s on the day's tip where it had passed in 18.7 s on `ac89f3866`. It opens search-bar's own landing
// (`packages/explorer/src/client/index.ts`, no stored tuning, so the search runs as shipped, 1280 by 720 as the suite's
// default viewport) and makes the case's three choices with its own helper (a symbol, a directory, a file), and after each
// calls the suite's `localMapSettled` and notes how long it took, the search's status and tries when it returned, and
// the last changes of the search and the map's flags before it; then watches 15 s more for anything of the search.
// Run from the repository's root, after `npm run build` and `npm run e2e:bundles`, through the browser lane:
//   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file> <built site> [label] [runs]
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";

import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { choose } from "../../../../../../../tests/e2e/search-bar";
import { localMapSettled } from "../../../../../../../tests/e2e/still-picture";

const [site = "dist/explorer", label = "build", runs = "1"] = process.argv.slice(2);
const PORT = 48730 + Math.floor(Math.random() * 100);
const origin = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [createRequire(import.meta.url).resolve("http-server/bin/http-server"), site, "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));
const INDEX = "packages/explorer/src/client/index.ts";

const browser = await chromium.launch(browserLaunchOptions());
try {
  for (let run = 1; run <= Number(runs); run++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    await page.addInitScript("globalThis.__name = value => value");
    // The search's status and tries, and the map's flags, logged at every change from the page's start.
    await page.addInitScript(() => {
      const log: string[] = [];
      (window as unknown as { __settle: string[] }).__settle = log;
      let last = "";
      const tick = (): void => {
        const map = document.querySelector<HTMLElement>("#map-container"), root = map?.querySelector<HTMLElement>(".local-placed");
        const now = `status=${root?.dataset.searchStatus ?? "-"} tried=${root?.dataset.searchTried ?? "-"} adopted=${root?.dataset.searchAdopted ?? "-"} camera=${map?.dataset.camera ?? "-"} arrival=${map?.dataset.arrival ?? "-"} fading=${!!map?.classList.contains("local-look-fading")} moving=${root?.dataset.moving ?? "-"} look=${map?.dataset.look ?? "-"}`;
        if (now !== last) { log.push(`${Math.round(performance.now())} ${now}`); last = now; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const started = Date.now();
    const search = (): Promise<unknown> => page.evaluate(() => { const root = document.querySelector<HTMLElement>("#map-container .local-placed"); return { at: Math.round(performance.now()), status: root?.dataset.searchStatus ?? null, tried: root?.dataset.searchTried ?? null }; });
    const step = async (what: string, act: () => Promise<void>): Promise<void> => {
      const from = await page.evaluate(() => Math.round(performance.now()));
      await act();
      await localMapSettled(page, 120_000);
      const said = await search() as { at: number };
      const log = await page.evaluate(() => (window as unknown as { __settle: string[] }).__settle);
      console.log(`${label} run ${run}, ${what}: settled in ${said.at - from} ms, the search ${JSON.stringify(said)}; case so far ${Date.now() - started} ms`);
      console.log(`  ${log.filter(line => Number(line.split(" ")[0]) >= from).slice(-6).join("\n  ")}`);
    };
    await step("landing", async () => { await page.goto(`${origin}/?view=local&node=${encodeURIComponent(INDEX)}`); });
    // search-bar.spec.ts's three choices, by its own helper.
    await step("symbol chosen", () => choose(page, "subject", "spatialNodeValue", { file: "packages/explorer/src/client/views/forceGraphLayout.ts", symbol: "spatialNodeValue" }));
    await step("directory chosen", () => choose(page, "subject", "views", { directory: "packages/explorer/src/client/views" }));
    await step("file chosen", () => choose(page, "subject", "index.ts", { file: INDEX }));
    // Whether anything of the search runs after the last return.
    const last = await search() as { at: number };
    await page.waitForTimeout(15_000);
    const log = await page.evaluate(() => (window as unknown as { __settle: string[] }).__settle);
    const after = log.filter(line => Number(line.split(" ")[0]) > last.at);
    console.log(`${label} run ${run}: changes in the 15 s after the last return (${after.length}): ${after.slice(0, 10).join(" | ")}; load ${os.loadavg()[0].toFixed(1)}`);
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}

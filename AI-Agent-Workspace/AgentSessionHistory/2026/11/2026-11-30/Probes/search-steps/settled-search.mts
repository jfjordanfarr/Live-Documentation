// The settled-picture recorder of 2026-11-30 with the continuing search on, as the owner's page runs: the cost builder's
// `../first-draw-pricing/picture-record.mts` (which records with the search off, as the suite has it) with the search as
// shipped and a site of one's choosing, so that a build that changes how the search adopts a picture can be held to the
// picture the map settles on before it. Each scenario is opened, waited until the search has ended and the picture is
// still, read, and read again after each press it names. Compare two folders with `../first-draw-pricing/compare.mjs`.
// Run from the repository's root, after `npm run build` and `npm run live-docs:visualize`, through the browser lane:
//   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file> <site> <out folder> <scenario...|all>
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { readSettled, watchPage } from "../../../../../../../tests/e2e/scenarios/instrument";
import { displayNames, loadGraph, localMapSettled, localMapStill, localRetainUrl } from "../../../../../../../tests/e2e/still-picture";

const [site, out, ...wanted] = process.argv.slice(2);
if (!site || !out || !wanted.length) throw new Error("Usage: settled-search.mts <site> <out folder> <scenario...|all>");
fs.mkdirSync(out, { recursive: true });
const PORT = 47700 + Math.floor(Math.random() * 100);
const origin = `http://localhost:${PORT}`;
const httpServer = createRequire(import.meta.url).resolve("http-server/bin/http-server");
const server = spawn(process.execPath, [httpServer, site, "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));

const LIVE_DOCS = "packages/engine/src/live-docs";
const GRAPH = `${LIVE_DOCS}/graph.ts`;
const handle = (directory: string): string => `#map-container .local-directory-label[data-directory="${directory}"]`;
const PRESSES = [
  { name: "open", selector: `${handle(LIVE_DOCS)} .local-directory-open` },
  { name: "pin", selector: `#map-container .node-card[data-id="${LIVE_DOCS}/document.ts"] .local-file-pin` },
  { name: "close", selector: `${handle(LIVE_DOCS)} .local-directory-close` }
];
interface Scenario { name: string; address: string; tuning?: Record<string, unknown>; presses?: Array<{ name: string; selector: string }> }
const SCENARIOS: Scenario[] = [
  { name: "two", address: localRetainUrl("/", [GRAPH, "packages/explorer/src/shared/staticBuilder.ts"]), presses: PRESSES },
  { name: "landing", address: `/?view=local&node=${encodeURIComponent(GRAPH)}` },
  { name: "dir-grid", address: `/?view=local&mode=2d&dir=${encodeURIComponent(LIVE_DOCS)}` }
];

/** What the page wrote, as `picture-record.mts` reads it, with the search's own record beside the root's. */
async function written(page: Page): Promise<unknown> {
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    const data = root ? Object.fromEntries(["orderStart", "orderStarts", "orderScore", "orderSignals", "placementCost", "placementOptimal", "flowShape", "flowShapes",
      "searchStatus", "searchTried", "searchAdopted", "searchShown", "searchBest", "searchAlignmentTried", "searchAlignmentAdopted", "searchCycleTried", "searchCycleAdopted"].map(key => [key, root.dataset[key] ?? null])) : null;
    const size = root ? { width: root.style.width, height: root.style.height } : null;
    const cards = [...document.querySelectorAll<HTMLElement>("#map-container .local-column")].map(wrapper => ({
      id: wrapper.querySelector<HTMLElement>("[data-id]")?.dataset.id ?? wrapper.textContent?.slice(0, 40),
      style: wrapper.getAttribute("style"),
      card: wrapper.firstElementChild?.getAttribute("style") ?? null,
      rows: [...wrapper.querySelectorAll<HTMLElement>(".symbol-row")].map(row => `${row.dataset.symbol}|${row.className}|${row.getAttribute("style") ?? ""}`)
    }));
    const wires = [...document.querySelectorAll<SVGPathElement>("#map-connections path")].map(p => `${p.getAttribute("class")}|${p.dataset.sourceId}|${p.dataset.targetId}|${p.getAttribute("d")}`).sort();
    const membranes = [...document.querySelectorAll("#map-container .local-membrane-shape")].map(p => `${(p as HTMLElement).dataset.directory}|${p.getAttribute("d")}`);
    const bands = [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-band, #map-container .local-directory-label, #map-container .local-pass-through")]
      .map(b => `${b.className}|${b.dataset.directory ?? b.dataset.lane}|${b.getAttribute("style")}|${b.dataset.segments ?? ""}|${b.dataset.slots ?? ""}`);
    return { data, size, cards, wires, membranes, bands, grid: null };
  });
}

const browser = await chromium.launch(browserLaunchOptions());
try {
  for (const scenario of SCENARIOS.filter(s => wanted.includes(s.name) || wanted.includes("all"))) {
    const started = Date.now();
    const context = await browser.newContext({
      viewport: { width: 1800, height: 1100 },
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...(scenario.tuning ?? {}) } } }) }] }] }
    });
    const page = await context.newPage();
    await page.addInitScript("globalThis.__name = value => value");
    const watch = watchPage(page, origin);
    const graph = await loadGraph(page, `${origin}/`);
    const names = displayNames(graph, graph.nodes.map(node => node.id));
    await page.goto(`${origin}${scenario.address}`);
    await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
    await localMapSettled(page, 120_000);
    await localMapStill(page);
    const steps: Array<{ step: string; reading: unknown; extras: unknown }> = [];
    const read = async (step: string): Promise<void> => {
      const reading = await readSettled(page, { scenario: scenario.name, map: "/", watch, names, shotPath: path.join(out, `${scenario.name}-${step}.png`) });
      steps.push({ step, reading, extras: await written(page) });
    };
    await read("settled");
    for (const press of scenario.presses ?? []) {
      const found = await page.evaluate(selector => { const control = document.querySelector<HTMLElement>(selector); control?.click(); return !!control; }, press.selector);
      if (!found) throw new Error(`${scenario.name}: the picture has no ${press.selector}`);
      await localMapSettled(page, 120_000);
      await localMapStill(page);
      await read(press.name);
    }
    fs.writeFileSync(path.join(out, `${scenario.name}.json`), JSON.stringify(steps));
    console.log(`${scenario.name}: ${steps.map(s => s.step).join(", ")} in ${Date.now() - started} ms; load ${os.loadavg()[0].toFixed(1)}`);
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}

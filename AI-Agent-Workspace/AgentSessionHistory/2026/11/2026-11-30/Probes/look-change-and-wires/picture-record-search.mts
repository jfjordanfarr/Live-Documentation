// The day's settled-picture recorder (../first-draw-pricing/picture-record.mts) with two switches, for comparing the
// picture with the continuing search on (2026-11-30, the mend that makes the search wait through a look's fade):
// RECORD_SEARCH=on leaves the search as shipped and waits up to three minutes for it to end at each settled picture;
// RECORD_SITE=<built site> serves another build than dist/explorer. Records compare with ../first-draw-pricing/compare.mjs.
// Run from the repository's root, after `npm run build` and `npm run e2e:bundles`, through the browser lane:
//   RECORD_SEARCH=on node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out folder> <scenario...|all>
// A record is a JSON file per scenario in <out folder> (tens of megabytes for this repository's map; not committed).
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

const SEARCH = process.env.RECORD_SEARCH === "on";
const [out, ...wanted] = process.argv.slice(2);
if (!out || !wanted.length) throw new Error("Usage: picture-record.mts <out folder> <scenario...|all>");
fs.mkdirSync(out, { recursive: true });
const PORT = 47830 + Math.floor(Math.random() * 100);
const origin = `http://localhost:${PORT}`;
const httpServer = createRequire(import.meta.url).resolve("http-server/bin/http-server");
const server = spawn(process.execPath, [httpServer, process.env.RECORD_SITE ?? "dist/explorer", "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));

const LIVE_DOCS = "packages/engine/src/live-docs";
const GRAPH = `${LIVE_DOCS}/graph.ts`;
const handle = (directory: string): string => `#map-container .local-directory-label[data-directory="${directory}"]`;

interface Scenario { name: string; base: string; address: string; tuning?: Record<string, unknown>; viewport?: { width: number; height: number }; look?: "connections" | "overview"; presses?: Array<{ name: string; selector: string }> }

/** The two-file picture's presses: live-docs opened, document.ts pinned whole, live-docs closed. */
const PRESSES = [
  { name: "open", selector: `${handle(LIVE_DOCS)} .local-directory-open` },
  { name: "pin", selector: `#map-container .node-card[data-id="${LIVE_DOCS}/document.ts"] .local-file-pin` },
  { name: "close", selector: `${handle(LIVE_DOCS)} .local-directory-close` }
];
const ESTATE = ["Contracts/IPaymentService.cs", "PaymentService/PaymentService.cs", "Gateway/Wcf/HubProxy.cs", "Hub/PaymentHub.cs", "Portal/Services/GatewayClient.cs"];
const SCENARIOS: Scenario[] = [];
for (const look of [undefined, "connections", "overview"] as const) {
  const suffix = look ? `-${look}` : "";
  SCENARIOS.push(
    { name: `two${suffix}`, base: "/", address: localRetainUrl("/", [GRAPH, "packages/explorer/src/shared/staticBuilder.ts"]), viewport: { width: 1800, height: 1100 }, look, presses: PRESSES },
    { name: `landing${suffix}`, base: "/", address: `/?view=local&node=${encodeURIComponent(GRAPH)}`, look },
    { name: `dir-grid${suffix}`, base: "/", address: `/?view=local&mode=2d&dir=${encodeURIComponent(LIVE_DOCS)}`, look },
    { name: `dir-flow${suffix}`, base: "/", address: `/?view=local&mode=2d&dir=${encodeURIComponent(LIVE_DOCS)}`, tuning: { directoryLayout: "flow" }, look },
    { name: `estate${suffix}`, base: "/samples/estate/", address: localRetainUrl("/samples/estate/", ESTATE), look },
    { name: `tidepool${suffix}`, base: "/samples/tidepool/", address: "/samples/tidepool/?view=local&mode=2d", look },
    { name: `rosetta-ts${suffix}`, base: "/samples/rosetta/typescript/", address: "/samples/rosetta/typescript/?view=local&mode=2d", look }
  );
}

/** Zooms out until the map draws the look named. */
async function toLook(page: Page, look: string | undefined): Promise<void> {
  if (!look) return;
  for (let press = 0; press < 8; press++) {
    if (await page.evaluate(() => document.querySelector<HTMLElement>("#map-container")?.dataset.look ?? "") === look) return;
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await localMapSettled(page, 180_000); await localMapStill(page);
  }
  throw new Error(`The map never drew the ${look} look.`);
}

/** What the page wrote that the scenario instrument does not read: the root's record of its choice, every wrapper's, card's and row's style, every wire's and membrane's path, every band, label and lane. */
async function written(page: Page): Promise<unknown> {
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    const data = root ? Object.fromEntries(["orderStart", "orderStarts", "orderScore", "orderSignals", "placementCost", "placementOptimal", "flowShape", "flowShapes"].map(key => [key, root.dataset[key] ?? null])) : null;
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
    // A build instrumented for it says how far each kind of the card reading's raw readings stood from the layout's grid.
    const grid = (window as unknown as { __gridDistance?: unknown }).__gridDistance ?? null;
    return { data, size, cards, wires, membranes, bands, grid };
  });
}

const browser = await chromium.launch(browserLaunchOptions());
try {
  for (const scenario of SCENARIOS.filter(s => wanted.includes(s.name) || wanted.includes("all"))) {
    const started = Date.now();
    const context = await browser.newContext({
      viewport: scenario.viewport ?? { width: 1600, height: 1000 },
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...(SEARCH ? {} : { searchStarts: 0 }), ...(scenario.tuning ?? {}) } } }) }] }] }
    });
    const page = await context.newPage();
    // tsx names every function it compiles through a helper the page does not have.
    await page.addInitScript("globalThis.__name = value => value");
    const watch = watchPage(page, origin);
    const graph = await loadGraph(page, `${origin}${scenario.base}`);
    const names = displayNames(graph, graph.nodes.map(node => node.id));
    await page.goto(`${origin}${scenario.address}`);
    await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
    await localMapSettled(page, 180_000); await localMapStill(page);
    await toLook(page, scenario.look);
    const steps: Array<{ step: string; reading: unknown; extras: unknown }> = [];
    const read = async (step: string): Promise<void> => {
      const reading = await readSettled(page, { scenario: scenario.name, map: scenario.base, watch, names, shotPath: path.join(out, `${scenario.name}-${step}.png`) });
      steps.push({ step, reading, extras: await written(page) });
    };
    await read("settled");
    for (const press of scenario.presses ?? []) {
      // Pressed inside the page, as a person's press reaches it whether or not the look draws the control.
      const found = await page.evaluate(selector => { const control = document.querySelector<HTMLElement>(selector); control?.click(); return !!control; }, press.selector);
      if (!found) throw new Error(`${scenario.name}: the picture has no ${press.selector}`);
      await localMapSettled(page, 180_000); await localMapStill(page);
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

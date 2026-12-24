/**
 * Says what share of the file names and public names of some scans' code and tests a card of each width shows whole, in the map's own type.
 * Written to choose one width by counting and not by eye.
 *
 *   node scripts/browser-lane.mjs --label widths --max-seconds 60 -- npx tsx --tsconfig tsconfig.base.json \
 *     AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/Research/folder-outlines/widths.mts <explorer-data.json> ...
 *
 * It sees only the fonts of the machine it runs on: here Liberation Sans, in the owner's browser Segoe UI.
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
interface Scan { graph: { files: Record<string, { archetype?: string; symbols?: Array<string | { name: string }>; publicSymbols?: Array<string | { name: string }> }> } }
const all = Object.fromEntries(process.argv.slice(2).map(file => {
  const files = Object.entries((JSON.parse(fs.readFileSync(file, "utf8")) as Scan).graph.files).filter(([, each]) => each.archetype === "implementation" || each.archetype === "test");
  return [file, { titles: files.map(([path]) => path.split("/").pop()!), names: files.flatMap(([, each]) => (each.symbols ?? each.publicSymbols ?? []).map(name => typeof name === "string" ? name : name.name)) }];
}));
const browser = await chromium.launch(browserLaunchOptions());
const page = await browser.newPage(); await page.addInitScript("globalThis.__name = f => f"); await page.goto("about:blank");
const out = await page.evaluate(all => {
  const c = document.createElement("canvas").getContext("2d")!;
  const family = "Inter, 'Segoe UI', system-ui, sans-serif";
  const width = (font: string, list: string[]) => { c.font = `${font} ${family}`; return list.map(x => c.measureText(x).width); };
  return Object.fromEntries(Object.entries(all as Record<string, { titles: string[]; names: string[] }>).map(([k, { titles, names }]) => [k, { titles: width("650 15px", titles), names: width("500 13px", names) }]));
}, all);
await browser.close();
const share = (l: number[], room: number) => `${(100 * l.filter(x => x <= room).length / l.length).toFixed(1)}%`;
for (const W of [216, 240, 264, 288, 312, 336, 360]) console.log(W, Object.entries(out).map(([k, { titles, names }]) => `${k}: titles ${share(titles, W - 24)} names ${share(names, W - 56)} with two badges ${share(names, W - 56 - 46)}`).join(" | "));

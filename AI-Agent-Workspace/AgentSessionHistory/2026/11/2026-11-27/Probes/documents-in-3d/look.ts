/**
 * Root's probe for Turn 10 of 2026-11-27, of three things the owner met on the day's links. Nothing here is product
 * code; it opens the built Explorer as it stands and reads what the page drew.
 *
 *   documents  `types.ts` at one hop: which documents stand as spheres as each Display switch is pressed, how large and
 *              how strong, and what the key says.
 *   pins       `palette.ts` selected and not pinned, as the owner's link was: what a press on it, and a second, draw.
 *   quake      `types.ts` at one hop: how far each sphere that stays is moved when Show Tests is switched off and on
 *              again, read from the spheres' places in the picture's own units, every 50 ms.
 *
 *   node scripts/browser-lane.mjs --label root -- npx tsx --tsconfig ./tsconfig.base.json <this file> <out dir> <documents|pins|quake>
 */
import { chromium, type Browser, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "/workspaces/Live-Documentation/packages/explorer/src/client/persistence/compressed-url-state";
import { browserLaunchOptions } from "/workspaces/Live-Documentation/tests/e2e/browser-launch";
import { observeGraph, renderedLinks, renderedNodes } from "/workspaces/Live-Documentation/tests/e2e/force-graph-observation";

const OUT = path.resolve(process.argv[2] ?? ".");
const WHAT = process.argv[3] ?? "documents";
const TYPES = "packages/explorer/src/client/types.ts";
const PALETTE = "packages/explorer/src/client/palette.ts";
const query = (state: Partial<UrlStateSnapshot>): string => `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, ...state })}`;

async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelector("#graph-svg")?.getAttribute("aria-busy") === "false", undefined, { timeout: 150_000 });
  await page.waitForTimeout(2000);
}
const legend = (page: Page): Promise<string> => page.evaluate(() => [...document.querySelectorAll("#spatial-legend .legend-row")].map(row => (row.textContent ?? "").replace(/\s+/g, " ").trim()).filter(Boolean).join(" | "));
const stats = async (page: Page): Promise<string> => ((await page.locator("#stats-line").textContent()) ?? "").replace(/\s+/g, " ").trim();
const pinsShown = async (page: Page): Promise<string> => ((await page.locator("body").evaluate(() => [...document.querySelectorAll("button")].map(button => (button.textContent ?? "").trim()).find(text => /^\d+ pins?$/.test(text)) ?? "no pin count")));

async function documents(browser: Browser, origin: string): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript("globalThis.__name = fn => fn;");
  await observeGraph(page);
  await page.goto(`${origin}${query({ perspective: "3d", selectedNodeId: TYPES, layout: { forceGraph: { hops: 1 } } })}`);
  await settled(page);
  const say = async (label: string): Promise<void> => {
    const nodes = await renderedNodes(page), links = await renderedLinks(page);
    const docs = nodes.filter(node => node.id.startsWith("related:"));
    const wires = links.filter(link => link.kind === "related-doc" || link.kind === "cited-by");
    console.log(`\n${label}: ${nodes.length} spheres, ${docs.length} documents, ${wires.length} document wires (${wires.filter(wire => wire.visible).length} visible)`);
    console.log(`  ${await stats(page)}`);
    console.log(`  key: ${await legend(page)}`);
    for (const doc of docs.slice(0, 12)) console.log(`  ${doc.id.slice(8)}: ${doc.screenRadius.toFixed(1)} px radius, opacity ${doc.opacity.toFixed(2)}, at ${Math.round(doc.x)},${Math.round(doc.y)}`);
    await page.screenshot({ path: path.join(OUT, `documents-${label.replace(/\W+/g, "-").toLowerCase()}.png`) });
  };
  await say("no document switch");
  await page.locator("#filter-toggle-related-docs").check({ force: true });
  await settled(page);
  await say("Show Related Docs");
  await page.locator("#filter-toggle-citing-docs").check({ force: true });
  await settled(page);
  await say("both document switches");
  await page.locator("#filter-toggle-related-docs").uncheck({ force: true });
  await settled(page);
  await say("Show Citing Docs");
  await context.close();
}

async function pins(browser: Browser, origin: string): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript("globalThis.__name = fn => fn;");
  await observeGraph(page);
  await page.goto(`${origin}${query({ perspective: "3d", selectedNodeId: PALETTE, layout: { forceGraph: { hops: 0 } } })}`);
  await settled(page);
  const say = async (label: string): Promise<{ x: number; y: number } | undefined> => {
    const nodes = await renderedNodes(page), links = await renderedLinks(page);
    const subject = nodes.find(node => node.id === PALETTE);
    console.log(`\n${label}: ${nodes.length} spheres (${nodes.filter(node => node.opacity > .5).length} at more than half strength), ${links.length} wires; ${await pinsShown(page)}; subject ${subject ? `at ${Math.round(subject.x)},${Math.round(subject.y)}, opacity ${subject.opacity.toFixed(2)}` : "not drawn"}`);
    console.log(`  ${await stats(page)}`);
    console.log(`  address: ${new URL(page.url()).search.slice(0, 60)}...; hops control ${await page.evaluate(() => document.querySelector<HTMLSelectElement>('select[aria-label="Hops shown"]')?.value)}`);
    console.log(`  spheres: ${nodes.slice(0, 8).map(node => `${node.name}@${node.opacity.toFixed(2)}`).join(", ")}`);
    await page.screenshot({ path: path.join(OUT, `pins-${label.replace(/\W+/g, "-").toLowerCase()}.png`) });
    return subject ? { x: subject.x, y: subject.y } : undefined;
  };
  const first = await say("as the link lands");
  if (!first) return;
  await page.mouse.move(first.x, first.y);
  await page.waitForTimeout(800);
  await say("hovering the subject");
  await page.mouse.click(first.x, first.y);
  await settled(page);
  const second = await say("after one press on it");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(600);
  await say("after one press, pointer away");
  if (second) { await page.mouse.click(second.x, second.y); await settled(page); }
  await say("after a second press on it");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(600);
  await say("after a second press, pointer away");
  await context.close();
}

async function quake(browser: Browser, origin: string): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript("globalThis.__name = fn => fn;");
  await observeGraph(page);
  await page.goto(`${origin}${query({ perspective: "3d", selectedNodeId: TYPES, layout: { forceGraph: { hops: 1 } } })}`);
  await settled(page);
  await page.waitForTimeout(3000);
  const places = async (): Promise<Map<string, { x: number; y: number; wx: number; wy: number; wz: number; r: number }>> =>
    new Map((await renderedNodes(page)).map(node => [node.id, { x: node.x, y: node.y, wx: node.world.x, wy: node.world.y, wz: node.world.z, r: node.screenRadius }]));
  const report: Array<Record<string, unknown>> = [];
  for (const [label, press] of [["Show Tests off", false], ["Show Tests on again", true]] as const) {
    const before = await places();
    const started = Date.now();
    if (press) await page.locator("#filter-toggle-tests").check({ force: true }); else await page.locator("#filter-toggle-tests").uncheck({ force: true });
    const samples: Array<{ at: number; moved: number; farthest: number; farthestId: string; median: number; staying: number; shown: number }> = [];
    let previous = before, farthestEver = 0, farthestEverId = "", rest = -1;
    for (let tick = 0; tick < 160; tick++) {
      await page.waitForTimeout(50);
      const now = await places(), at = Date.now() - started;
      const shifts: Array<[string, number]> = [];
      let stepMost = 0;
      for (const [id, start] of before) {
        const here = now.get(id);
        if (!here) continue;
        shifts.push([id, Math.hypot(here.x - start.x, here.y - start.y)]);
        const was = previous.get(id);
        if (was) stepMost = Math.max(stepMost, Math.hypot(here.x - was.x, here.y - was.y));
      }
      shifts.sort((a, b) => b[1] - a[1]);
      const median = shifts.length ? shifts[Math.floor(shifts.length / 2)][1] : 0;
      samples.push({ at, moved: stepMost, farthest: shifts[0]?.[1] ?? 0, farthestId: shifts[0]?.[0] ?? "", median, staying: shifts.length, shown: now.size });
      if ((shifts[0]?.[1] ?? 0) > farthestEver) { farthestEver = shifts[0][1]; farthestEverId = shifts[0][0]; }
      if (stepMost < .5) { if (rest < 0) rest = at; } else rest = -1;
      if ([4, 8, 16, 32, 64, 120].includes(tick)) await page.screenshot({ path: path.join(OUT, `quake-${press ? "on" : "off"}-${String(at).padStart(5, "0")}ms.png`) });
      previous = now;
    }
    const last = samples[samples.length - 1];
    const peak = samples.reduce((most, sample) => sample.median > most.median ? sample : most, samples[0]);
    console.log(`\n${label}: ${before.size} spheres before, ${last.shown} after, ${last.staying} stay`);
    console.log(`  farthest any staying sphere was from where it stood: ${farthestEver.toFixed(0)} px (${farthestEverId.split("/").pop()})`);
    console.log(`  the median staying sphere: at most ${peak.median.toFixed(0)} px from where it stood (at ${peak.at} ms), ${last.median.toFixed(0)} px at the end`);
    console.log(`  at the end the farthest stands ${last.farthest.toFixed(0)} px from where it stood (${last.farthestId.split("/").pop()})`);
    console.log(`  came to rest (no sphere moving half a pixel in 50 ms) at ${rest < 0 ? "never within 8 s" : `${rest} ms`}`);
    console.log(`  by time: ${samples.filter((_, index) => [1, 3, 7, 15, 31, 63, 119, 159].includes(index)).map(sample => `${sample.at} ms: median ${sample.median.toFixed(0)}, farthest ${sample.farthest.toFixed(0)}, fastest ${sample.moved.toFixed(1)} px/50ms`).join("; ")}`);
    report.push({ label, before: before.size, after: last.shown, staying: last.staying, farthestEver, farthestEverId, rest, samples });
    await page.waitForTimeout(1500);
  }
  fs.writeFileSync(path.join(OUT, "quake.json"), JSON.stringify(report, null, 1));
  await context.close();
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  const port = await new Promise<number>((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const chosen = (server.address() as net.AddressInfo).port; server.close(() => resolve(chosen)); });
  });
  const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), "/workspaces/Live-Documentation/dist/explorer", "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  await new Promise(resolve => setTimeout(resolve, 1500));
  const browser = await chromium.launch(browserLaunchOptions());
  const origin = `http://127.0.0.1:${port}`;
  try {
    if (WHAT === "documents") await documents(browser, origin);
    if (WHAT === "pins") await pins(browser, origin);
    if (WHAT === "quake") await quake(browser, origin);
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });

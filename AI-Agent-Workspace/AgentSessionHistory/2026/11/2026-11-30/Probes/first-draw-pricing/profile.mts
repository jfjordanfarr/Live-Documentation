// The press profiler of 2026-11-30: profiles presses on the two-file picture of this repository's 2D map and prints,
// through the bundle's source map, the time by original function: inclusive (each function once a sample) and self.
// A press named <press>-frames profiles only what follows the press's task: the move's frames until the picture is still.
// Run from the repository's root, after `npm run build` and `npm run e2e:bundles`, through the browser lane:
//   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file> <press...>
//   presses: open, pin, close, open-frames, close-frames
import { TraceMap, originalPositionFor } from "@jridgewell/trace-mapping";
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapStill, localRetainUrl } from "../../../../../../../tests/e2e/still-picture";

const presses = process.argv.slice(2);
const PORT = 48030 + Math.floor(Math.random() * 100);
const origin = `http://localhost:${PORT}`;
const server = spawn(process.execPath, [createRequire(import.meta.url).resolve("http-server/bin/http-server"), "dist/explorer", "-p", String(PORT), "-s", "-c-1"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));
const map = new TraceMap(fs.readFileSync("dist/explorer/static/index.js.map", "utf8"));

const LIVE_DOCS = "packages/engine/src/live-docs";
const SELECTORS: Record<string, string> = {
  open: `#map-container .local-directory-label[data-directory="${LIVE_DOCS}"] .local-directory-open`,
  pin: `#map-container .node-card[data-id="${LIVE_DOCS}/document.ts"] .local-file-pin`,
  close: `#map-container .local-directory-label[data-directory="${LIVE_DOCS}"] .local-directory-close`
};

interface ProfileNode { id: number; callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number }; children?: number[] }
interface Profile { nodes: ProfileNode[]; samples: number[]; timeDeltas: number[]; startTime: number; endTime: number }

const names = new Map<string, string>();
/** A frame's original name and place: the source map's name at the function's start, with its file and line. */
function nameOf(frame: ProfileNode["callFrame"]): string {
  if (!frame.url.includes("index.js")) return frame.functionName || frame.url || "(native)";
  const key = `${frame.lineNumber}:${frame.columnNumber}`;
  let name = names.get(key);
  if (!name) {
    const at = originalPositionFor(map, { line: frame.lineNumber + 1, column: frame.columnNumber });
    name = `${at.name ?? (frame.functionName || "?")} (${(at.source ?? "?").split("/").at(-1)}:${at.line})`;
    names.set(key, name);
  }
  return name;
}

function summary(profile: Profile, title: string): string {
  const byId = new Map(profile.nodes.map(node => [node.id, node]));
  const parent = new Map<number, number>();
  for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
  const self = new Map<string, number>(), total = new Map<string, number>();
  for (let i = 0; i < profile.samples.length; i++) {
    const ms = (profile.timeDeltas[i + 1] ?? 0) / 1000;
    let id: number | undefined = profile.samples[i];
    const leaf = nameOf(byId.get(id)!.callFrame);
    self.set(leaf, (self.get(leaf) ?? 0) + ms);
    const seen = new Set<string>();
    while (id !== undefined) {
      const name = nameOf(byId.get(id)!.callFrame);
      if (!seen.has(name)) { seen.add(name); total.set(name, (total.get(name) ?? 0) + ms); }
      id = parent.get(id);
    }
  }
  const top = (times: Map<string, number>, count: number): string => [...times].sort((x, y) => y[1] - x[1]).slice(0, count).map(([name, ms]) => `  ${ms.toFixed(0).padStart(6)} ms  ${name}`).join("\n");
  return `== ${title}: ${((profile.endTime - profile.startTime) / 1000).toFixed(0)} ms profiled; load ${os.loadavg()[0].toFixed(1)}\n-- inclusive\n${top(total, 50)}\n-- self\n${top(self, 25)}\n`;
}

const browser = await chromium.launch(browserLaunchOptions());
try {
  const context = await browser.newContext({
    viewport: { width: 1800, height: 1100 },
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } }) }] }] }
  });
  const page: Page = await context.newPage();
  await page.addInitScript("globalThis.__name = value => value");
  await page.goto(`${origin}${localRetainUrl("/", [`${LIVE_DOCS}/graph.ts`, "packages/explorer/src/shared/staticBuilder.ts"])}`);
  await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
  await localMapStill(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
  const untilStill = (): Promise<number[]> => page.evaluate(() => new Promise<number[]>(resolve => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed")!;
    const gaps: number[] = [];
    let still = 0, last = performance.now();
    const tick = (now: number): void => {
      gaps.push(Math.round(now - last));
      last = now;
      still = root.dataset.moving === "true" ? 0 : still + 1;
      if (still < 5) requestAnimationFrame(tick); else resolve(gaps);
    };
    requestAnimationFrame(tick);
  }));
  for (const press of presses) {
    const frames = press.endsWith("-frames");
    const selector = SELECTORS[press.replace(/-frames$/u, "")];
    if (frames) await page.evaluate(selector => { document.querySelector<HTMLElement>(selector)!.click(); }, selector);
    await cdp.send("Profiler.start");
    if (!frames) await page.evaluate(selector => { document.querySelector<HTMLElement>(selector)!.click(); }, selector);
    const gaps = await untilStill();
    const { profile } = await cdp.send("Profiler.stop") as unknown as { profile: Profile };
    const layoutMs = await page.evaluate(() => document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.layoutMs);
    console.log(summary(profile, `${press} (page's layout ${layoutMs} ms; the gaps between frames after it, ms: ${gaps.join(", ")})`));
    await localMapStill(page);
  }
  await context.close();
} finally {
  await browser.close();
  server.kill();
}

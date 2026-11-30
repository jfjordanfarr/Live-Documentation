// What the 2D map's continuing search costs a person after a picture has arrived: a builder's measurement of 2026-11-30.
// Each of the search's steps is one idle callback of the page; this wraps `requestIdleCallback` so that every step is
// recorded with its length, what it tried (a cycle, a seed or a join, read off the counters the root writes), whether it
// went on to measure the page (`data-search-predicted` written: the trial's prediction said adopt), whether it adopted,
// the price before and after, and, with --reads, how many times it asked the page for a laid-out size. Every move the
// search starts is recorded with the frames the page gave it and the largest move of any card, on screen and in the
// picture's own units. Long tasks are named from a CPU profile through the bundle's source map.
// Scenarios: `landing` (the link that retains graph.ts and staticBuilder.ts, opened cold, tuning as shipped) and `open`
// (that page at rest, with the arrival held at reading size as the motion sheet's scenario holds it, then Open pressed on
// packages/engine/src/live-docs). The search is on, as shipped, unless the tuning given says otherwise.
// Run from the repository's root, after `npm run build` and `npm run live-docs:visualize`, through the browser lane:
//   node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json <this file>
//     --scenario landing|open [--runs N] [--profile] [--reads] [--site dist/explorer] [--out <file.json>]
import { TraceMap, originalPositionFor } from "@jridgewell/trace-mapping";
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localMapSettled, localMapStill, localRetainUrl } from "../../../../../../../tests/e2e/still-picture";

const argv = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = argv.indexOf(name); return at >= 0 ? argv[at + 1] : undefined; };
const SCENARIO = arg("--scenario") ?? "landing";
const RUNS = Number(arg("--runs") ?? 1);
const PROFILE = argv.includes("--profile");
const READS = argv.includes("--reads");
const OUT = arg("--out");
const SITE = arg("--site") ?? "dist/explorer";
const PORT = 47900 + Math.floor(Math.random() * 90);
const origin = `http://127.0.0.1:${PORT}`;
const LIVE_DOCS = "packages/engine/src/live-docs";
const OPEN = `#map-container .local-directory-label[data-directory="${LIVE_DOCS}"] .local-directory-open`;
const PIN = `#map-container .node-card[data-id="${LIVE_DOCS}/document.ts"] .local-file-pin`;
const TWO = localRetainUrl("/", [`${LIVE_DOCS}/graph.ts`, "packages/explorer/src/shared/staticBuilder.ts"]);
const ESTATE = ["Contracts/IPaymentService.cs", "PaymentService/PaymentService.cs", "Gateway/Wcf/HubProxy.cs", "Hub/PaymentHub.cs", "Portal/Services/GatewayClient.cs"];
/** The pictures: where each opens, its tuning beside the search's as shipped, and the presses before the measured act (the last). */
const SCENARIOS: Record<string, { address: string; tuning: Record<string, unknown>; presses: string[] }> = {
  landing: { address: TWO, tuning: {}, presses: [] },
  open: { address: TWO, tuning: { arrival: "reading" }, presses: [OPEN] },
  pin: { address: TWO, tuning: { arrival: "reading" }, presses: [OPEN, PIN] },
  one: { address: `/?view=local&node=${encodeURIComponent(`${LIVE_DOCS}/graph.ts`)}`, tuning: {}, presses: [] },
  "dir-grid": { address: `/?view=local&mode=2d&dir=${encodeURIComponent(LIVE_DOCS)}`, tuning: {}, presses: [] },
  estate: { address: localRetainUrl("/samples/estate/", ESTATE), tuning: {}, presses: [] },
  tidepool: { address: `/samples/tidepool/?view=local&node=${encodeURIComponent("src/pool.ts")}`, tuning: {}, presses: [] },
  rosetta: { address: `/samples/rosetta/typescript/?view=local&node=${encodeURIComponent("src/processor.ts")}`, tuning: {}, presses: [] }
};
const PICTURE = SCENARIOS[SCENARIO];
if (!PICTURE) throw new Error(`No scenario ${SCENARIO}: ${Object.keys(SCENARIOS).join(", ")}`);
const ADDRESS = PICTURE.address;
const httpServer = createRequire(import.meta.url).resolve("http-server/bin/http-server");
const server = spawn(process.execPath, [httpServer, SITE, "-p", String(PORT), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));
const map = new TraceMap(fs.readFileSync(path.join(SITE, "static/index.js.map"), "utf8"));
const where = (line: number, column: number): string => {
  const found = originalPositionFor(map, { line, column });
  return found.source ? `${found.name ?? "?"}@${path.basename(found.source)}:${found.line}` : `index.js:${line}:${column}`;
};

// The page's recorder, installed before the page's scripts.
const HOOK = `
globalThis.__name = value => value;
const probe = globalThis.__probe = { steps: [], moves: [], long: [], align: 0, reads: 0, frames: 0 };
globalThis.__probeAlignMarker = function __probeAlignMarker() { const t = performance.now(); while (performance.now() - t < 25) {} probe.align = t; return t; };
__probeAlignMarker();
new PerformanceObserver(list => { for (const e of list.getEntries()) probe.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: "longtask", buffered: true });
if (${READS}) {
  const count = (proto, name) => {
    const own = Object.getOwnPropertyDescriptor(proto, name);
    if (own.get) Object.defineProperty(proto, name, { ...own, get() { probe.reads++; return own.get.call(this); } });
    else Object.defineProperty(proto, name, { ...own, value: function (...args) { probe.reads++; return own.value.apply(this, args); } });
  };
  count(Element.prototype, "getBoundingClientRect");
  count(Element.prototype, "getClientRects");
  count(HTMLElement.prototype, "offsetHeight");
  count(HTMLElement.prototype, "offsetWidth");
  count(Range.prototype, "getClientRects");
  const computed = window.getComputedStyle;
  window.getComputedStyle = function (...args) { probe.reads++; return computed.apply(this, args); };
}
const rootOf = () => document.querySelector("#map-container .local-placed");
const KEYS = ["searchTried", "searchAlignmentTried", "searchCycleTried", "searchAdopted", "searchShown", "searchBest", "searchStatus", "orderScore", "orderStart", "searchPredicted", "searchMeasured"];
const snap = () => { const r = rootOf(); const out = {}; for (const k of KEYS) out[k] = r?.dataset[k] ?? null; return out; };
let observer = null, observed = null, predicted = 0;
const watch = () => {
  const r = rootOf();
  if (!r || r === observed) return;
  observed = r;
  observer?.disconnect();
  observer = new MutationObserver(handle);
  observer.observe(r, { attributes: true });
};
const handle = list => {
    for (const m of list) {
      if (m.attributeName === "data-search-predicted") predicted++;
      if (m.attributeName !== "data-moving") continue;
      const root = m.target;
      const scale = root.offsetWidth ? root.getBoundingClientRect().width / root.offsetWidth : 1;
      const boxes = () => { const o = root.getBoundingClientRect(); const out = {}; for (const w of root.querySelectorAll(".local-column")) { const card = w.firstElementChild; if (!card?.dataset.id) continue; const b = w.getBoundingClientRect(); out[card.dataset.id] = [b.left, b.top, b.left - o.left, b.top - o.top]; } return out; };
      if (root.dataset.moving === "true") probe.moves.push({ start: performance.now(), framesAtStart: probe.frames, scale, from: boxes() });
      else {
        const move = probe.moves.at(-1);
        if (!move || move.end) continue;
        move.end = performance.now();
        move.frames = probe.frames - move.framesAtStart;
        const to = boxes();
        let screen = 0, picture = 0, moved = 0, who = "";
        for (const [id, [l, t, pl, pt]] of Object.entries(to)) {
          const was = move.from[id];
          if (!was) continue;
          const d = Math.hypot(l - was[0], t - was[1]), p = Math.hypot(pl - was[2], pt - was[3]) / scale;
          if (p > 0.5) moved++;
          if (d > screen) { screen = d; }
          if (p > picture) { picture = p; who = id; }
        }
        Object.assign(move, { screen: Math.round(screen * 10) / 10, picture: Math.round(picture * 10) / 10, moved, cards: Object.keys(to).length, who, to: undefined, from: undefined });
      }
    }
};
const frame = now => { probe.frames++; if (!probe.placed && document.querySelector("#map-container .local-placed .local-column")) probe.placed = Math.round(performance.now()); const move = probe.moves.at(-1); if (move && !move.end) (move.times ??= []).push(Math.round(now)); watch(); requestAnimationFrame(frame); };
requestAnimationFrame(frame);
const idle = window.requestIdleCallback;
window.requestIdleCallback = function (callback, options) {
  return idle.call(window, deadline => {
    watch();
    const before = snap(), reads = probe.reads, was = predicted, t0 = performance.now();
    try { return callback(deadline); }
    finally {
      const t1 = performance.now();
      if (observer) handle(observer.takeRecords());
      const after = snap();
      if (JSON.stringify(before) !== JSON.stringify(after) || t1 - t0 > 50)
        probe.steps.push({ at: Math.round(t0), ms: Math.round(t1 - t0), reads: probe.reads - reads, measured: predicted > was, before, after });
    }
  }, options);
};
`;

interface Step { at: number; ms: number; reads: number; measured: boolean; before: Record<string, string | null>; after: Record<string, string | null> }
interface MoveRecord { start: number; end?: number; frames?: number; times?: number[]; screen?: number; picture?: number; moved?: number; cards?: number; who?: string }
interface Probe { steps: Step[]; moves: MoveRecord[]; long: [number, number][]; align: number }
interface CpuProfile { nodes: { id: number; callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number }; children?: number[] }[]; startTime: number; endTime: number; samples: number[]; timeDeltas: number[] }

/** The functions inside a stretch of the page's clock, inclusive, by original name. */
function named(profile: CpuProfile, offset: number, from: number, to: number): [string, number][] {
  const byId = new Map(profile.nodes.map(node => [node.id, node]));
  const parent = new Map<number, number>();
  for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
  const nameOf = (id: number): string => {
    const f = byId.get(id)!.callFrame;
    return f.url.includes("static/index.js") ? where(f.lineNumber + 1, f.columnNumber) : (f.functionName || "(native)");
  };
  const inclusive = new Map<string, number>();
  let t = profile.startTime / 1000;
  for (let i = 0; i < profile.samples.length; i++) {
    t += profile.timeDeltas[i] / 1000;
    const at = t - offset, dt = (profile.timeDeltas[i + 1] ?? 0) / 1000;
    if (at < from || at > to) continue;
    const names = new Set<string>();
    for (let id: number | undefined = profile.samples[i]; id !== undefined; id = parent.get(id)) names.add(nameOf(id));
    for (const n of names) inclusive.set(n, (inclusive.get(n) ?? 0) + dt);
  }
  return [...inclusive].filter(([n]) => n !== "(root)").sort((a, b) => b[1] - a[1]).slice(0, 18).map(([n, ms]) => [n, Math.round(ms)]);
}

/** Waits until the search has ended, no move runs and nothing has changed for three seconds; 90 s at most. */
async function atRest(page: Page): Promise<boolean> {
  return page.waitForFunction(() => {
    const p = (globalThis as unknown as { __probe: Probe }).__probe;
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    if (!root || root.dataset.moving === "true" || root.dataset.searchStatus === "running") return false;
    const last = Math.max(p.steps.at(-1)?.at ?? 0, p.moves.at(-1)?.end ?? 0, ...p.long.map(([s, d]) => s + d));
    return performance.now() - last > 3000;
  }, undefined, { timeout: 90_000, polling: 250 }).then(() => true, () => false);
}

const browser = await chromium.launch(browserLaunchOptions());
const results: unknown[] = [];
try {
  for (let run = 1; run <= RUNS; run++) {
    const load = os.loadavg()[0];
    const tuning = JSON.parse(arg("--tuning") ?? "{}") as Record<string, unknown>;
    const localMap = { ...PICTURE.tuning, ...tuning };
    const context = await browser.newContext({
      viewport: { width: 1800, height: 1100 }, deviceScaleFactor: 1,
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap } }) }] }] }
    });
    const page = await context.newPage();
    await page.addInitScript({ content: HOOK });
    const cdp = await context.newCDPSession(page);
    await page.goto(`${origin}/no-such-page`).catch(() => undefined);
    if (PROFILE && !PICTURE.presses.length) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
      await cdp.send("Profiler.start");
    }
    await page.goto(`${origin}${ADDRESS}`);
    await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 120_000 });
    let act = 0;
    if (PICTURE.presses.length) {
      await localMapSettled(page, 120_000);
      await localMapStill(page);
      for (const selector of PICTURE.presses.slice(0, -1)) {
        await page.evaluate(selector => { document.querySelector<HTMLElement>(selector)!.click(); }, selector);
        await localMapSettled(page, 120_000);
        await localMapStill(page);
      }
      await page.evaluate(() => { const p = (globalThis as unknown as { __probe: { steps: unknown[]; moves: unknown[]; long: unknown[] } }).__probe; p.steps = []; p.moves = []; p.long = []; });
      if (PROFILE) {
        await cdp.send("Profiler.enable");
        await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
        await cdp.send("Profiler.start");
      }
      act = await page.evaluate(selector => { (globalThis as unknown as { __probeAlignMarker: () => number }).__probeAlignMarker(); const t = performance.now(); document.querySelector<HTMLElement>(selector)!.click(); return t; }, PICTURE.presses.at(-1)!);
    }
    const rest = await atRest(page);
    const probe = await page.evaluate(() => ({ ...(globalThis as unknown as { __probe: Probe }).__probe,
      layoutMs: document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.layoutMs }));
    const profile = PROFILE ? (await cdp.send("Profiler.stop")).profile as unknown as CpuProfile : null;
    await context.close();

    // The marker's last run of samples puts the profile on the page's clock.
    let offset = NaN;
    if (profile) {
      const byId = new Map(profile.nodes.map(node => [node.id, node]));
      const parent = new Map<number, number>();
      for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
      let t = profile.startTime / 1000, inMarker = false;
      for (let i = 0; i < profile.samples.length; i++) {
        t += profile.timeDeltas[i] / 1000;
        let marker = false;
        for (let id: number | undefined = profile.samples[i]; id !== undefined; id = parent.get(id)) if (byId.get(id)!.callFrame.functionName === "__probeAlignMarker") { marker = true; break; }
        if (marker && !inMarker) offset = t - probe.align;
        inMarker = marker;
      }
    }
    // The first picture: the first frame with a card for a landing, the press for a press.
    const first = PICTURE.presses.length ? act : (probe as unknown as { placed: number }).placed;
    // What the first draw cost: the page's own layout time, and for a press its task, the long task the press ran in.
    const layoutMs = (probe as unknown as { layoutMs?: string }).layoutMs;
    const pressTask = PICTURE.presses.length ? probe.long.find(([s, d]) => s <= act + 5 && s + d >= act)?.[1] ?? null : null;
    const adoptions = probe.steps.filter(step => step.after.searchAdopted !== step.before.searchAdopted).map(step => {
      const move = probe.moves.find(m => m.start >= step.at && m.start <= step.at + step.ms + 5);
      const gain = Number(step.before.searchShown) - Number(step.after.searchShown);
      return { start: step.after.orderStart, gain, share: gain / Number(step.before.searchShown), px: move?.picture ?? null, cards: move?.moved ?? null };
    });
    const largest = adoptions.reduce<typeof adoptions[number] | null>((best, a) => (!best || a.gain > best.gain ? a : best), null);
    console.log(`SUMMARY ${SCENARIO} run ${run} load ${load.toFixed(1)} tuning ${JSON.stringify(tuning)}: first picture ${first} ms${pressTask !== null ? `, press task ${pressTask} ms` : ""}, page layout ${layoutMs} ms; at rest ${((Math.max(probe.steps.at(-1)?.at ?? 0, probe.moves.at(-1)?.end ?? 0, ...probe.long.map(([s, d]) => s + d)) - first) / 1000).toFixed(1)} s after it; adoptions ${adoptions.length}, moving a card ${adoptions.filter(a => (a.px ?? 0) > 0.5).length}, largest move ${Math.max(0, ...adoptions.map(a => a.px ?? 0))} px; largest gain ${largest ? `${largest.start} ${largest.gain} (${(100 * largest.share).toFixed(3)} %, ${largest.px} px)` : "none"}; shown ${probe.steps.at(-1)?.after.searchShown}`);
    const lastEvent = Math.max(probe.steps.at(-1)?.at ?? 0, probe.moves.at(-1)?.end ?? 0, ...probe.long.map(([s, d]) => s + d));
    console.log(`\n=== ${SCENARIO} run ${run}; load ${load.toFixed(1)}; ${rest ? "at rest" : "NOT AT REST after 90 s"}; ${probe.steps.length} recorded idle steps, ${probe.moves.length} moves`);
    console.log(`  first picture (or press) at ${first} ms; the last task or move ended at ${Math.round(lastEvent)} ms: ${((lastEvent - first) / 1000).toFixed(1)} s after it`);
    const after = probe.long.filter(([s]) => s >= first);
    console.log(`  long tasks after it: ${after.length}, over 200 ms ${after.filter(([, d]) => d > 200).length}: ${after.map(([s, d]) => `${s}+${d}`).join(", ")}`);
    const plain = probe.steps.filter(step => !step.measured);
    console.log(`  trials priced and not measured: ${plain.length}, longest ${Math.max(0, ...plain.map(s => s.ms))} ms${READS ? `, page reads in all ${plain.reduce((sum, s) => sum + s.reads, 0)}` : ""}`);
    for (const step of probe.steps.filter(s => s.measured)) {
      const kind = step.after.searchCycleTried !== step.before.searchCycleTried ? "cycle" : step.after.searchAlignmentTried !== step.before.searchAlignmentTried ? "join" : step.after.searchTried !== step.before.searchTried ? "seed" : "other";
      const adopted = step.after.searchAdopted !== step.before.searchAdopted;
      const gain = adopted ? Number(step.before.searchShown) - Number(step.after.searchShown) : 0;
      console.log(`  step ${step.at}+${step.ms} ${kind}${step.measured ? ` MEASURED (predicted ${step.after.searchPredicted}, measured ${step.after.searchMeasured})` : ""}${adopted ? ` ADOPTED (${step.after.orderStart}), shown ${Number(step.before.searchShown).toFixed(1)} -> ${Number(step.after.searchShown).toFixed(1)}, gain ${gain.toFixed(1)}` : ""}${READS ? `, reads ${step.reads}` : ""}, status ${step.after.searchStatus}`);
    }
    for (const move of probe.moves) console.log(`  move ${Math.round(move.start)} -> ${Math.round(move.end ?? NaN)}: ${move.frames} frames (at ${(move.times ?? []).map(t => t - Math.round(move.start)).filter(t => t > 0).join(", ")} ms after the move began); largest move ${move.picture} px in the picture (${move.who}), ${move.screen} px on screen; ${move.moved} of ${move.cards} cards moved`);
    const tasks = profile ? after.filter(([, d]) => d > 200).map(([s, d]) => ({ start: s, duration: d, functions: named(profile, offset, s, s + d) })) : [];
    for (const task of tasks) console.log(`  task ${task.start}+${task.duration}: ${task.functions.slice(0, 12).map(([n, ms]) => `${n} ${ms}`).join("; ")}`);
    results.push({ scenario: SCENARIO, run, load, rest, first, lastEvent, probe, tasks });
  }
} finally {
  await browser.close();
  server.kill();
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(results, null, 1));

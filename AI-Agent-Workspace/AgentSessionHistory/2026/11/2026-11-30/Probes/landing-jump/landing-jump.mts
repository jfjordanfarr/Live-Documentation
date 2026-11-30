// Why does a landing on the 2D map end with a jump? A builder's measurement of 2026-11-30, on a private port with the
// browser suite's launch. The landing is the motion sheet's scenario `landing`: the link that retains graph.ts and
// staticBuilder.ts, opened cold. On one clock (the page's `performance.now()`), this logs every frame the browser gives
// the page with the first dozen cards' places (their wrappers' left and top in the picture, and the camera's transform);
// the map container's and the picture root's attributes as they change; the long tasks; the page's own console lines
// that begin "[probe]" (temporary instrumentation, when a build carries it), with their stacks mapped through the
// bundle's source map; and a CPU profile of the whole landing, whose samples inside each long task are named.
// Run from the repository's root, after `npm run build` and `npm run live-docs:visualize`, through the browser lane:
//   node scripts/browser-lane.mjs --label landing -- npx tsx --tsconfig ./tsconfig.base.json <this file> [--search on|off] [--runs N] [--profile] [--out <file.json>]
import { TraceMap, originalPositionFor } from "@jridgewell/trace-mapping";
import { chromium, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { localRetainUrl } from "../../../../../../../tests/e2e/still-picture";

const argv = process.argv.slice(2);
const arg = (name: string): string | undefined => { const at = argv.indexOf(name); return at >= 0 ? argv[at + 1] : undefined; };
const SEARCH = (arg("--search") ?? "off") === "on";
const RUNS = Number(arg("--runs") ?? 1);
const PROFILE = argv.includes("--profile");
const OUT = arg("--out");
/** A folder for the presented pictures (the screencast's), or none. */
const PICTURES = arg("--pictures");
const PORT = 47831;
const origin = `http://127.0.0.1:${PORT}`;
const SITE = "dist/explorer";
const ADDRESS = localRetainUrl("/", ["packages/engine/src/live-docs/graph.ts", "packages/explorer/src/shared/staticBuilder.ts"]);
const httpServer = createRequire(import.meta.url).resolve("http-server/bin/http-server");
const server = spawn(process.execPath, [httpServer, SITE, "-p", String(PORT), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 1500));

const map = new TraceMap(fs.readFileSync(path.join(SITE, "static/index.js.map"), "utf8"));
/** A place in the bundle as the source it was built from: file and line, and the source map's name where it has one. */
function where(line: number, column: number): string {
  const found = originalPositionFor(map, { line, column });
  if (!found.source) return `index.js:${line}:${column}`;
  return `${found.source.replace(/^.*packages\//, "")}:${found.line}${found.name ? ` (${found.name})` : ""}`;
}
/** A stack from the page, each bundle frame named by its source. */
function mapStack(stack: string): string[] {
  return stack.split("\n").slice(1).map(line => {
    const m = /at (?:(\S+) )?\(?[^()]*static\/index\.js:(\d+):(\d+)\)?/.exec(line);
    return m ? `${m[1] ?? "(anonymous)"} @ ${where(Number(m[2]), Number(m[3]) - 1)}` : line.trim();
  });
}

// The page's own recorder, installed before the page's scripts: frames, attributes as they change, long tasks, and a
// marker whose busy loop the CPU profile finds, to put the profile's clock on the page's.
const HOOK = `
globalThis.__name = value => value;
Error.stackTraceLimit = 60;
const probe = globalThis.__probe = { frames: [], attrs: [], mutations: [], long: [], align: 0 };
function __probeAlignMarker() { const t = performance.now(); while (performance.now() - t < 25) {} return t; }
probe.align = __probeAlignMarker();
new PerformanceObserver(list => { for (const e of list.getEntries()) probe.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: "longtask", buffered: true });
const LONG_KEYS = new Set(["orderSignals", "flowShapes", "flowShape", "startOracle", "searchRecord", "search"]);
const attrsOf = el => {
  if (!el) return {};
  const out = {};
  for (const a of el.attributes) {
    if (a.name === "style" || a.name === "id") continue;
    const key = a.name;
    const camel = key.startsWith("data-") ? key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase()) : key;
    out[key] = LONG_KEYS.has(camel) ? "(" + a.value.length + " chars)" : a.value.slice(0, 80);
  }
  return out;
};
let lastAttrs = { container: {}, root: {} }, lastPose = "", observed = null;
const watch = (el, label) => new MutationObserver(list => {
  for (const m of list) probe.mutations.push([Math.round(performance.now() * 10) / 10, label, m.attributeName, (el.getAttribute(m.attributeName) ?? "(gone)").slice(0, 60)]);
}).observe(el, { attributes: true, attributeFilter: undefined });
const tick = now => {
  const container = document.querySelector("#map-container");
  const root = container?.querySelector(":scope > .local-layout");
  if (container && !container.__watched) { container.__watched = true; watch(container, "container"); }
  if (root && observed !== root) { observed = root; watch(root, "root"); }
  // The first dozen cards as drawn on screen (camera included), and the camera's transform on the map's viewport.
  const cards = container ? [...container.querySelectorAll(".node-card")].slice(0, 12) : [];
  const places = cards.map(card => { const r = card.getBoundingClientRect(); return [card.dataset.id ?? "?", r.left.toFixed(1), r.top.toFixed(1), r.width.toFixed(1), r.height.toFixed(1)]; });
  const pose = JSON.stringify(places);
  const camera = container?.parentElement?.style.transform ?? "";
  const now2 = { container: attrsOf(container), root: attrsOf(root) };
  for (const part of ["container", "root"]) {
    const before = lastAttrs[part], after = now2[part];
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (before[key] !== after[key] && key !== "class") probe.attrs.push([Math.round(now), part, key, before[key] ?? "(none)", after[key] ?? "(gone)"]);
      if (key === "class" && before[key] !== after[key]) {
        const b = new Set((before[key] ?? "").split(" ")), a = new Set((after[key] ?? "").split(" "));
        const added = [...a].filter(c => c && !b.has(c)), removed = [...b].filter(c => c && !a.has(c));
        probe.attrs.push([Math.round(now), part, "class", removed.join(" ") || "-", added.join(" ") || "-"]);
      }
    }
  }
  lastAttrs = now2;
  probe.frames.push({ at: Math.round(now * 10) / 10, cards: container?.querySelectorAll(".node-card").length ?? 0, moving: root?.dataset.moving === "true", arrival: container?.dataset.arrival ?? "", look: container?.dataset.look ?? "", camera, pose: pose === lastPose ? null : places });
  lastPose = pose;
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
`;

type Place = [string, string, string, string, string];
interface Frame { at: number; cards: number; moving: boolean; arrival: string; look: string; camera: string; pose: Place[] | null }
interface Probe { frames: Frame[]; attrs: [number, string, string, string, string][]; mutations: [number, string, string, string][]; long: [number, number][]; align: number }
interface CpuProfile { nodes: { id: number; callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number }; children?: number[] }[]; startTime: number; endTime: number; samples: number[]; timeDeltas: number[] }

/**
 * Waits until the picture has stood still (no new pose, no attribute change but the continuing search's own counters)
 * for five seconds after the first cards; at 30 s it stops waiting and says so.
 */
async function settled(page: Page): Promise<boolean> {
  return page.waitForFunction(() => {
    const p = (globalThis as unknown as { __probe: Probe }).__probe;
    const drawn = p.frames.find(f => f.cards > 0);
    if (!drawn) return false;
    const lastPose = [...p.frames].reverse().find(f => f.pose)?.at ?? 0;
    const lastAttr = [...p.attrs].reverse().find(([, , key]) => !key.startsWith("data-search"))?.[0] ?? 0;
    return performance.now() - Math.max(lastPose, lastAttr, drawn.at) > 5000;
  }, undefined, { timeout: 30_000, polling: 250 }).then(() => true, () => false);
}

function cpuNames(profile: CpuProfile, offset: number, from: number, to: number): { inclusive: [string, number][]; self: [string, number][]; chains: [string, number][] } {
  const byId = new Map(profile.nodes.map(node => [node.id, node]));
  const parent = new Map<number, number>();
  for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
  const name = (id: number): string => {
    const f = byId.get(id)!.callFrame;
    if (!f.url.includes("static/index.js")) return f.functionName || `(${f.url ? path.basename(f.url) : "native"})`;
    return `${f.functionName || "(anonymous)"} @ ${where(f.lineNumber + 1, f.columnNumber)}`;
  };
  const inclusive = new Map<string, number>(), self = new Map<string, number>(), chains = new Map<string, number>();
  let t = profile.startTime / 1000;
  for (let i = 0; i < profile.samples.length; i++) {
    t += profile.timeDeltas[i] / 1000;
    const at = t - offset;
    const dt = (profile.timeDeltas[i + 1] ?? 0) / 1000;
    if (at < from || at > to) continue;
    const stack: number[] = [];
    for (let id: number | undefined = profile.samples[i]; id !== undefined; id = parent.get(id)) stack.push(id);
    const names = stack.map(name).filter(n => n !== "(root)");
    self.set(names[0] ?? "(root)", (self.get(names[0] ?? "(root)") ?? 0) + dt);
    for (const n of new Set(names)) inclusive.set(n, (inclusive.get(n) ?? 0) + dt);
    // The chain from the task's entry down: the outermost dozen frames of the bundle, short names only.
    const bundle = names.filter(n => n.includes(" @ ")).reverse().slice(0, 14).map(n => n.replace(/ @ .*\/([^/:]+):(\d+).*/, "@$1:$2"));
    if (bundle.length) chains.set(bundle.join(" > "), (chains.get(bundle.join(" > ")) ?? 0) + dt);
  }
  const top = (m: Map<string, number>, n: number): [string, number][] => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);
  return { inclusive: top(inclusive, 30), self: top(self, 12), chains: top(chains, 6) };
}

/** How the pose of one frame differs from the one before: how many of the dozen cards moved, and by how much at most. */
function poseChange(before: Place[] | null, after: Place[]): string {
  if (!before) return `first pose (${after.length} cards)`;
  const was = new Map(before.map(([id, l, t, w, h]) => [id, [l, t, w, h].map(Number)]));
  let moved = 0, most = 0, fresh = 0, resized = 0;
  for (const [id, l, t, w, h] of after) {
    const old = was.get(id);
    if (!old) { fresh++; continue; }
    const d = Math.hypot(Number(l) - old[0], Number(t) - old[1]);
    if (d > 0.5) { moved++; most = Math.max(most, d); }
    if (Math.abs(Number(w) - old[2]) > 0.5 || Math.abs(Number(h) - old[3]) > 0.5) resized++;
  }
  const sameOrder = before.map(p => p[0]).join() === after.map(p => p[0]).join();
  return `${moved} of ${after.length} moved (most ${Math.round(most)} px), ${resized} resized${fresh ? `, ${fresh} new among the first dozen` : ""}${sameOrder ? "" : ", the first dozen are other cards or in another order"}`;
}

const browser = await chromium.launch(browserLaunchOptions());
const results: unknown[] = [];
try {
  for (let run = 1; run <= RUNS; run++) {
    const loadBefore = os.loadavg()[0];
    const localMap = SEARCH ? {} : { searchStarts: 0 };
    const context = await browser.newContext({
      viewport: { width: 1800, height: 1100 }, deviceScaleFactor: 1,
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap } }) }] }] }
    });
    const page = await context.newPage();
    const logs: { at: number; text: string; stack: string[] }[] = [];
    page.on("console", message => {
      const text = message.text();
      if (!text.startsWith("[probe]")) return;
      const [head, ...rest] = text.split("\n");
      const at = Number(/ (\d+\.\d)/.exec(head)?.[1] ?? NaN);
      logs.push({ at, text: head, stack: rest.length ? mapStack(["Error", ...rest].join("\n")) : [] });
    });
    await page.addInitScript({ content: HOOK });
    const cdp = await context.newCDPSession(page);
    // The same site's blank page first, so that the profiler starts in the renderer the landing runs in.
    await page.goto(`${origin}/no-such-page`).catch(() => undefined);
    if (PROFILE) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
      await cdp.send("Profiler.start");
    }
    // What the browser presents, as the motion sheet's real clock takes it: the screencast, each picture acknowledged at once.
    const shown: { ts: number; same: boolean; file: string | null }[] = [];
    let last = "";
    if (PICTURES) {
      fs.mkdirSync(PICTURES, { recursive: true });
      cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }: { data: string; metadata: { timestamp?: number }; sessionId: number }) => {
        cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
        const file = data === last ? null : path.join(PICTURES, `run${run}-p${String(shown.length).padStart(4, "0")}.jpg`);
        shown.push({ ts: (metadata.timestamp ?? Date.now() / 1000) * 1000, same: data === last, file });
        if (file) fs.writeFileSync(file, Buffer.from(data, "base64"));
        last = data;
      });
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
    }
    await page.goto(`${origin}${ADDRESS}`);
    const still = await settled(page);
    if (PICTURES) await cdp.send("Page.stopScreencast");
    const probe = await page.evaluate(() => (globalThis as unknown as { __probe: Probe }).__probe);
    const timeOrigin = await page.evaluate(() => performance.timeOrigin);
    const profile = PROFILE ? (await cdp.send("Profiler.stop")).profile as unknown as CpuProfile : null;
    const loadAfter = os.loadavg()[0];
    await context.close();

    console.log(`\n=== Run ${run}, search ${SEARCH ? "on" : "off"}; load ${loadBefore.toFixed(1)} before, ${loadAfter.toFixed(1)} after${PROFILE ? "; CPU profile on (500 us sampling)" : ""}${still ? "" : "; NOT STILL after 30 s, taken as it stood"}`);
    console.log("Long tasks (start, duration ms): " + probe.long.map(([s, d]) => `${s}+${d}`).join(", "));
    console.log("Attribute changes as frames saw them (ms, element, attribute, before -> after):");
    for (const [at, part, key, before, after] of probe.attrs) {
      if (["data-layout-ms", "data-look", "data-arrival", "data-moving", "data-look-from", "data-overview-files", "data-lod", "class", "data-order-start", "data-placement-cost", "data-step", "data-camera", "data-overview-held"].includes(key)
        || (part === "root" && (!key.startsWith("data-search") || key === "data-search-adopted" || key === "data-search-status")))
        console.log(`  ${at} ${part} ${key}: ${before} -> ${after}`);
    }
    // Every frame whose dozen cards stand differently from the frame before, and whether the root said a move ran.
    console.log("Frames whose first dozen cards stand differently (ms, moving, arrival, look, change):");
    let previous: Frame["pose"] = null;
    const changes: { at: number; moving: boolean; text: string }[] = [];
    for (const frame of probe.frames) {
      if (!frame.pose) continue;
      const text = poseChange(previous, frame.pose);
      changes.push({ at: frame.at, moving: frame.moving, text });
      console.log(`  ${frame.at} moving=${frame.moving} arrival=${frame.arrival || "-"} look=${frame.look || "-"} ${text}`);
      previous = frame.pose;
    }
    const cameraChanges = probe.frames.filter((f, i) => i > 0 && f.camera !== probe.frames[i - 1].camera);
    console.log(`Camera: ${cameraChanges.length} frames with a new transform, the last at ${cameraChanges.at(-1)?.at ?? "-"} ms; frames in all ${probe.frames.length}`);
    if (PICTURES) {
      // The presented pictures on the page's clock, from the last third of the ease on: which are new, and the gaps.
      const easing = probe.attrs.find(([, part, key, , after]) => part === "container" && key === "data-arrival" && after === "easing")?.[0] ?? 0;
      const late = shown.map(s => ({ ...s, at: Math.round((s.ts - timeOrigin) * 10) / 10 })).filter(s => s.at >= easing + 400);
      console.log(`Pictures presented from 400 ms after the ease began (${easing} ms) on (ms, new or same, gap since the picture before, file):`);
      let before = late[0]?.at ?? 0;
      for (const s of late) { console.log(`  ${s.at} ${s.same ? "same" : "new"} +${Math.round(s.at - before)} ${s.file ? path.basename(s.file) : ""}`); before = s.at; }
      (probe as unknown as { shown: unknown }).shown = late;
    }
    console.log("The page's own probe lines (temporary instrumentation):");
    for (const log of logs) {
      console.log(`  ${log.text}`);
      for (const line of log.stack.filter(l => !l.includes("node_modules")).slice(0, 14)) console.log(`      ${line}`);
    }
    let named: unknown = null;
    if (profile) {
      // The marker's first sample puts the profile's clock on the page's.
      const byId = new Map(profile.nodes.map(node => [node.id, node]));
      const parent = new Map<number, number>();
      for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
      // The marker also runs on the blank page before the landing; the landing's is the last run of marker samples.
      let t = profile.startTime / 1000, offset = NaN, inMarker = false;
      for (let i = 0; i < profile.samples.length; i++) {
        t += profile.timeDeltas[i] / 1000;
        let marker = false;
        for (let id: number | undefined = profile.samples[i]; id !== undefined; id = parent.get(id)) {
          if (byId.get(id)!.callFrame.functionName === "__probeAlignMarker") { marker = true; break; }
        }
        if (marker && !inMarker) offset = t - probe.align;
        inMarker = marker;
      }
      console.log(`Profile aligned by the marker: ${Number.isNaN(offset) ? "NOT FOUND" : "yes"}`);
      named = probe.long.filter(([s]) => s > 1000).map(([s, d]) => {
        const names = cpuNames(profile, offset, s, s + d);
        console.log(`\n  Long task at ${s} ms, ${d} ms long. Heaviest call chains from the task's entry (ms):`);
        for (const [chain, ms] of names.chains) console.log(`    ${ms} ms: ${chain}`);
        console.log("  Inclusive time by function (ms):");
        for (const [fn, ms] of names.inclusive) console.log(`    ${ms}  ${fn}`);
        console.log("  Self time (ms): " + names.self.map(([fn, ms]) => `${fn.replace(/ @ .*\/([^/:]+):(\d+).*/, "@$1:$2")} ${ms}`).join("; "));
        return { start: s, duration: d, ...names };
      });
    }
    results.push({ run, search: SEARCH, load: [loadBefore, loadAfter], probe, logs, changes, named });
  }
} finally {
  await browser.close();
  server.kill();
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(results));

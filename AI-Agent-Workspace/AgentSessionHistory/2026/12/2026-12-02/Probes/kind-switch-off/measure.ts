/**
 * The motion of the 3D Local Map's staying spheres when a Display switch is pressed, read from the page as drawn
 * (2026-12-02). Historical probe; see README.md beside it.
 *
 *   npx tsx measure.ts links <base> > links.json
 *   node scripts/browser-lane.mjs --label quake -- npx tsx measure.ts run <links.json> <out.json> <scene> [<scene>…]
 *   node scripts/browser-lane.mjs --label quake -- npx tsx measure.ts sheet <links.json> <scene> <switch> <out.jpg>
 *   npx tsx measure.ts summary <out.json>
 *   npx tsx measure.ts worst <out.json>
 *   npx tsx measure.ts compare <first.json> <second.json>
 *   node scripts/browser-lane.mjs --label quake -- npx tsx measure.ts profile <links.json> <scene> <switch> <on|off> [presses] [ms]
 *
 * `run` serves `dist/explorer` (or the build the DIST variable names) itself on port 8782, opens each scene in a fresh 1440 x 900 context with the switch on
 * and presses it OFF, ON and OFF again; then opens it with the switch off and presses it ON and OFF. At every animation
 * frame a callback in the page reads each sphere's centre from the uploaded instance buffers (as
 * `tests/e2e/force-graph-observation.ts` `renderedNodes` does) and projects it with the camera as last rendered.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { chromium, type Page } from "@playwright/test";

import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";

const ROOT = path.resolve(__dirname, "../../../../../../..");
const PORT = 8782;
const BASE = `http://127.0.0.1:${PORT}`;

type SwitchId = "tests" | "related-docs" | "citing-docs";
const SWITCHES: SwitchId[] = ["tests", "related-docs", "citing-docs"];
const SCENES: Record<string, string[]> = {
  "types-h0": ["--pin", "packages/explorer/src/shared/types.ts", "--3d", "--hops", "0"],
  "types-h1": ["--pin", "packages/explorer/src/shared/types.ts", "--3d", "--hops", "1"],
  "types-h2": ["--pin", "packages/explorer/src/shared/types.ts", "--3d", "--hops", "2"],
  "palette-h0": ["--pin", "packages/explorer/src/client/palette.ts", "--3d", "--hops", "0"],
  "palette-h1": ["--pin", "packages/explorer/src/client/palette.ts", "--3d", "--hops", "1"],
  "palette-h2": ["--pin", "packages/explorer/src/client/palette.ts", "--3d", "--hops", "2"],
  "graph-h0": ["--pin", "packages/engine/src/live-docs/graph.ts", "--3d", "--hops", "0"],
  "graph-h1": ["--pin", "packages/engine/src/live-docs/graph.ts", "--3d", "--hops", "1"],
  "graph-h2": ["--pin", "packages/engine/src/live-docs/graph.ts", "--3d", "--hops", "2"],
  "whole": ["--open", ".", "--3d"]
};
const FLAG: Record<SwitchId, string> = { tests: "--tests", "related-docs": "--related-docs", "citing-docs": "--citing-docs" };

function links(base: string): void {
  const out: Record<string, Record<string, { on: string; off: string }>> = {};
  for (const [scene, args] of Object.entries(SCENES)) {
    out[scene] = {};
    for (const id of SWITCHES) {
      const address = (state: "shown" | "hidden"): string => {
        const run = spawnSync("npx", ["tsx", "--tsconfig", "./tsconfig.base.json", "scripts/live-docs/link.ts", ...args, FLAG[id], state, "--base", base], { cwd: ROOT, encoding: "utf8" });
        if (run.status !== 0) throw new Error(run.stderr);
        return run.stdout.trim();
      };
      out[scene][id] = { on: address("shown"), off: address("hidden") };
    }
  }
  process.stdout.write(JSON.stringify(out, null, 2) + "\n");
}

/** The page's side: the renderer caught, the click's time kept, and a reading of every sphere at every animation frame while armed. */
function instrument(): void {
  type Reading = Record<string, [number, number, number]>;
  const probe = { armed: false, frames: [] as Array<{ t: number; nodes: Reading | null; camera: number[] | null }>, clickAt: -1 };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  w.__probe = probe;
  w.__THREE_DEVTOOLS__ = new EventTarget();
  w.__THREE_DEVTOOLS__.addEventListener("observe", (event: CustomEvent) => {
    const renderer = event.detail;
    if (!renderer?.isWebGLRenderer) return;
    const render = renderer.render.bind(renderer);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    renderer.render = (scene: any, camera: any) => { w.renderedGraph = { scene, camera }; render(scene, camera); };
  });
  const round = (value: number): number => Math.round(value * 100) / 100;
  const read = (): Reading | null => {
    const g = w.renderedGraph;
    const canvas = document.querySelector("#graph-svg canvas");
    if (!g || !canvas) return null;
    const rect = canvas.getBoundingClientRect(), out: Reading = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    g.scene.traverse((mesh: any) => {
      const batch = mesh.userData?.spatialBatch;
      if (batch?.kind !== "nodes") return;
      for (const entry of batch.entries) {
        const shell = entry.data.shellFiles !== undefined;
        if (entry.slot < 0 || (!shell && !(entry.enabled && entry.slot < mesh.count))) continue;
        const matrix = mesh.matrixWorld.clone(); mesh.getMatrixAt(entry.slot, matrix); matrix.premultiply(mesh.matrixWorld);
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        const sphere = mesh.geometry.boundingSphere.clone().applyMatrix4(matrix);
        const projected = sphere.center.clone().project(g.camera), right = g.camera.matrixWorld.elements;
        const rim = sphere.center.clone().add(sphere.center.clone().set(right[0], right[1], right[2]).multiplyScalar(sphere.radius)).project(g.camera);
        out[entry.data.id] = [round(rect.left + (projected.x + 1) * rect.width / 2), round(rect.top + (1 - projected.y) * rect.height / 2), round(Math.abs(rim.x - projected.x) * rect.width / 2)];
      }
    });
    return out;
  };
  w.__read = read;
  const frame = (t: number): void => {
    if (probe.armed) probe.frames.push({ t, nodes: read(), camera: w.renderedGraph ? w.renderedGraph.camera.position.toArray().map(round) : null });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  document.addEventListener("click", event => {
    if ((event.target as HTMLElement | null)?.id?.startsWith("filter-toggle-")) probe.clickAt = event.timeStamp;
  }, true);
}

type Reading = Record<string, [number, number, number]>;

/** The instrument, run before the page's own scripts; tsx names its functions through a helper the page lacks. */
async function instrumentPage(page: Page): Promise<void> {
  await page.addInitScript({ content: `window.__name = window.__name || (f => f); (${instrument.toString()})();` });
}

async function atRest(page: Page, timeout = 60_000): Promise<void> {
  const started = Date.now();
  let since = 0;
  for (;;) {
    const calm = await page.evaluate(() => {
      const c = document.getElementById("graph-svg");
      return c?.getAttribute("aria-busy") === "false" && !c.dataset.building;
    });
    if (calm) { if (!since) since = Date.now(); if (Date.now() - since >= 1000) return; }
    else since = 0;
    if (Date.now() - started > timeout) throw new Error("the picture did not come to rest");
    await page.waitForTimeout(100);
  }
}

const median = (values: number[]): number => {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const quantile = (values: number[], q: number): number => {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const r2 = (value: number): number => Math.round(value * 100) / 100;

async function press(page: Page, id: SwitchId, label: string) {
  const box = page.locator(`#filter-toggle-${id}`);
  const checkedBefore = await box.isChecked();
  const before = (await page.evaluate(() => (window as unknown as { __read(): Reading }).__read()))!;
  const cameraBefore = await page.evaluate(() => (window as unknown as { renderedGraph: { camera: { position: { toArray(): number[] } } } }).renderedGraph.camera.position.toArray());
  await page.evaluate(() => { const p = (window as unknown as { __probe: { armed: boolean; frames: unknown[]; clickAt: number } }).__probe; p.frames = []; p.clickAt = -1; p.armed = true; });
  await box.click();
  // Recorded for 2.6 s at the least, and on until the page says it is at rest.
  await page.waitForTimeout(2600);
  await atRest(page, 60_000);
  const { frames, clickAt } = await page.evaluate(() => {
    const p = (window as unknown as { __probe: { armed: boolean; frames: Array<{ t: number; nodes: Reading | null; camera: number[] | null }>; clickAt: number } }).__probe;
    p.armed = false;
    return { frames: p.frames, clickAt: p.clickAt };
  });
  const after = (await page.evaluate(() => (window as unknown as { __read(): Reading }).__read()))!;
  const checkedAfter = await box.isChecked();
  const shell = (id: string): boolean => id.startsWith("shell:");
  const staying = Object.keys(before).filter(key => key in after);
  const files = staying.filter(key => !shell(key)), bubbles = staying.filter(shell);
  const gap = (a: [number, number, number], b: [number, number, number]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const total = files.map(key => gap(before[key], after[key]));
  const series: Array<{ ms: number; shown: number; stepMedianPx: number; stepMaxPx: number }> = [];
  let largest = { px: 0, atMs: 0 }, lastOne = -1, firstMove = -1, overshoot = 0, gapMax = 0;
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i], ms = frame.t - clickAt;
    if (i && ms > 0) gapMax = Math.max(gapMax, frame.t - frames[i - 1].t);
    const now = frame.nodes ?? {}, last = i ? frames[i - 1].nodes ?? {} : before;
    const steps = files.filter(key => key in now && key in last).map(key => gap(now[key], last[key]));
    const stepMax = steps.length ? Math.max(...steps) : 0;
    for (const key of files) if (key in now) overshoot = Math.max(overshoot, gap(now[key], before[key]) - gap(after[key], before[key]));
    series.push({ ms: r2(ms), shown: Object.keys(now).length, stepMedianPx: r2(median(steps)), stepMaxPx: r2(stepMax) });
    if (ms <= 0) continue;
    if (stepMax > largest.px) largest = { px: stepMax, atMs: ms };
    if (stepMax >= 1) lastOne = ms;
    if (stepMax >= 0.1 && firstMove < 0) firstMove = ms;
  }
  // Reversals (2026-12-02, third round): along each staying sphere's own line of travel, from where it stood to the
  // farthest it went, how often its frame-to-frame step turns back, counting only steps of 0.1 px or more. A glide or a
  // push that comes back once turns at most once; a ring turns again and again.
  const reversals = files.map(key => {
    const path = [before[key], ...frames.filter(frame => frame.t - clickAt > 0).map(frame => frame.nodes?.[key]).filter((at): at is [number, number, number] => Boolean(at))];
    let far = path[0];
    for (const at of path) if (gap(at, before[key]) > gap(far, before[key])) far = at;
    const length = gap(far, before[key]);
    if (length < 0.1) return 0;
    const ux = (far[0] - before[key][0]) / length, uy = (far[1] - before[key][1]) / length;
    let turns = 0, sign = 0;
    for (let i = 1; i < path.length; i++) {
      const along = (path[i][0] - path[i - 1][0]) * ux + (path[i][1] - path[i - 1][1]) * uy;
      if (Math.abs(along) < 0.1) continue;
      if (sign && Math.sign(along) !== sign) turns++;
      sign = Math.sign(along);
    }
    return turns;
  });
  const cameraAfter = frames.length ? frames[frames.length - 1].camera : null;
  return {
    label, switch: id, checkedBefore, checkedAfter,
    spheresBefore: Object.keys(before).length, spheresAfter: Object.keys(after).length, staying: files.length,
    newcomers: Object.keys(after).filter(key => !(key in before)).length,
    reversals: { max: reversals.length ? Math.max(...reversals) : 0, spheresTurningMoreThanOnce: reversals.filter(turns => turns > 1).length },
    totalDisplacementPx: { median: r2(median(total)), p90: r2(quantile(total, 0.9)), max: r2(total.length ? Math.max(...total) : 0) },
    largestSingleFrameStepPx: { px: r2(largest.px), atMs: r2(largest.atMs) },
    lastFrameWithStepAtLeastOnePxMs: lastOne < 0 ? null : r2(lastOne),
    firstMoveMs: firstMove < 0 ? null : r2(firstMove),
    overshootPx: r2(overshoot),
    animationFrameGapMaxMs: r2(gapMax),
    cameraMoved: cameraAfter ? r2(Math.hypot(...cameraAfter.map((v, k) => v - cameraBefore[k]))) : null,
    bubbles: bubbles.map(key => ({ id: key, centrePx: r2(gap(before[key], after[key])), radiusPx: r2(after[key][2] - before[key][2]) })),
    afterPositions: after,
    series
  };
}

function serve(): ChildProcess {
  // The page served: `dist/explorer`, or another build of it named by DIST.
  const server = spawn(path.join(ROOT, "node_modules/.bin/http-server"), [path.resolve(ROOT, process.env.DIST ?? "dist/explorer"), "-a", "127.0.0.1", "-p", String(PORT), "-c-1", "--silent"], { stdio: "ignore" });
  return server;
}

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    try { const response = await fetch(`${BASE}/index.html`); if (response.ok) return; } catch { /* not yet */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("the server did not start");
}

async function run(linksFile: string, outFile: string, scenes: string[]): Promise<void> {
  const addresses = JSON.parse(fs.readFileSync(linksFile, "utf8")) as Record<string, Record<SwitchId, { on: string; off: string }>>;
  const server = serve();
  try {
    await waitForServer();
    const browser = await chromium.launch(browserLaunchOptions());
    const results: Record<string, unknown> = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : {};
    for (const scene of scenes) {
      const [name, only] = scene.split(":");
      for (const id of SWITCHES) {
        if (only && only !== id) continue;
        const entry: Record<string, unknown> = {};
        for (const start of ["on", "off"] as const) {
          const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
          const page = await context.newPage();
          await instrumentPage(page);
          await page.goto(addresses[name][id][start]);
          await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
          await atRest(page, 90_000);
          await page.mouse.move(1435, 895);
          const presses = start === "on" ? ["first OFF", "ON after OFF", "later OFF"] : ["first ON", "OFF after ON"];
          const taken = [];
          const first = (await page.evaluate(() => (window as unknown as { __read(): Reading }).__read()))!;
          for (const label of presses) taken.push(await press(page, id, label));
          // The round trip: where every sphere drawn at the first rest stands at the last rest of the same switch.
          const last = taken[1].afterPositions;
          const residual = Object.keys(first).filter(key => key in last).map(key => Math.hypot(first[key][0] - last[key][0], first[key][1] - last[key][1]));
          entry[start] = { presses: taken.map(({ afterPositions, ...rest }) => { void afterPositions; return rest; }), roundTripResidualPx: { median: r2(median(residual)), max: r2(residual.length ? Math.max(...residual) : 0), spheres: residual.length } };
          await context.close();
          console.log(scene, id, start, taken.map(p => `${p.label}: ${p.spheresBefore}->${p.spheresAfter} step ${p.largestSingleFrameStepPx.px} last1 ${p.lastFrameWithStepAtLeastOnePxMs} over ${p.overshootPx} total ${p.totalDisplacementPx.max} gap ${p.animationFrameGapMaxMs}`).join(" | "));
        }
        results[`${name}/${id}`] = entry;
        fs.writeFileSync(outFile, JSON.stringify(results));
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
}

/** A frame sheet of one switch's first OFF: Chromium's screencast, every picture, 24 cells 100 ms apart from the press. */
async function sheet(linksFile: string, scene: string, id: SwitchId, outFile: string): Promise<void> {
  const addresses = JSON.parse(fs.readFileSync(linksFile, "utf8")) as Record<string, Record<SwitchId, { on: string; off: string }>>;
  const server = serve();
  const scratch = path.join(ROOT, "AI-Agent-Workspace/tmp/quake-dec2/sheet");
  fs.rmSync(scratch, { recursive: true, force: true });
  fs.mkdirSync(scratch, { recursive: true });
  try {
    await waitForServer();
    const browser = await chromium.launch(browserLaunchOptions());
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await instrumentPage(page);
    await page.goto(addresses[scene][id].on);
    await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
    await atRest(page, 90_000);
    await page.mouse.move(1435, 895);
    const cdp = await context.newCDPSession(page);
    const pictures: Array<{ at: number; data: string }> = [];
    cdp.on("Page.screencastFrame", frame => {
      pictures.push({ at: frame.metadata.timestamp! * 1000, data: frame.data });
      void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId });
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
    await page.waitForTimeout(500);
    const clickedAt = Date.now();
    await page.locator(`#filter-toggle-${id}`).click();
    await page.waitForTimeout(2800);
    await cdp.send("Page.stopScreencast");
    await browser.close();
    const cells = 24, span = 2300;
    const files: string[] = [];
    for (let cell = 0; cell < cells; cell++) {
      const want = clickedAt + cell * span / (cells - 1);
      const shown = [...pictures].reverse().find(picture => picture.at <= want) ?? pictures[0];
      const file = path.join(scratch, `${String(cell).padStart(2, "0")}.jpg`);
      fs.writeFileSync(file, Buffer.from(shown.data, "base64"));
      spawnSync("convert", [file, "-crop", "1180x900+260+0", "+repage", "-resize", "50%", "-gravity", "NorthWest", "-fill", "white", "-undercolor", "#000a", "-pointsize", "16", "-annotate", "+6+6", `${Math.round(cell * span / (cells - 1))} ms (picture ${Math.round(shown.at - clickedAt)} ms)`, file]);
      files.push(file);
    }
    spawnSync("montage", [...files, "-tile", "6x4", "-geometry", "+2+2", "-quality", "70", outFile]);
  } finally {
    server.kill();
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * Where the page spends the first frames after a switch's press: Chromium's sampling profiler from just before the
 * press to `ms` after it, each sample mapped through the bundle's source map to its function in the source; the
 * functions with the most time under them, and with the most time of their own. Presses the switch `presses` times,
 * waiting for rest between, and profiles each.
 */
async function profile(linksFile: string, scene: string, id: SwitchId, start: "on" | "off", presses: number, ms: number): Promise<void> {
  const { TraceMap, originalPositionFor } = await import("@jridgewell/trace-mapping");
  const addresses = JSON.parse(fs.readFileSync(linksFile, "utf8")) as Record<string, Record<SwitchId, { on: string; off: string }>>;
  const map = new TraceMap(fs.readFileSync(path.resolve(ROOT, process.env.DIST ?? "dist/explorer", "static/index.js.map"), "utf8"));
  const server = serve();
  try {
    await waitForServer();
    const browser = await chromium.launch(browserLaunchOptions());
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await instrumentPage(page);
    await page.goto(addresses[scene][id][start]);
    await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
    await atRest(page, 90_000);
    await page.mouse.move(1435, 895);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 100 });
    for (let at = 0; at < presses; at++) {
      // The browser's own work beside the script's, which the sampling profiler calls "(program)": the timeline's
      // events on the page's main thread, the time of each kind summed (an event inside another counts in both).
      await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8"] });
      await cdp.send("Profiler.start");
      await page.locator(`#filter-toggle-${id}`).click();
      await page.waitForTimeout(ms);
      const { profile: taken } = await cdp.send("Profiler.stop");
      const trace = JSON.parse((await browser.stopTracing()).toString("utf8")) as { traceEvents: Array<{ name: string; ph: string; dur?: number; ts: number; tid: number; pid: number; args?: { data?: { type?: string } } }> };
      const mainThread = trace.traceEvents.find(event => event.name === "thread_name" && (event.args as { name?: string } | undefined)?.name === "CrRendererMain");
      const kinds = new Map<string, number>();
      const clicked = trace.traceEvents.find(event => event.name === "EventDispatch" && event.args?.data?.type === "click");
      for (const event of trace.traceEvents) {
        if (event.ph !== "X" || !event.dur || (mainThread && (event.tid !== mainThread.tid || event.pid !== mainThread.pid))) continue;
        if (clicked && event.ts < clicked.ts) continue;
        kinds.set(event.name, (kinds.get(event.name) ?? 0) + event.dur / 1000);
      }
      const longest = trace.traceEvents.filter(event => event.ph === "X" && event.name === "RunTask" && (!mainThread || event.tid === mainThread.tid) && (!clicked || event.ts >= clicked.ts))
        .sort((a, b) => (b.dur ?? 0) - (a.dur ?? 0)).slice(0, 5).map(event => `${((event.dur ?? 0) / 1000).toFixed(1)} ms at ${clicked ? ((event.ts - clicked.ts) / 1000).toFixed(0) : "?"} ms`);
      console.log(`timeline after the click, main thread: longest tasks ${longest.join(", ")}\n${[...kinds].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([name, value]) => `  ${value.toFixed(1).padStart(7)} ms  ${name}`).join("\n")}`);
      type Node = { id: number; parent?: number; callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number } };
      const nodes = new Map<number, Node>((taken.nodes as Node[]).map(node => [node.id, node]));
      for (const node of taken.nodes as Array<Node & { children?: number[] }>) for (const child of node.children ?? []) nodes.get(child)!.parent = node.id;
      const name = (node: Node): string => {
        const { functionName, url, lineNumber, columnNumber } = node.callFrame;
        if (!url.endsWith("index.js")) return `${functionName || "(anonymous)"} ${url ? path.basename(url) : ""}`.trim();
        const at = originalPositionFor(map, { line: lineNumber + 1, column: columnNumber });
        return `${at.name ?? functionName ?? "(anonymous)"} ${at.source ? at.source.replace(/^.*?(packages|node_modules)\//, "$1/") : "?"}:${at.line}`;
      };
      const self = new Map<string, number>(), under = new Map<string, number>();
      const samples = taken.samples ?? [], deltas = taken.timeDeltas ?? [];
      for (let i = 0; i < samples.length; i++) {
        const dt = (deltas[i + 1] ?? 0) / 1000;
        let node = nodes.get(samples[i]);
        if (!node) continue;
        self.set(name(node), (self.get(name(node)) ?? 0) + dt);
        const seen = new Set<string>();
        for (; node; node = node.parent === undefined ? undefined : nodes.get(node.parent)) {
          const key = name(node);
          if (seen.has(key)) continue;
          seen.add(key);
          under.set(key, (under.get(key) ?? 0) + dt);
        }
      }
      const top = (table: Map<string, number>, count: number) => [...table].sort((a, b) => b[1] - a[1]).slice(0, count).map(([key, value]) => `  ${value.toFixed(1).padStart(7)} ms  ${key}`).join("\n");
      console.log(`press ${at + 1} of ${scene} ${id}, opened ${start}: ${ms} ms profiled\nmost time under:\n${top(under, 40)}\nmost time of their own:\n${top(self, 15)}`);
      await atRest(page, 90_000);
    }
    await browser.close();
  } finally {
    server.kill();
  }
}

/** One row a press, for every scene and switch whose press changed what is drawn. */
function summary(file: string): void {
  type Press = { label: string; spheresBefore: number; spheresAfter: number; staying: number; totalDisplacementPx: { median: number; p90: number; max: number };
    largestSingleFrameStepPx: { px: number; atMs: number }; lastFrameWithStepAtLeastOnePxMs: number | null; firstMoveMs: number | null; overshootPx: number;
    animationFrameGapMaxMs: number; bubbles: Array<{ centrePx: number; radiusPx: number }> } & Series;
  const results = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Record<"on" | "off", { presses: Press[]; roundTripResidualPx: { max: number } }>>;
  console.log("| scene / switch | opened | press | spheres | staying | largest step px (ms) | last step >= 1 px ms | first move ms | frames moving | overshoot px | total median / max px | frame gap max ms | bubble centre / radius max px | round trip max px |");
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const [key, entry] of Object.entries(results)) for (const start of ["on", "off"] as const) {
    const run = entry[start];
    if (!run) continue;
    for (const press of run.presses) {
      if (press.spheresBefore === press.spheresAfter && press.totalDisplacementPx.max === 0) continue;
      const bubble = press.bubbles.length ? `${Math.max(...press.bubbles.map(b => b.centrePx))} / ${Math.max(...press.bubbles.map(b => Math.abs(b.radiusPx)))}` : "none";
      console.log(`| ${key} | ${start} | ${press.label} | ${press.spheresBefore} → ${press.spheresAfter} | ${press.staying} | ${press.largestSingleFrameStepPx.px} (${Math.round(press.largestSingleFrameStepPx.atMs)}) | ${press.lastFrameWithStepAtLeastOnePxMs === null ? "none" : Math.round(press.lastFrameWithStepAtLeastOnePxMs)} | ${press.firstMoveMs === null ? "none" : Math.round(press.firstMoveMs)} | ${framesMoving(press)} | ${press.overshootPx} | ${press.totalDisplacementPx.median} / ${press.totalDisplacementPx.max} | ${Math.round(press.animationFrameGapMaxMs)} | ${bubble} | ${run.roundTripResidualPx.max} |`);
    }
  }
}

/**
 * The first frame after the press that drew anything of it: a sphere come or gone, or a kept sphere moved 0.1 px or more.
 * Null when the press changed nothing drawn.
 */
function firstResponse(press: Series): number | null {
  if (!press.series) return press.firstDrawnResponseMs ?? null;
  const before = press.series.filter(frame => frame.ms <= 0).at(-1)?.shown ?? press.series[0]?.shown;
  return press.series.find(frame => frame.ms > 0 && (frame.shown !== before || frame.stepMaxPx >= 0.1))?.ms ?? null;
}

/**
 * A press's frames in which a staying sphere moved 0.1 px or more. The committed results keep the per-frame series only
 * for the scenes a claim rests on (the owner's, `types-h1/tests`, and the whole picture's Show Tests); the rest carry
 * this count and the first drawn response, taken from the series before it was dropped.
 */
function framesMoving(press: Series): number {
  return press.series ? press.series.filter(frame => frame.ms > 0 && frame.stepMaxPx >= 0.1).length : press.framesMoving ?? 0;
}

type Series = { series?: Array<{ ms: number; shown: number; stepMaxPx: number }>; firstDrawnResponseMs?: number | null; framesMoving?: number };

/**
 * The worst of every measure over all scenes, apart for the first press of a switch (its arrangement not yet seen) and
 * the presses after it (going back to an arrangement seen), with the scene each worst came from; and, scene by scene,
 * how the first press compares with the press straight after it, which walks back to where the first began.
 */
function worst(file: string): void {
  type Press = { label: string; spheresBefore: number; spheresAfter: number; totalDisplacementPx: { max: number };
    largestSingleFrameStepPx: { px: number }; lastFrameWithStepAtLeastOnePxMs: number | null; firstMoveMs: number | null; overshootPx: number;
    animationFrameGapMaxMs: number; bubbles: Array<{ centrePx: number; radiusPx: number }>; series?: Array<{ ms: number; shown: number; stepMaxPx: number }>; firstDrawnResponseMs?: number | null; framesMoving?: number;
    newcomers?: number; reversals?: { max: number; spheresTurningMoreThanOnce: number } };
  const results = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Record<"on" | "off", { presses: Press[]; roundTripResidualPx: { max: number } }>>;
  // A press brings newcomers when spheres it draws were not drawn before it; a run before the third round did not say,
  // and a first ON is then taken to bring them.
  const brings = (press: Press): boolean => press.newcomers !== undefined ? press.newcomers > 0 : press.spheresAfter > press.spheresBefore;
  const measures: Array<[string, (press: Press) => number | null]> = [
    ["first drawn response ms", firstResponse],
    ["reversals along the line of travel, most", press => press.reversals?.max ?? null],
    ["largest step px", press => press.largestSingleFrameStepPx.px],
    ["last step >= 1 px ms", press => press.lastFrameWithStepAtLeastOnePxMs],
    ["first move ms", press => press.firstMoveMs],
    ["frames moving", framesMoving],
    ["overshoot px", press => press.overshootPx],
    ["total move max px", press => press.totalDisplacementPx.max],
    ["frame gap max ms", press => press.animationFrameGapMaxMs],
    ["bubble centre max px", press => press.bubbles.length ? Math.max(...press.bubbles.map(b => b.centrePx)) : null],
    ["bubble radius max px", press => press.bubbles.length ? Math.max(...press.bubbles.map(b => Math.abs(b.radiusPx))) : null]
  ];
  type Slot = [number, string];
  const worstOf = new Map<string, { first: Slot; arriving: Slot; seen: Slot }>(measures.map(([name]) => [name, { first: [-Infinity, ""], arriving: [-Infinity, ""], seen: [-Infinity, ""] }]));
  let roundTrip: Slot = [-Infinity, ""];
  const pairs: string[] = [];
  const shown = (slot: Slot): string => slot[0] === -Infinity ? "none" : `${slot[0]} (${slot[1]})`;
  for (const [key, entry] of Object.entries(results)) for (const start of ["on", "off"] as const) {
    const run = entry[start];
    if (!run) continue;
    if (run.roundTripResidualPx.max > roundTrip[0]) roundTrip = [run.roundTripResidualPx.max, `${key} opened ${start}`];
    run.presses.forEach((press, index) => {
      if (press.spheresBefore === press.spheresAfter && press.totalDisplacementPx.max === 0) return;
      for (const [name, read] of measures) {
        const value = read(press), slot = worstOf.get(name)![index > 0 ? "seen" : brings(press) ? "arriving" : "first"];
        if (value !== null && value > slot[0]) { slot[0] = value; slot[1] = `${key} opened ${start}, ${press.label}`; }
      }
    });
    const [first, back] = run.presses;
    if (!back || back.largestSingleFrameStepPx.px < 0.5) continue;
    const moving = framesMoving;
    pairs.push(`| ${key} | ${start} | ${brings(first) ? "yes" : "no"} | ${firstResponse(first) ?? "none"} / ${firstResponse(back) ?? "none"} | ${first.largestSingleFrameStepPx.px} / ${back.largestSingleFrameStepPx.px} | ${moving(first)} / ${moving(back)} | ${first.firstMoveMs ?? "none"} / ${back.firstMoveMs ?? "none"} | ${first.lastFrameWithStepAtLeastOnePxMs ?? "none"} / ${back.lastFrameWithStepAtLeastOnePxMs ?? "none"} | ${first.overshootPx} / ${back.overshootPx} | ${first.reversals?.max ?? "unmeasured"} / ${back.reversals?.max ?? "unmeasured"} |`);
  }
  console.log("| measure | worst first press bringing no newcomer (scene) | worst first press bringing newcomers (scene) | worst press after it (scene) |");
  console.log("| --- | --- | --- | --- |");
  for (const [name, slot] of worstOf) console.log(`| ${name} | ${shown(slot.first)} | ${shown(slot.arriving)} | ${shown(slot.seen)} |`);
  console.log(`| round trip max px | ${shown(roundTrip)} | | |`);
  console.log("");
  console.log("| scene / switch | opened | first press brings newcomers | first drawn response ms, first / back | largest step px | frames moving | first move ms | last step >= 1 px ms | overshoot px | reversals, most |");
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const line of pairs) console.log(line);
}

/**
 * Two runs of the matrix press by press, the second against the first: where the second's longest frame gap is longer,
 * and how far its total move and its bubbles' changes differ, which a change of the path alone leaves as they were.
 */
function compare(fileA: string, fileB: string): void {
  type Press = { label: string; totalDisplacementPx: { median: number; max: number }; animationFrameGapMaxMs: number; bubbles: Array<{ id: string; centrePx: number; radiusPx: number }> };
  type Results = Record<string, Record<"on" | "off", { presses: Press[] }>>;
  const a = JSON.parse(fs.readFileSync(fileA, "utf8")) as Results, b = JSON.parse(fs.readFileSync(fileB, "utf8")) as Results;
  let total = 0, bubble = 0, gaps = 0, presses = 0;
  const longer: string[] = [];
  for (const [key, entry] of Object.entries(b)) for (const start of ["on", "off"] as const) {
    const was = a[key]?.[start], now = entry[start];
    if (!was || !now) continue;
    now.presses.forEach((press, index) => {
      const before = was.presses[index];
      if (!before) return;
      presses++;
      total = Math.max(total, Math.abs(press.totalDisplacementPx.max - before.totalDisplacementPx.max), Math.abs(press.totalDisplacementPx.median - before.totalDisplacementPx.median));
      for (const shell of press.bubbles) {
        const other = before.bubbles.find(candidate => candidate.id === shell.id);
        if (other) bubble = Math.max(bubble, Math.abs(shell.centrePx - other.centrePx), Math.abs(shell.radiusPx - other.radiusPx));
      }
      if (press.animationFrameGapMaxMs > before.animationFrameGapMaxMs) {
        gaps++;
        longer.push(`| ${key} | ${start} | ${press.label} | ${before.animationFrameGapMaxMs} | ${press.animationFrameGapMaxMs} |`);
      }
    });
  }
  console.log(`${presses} presses compared; total move differs by at most ${total.toFixed(2)} px, a bubble's centre or radius change by ${bubble.toFixed(2)} px; ${gaps} presses with a longer frame gap:`);
  console.log("| scene / switch | opened | press | frame gap max ms, first run | second run |");
  console.log("| --- | --- | --- | --- | --- |");
  for (const line of longer) console.log(line);
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === "summary") summary(rest[0]);
else if (mode === "worst") worst(rest[0]);
else if (mode === "compare") compare(rest[0], rest[1]);
else if (mode === "profile") void profile(rest[0], rest[1], rest[2] as SwitchId, rest[3] as "on" | "off", Number(rest[4] ?? 2), Number(rest[5] ?? 400)).catch(error => { console.error(error); process.exit(1); });
else if (mode === "links") links(rest[0] ?? BASE);
else if (mode === "run") void run(rest[0], rest[1], rest.slice(2)).catch(error => { console.error(error); process.exit(1); });
else if (mode === "sheet") void sheet(rest[0], rest[1], rest[2] as SwitchId, rest[3]).catch(error => { console.error(error); process.exit(1); });
else { console.error("usage: measure.ts links|run|sheet|summary|worst …"); process.exit(2); }

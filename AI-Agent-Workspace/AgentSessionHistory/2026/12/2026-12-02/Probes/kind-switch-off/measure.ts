/**
 * The motion of the 3D Local Map's staying spheres when a Display switch is pressed, read from the page as drawn
 * (2026-12-02). Historical probe; see README.md beside it.
 *
 *   npx tsx measure.ts links <base> > links.json
 *   node scripts/browser-lane.mjs --label quake -- npx tsx measure.ts run <links.json> <out.json> <scene> [<scene>…]
 *   node scripts/browser-lane.mjs --label quake -- npx tsx measure.ts sheet <links.json> <scene> <switch> <out.jpg>
 *   npx tsx measure.ts summary <out.json>
 *   npx tsx measure.ts worst <out.json>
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
  const cameraAfter = frames.length ? frames[frames.length - 1].camera : null;
  return {
    label, switch: id, checkedBefore, checkedAfter,
    spheresBefore: Object.keys(before).length, spheresAfter: Object.keys(after).length, staying: files.length,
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

/** One row a press, for every scene and switch whose press changed what is drawn. */
function summary(file: string): void {
  type Press = { label: string; spheresBefore: number; spheresAfter: number; staying: number; totalDisplacementPx: { median: number; p90: number; max: number };
    largestSingleFrameStepPx: { px: number; atMs: number }; lastFrameWithStepAtLeastOnePxMs: number | null; firstMoveMs: number | null; overshootPx: number;
    animationFrameGapMaxMs: number; bubbles: Array<{ centrePx: number; radiusPx: number }>; series: Array<{ ms: number; stepMaxPx: number }> };
  const results = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Record<"on" | "off", { presses: Press[]; roundTripResidualPx: { max: number } }>>;
  console.log("| scene / switch | opened | press | spheres | staying | largest step px (ms) | last step >= 1 px ms | first move ms | frames moving | overshoot px | total median / max px | frame gap max ms | bubble centre / radius max px | round trip max px |");
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const [key, entry] of Object.entries(results)) for (const start of ["on", "off"] as const) {
    const run = entry[start];
    if (!run) continue;
    for (const press of run.presses) {
      if (press.spheresBefore === press.spheresAfter && press.totalDisplacementPx.max === 0) continue;
      const bubble = press.bubbles.length ? `${Math.max(...press.bubbles.map(b => b.centrePx))} / ${Math.max(...press.bubbles.map(b => Math.abs(b.radiusPx)))}` : "none";
      console.log(`| ${key} | ${start} | ${press.label} | ${press.spheresBefore} → ${press.spheresAfter} | ${press.staying} | ${press.largestSingleFrameStepPx.px} (${Math.round(press.largestSingleFrameStepPx.atMs)}) | ${press.lastFrameWithStepAtLeastOnePxMs === null ? "none" : Math.round(press.lastFrameWithStepAtLeastOnePxMs)} | ${press.firstMoveMs === null ? "none" : Math.round(press.firstMoveMs)} | ${press.series.filter(frame => frame.ms > 0 && frame.stepMaxPx >= 0.1).length} | ${press.overshootPx} | ${press.totalDisplacementPx.median} / ${press.totalDisplacementPx.max} | ${Math.round(press.animationFrameGapMaxMs)} | ${bubble} | ${run.roundTripResidualPx.max} |`);
    }
  }
}

/**
 * The worst of every measure over all scenes, apart for the first press of a switch (its arrangement not yet seen) and
 * the presses after it (going back to an arrangement seen), with the scene each worst came from; and, scene by scene,
 * how the first press compares with the press straight after it, which walks back to where the first began.
 */
function worst(file: string): void {
  type Press = { label: string; spheresBefore: number; spheresAfter: number; totalDisplacementPx: { max: number };
    largestSingleFrameStepPx: { px: number }; lastFrameWithStepAtLeastOnePxMs: number | null; firstMoveMs: number | null; overshootPx: number;
    animationFrameGapMaxMs: number; bubbles: Array<{ centrePx: number; radiusPx: number }>; series: Array<{ ms: number; stepMaxPx: number }> };
  const results = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Record<"on" | "off", { presses: Press[]; roundTripResidualPx: { max: number } }>>;
  const measures: Array<[string, (press: Press) => number | null]> = [
    ["largest step px", press => press.largestSingleFrameStepPx.px],
    ["last step >= 1 px ms", press => press.lastFrameWithStepAtLeastOnePxMs],
    ["first move ms", press => press.firstMoveMs],
    ["frames moving", press => press.series.filter(frame => frame.ms > 0 && frame.stepMaxPx >= 0.1).length],
    ["overshoot px", press => press.overshootPx],
    ["total move max px", press => press.totalDisplacementPx.max],
    ["frame gap max ms", press => press.animationFrameGapMaxMs],
    ["bubble centre max px", press => press.bubbles.length ? Math.max(...press.bubbles.map(b => b.centrePx)) : null],
    ["bubble radius max px", press => press.bubbles.length ? Math.max(...press.bubbles.map(b => Math.abs(b.radiusPx))) : null]
  ];
  const worstOf = new Map<string, { first: [number, string]; seen: [number, string] }>(measures.map(([name]) => [name, { first: [-Infinity, ""], seen: [-Infinity, ""] }]));
  let roundTrip: [number, string] = [-Infinity, ""];
  const pairs: string[] = [];
  for (const [key, entry] of Object.entries(results)) for (const start of ["on", "off"] as const) {
    const run = entry[start];
    if (!run) continue;
    if (run.roundTripResidualPx.max > roundTrip[0]) roundTrip = [run.roundTripResidualPx.max, `${key} opened ${start}`];
    run.presses.forEach((press, index) => {
      if (press.spheresBefore === press.spheresAfter && press.totalDisplacementPx.max === 0) return;
      for (const [name, read] of measures) {
        const value = read(press), slot = worstOf.get(name)![index === 0 ? "first" : "seen"];
        if (value !== null && value > slot[0]) { slot[0] = value; slot[1] = `${key} opened ${start}, ${press.label}`; }
      }
    });
    const [first, back] = run.presses;
    if (!back || back.largestSingleFrameStepPx.px < 0.5) continue;
    pairs.push(`| ${key} | ${start} | ${first.largestSingleFrameStepPx.px} / ${back.largestSingleFrameStepPx.px} | ${measures[3][1](first)} / ${measures[3][1](back)} | ${first.firstMoveMs ?? "none"} / ${back.firstMoveMs ?? "none"} | ${first.lastFrameWithStepAtLeastOnePxMs ?? "none"} / ${back.lastFrameWithStepAtLeastOnePxMs ?? "none"} | ${first.overshootPx} / ${back.overshootPx} |`);
  }
  console.log("| measure | worst first press (scene) | worst press after it (scene) |");
  console.log("| --- | --- | --- |");
  for (const [name, slot] of worstOf) console.log(`| ${name} | ${slot.first[0]} (${slot.first[1]}) | ${slot.seen[0]} (${slot.seen[1]}) |`);
  console.log(`| round trip max px | ${roundTrip[0]} (${roundTrip[1]}) | |`);
  console.log("");
  console.log("| scene / switch | opened | largest step px, first / back | frames moving | first move ms | last step >= 1 px ms | overshoot px |");
  console.log("| --- | --- | --- | --- | --- | --- | --- |");
  for (const line of pairs) console.log(line);
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === "summary") summary(rest[0]);
else if (mode === "worst") worst(rest[0]);
else if (mode === "links") links(rest[0] ?? BASE);
else if (mode === "run") void run(rest[0], rest[1], rest.slice(2)).catch(error => { console.error(error); process.exit(1); });
else if (mode === "sheet") void sheet(rest[0], rest[1], rest[2] as SwitchId, rest[3]).catch(error => { console.error(error); process.exit(1); });
else { console.error("usage: measure.ts links|run|sheet|summary|worst …"); process.exit(2); }

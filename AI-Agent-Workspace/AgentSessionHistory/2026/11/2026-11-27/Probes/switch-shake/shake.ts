/**
 * A builder's probe of 2026-11-27, for the owner's "There is a bit of an earthquake in the scene" (Turn 10 of the day's
 * record): what a file-kind switch does to the spheres and bubbles that stay in the 3D Local Map, and to the cards
 * that stay in the 2D map. Nothing here is product code and nothing in the product changed; it opens the Explorer built
 * from this checkout and reads what the page drew.
 *
 *   node scripts/browser-lane.mjs --label shake-builder -- npx tsx --tsconfig ./tsconfig.base.json <this file> <scene> <out dir> <frames dir>
 *   npx tsx --tsconfig ./tsconfig.base.json <this file> sheet <out dir> <frames dir>      (no browser: the contact sheets)
 *   npx tsx --tsconfig ./tsconfig.base.json <this file> tidy <out dir> - <file.json…>     (no browser: a run's JSON laid out)
 *
 * Scenes, one a lane hold:
 *   tests-1hop       the owner's link: `types.ts`, 3D Connections, one hop, Show Tests on; Show Tests off, on, off, on,
 *                    off, on (three cycles), with stamped frames of the first two presses
 *   docs-1hop        the same subject; Show Related Docs on, off
 *   palette-0hop     `palette.ts` at zero hops, the default; Show Tests off, on
 *   tests-structure  `types.ts` in the Structure layout, one hop; Show Tests off, on
 *   tests-2d         `types.ts` in the 2D map; Show Tests off, on, every card read at every animation frame
 *   tests-1hop-tether-0.1, tests-1hop-energy-0
 *                    the owner's scene under Tuning's Tether at its greatest, and under Update Energy 0 (placement
 *                    alone); Show Tests off, on, off, on
 *   deferred-held    Show Tests off at Update Energy 0, the energy put back to 1 by its slider, then Show Citing Docs on:
 *                    what a switch that holds what stays leaves for the next change
 *   deferred-today   Show Tests off, then Show Citing Docs on, as the page is today: the same change for comparison
 *
 * Time in 3D. Playwright's clock is installed before the page loads and runs as a clock does until the picture is at
 * rest; it is then paused and moved on 16 ms at a time, so that each step is one animation frame of the page's own time
 * and the page's frame callback runs once in it. Every sphere's place is read from the uploaded instance buffers after
 * each step (`renderedNodes`, the browser cases' own observation), with the camera's matrices as rendered. A frozen
 * clock means the page's 10 ms frame budget never runs out: each frame takes a whole tick of the motion and a body's
 * packing completes in the frame it is asked for, the path a machine fast enough for this picture takes. The motion's
 * path does not depend on how ticks fall into frames (forceGraphLayout.ts, `motionForce`), so frames here are ticks.
 *
 * Time in 2D. The 2D map's motion is CSS and its search runs in idle moments, so the clock is left alone there and an
 * animation-frame callback in the page records every card's box at every frame, stamped with the page's clock.
 */
import { chromium, type Browser, type Page } from "@playwright/test";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { observeGraph, renderedNodes } from "../../../../../../../tests/e2e/force-graph-observation";

const REPO = path.resolve(__dirname, "../../../../../../..");
const SITE = path.join(REPO, "dist/explorer");
const TICK = 16;
const VIEWPORT = { width: 1440, height: 900 };
const TYPES = "packages/explorer/src/client/types.ts";
const PALETTE = "packages/explorer/src/client/palette.ts";
/** The owner's link of 2026-11-27, kept in direction.md: `types.ts` in 3D, Connections, one hop, Show Tests on. */
const OWNER_LINK = "/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoBGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0-QE9iUgHT66jIA";
const query = (state: Partial<UrlStateSnapshot>): string => `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, ...state })}`;
const FILTERS = { showTests: true, showAssets: false, showRelatedDocs: false, showCitingDocs: false };
/** The frames of a press stamped onto its contact sheet, 16 of them; the last is the frame the picture was said at rest. */
const SHEET_FRAMES = [0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 40, 56, 80];
/** The most frames a press is followed for, and how many it is followed past the picture said at rest. */
const MAX_FRAMES = 420, PAST_REST = 30;

/** A kind's switch pressed, or one of Tuning's sliders moved, as a person's hand would. */
type Press = { toggle: string; on: boolean; label: string } | { slider: string; value: number; label: string };
interface Scene { url: string; presses: Press[]; sheets?: number[]; twoD?: boolean }
const tests = (on: boolean): Press => ({ toggle: "filter-toggle-tests", on, label: `Show Tests ${on ? "on" : "off"}` });
const docs = (on: boolean): Press => ({ toggle: "filter-toggle-related-docs", on, label: `Show Related Docs ${on ? "on" : "off"}` });
const citing = (on: boolean): Press => ({ toggle: "filter-toggle-citing-docs", on, label: `Show Citing Docs ${on ? "on" : "off"}` });
const energy = (value: number): Press => ({ slider: "tuning-force-update-energy", value, label: `Update Energy ${value}` });
const SCENES: Record<string, Scene> = {
  "tests-1hop": { url: OWNER_LINK, presses: [tests(false), tests(true), tests(false), tests(true), tests(false), tests(true)], sheets: [0, 1] },
  "docs-1hop": { url: query({ perspective: "3d", selectedNodeId: TYPES, filters: FILTERS, layout: { forceGraph: { hops: 1 } } }), presses: [docs(true), docs(false)] },
  "palette-0hop": { url: query({ perspective: "3d", selectedNodeId: PALETTE, filters: FILTERS }), presses: [tests(false), tests(true)] },
  "tests-structure": { url: query({ perspective: "3d", spatialLayout: "structure", selectedNodeId: TYPES, filters: FILTERS, layout: { forceGraph: { hops: 1 } } }), presses: [tests(false), tests(true)] },
  "tests-2d": { url: query({ perspective: "2d", selectedNodeId: TYPES, filters: FILTERS }), presses: [tests(false), tests(true)], twoD: true },
  // The owner's scene under two of Tuning's existing levers, to price the mend's alternatives: the tether at its
  // greatest, and the update energy at zero, which places what arrives and moves nothing.
  "tests-1hop-tether-0.1": { url: query({ perspective: "3d", selectedNodeId: TYPES, filters: FILTERS, layout: { forceGraph: { hops: 1, tether: 0.1 } } }), presses: [tests(false), tests(true), tests(false), tests(true)] },
  "tests-1hop-energy-0": { url: query({ perspective: "3d", selectedNodeId: TYPES, filters: FILTERS, layout: { forceGraph: { hops: 1, updateEnergy: 0 } } }), presses: [tests(false), tests(true), tests(false), tests(true)] },
  // What holding what stays leaves for later: Show Tests off with nothing moved (energy 0), the energy put back to one,
  // and then an ordinary change, Show Citing Docs on; against the same change after today's Show Tests off.
  "deferred-held": { url: query({ perspective: "3d", selectedNodeId: TYPES, filters: FILTERS, layout: { forceGraph: { hops: 1, updateEnergy: 0 } } }), presses: [tests(false), energy(1), citing(true)] },
  "deferred-today": { url: query({ perspective: "3d", selectedNodeId: TYPES, filters: FILTERS, layout: { forceGraph: { hops: 1 } } }), presses: [tests(false), citing(true)] }
};

// ─── What a frame holds, and the arithmetic on it ──────────────────────────────────────────────

interface Camera { m: number[]; p: number[]; q: number[]; fov: number; rect: { left: number; top: number; width: number; height: number } }
interface Sphere { w: [number, number, number]; s: [number, number]; r: number; shell: boolean }
interface Frame { frame: number; stamp: number; busy: string | null; building: string | null; substeps: number; camera: Camera; spheres: Map<string, Sphere> }

const project = (w: readonly number[], camera: Camera): [number, number] => {
  const e = camera.m, [x, y, z] = w;
  const cx = e[0] * x + e[4] * y + e[8] * z + e[12], cy = e[1] * x + e[5] * y + e[9] * z + e[13], cw = e[3] * x + e[7] * y + e[11] * z + e[15];
  return [camera.rect.left + (cx / cw + 1) * camera.rect.width / 2, camera.rect.top + (1 - cy / cw) * camera.rect.height / 2];
};
const dist2 = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const dist3 = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const quantile = (values: readonly number[], q: number): number => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};
const median = (values: readonly number[]): number => quantile(values, 0.5);
const max = (values: readonly number[]): number => values.reduce((most, value) => Math.max(most, value), 0);
const round = (value: number, places = 1): number => Math.round(value * 10 ** places) / 10 ** places;
const short = (id: string): string => id.startsWith("shell:") ? `${id} (bubble)` : id.split("/").pop() ?? id;
/** The angle between two camera orientations, in degrees. */
const turned = (a: readonly number[], b: readonly number[]): number => {
  const dot = Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]));
  return 2 * Math.acos(dot) * 180 / Math.PI;
};

/** The largest eigenvector of a symmetric 4 x 4 matrix, by cyclic Jacobi rotations. */
function largestEigenvector(input: number[][]): number[] {
  const a = input.map(row => [...row]), v = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-22) break;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) {
      if (Math.abs(a[p][q]) < 1e-300) continue;
      const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 4; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 4; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < 4; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
    }
  }
  let best = 0;
  for (let i = 1; i < 4; i++) if (a[i][i] > a[best][best]) best = i;
  return [v[0][best], v[1][best], v[2][best], v[3][best]];
}

/**
 * The rigid motion that best carries one set of places onto another (Horn's quaternion method), and what is left of
 * each place's move once it is taken out: how much of a picture's move is the whole sliding or turning, and how much
 * is its spheres moving among themselves.
 */
function rigidPart(before: number[][], after: number[][]): { shift: number; turn: number; moved: number[]; left: number[] } {
  const n = before.length, ca = [0, 0, 0], cb = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { ca[k] += before[i][k] / n; cb[k] += after[i][k] / n; }
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r][c] += (before[i][r] - ca[r]) * (after[i][c] - cb[c]);
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const [w, x, y, z] = largestEigenvector([
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz]]);
  const R = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]];
  const left = before.map((point, i) => {
    const a = [point[0] - ca[0], point[1] - ca[1], point[2] - ca[2]];
    const carried = [0, 1, 2].map(r => R[r][0] * a[0] + R[r][1] * a[1] + R[r][2] * a[2] + cb[r]);
    return dist3(carried, after[i]);
  });
  return { shift: dist3(ca, cb), turn: 2 * Math.acos(Math.min(1, Math.abs(w))) * 180 / Math.PI, moved: before.map((point, i) => dist3(point, after[i])), left };
}

/** The extent of a set of places: the diagonal of their box. */
const diagonal = (points: number[][]): number => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const point of points) for (let k = 0; k < point.length; k++) { lo[k] = Math.min(lo[k], point[k]); hi[k] = Math.max(hi[k], point[k]); }
  return Math.hypot(...lo.slice(0, points[0]?.length ?? 0).map((value, k) => hi[k] - value));
};

// ─── The page ─────────────────────────────────────────────────────────────────────────────────

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const port = (server.address() as net.AddressInfo).port; server.close(() => resolve(port)); });
  });
}
async function answers(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
  });
}
async function serve(): Promise<{ origin: string; stop(): void }> {
  const port = await freePort();
  const server: ChildProcess = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), SITE, "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  for (let i = 0; i < 100 && !(await answers(port)); i++) await new Promise(resolve => setTimeout(resolve, 100));
  if (!(await answers(port))) { server.kill(); throw new Error(`the site's server did not answer on ${port}`); }
  return { origin: `http://127.0.0.1:${port}`, stop: () => { server.kill(); } };
}

async function readFrame(page: Page, frame: number): Promise<Frame> {
  const nodes = await renderedNodes(page);
  const look = await page.evaluate(() => {
    const observed = (window as unknown as { renderedGraph: { camera: import("three").PerspectiveCamera } }).renderedGraph, camera = observed.camera;
    const rect = document.querySelector("#graph-svg canvas")!.getBoundingClientRect(), container = document.getElementById("graph-svg");
    return {
      camera: { m: Array.from(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements), p: camera.position.toArray(), q: camera.quaternion.toArray(), fov: camera.fov,
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } },
      busy: container?.getAttribute("aria-busy") ?? null, building: container?.dataset.building ?? null, substeps: Number(container?.dataset.motionSubsteps ?? 0)
    };
  });
  const spheres = new Map<string, Sphere>();
  for (const node of nodes) spheres.set(node.id, { w: [node.world.x, node.world.y, node.world.z], s: [node.x, node.y], r: node.screenRadius, shell: node.id.startsWith("shell:") });
  return { frame, stamp: frame * TICK, busy: look.busy, building: look.building, substeps: look.substeps, camera: look.camera as Camera, spheres };
}

const filterState = (page: Page): Promise<Record<string, boolean>> => page.evaluate(() => Object.fromEntries(["tests", "assets", "related-docs", "citing-docs"]
  .map(name => [name, (document.getElementById(`filter-toggle-${name}`) as HTMLInputElement | null)?.checked ?? false])));

/**
 * Press a kind's switch as a click on it would, by the page's own change handler, or move a Tuning slider to a value as
 * a hand dragging it would (its `input` then `change`); the page's clock just before the press.
 */
async function pressSwitch(page: Page, press: Press): Promise<number> {
  if ("slider" in press) {
    const moved = await page.evaluate(({ slider, value }) => {
      const input = document.getElementById(slider) as HTMLInputElement, at = performance.now();
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return { at, value: Number(input.value) };
    }, press);
    if (moved.value !== press.value) throw new Error(`${press.label}: the slider reads ${moved.value}`);
    return moved.at;
  }
  const was = await page.evaluate(({ toggle }) => {
    const input = document.getElementById(toggle) as HTMLInputElement;
    const before = input.checked, at = performance.now();
    input.click();
    return { before, after: input.checked, at };
  }, press);
  if (was.before === press.on || was.after !== press.on) throw new Error(`${press.label}: the switch stood ${was.before} and is ${was.after}`);
  return was.at;
}

/** The places of a picture at rest, kept for the comparison of states. */
type Rest = Record<string, [number, number, number, number, number]>;
const restOf = (frame: Frame): Rest => Object.fromEntries([...frame.spheres].map(([id, s]) => [id, [round(s.w[0], 2), round(s.w[1], 2), round(s.w[2], 2), round(s.s[0], 2), round(s.s[1], 2)]]));

/** One press followed frame by frame until the picture has been at rest for `PAST_REST` frames. */
async function follow(page: Page, press: Press, framesDir: string | null): Promise<{ frames: Frame[]; restFrame: number | null }> {
  const frames: Frame[] = [await readFrame(page, 0)];
  if (framesDir) { fs.mkdirSync(framesDir, { recursive: true }); await shot(page, path.join(framesDir, "frame-000.png")); }
  await pressSwitch(page, press);
  let restFrame: number | null = null;
  for (let frame = 1; frame <= MAX_FRAMES; frame++) {
    await page.clock.runFor(TICK);
    const now = await readFrame(page, frame);
    frames.push(now);
    if (now.busy === "false" && now.building === null) { if (restFrame === null) restFrame = frame; } else restFrame = null;
    if (framesDir && SHEET_FRAMES.includes(frame)) await shot(page, path.join(framesDir, `frame-${String(frame).padStart(3, "0")}.png`));
    if (restFrame !== null && frame - restFrame >= PAST_REST) break;
  }
  if (framesDir && restFrame !== null) await shot(page, path.join(framesDir, `rest-${String(restFrame).padStart(3, "0")}.png`));
  return { frames, restFrame };
}

const shot = (page: Page, file: string): Promise<Buffer> => page.screenshot({ path: file, type: "png", caret: "initial", animations: "allow" });

/** What one press did to what stayed, from its frames. */
function summarize(press: Press, frames: Frame[], restFrame: number | null): Record<string, unknown> {
  const first = frames[0], last = frames[frames.length - 1];
  const staying = [...first.spheres.keys()].filter(id => last.spheres.has(id));
  const arriving = [...last.spheres.keys()].filter(id => !first.spheres.has(id));
  const leaving = [...first.spheres.keys()].filter(id => !last.spheres.has(id));
  const series = frames.slice(1).map((frame, i) => {
    const previous = frames[i];
    const here = staying.filter(id => frame.spheres.has(id) && previous.spheres.has(id));
    const screenStep = here.map(id => dist2(frame.spheres.get(id)!.s, previous.spheres.get(id)!.s));
    const worldStep = here.map(id => dist3(frame.spheres.get(id)!.w, previous.spheres.get(id)!.w));
    const screenFrom = here.map(id => dist2(frame.spheres.get(id)!.s, first.spheres.get(id)!.s));
    const worldFrom = here.map(id => dist3(frame.spheres.get(id)!.w, first.spheres.get(id)!.w));
    // The layout's motion seen through the camera as it stood before the press, and the camera's motion over the places as they stood.
    const layoutOnly = here.map(id => dist2(project(frame.spheres.get(id)!.w, first.camera), project(first.spheres.get(id)!.w, first.camera)));
    const cameraOnly = here.map(id => dist2(project(first.spheres.get(id)!.w, frame.camera), project(first.spheres.get(id)!.w, first.camera)));
    let fastest = "", most = -1;
    here.forEach((id, k) => { if (screenStep[k] > most) { most = screenStep[k]; fastest = id; } });
    return { frame: frame.frame, ms: frame.stamp, substeps: frame.substeps - first.substeps, busy: frame.busy, building: frame.building, shown: frame.spheres.size,
      stepMedianPx: round(median(screenStep), 2), stepMaxPx: round(max(screenStep), 2), fastest: short(fastest),
      stepMedianWorld: round(median(worldStep), 2), stepMaxWorld: round(max(worldStep), 2),
      fromStartMedianPx: round(median(screenFrom)), fromStartMaxPx: round(max(screenFrom)), fromStartMedianWorld: round(median(worldFrom)), fromStartMaxWorld: round(max(worldFrom)),
      layoutOnlyMedianPx: round(median(layoutOnly)), cameraOnlyMedianPx: round(median(cameraOnly)), cameraOnlyMaxPx: round(max(cameraOnly)),
      cameraMovedWorld: round(dist3(frame.camera.p, first.camera.p), 3), cameraTurnedDeg: round(turned(frame.camera.q, first.camera.q), 4) };
  });
  const perSphere = staying.map(id => {
    const a = first.spheres.get(id)!, b = last.spheres.get(id)!;
    return { id: short(id), bubble: a.shell, world: round(dist3(a.w, b.w)), screen: round(dist2(a.s, b.s)),
      layoutOnly: round(dist2(project(b.w, first.camera), project(a.w, first.camera))), cameraOnly: round(dist2(project(a.w, last.camera), project(a.w, first.camera))) };
  }).sort((p, q) => q.screen - p.screen);
  const world = perSphere.map(s => s.world), screen = perSphere.map(s => s.screen);
  const rigid = staying.length >= 3 ? rigidPart(staying.map(id => [...first.spheres.get(id)!.w]), staying.map(id => [...last.spheres.get(id)!.w])) : null;
  const peak = series.reduce((best, frame) => frame.stepMaxPx > best.stepMaxPx ? frame : best, series[0]);
  const moving = (threshold: number): number | null => { let lastAt: number | null = null; for (const frame of series) if (frame.stepMaxPx >= threshold) lastAt = frame.frame; return lastAt; };
  // Where what arrives is born, and how far it goes from there to where it rests.
  const births = arriving.map(id => {
    const born = frames.find(frame => frame.spheres.has(id))!, at = born.spheres.get(id)!, rest = last.spheres.get(id)!;
    return { id: short(id), bornFrame: born.frame, world: round(dist3(at.w, rest.w)), screen: round(dist2(at.s, rest.s)) };
  });
  const extentWorld = diagonal(staying.map(id => [...first.spheres.get(id)!.w]));
  const extentScreen = diagonal(staying.map(id => [...first.spheres.get(id)!.s]));
  return {
    label: press.label, before: first.spheres.size, after: last.spheres.size, staying: staying.length, arriving: arriving.length, leaving: leaving.length,
    restFrame, restMs: restFrame === null ? null : restFrame * TICK, substepsToRest: restFrame === null ? null : frames[restFrame].substeps - first.substeps,
    lastFrameStepping: { halfPixel: moving(0.5), onePixel: moving(1), fivePixels: moving(5) },
    jolt: peak ? { frame: peak.frame, ms: peak.ms, stepMaxPx: peak.stepMaxPx, sphere: peak.fastest, stepMedianPx: peak.stepMedianPx } : null,
    pictureExtent: { world: round(extentWorld), screenPx: round(extentScreen) },
    atRest: {
      worldMedian: round(median(world)), worldP90: round(quantile(world, 0.9)), worldMax: round(max(world)),
      screenMedianPx: round(median(screen)), screenP90Px: round(quantile(screen, 0.9)), screenMaxPx: round(max(screen)),
      layoutOnlyMedianPx: round(median(perSphere.map(s => s.layoutOnly))), cameraOnlyMedianPx: round(median(perSphere.map(s => s.cameraOnly))), cameraOnlyMaxPx: round(max(perSphere.map(s => s.cameraOnly))),
      cameraMovedWorld: round(dist3(last.camera.p, first.camera.p), 3), cameraTurnedDeg: round(turned(last.camera.q, first.camera.q), 4), fovChanged: round(last.camera.fov - first.camera.fov, 4),
      movedAtLeast10Px: screen.filter(value => value >= 10).length, movedAtLeast30Px: screen.filter(value => value >= 30).length,
      ...Object.fromEntries(([["files", false], ["bubbles", true]] as const).map(([kind, bubble]) => {
        const some = perSphere.filter(s => s.bubble === bubble);
        return [kind, { count: some.length, worldMedian: round(median(some.map(s => s.world))), worldMax: round(max(some.map(s => s.world))), screenMedianPx: round(median(some.map(s => s.screen))), screenMaxPx: round(max(some.map(s => s.screen))) }];
      }))
    },
    rigid: rigid && { shiftWorld: round(rigid.shift), turnDeg: round(rigid.turn, 2), movedMedianWorld: round(median(rigid.moved)), leftAfterRigidMedianWorld: round(median(rigid.left)), leftAfterRigidMaxWorld: round(max(rigid.left)) },
    births: births.length ? { count: births.length, bornFrames: [...new Set(births.map(b => b.bornFrame))], travelMedianWorld: round(median(births.map(b => b.world))), travelMaxWorld: round(max(births.map(b => b.world))), travelMedianPx: round(median(births.map(b => b.screen))), travelMaxPx: round(max(births.map(b => b.screen))) } : null,
    farthest: perSphere.slice(0, 8),
    series
  };
}

/** How far each sphere of two pictures at rest under the same switches stands from itself. */
function compareRests(a: Rest, b: Rest): Record<string, number> {
  const both = Object.keys(a).filter(id => b[id]);
  const world = both.map(id => dist3(a[id], b[id])), screen = both.map(id => dist2(a[id].slice(3), b[id].slice(3)));
  return { spheres: both.length, worldMedian: round(median(world)), worldP90: round(quantile(world, 0.9)), worldMax: round(max(world)),
    screenMedianPx: round(median(screen)), screenP90Px: round(quantile(screen, 0.9)), screenMaxPx: round(max(screen)) };
}

async function threeD(browser: Browser, origin: string, name: string, scene: Scene, framesRoot: string): Promise<Record<string, unknown>> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.clock.install();
  await page.addInitScript("globalThis.__name = fn => fn;");
  await observeGraph(page);
  await page.goto(`${origin}${scene.url}`);
  await page.waitForFunction(() => document.getElementById("graph-svg")?.getAttribute("aria-busy") === "false" && !document.getElementById("graph-svg")?.dataset.building,
    undefined, { timeout: 150_000, polling: 200 });
  await page.waitForTimeout(2500);
  const filters = await filterState(page);
  // The forces the page says it runs with, as a shared link carries them.
  const forces = await page.evaluate(() => {
    const settings = JSON.parse(document.getElementById("graph-svg")?.dataset.layoutSettings ?? "{}") as Record<string, unknown>;
    return { tether: settings.tether, updateEnergy: settings.updateEnergy, settleHold: settings.settleHold, hops: settings.hops, gravity: settings.gravity, linkStrength: settings.linkStrength, charge: settings.charge };
  });
  const renderer = await page.evaluate(() => {
    const gl = (window as unknown as { renderedGraph: { renderer: import("three").WebGLRenderer } }).renderedGraph.renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "unknown";
  });
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + TICK);
  await page.clock.runFor(TICK);
  const rests: Rest[] = [];
  const presses: Array<Record<string, unknown>> = [];
  for (const [index, press] of scene.presses.entries()) {
    const began = Date.now();
    const framesDir = scene.sheets?.includes(index) ? path.join(framesRoot, `${name}-${index + 1}-${press.label.replace(/\W+/g, "-").toLowerCase()}`) : null;
    const { frames, restFrame } = await follow(page, press, framesDir);
    if (!rests.length) rests.push(restOf(frames[0]));
    rests.push(restOf(frames[frames.length - 1]));
    const summary = summarize(press, frames, restFrame);
    // The update energy the page holds after the press, as a shared link would carry it.
    summary.updateEnergyAfter = await page.evaluate(() => (JSON.parse(document.getElementById("graph-svg")?.dataset.layoutSettings ?? "{}") as { updateEnergy?: number }).updateEnergy ?? null);
    presses.push(summary);
    const atRest = summary.atRest as Record<string, number>;
    console.log(`${name} press ${index + 1}, ${press.label}: ${summary.before} -> ${summary.after} spheres, ${summary.staying} stay; rest at frame ${restFrame}; `
      + `at rest the staying moved median ${atRest.screenMedianPx} px / ${atRest.worldMedian} units, most ${atRest.screenMaxPx} px; camera moved ${atRest.cameraMovedWorld} units, turned ${atRest.cameraTurnedDeg} deg; `
      + `jolt ${JSON.stringify(summary.jolt)}; ${((Date.now() - began) / 1000).toFixed(1)} s`);
  }
  // The pictures at rest under the same switches, compared: whether a press taken back returns, and whether it drifts.
  const returns: Array<Record<string, unknown>> = [];
  for (let i = 0; i < rests.length; i++) for (let j = i + 2; j < rests.length; j += 2) returns.push({ states: [i, j], ...compareRests(rests[i], rests[j]) });
  for (const entry of returns) console.log(`${name} state ${(entry.states as number[]).join(" vs ")}: ${JSON.stringify(entry)}`);
  await context.close();
  return { scene: name, url: scene.url, filtersAtStart: filters, forces, renderer, errors, presses, returns,
    states: rests.map((rest, i) => ({ state: i, after: i === 0 ? "the link at rest" : scene.presses[i - 1].label, spheres: Object.keys(rest).length })), rests };
}

/** The 2D map: every card's box at every animation frame through each press, in the page's running time. */
async function twoD(browser: Browser, origin: string, name: string, scene: Scene): Promise<Record<string, unknown>> {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.addInitScript("globalThis.__name = fn => fn;");
  await page.goto(`${origin}${scene.url}`);
  const still = async (): Promise<void> => {
    await page.waitForSelector("#map-container .local-placed", { timeout: 60_000 });
    await page.waitForFunction(() => {
      const map = document.querySelector<HTMLElement>("#map-container"), root = map?.querySelector<HTMLElement>(".local-placed");
      return !!map && !!root && map.dataset.camera !== "moving" && !map.dataset.arrival && !map.classList.contains("local-look-fading")
        && root.dataset.moving !== "true" && root.dataset.searchStatus !== "running";
    }, undefined, { timeout: 150_000, polling: 100 });
    await page.waitForTimeout(1500);
  };
  await still();
  const filters = await filterState(page);
  const presses: Array<Record<string, unknown>> = [];
  type Look = { t: number; scale: number; cards: Record<string, [number, number]> };
  const rests: Look[] = [];
  // Every card's centre on screen, and the map's scale on screen (its drawn width over its own), read at a frame.
  const install = (): Promise<void> => page.evaluate(() => {
    const look = (): { t: number; scale: number; cards: Record<string, [number, number]> } => {
      const root = document.querySelector<HTMLElement>("#map-container .local-placed");
      return { t: performance.now(), scale: root && root.offsetWidth ? root.getBoundingClientRect().width / root.offsetWidth : 1,
        cards: Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .local-placed .node-card[data-id]")]
          .map(card => { const rect = card.getBoundingClientRect(); return [card.dataset.id!, [rect.left + rect.width / 2, rect.top + rect.height / 2]]; })) };
    };
    const held = window as unknown as { __look: typeof look; __cardLog: ReturnType<typeof look>[]; __cardLogOn: boolean; __cardLogGeneration?: number };
    const generation = (held.__cardLogGeneration ?? 0) + 1, log: ReturnType<typeof look>[] = [];
    held.__look = look; held.__cardLog = log; held.__cardLogOn = true; held.__cardLogGeneration = generation;
    const read = (): void => { if (held.__cardLogGeneration !== generation || !held.__cardLogOn) return; log.push(look()); requestAnimationFrame(read); };
    requestAnimationFrame(read);
  });
  const lookNow = (): Promise<Look> => page.evaluate(() => (window as unknown as { __look(): Look }).__look());
  await install();
  rests.push(await lookNow());
  for (const press of scene.presses) {
    await install();
    await page.waitForTimeout(100);
    const pressedAt = await pressSwitch(page, press);
    await page.waitForTimeout(300);
    await still();
    const log = await page.evaluate(() => { const held = window as unknown as { __cardLogOn: boolean; __cardLog: Look[] }; held.__cardLogOn = false; return held.__cardLog; });
    const before = log.filter(entry => entry.t < pressedAt).pop() ?? log[0], after = await lookNow();
    const staying = Object.keys(before.cards).filter(id => after.cards[id]);
    const atRest = staying.map(id => ({ id: short(id), px: round(dist2(before.cards[id], after.cards[id])) })).sort((a, b) => b.px - a.px);
    const during = log.filter(entry => entry.t >= pressedAt);
    const peak = staying.map(id => max(during.filter(entry => entry.cards[id]).map(entry => dist2(entry.cards[id], before.cards[id]))));
    const steps = during.slice(1).map((entry, i) => ({ ms: round(entry.t - pressedAt), scale: round(entry.scale, 3), stepMaxPx: round(max(staying.filter(id => entry.cards[id] && during[i].cards[id]).map(id => dist2(entry.cards[id], during[i].cards[id])))), shown: Object.keys(entry.cards).length }));
    const lastMoving = steps.filter(step => step.stepMaxPx >= 0.5).pop();
    const subject = before.cards[TYPES] && after.cards[TYPES] ? round(dist2(before.cards[TYPES], after.cards[TYPES])) : null;
    // Each card's move with the subject's own taken out: how the arrangement changed around the card the map holds.
    const relative = before.cards[TYPES] && after.cards[TYPES] ? staying.map(id => dist2(
      [after.cards[id][0] - after.cards[TYPES][0], after.cards[id][1] - after.cards[TYPES][1]],
      [before.cards[id][0] - before.cards[TYPES][0], before.cards[id][1] - before.cards[TYPES][1]])) : [];
    const inView = (cards: Record<string, [number, number]>): number => staying.filter(id => cards[id][0] >= 0 && cards[id][0] <= VIEWPORT.width && cards[id][1] >= 0 && cards[id][1] <= VIEWPORT.height).length;
    const summary = { label: press.label, before: Object.keys(before.cards).length, after: Object.keys(after.cards).length, staying: staying.length,
      stayingInViewBefore: inView(before.cards), stayingInViewAfter: inView(after.cards),
      scaleBefore: round(before.scale, 3), scaleAfter: round(after.scale, 3), subjectMovedPx: subject,
      relativeToSubjectMedianPx: round(median(relative)), relativeToSubjectMaxPx: round(max(relative)),
      atRestMedianPx: round(median(atRest.map(card => card.px))), atRestMaxPx: round(max(atRest.map(card => card.px))), movedAtLeast10Px: atRest.filter(card => card.px >= 10).length,
      peakMedianPx: round(median(peak)), peakMaxPx: round(max(peak)), lastFrameMovingMs: lastMoving?.ms ?? null, frames: during.length,
      fastestStep: steps.reduce((best, step) => step.stepMaxPx > best.stepMaxPx ? step : best, steps[0] ?? { ms: 0, scale: 1, stepMaxPx: 0, shown: 0 }), farthest: atRest.slice(0, 8),
      steps: steps.filter((step, i) => i < 120 || step.stepMaxPx >= 0.5) };
    presses.push(summary);
    rests.push(after);
    console.log(`${name} ${press.label}: ${summary.before} -> ${summary.after} cards, ${summary.staying} stay; scale ${summary.scaleBefore} -> ${summary.scaleAfter}; subject moved ${subject} px; around the subject median ${summary.relativeToSubjectMedianPx} px, most ${summary.relativeToSubjectMaxPx} px; in view ${summary.stayingInViewBefore} -> ${summary.stayingInViewAfter}; at rest median ${summary.atRestMedianPx} px, most ${summary.atRestMaxPx} px; peak most ${summary.peakMaxPx} px; fastest ${JSON.stringify(summary.fastestStep)}; last moving ${summary.lastFrameMovingMs} ms`);
  }
  const both = Object.keys(rests[0].cards).filter(id => rests[2].cards[id]);
  const back = both.map(id => dist2(rests[0].cards[id], rests[2].cards[id]));
  const [a, b] = [rests[0].cards, rests[2].cards];
  const backRelative = a[TYPES] && b[TYPES] ? both.map(id => dist2([b[id][0] - b[TYPES][0], b[id][1] - b[TYPES][1]], [a[id][0] - a[TYPES][0], a[id][1] - a[TYPES][1]])) : [];
  await context.close();
  return { scene: name, url: scene.url, filtersAtStart: filters, errors, presses,
    returns: [{ states: [0, 2], cards: both.length, scale: [round(rests[0].scale, 3), round(rests[2].scale, 3)], screenMedianPx: round(median(back)), screenMaxPx: round(max(back)),
      relativeToSubjectMedianPx: round(median(backRelative)), relativeToSubjectMaxPx: round(max(backRelative)) }],
    rests: rests.map(rest => ({ scale: round(rest.scale, 4), cards: Object.fromEntries(Object.entries(rest.cards).map(([id, at]) => [id, [round(at[0], 1), round(at[1], 1)]])) })) };
}

/** JSON a person can read and a diff can follow: a row of numbers, or a small object of them, on one line each. */
function tidy(value: unknown, indent = ""): string {
  const plain = (item: unknown): boolean => item === null || typeof item !== "object" || Array.isArray(item) && item.every(inner => inner === null || typeof inner !== "object");
  const flat = (item: unknown): boolean => plain(item) || typeof item === "object" && item !== null && !Array.isArray(item) && Object.keys(item).length <= 30 && Object.values(item).every(plain);
  if (flat(value)) return JSON.stringify(value);
  const next = `${indent} `;
  if (Array.isArray(value)) return `[\n${value.map(item => next + tidy(item, next)).join(",\n")}\n${indent}]`;
  const entries = Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined);
  return `{\n${entries.map(([key, item]) => `${next}${JSON.stringify(key)}: ${tidy(item, next)}`).join(",\n")}\n${indent}}`;
}

// ─── The contact sheets ─────────────────────────────────────────────────────────────────────

function magick(args: string[]): void {
  const result = spawnSync("magick", args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`magick ${args.join(" ")}: ${result.stderr}`);
}
function sheets(out: string, framesRoot: string): void {
  for (const dir of fs.readdirSync(framesRoot).filter(name => fs.statSync(path.join(framesRoot, name)).isDirectory())) {
    const files = fs.readdirSync(path.join(framesRoot, dir)).filter(name => name.endsWith(".png")).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "shake-sheet-"));
    try {
      const cells = files.map(file => {
        const frame = Number(file.match(/\d+/)![0]), cell = path.join(work, file);
        const text = `${file.startsWith("rest") ? "rest, " : ""}frame ${frame}  ·  ${frame * TICK} ms`;
        // The picture's part of the page, the same 900 x 700 px in every frame, so that a sphere's shift between cells is its shift on screen.
        magick([path.join(framesRoot, dir, file), "-crop", "900x700+300+60", "+repage", "-resize", "720x560", "-fill", "rgba(0,0,0,0.82)", "-draw", "rectangle 0,0 300,38",
          "-fill", "#ffd84a", "-font", "DejaVu-Sans-Bold", "-pointsize", "22", "-gravity", "NorthWest", "-annotate", "+10+7", text, cell]);
        return cell;
      });
      magick(["montage", ...cells, "-tile", "4x", "-geometry", "720x560+6+6", "-background", "#101010", "-strip", "-quality", "85", path.join(out, `${dir}-sheet.jpg`)]);
      console.log(`${dir}: ${cells.length} frames on its sheet`);
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  }
}

async function main(): Promise<void> {
  const [what, outArg, framesArg] = process.argv.slice(2);
  const out = path.resolve(outArg ?? "."), framesRoot = path.resolve(framesArg ?? path.join(out, "frames"));
  fs.mkdirSync(out, { recursive: true });
  if (what === "sheet") { sheets(out, framesRoot); return; }
  // A run's JSON written before its layout was made tidy, rewritten in it; the numbers are untouched.
  if (what === "tidy") { for (const file of process.argv.slice(5))fs.writeFileSync(path.join(out, file), `${tidy(JSON.parse(fs.readFileSync(path.join(out, file), "utf8")))}\n`); return; }
  const scene = SCENES[what];
  if (!scene) throw new Error(`no scene ${what}; the scenes are ${Object.keys(SCENES).join(", ")}`);
  const server = await serve();
  const browser = await chromium.launch(browserLaunchOptions());
  const stop = (): void => { server.stop(); process.exit(1); };
  process.once("SIGTERM", stop);
  try {
    const began = Date.now();
    const result = scene.twoD ? await twoD(browser, server.origin, what, scene) : await threeD(browser, server.origin, what, scene, framesRoot);
    fs.writeFileSync(path.join(out, `${what}.json`), `${tidy({ measured: new Date().toISOString(), seconds: round((Date.now() - began) / 1000), ...result })}\n`);
    console.log(`${what}: written in ${((Date.now() - began) / 1000).toFixed(1)} s`);
  } finally {
    await browser.close();
    server.stop();
  }
}

main().catch(error => { console.error(error); process.exit(1); });

/**
 * Structure Members, Around against Hand against Plate, measured on the page as drawn (2026-12-02). Historical probe;
 * see README.md beside it.
 *
 *   node scripts/browser-lane.mjs --label members -- npx tsx <this> still <scene> <value>   stills and the picture's numbers
 *   node scripts/browser-lane.mjs --label members -- npx tsx <this> open <value> [sheet]     opening tests/e2e from closed
 *   node scripts/browser-lane.mjs --label members -- npx tsx <this> lever <value>            Around to <value> at rest
 *
 * It serves `dist/explorer` on port 8784 and opens a 1440 x 900 page on the address `live-docs:link` writes for the
 * scene, with Tuning's Structure Members set in the address's layout settings. At every animation frame a callback in
 * the page reads each sphere's centre and radius and each wire's ends from the uploaded instance buffers, as
 * `tests/e2e/force-graph-observation.ts` reads them, projected with the camera as last rendered. Results are merged into
 * `numbers.json` beside this file.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { chromium, type Page } from "@playwright/test";

import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";

const ROOT = path.resolve(__dirname, "../../../../../../..");
const HERE = __dirname;
const PORT = 8784;
const BASE = `http://127.0.0.1:${PORT}/`;
const NUMBERS = path.join(HERE, "numbers.json");
const SCRATCH = path.join(ROOT, "AI-Agent-Workspace/tmp/members-dec2");

const SHOWN = ["--assets", "shown", "--related-docs", "shown", "--citing-docs", "shown"];
const SCENES: Record<string, string[]> = {
  owner: ["--open", "tests", "--open", "tests/e2e", "--open", "tests/e2e/scenarios", "--pin", "tests/e2e/still-picture.ts", "--3d", "--layout", "structure", "--hops", "1", ...SHOWN],
  // The owner's picture with tests/e2e closed, to open it: without the pin, which would hold its hub open.
  closed: ["--open", "tests", "--3d", "--layout", "structure", "--hops", "1", ...SHOWN],
  client: ["--open", "packages/explorer/src/client", "--3d", "--layout", "structure", "--hops", "1"],
  start: []
};
/** The hub whose members are measured in each scene. */
const STAR: Record<string, string> = { owner: "tests/e2e", closed: "tests/e2e", client: "packages/explorer/src/client", start: "" };

function address(scene: string, value: string): string {
  // The layout's start names nothing, which `live-docs:link` will not write: the page's own first address, in 3D Structure.
  if (scene === "start") {
    const layout = { forceGraph: { structureMembers: value as "around" } };
    return `${BASE}?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "structure", layout })}`;
  }
  const run = spawnSync("npx", ["tsx", "--tsconfig", "./tsconfig.base.json", "scripts/live-docs/link.ts", ...SCENES[scene], "--base", BASE], { cwd: ROOT, encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr);
  const url = new URL(run.stdout.trim());
  const snapshot = decompressSnapshot(url.searchParams.get("s")!);
  snapshot.layout = { ...snapshot.layout, forceGraph: { ...snapshot.layout?.forceGraph, structureMembers: value as "around" } };
  url.searchParams.set("s", compressSnapshot(snapshot));
  return url.toString();
}

type Sphere = { id: string; x: number; y: number; r: number; depth: number; dir?: string; path?: string; shell: boolean; wx: number; wy: number; wz: number };
type Wire = { a: string; b: string; kind: string; x1: number; y1: number; x2: number; y2: number; opacity: number };

/** The page's side: the renderer caught, a reading of every sphere and wire, and per-frame readings while armed. */
function instrument(): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  const probe = { armed: false, frames: [] as Array<{ t: number; nodes: Record<string, [number, number, number]> }> };
  w.__probe = probe;
  w.__THREE_DEVTOOLS__ = new EventTarget();
  w.__THREE_DEVTOOLS__.addEventListener("observe", (event: CustomEvent) => {
    const renderer = event.detail;
    if (!renderer?.isWebGLRenderer) return;
    const render = renderer.render.bind(renderer);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    renderer.render = (scene: any, camera: any) => { w.renderedGraph = { scene, camera }; render(scene, camera); };
  });
  const read = (): { spheres: unknown[]; wires: unknown[]; camera: number[] } | null => {
    const g = w.renderedGraph, canvas = document.querySelector("#graph-svg canvas");
    if (!g || !canvas) return null;
    const rect = canvas.getBoundingClientRect(), spheres: unknown[] = [], wires: unknown[] = [];
    const screen = (v: { x: number; y: number; z: number }) => [rect.left + (v.x + 1) * rect.width / 2, rect.top + (1 - v.y) * rect.height / 2, v.z];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    g.scene.traverse((mesh: any) => {
      const batch = mesh.userData?.spatialBatch;
      if (batch?.kind === "nodes") for (const entry of batch.entries) {
        const shell = entry.data.shellFiles !== undefined;
        if (entry.slot < 0 || (!shell && !(entry.enabled && entry.slot < mesh.count))) continue;
        const matrix = mesh.matrixWorld.clone(); mesh.getMatrixAt(entry.slot, matrix); matrix.premultiply(mesh.matrixWorld);
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        const sphere = mesh.geometry.boundingSphere.clone().applyMatrix4(matrix);
        const centre = sphere.center.clone().project(g.camera), right = g.camera.matrixWorld.elements;
        const rim = sphere.center.clone().add(sphere.center.clone().set(right[0], right[1], right[2]).multiplyScalar(entry.data.shellBody ?? sphere.radius)).project(g.camera);
        const [x, y, depth] = screen(centre);
        spheres.push({ id: entry.data.id, x, y, r: Math.abs(rim.x - centre.x) * rect.width / 2, depth, dir: entry.data.directoryPath, path: entry.data.codeRelativePath, shell,
          wx: entry.data.x, wy: entry.data.y, wz: entry.data.z });
      }
      if (batch?.kind === "links") {
        const opacity = mesh.geometry.getAttribute("spatialOpacity");
        for (const entry of batch.entries) {
          if (entry.slot < 0 || !entry.enabled || entry.slot >= mesh.count) continue;
          const matrix = mesh.matrixWorld.clone(); mesh.getMatrixAt(entry.slot, matrix); matrix.premultiply(mesh.matrixWorld);
          const a = mesh.position.clone().set(0, 0, 0).applyMatrix4(matrix).project(g.camera), b = mesh.position.clone().set(0, 0, 1).applyMatrix4(matrix).project(g.camera);
          const end = (value: string | { id: string }) => (typeof value === "string" ? value : value.id);
          const [x1, y1] = screen(a), [x2, y2] = screen(b);
          wires.push({ a: end(entry.data.source), b: end(entry.data.target), kind: entry.data.kind, x1, y1, x2, y2, opacity: opacity.getX(entry.slot) });
        }
      }
    });
    return { spheres, wires, camera: [...g.camera.position.toArray()] };
  };
  w.__read = read;
  const frame = (t: number): void => {
    if (probe.armed) {
      const now = read();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (now) probe.frames.push({ t, nodes: Object.fromEntries((now.spheres as any[]).map(s => [s.id, [s.wx, s.wy, s.wz]])) });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

async function instrumentPage(page: Page): Promise<void> {
  await page.addInitScript({ content: `window.__name = window.__name || (f => f); (${instrument.toString()})();` });
}

async function atRest(page: Page, timeout = 240_000): Promise<number> {
  const started = Date.now();
  let since = 0;
  for (;;) {
    const calm = await page.evaluate(() => {
      const c = document.getElementById("graph-svg");
      return c?.getAttribute("aria-busy") === "false" && !c.dataset.building;
    });
    if (calm) { if (!since) since = Date.now(); if (Date.now() - since >= 1000) return since - started; }
    else since = 0;
    if (Date.now() - started > timeout) throw new Error("the picture did not come to rest");
    await page.waitForTimeout(100);
  }
}

function serve(): ChildProcess {
  return spawn(path.join(ROOT, "node_modules/.bin/http-server"), [path.join(ROOT, "dist/explorer"), "-a", "127.0.0.1", "-p", String(PORT), "-c-1", "--silent"], { stdio: "ignore" });
}

async function waitForServer(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    try { const response = await fetch(`${BASE}index.html`); if (response.ok) return; } catch { /* not yet */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("the server did not start");
}

const r1 = (value: number): number => Math.round(value * 10) / 10;
const median = (values: number[]): number => { const s = [...values].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const quantile = (values: number[], q: number): number => { const s = [...values].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const segmentDistance = (px: number, py: number, w: Wire): number => {
  const dx = w.x2 - w.x1, dy = w.y2 - w.y1, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - w.x1) * dx + (py - w.y1) * dy) / l2)) : 0;
  return Math.hypot(px - w.x1 - t * dx, py - w.y1 - t * dy);
};
const crosses = (p: Wire, q: Wire): boolean => {
  const side = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  return side(p.x1, p.y1, p.x2, p.y2, q.x1, q.y1) * side(p.x1, p.y1, p.x2, p.y2, q.x2, q.y2) < 0 && side(q.x1, q.y1, q.x2, q.y2, p.x1, p.y1) * side(q.x1, q.y1, q.x2, q.y2, p.x2, p.y2) < 0;
};

/**
 * The page's pick, as `forceGraphView.ts` `nodeAt` takes it: the renderer's own (the observers' `spatialPick`, the ray
 * against the drawn spheres and skins), and where that meets nothing, the nearest drawn sphere whose projected radius,
 * or 14 px at the least (`MIN_SPATIAL_HIT_RADIUS`), holds the point, a shell after any other, by the nearest edge.
 */
async function pickAll(page: Page, points: Array<[number, number]>, spheres: Sphere[]): Promise<Array<string | null>> {
  return page.evaluate(([pts, all]) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pick = (window as any).renderedGraph.scene.userData.spatialPick as ((x: number, y: number) => string | null) | undefined
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ?? (() => { let found: any = null; (window as any).renderedGraph.scene.traverse((o: any) => { if (o.userData?.spatialPick) found = o.userData.spatialPick; }); return found; })();
    return pts.map(([x, y]) => {
      const direct = pick(x, y);
      if (direct) return direct;
      let best: { id: string; shell: number; edge: number; depth: number } | null = null;
      for (const c of all) {
        const centre = Math.hypot(x - c.x, y - c.y);
        if (centre > Math.max(14, c.r)) continue;
        const edge = Math.max(0, centre - c.r), shell = c.shell ? 1 : 0;
        if (!best || shell < best.shell || (shell === best.shell && (edge < best.edge - 1e-6 || (Math.abs(edge - best.edge) <= 1e-6 && c.depth < best.depth)))) best = { id: c.id, shell, edge, depth: c.depth };
      }
      return best?.id ?? null;
    });
  }, [points, spheres] as const);
}

async function readAll(page: Page): Promise<{ spheres: Sphere[]; wires: Wire[]; camera: number[] }> {
  return (await page.evaluate(() => (window as unknown as { __read(): unknown }).__read())) as { spheres: Sphere[]; wires: Wire[]; camera: number[] };
}

/** The numbers of one picture at rest: the Contains lines' ink, the hub's line to its parent, and the star's targets. */
async function measurePicture(page: Page, scene: string): Promise<Record<string, unknown>> {
  const { spheres, wires, camera } = await readAll(page);
  const star = STAR[scene], hubId = `directory:${star}`;
  const byId = new Map(spheres.map(s => [s.id, s]));
  const contains = wires.filter(w => w.kind === "containment" && w.opacity > 0.01);
  const ink = contains.reduce((sum, w) => sum + Math.hypot(w.x2 - w.x1, w.y2 - w.y1), 0);
  let pairs = 0, linesNear = 0;
  for (const w of contains) {
    let near = 0;
    for (const s of spheres) if (s.id !== w.a && s.id !== w.b && !s.shell && segmentDistance(s.x, s.y, w) <= 12) near++;
    pairs += near; if (near) linesNear++;
  }
  // The star: the hub's members as drawn, each a sphere whose spoke leaves the hub.
  // By path, since a plate draws no spoke to its files: a file or closed directory directly in it, or a subdirectory's hub.
  const parentOf = (value: string): string => value.includes("/") ? value.slice(0, value.lastIndexOf("/")) : "";
  const memberIds = new Set(spheres.filter(s => s.id !== hubId && (s.dir !== undefined ? s.dir !== star && parentOf(s.dir) === star : s.path !== undefined && parentOf(s.path) === star)).map(s => s.id));
  const members = [...memberIds].map(id => byId.get(id)).filter((s): s is Sphere => Boolean(s));
  const hub = byId.get(hubId);
  // The hub's line to its parent: members and other lines near it or across it.
  const stem = wires.find(w => w.kind === "containment" && w.b === hubId);
  const stemNear = stem ? spheres.filter(s => s.id !== stem.a && s.id !== stem.b && !s.shell && segmentDistance(s.x, s.y, stem) <= 12).length : null;
  const stemCrossed = stem ? contains.filter(w => w !== stem && w.a !== stem.a && w.b !== stem.a && w.a !== stem.b && w.b !== stem.b && crosses(stem, w)).length : null;
  // How easy each member is to hit: along 12 directions from its centre, how far out the pick still returns it.
  const reach: number[] = [], nearest: number[] = [];
  const directions = Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6), Math.sin(k * Math.PI / 6)]);
  const radii = Array.from({ length: 30 }, (_, k) => k + 1);
  for (const member of members) {
    const others = spheres.filter(s => s.id !== member.id && !s.shell);
    nearest.push(others.length ? Math.min(...others.map(s => Math.hypot(s.x - member.x, s.y - member.y))) : Infinity);
    const points: Array<[number, number]> = [[member.x, member.y]];
    for (const [dx, dy] of directions) for (const radius of radii) points.push([member.x + dx * radius, member.y + dy * radius]);
    const picked = await pickAll(page, points, spheres);
    if (picked[0] !== member.id) { reach.push(0); continue; }
    const out = directions.map((_, d) => { let k = 0; while (k < radii.length && picked[1 + d * radii.length + k] === member.id) k++; return k; });
    reach.push(median(out));
  }
  // The star's area on screen, the box of its members, sampled every 6 px: a file, a hub or bubble, a line, or nothing.
  let area: Record<string, number> | null = null;
  if (members.length) {
    const xs = members.map(m => m.x), ys = members.map(m => m.y);
    const left = Math.max(0, Math.min(...xs)), right = Math.min(1440, Math.max(...xs)), top = Math.max(0, Math.min(...ys)), bottom = Math.min(900, Math.max(...ys));
    const points: Array<[number, number]> = [];
    for (let x = left; x <= right; x += 6) for (let y = top; y <= bottom; y += 6) points.push([x, y]);
    const picked = await pickAll(page, points, spheres);
    const counts = { file: 0, directory: 0, line: 0, nothing: 0 };
    picked.forEach((id, i) => {
      if (id) { const s = byId.get(id); if (s && (s.dir !== undefined || s.shell)) counts.directory++; else counts.file++; return; }
      // A line takes the pointer only where no sphere does (`pickPointer`): within its drawn stroke, about 2 px here.
      if (contains.some(w => segmentDistance(points[i][0], points[i][1], w) <= 2)) counts.line++; else counts.nothing++;
    });
    const total = picked.length;
    area = { samples: total, boxPx: [r1(right - left), r1(bottom - top)].join(" x "), file: r1(100 * counts.file / total), directory: r1(100 * counts.directory / total), line: r1(100 * counts.line / total), nothing: r1(100 * counts.nothing / total) };
  }
  // The picture's extent in the world: the box of every sphere's centre, and the star's reach from its hub.
  const world = spheres.filter(s => Number.isFinite(s.wx));
  const span = [0, 1, 2].map(k => { const v = world.map(s => [s.wx, s.wy, s.wz][k]); return Math.max(...v) - Math.min(...v); });
  const starReach = hub ? Math.max(0, ...members.map(m => Math.hypot(m.wx - hub.wx, m.wy - hub.wy, m.wz - hub.wz))) : null;
  const tiny = members.filter(m => 2 * m.r <= 3).length;
  return {
    spheres: spheres.length, containsDrawn: contains.length, inkPx: Math.round(ink), linesWithin12pxOfAnother: linesNear, linePassesWithin12px: pairs,
    stem: stem ? { lengthPx: r1(Math.hypot(stem.x2 - stem.x1, stem.y2 - stem.y1)), membersWithin12px: stemNear, linesCrossing: stemCrossed } : null,
    star: { members: members.length, drawnRadiusPx: { median: r1(median(members.map(m => m.r))), min: r1(Math.min(...members.map(m => m.r))) }, threePxOrLess: tiny,
      pickRadiusPx: { median: r1(median(reach)), p10: r1(quantile(reach, 0.1)), min: r1(Math.min(...reach)), zero: reach.filter(v => v === 0).length },
      nearestCentrePx: { median: r1(median(nearest)), p10: r1(quantile(nearest, 0.1)), min: r1(Math.min(...nearest)) }, area, worldReach: starReach === null ? null : Math.round(starReach) },
    worldBox: span.map(Math.round), worldDiagonal: Math.round(Math.hypot(...span)), cameraDistance: Math.round(Math.hypot(camera[0], camera[1], camera[2]))
  };
}

function merge(key: string, value: unknown): void {
  const all = fs.existsSync(NUMBERS) ? JSON.parse(fs.readFileSync(NUMBERS, "utf8")) : {};
  all[key] = value;
  fs.writeFileSync(NUMBERS, JSON.stringify(all, null, 1) + "\n");
}

async function shoot(page: Page, file: string): Promise<void> {
  await page.mouse.move(1435, 895);
  await page.waitForTimeout(300);
  await page.screenshot({ path: file, type: "jpeg", quality: 90 });
}

/** A quarter turn of the camera: a horizontal drag across empty canvas, the same in every value. */
async function quarterTurn(page: Page): Promise<void> {
  await page.mouse.move(400, 860);
  await page.mouse.down();
  for (let k = 1; k <= 20; k++) await page.mouse.move(400 + k * 16, 860);
  await page.mouse.up();
  await page.waitForTimeout(1500);
}

async function withPage(task: (page: Page) => Promise<void>): Promise<void> {
  const server = serve();
  try {
    await waitForServer();
    const browser = await chromium.launch(browserLaunchOptions());
    try {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await instrumentPage(page);
      await task(page);
    } finally {
      // A failed run that left the browser open held the lane until it was stopped (2026-12-02).
      await browser.close();
    }
  } finally {
    server.kill();
  }
}

async function still(scene: string, value: string): Promise<void> {
  await withPage(async page => {
    const started = Date.now();
    await page.goto(address(scene, value));
    await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
    await atRest(page);
    const restMs = Date.now() - started;
    await page.mouse.move(1435, 895);
    const numbers = await measurePicture(page, scene);
    await shoot(page, path.join(HERE, `${scene}-${value}.jpg`));
    await quarterTurn(page);
    await shoot(page, path.join(HERE, `${scene}-${value}-turned.jpg`));
    const turned = await measurePicture(page, scene);
    merge(`${scene}/${value}`, { restMs, ...numbers, turned: { inkPx: turned.inkPx, linePassesWithin12px: turned.linePassesWithin12px, stem: turned.stem, star: turned.star } });
    console.log(scene, value, JSON.stringify(numbers));
  });
}

/**
 * Frames to rest, the largest step a frame, and how often a sphere turns back, from per-frame places in the picture's own
 * units (the camera's reframing moves every sphere on screen and is no motion of the picture). A sphere turns back when
 * its step along the line from where it was to where it rests changes sign, counting steps of a unit or more; frames to
 * rest are to the last frame with a step of a unit or more, a unit being some 0.5 px at the frames measured here.
 */
function motionOf(frames: Array<{ t: number; nodes: Record<string, [number, number, number]> }>, from: number): Record<string, unknown> {
  const after = frames.filter(f => f.t >= from);
  const gap = (a: number[], b: number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let largest = 0, lastMoving = 0;
  for (let i = 1; i < after.length; i++) {
    const now = after[i].nodes, last = after[i - 1].nodes;
    let step = 0;
    for (const id of Object.keys(now)) if (last[id]) step = Math.max(step, gap(now[id], last[id]));
    largest = Math.max(largest, step);
    if (step >= 1) lastMoving = i;
  }
  const end = after[after.length - 1]?.nodes ?? {};
  const turns: number[] = [];
  for (const id of Object.keys(end)) {
    const track = after.map(f => f.nodes[id]).filter(Boolean);
    const length = track.length ? gap(end[id], track[0]) : 0;
    let sign = 0, count = 0;
    if (length >= 5) for (let i = 1; i < track.length; i++) {
      const along = [0, 1, 2].reduce((sum, k) => sum + (track[i][k] - track[i - 1][k]) * (end[id][k] - track[0][k]), 0) / length;
      if (Math.abs(along) < 1) continue;
      if (sign && Math.sign(along) !== sign) count++;
      sign = Math.sign(along);
    }
    turns.push(count);
  }
  return { frames: after.length, framesToLastUnitStep: lastMoving, largestStepUnits: r1(largest), spheresTurningBack: turns.filter(t => t > 0).length, mostTurns: Math.max(0, ...turns), spheres: turns.length };
}

async function sheetOf(pictures: Array<{ at: number; data: string }>, from: number, span: number, out: string): Promise<void> {
  const dir = path.join(SCRATCH, "sheet");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cells = 12, files: string[] = [];
  for (let cell = 0; cell < cells; cell++) {
    const want = from + cell * span / (cells - 1);
    const shown = [...pictures].reverse().find(p => p.at <= want) ?? pictures[0];
    const file = path.join(dir, `${String(cell).padStart(2, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(shown.data, "base64"));
    spawnSync("convert", [file, "-crop", "1180x900+260+0", "+repage", "-resize", "40%", "-gravity", "NorthWest", "-fill", "white", "-undercolor", "#000a", "-pointsize", "16", "-annotate", "+6+6", `${Math.round(cell * span / (cells - 1))} ms`, file]);
    files.push(file);
  }
  spawnSync("montage", [...files, "-tile", "4x3", "-geometry", "+2+2", "-quality", "90", out]);
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Open tests/e2e from closed, by a press on its bubble's name, and read the motion; with `sheet`, a frame sheet too. */
async function open(value: string, sheet: boolean): Promise<void> {
  await withPage(async page => {
    await page.goto(address("closed", value));
    await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
    await atRest(page);
    await page.mouse.move(1435, 895);
    const cdp = sheet ? await page.context().newCDPSession(page) : null;
    const pictures: Array<{ at: number; data: string }> = [];
    if (cdp) {
      cdp.on("Page.screencastFrame", frame => { pictures.push({ at: frame.metadata.timestamp! * 1000, data: frame.data }); void cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }); });
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 85, everyNthFrame: 1 });
      await page.waitForTimeout(300);
    }
    await page.evaluate(() => { const p = (window as unknown as { __probe: { armed: boolean; frames: unknown[] } }).__probe; p.frames = []; p.armed = true; });
    const label = page.locator('.force-graph-label[data-node-id="directory:tests/e2e"]');
    const bubble = (await readAll(page)).spheres.find(s => s.id === "directory:tests/e2e");
    const pressedAt = await page.evaluate(() => performance.now()), wall = Date.now();
    // Its name, as the structure-cells case presses it; or the bubble itself where its name is not drawn.
    if (await label.count()) await label.evaluate(element => (element as HTMLElement).click());
    else if (bubble) await page.mouse.click(bubble.x, bubble.y);
    else throw new Error("tests/e2e is not drawn closed");
    await page.waitForTimeout(1500);
    const restMs = await atRest(page) + 1500;
    if (cdp) { await cdp.send("Page.stopScreencast"); await sheetOf(pictures, wall, 3300, path.join(HERE, `open-${value}-sheet.jpg`)); }
    const frames = await page.evaluate(() => { const p = (window as unknown as { __probe: { armed: boolean; frames: Array<{ t: number; nodes: Record<string, [number, number, number]> }> } }).__probe; p.armed = false; return p.frames; });
    const numbers = { restMsAfterPress: restMs, ...motionOf(frames, pressedAt), atRest: await measurePicture(page, "closed") };
    merge(`open/${value}`, numbers);
    console.log("open", value, JSON.stringify(numbers));
  });
}

/** Change the lever from Around to the value on the owner's picture at rest, and read the motion. */
async function lever(value: string): Promise<void> {
  await withPage(async page => {
    await page.goto(address("owner", "around"));
    await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
    await atRest(page);
    await page.mouse.move(1435, 895);
    await page.evaluate(() => { const p = (window as unknown as { __probe: { armed: boolean; frames: unknown[] } }).__probe; p.frames = []; p.armed = true; });
    const changedAt = await page.evaluate(() => performance.now());
    await page.evaluate(choice => {
      const select = document.getElementById("tuning-force-structure-members") as HTMLSelectElement;
      select.value = choice; select.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
    await page.waitForTimeout(1500);
    const restMs = await atRest(page) + 1500;
    const frames = await page.evaluate(() => { const p = (window as unknown as { __probe: { armed: boolean; frames: Array<{ t: number; nodes: Record<string, [number, number, number]> }> } }).__probe; p.armed = false; return p.frames; });
    const numbers = { restMsAfterChange: restMs, ...motionOf(frames, changedAt) };
    merge(`lever/around-to-${value}`, numbers);
    console.log("lever", value, JSON.stringify(numbers));
  });
}

/** A picture that does not rest: each second for a while, its largest step a frame and the sphere that took it. */
async function diag(scene: string, value: string, seconds: number): Promise<void> {
  await withPage(async page => {
    await page.goto(address(scene, value));
    await page.waitForFunction(() => Boolean((window as unknown as { renderedGraph?: unknown }).renderedGraph), undefined, { timeout: 60_000 });
    await page.evaluate(() => { (window as unknown as { __probe: { armed: boolean } }).__probe.armed = true; });
    const series: unknown[] = [];
    for (let s = 0; s < seconds; s += 5) {
      await page.waitForTimeout(5000);
      const frames = await page.evaluate(() => { const p = (window as unknown as { __probe: { frames: Array<{ t: number; nodes: Record<string, number[]> }> } }).__probe; const f = p.frames; p.frames = []; return f; });
      let largest = 0, who = "";
      for (let i = 1; i < frames.length; i++) for (const id of Object.keys(frames[i].nodes)) {
        const a = frames[i].nodes[id], b = frames[i - 1].nodes[id];
        if (!b) continue;
        const step = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (step > largest) { largest = step; who = id; }
      }
      const busy = await page.evaluate(() => document.getElementById("graph-svg")?.getAttribute("aria-busy"));
      series.push({ s: s + 5, frames: frames.length, largestStep: r1(largest), who, busy });
    }
    console.log("diag", scene, value, JSON.stringify(series));
  });
}

const [command, ...rest] = process.argv.slice(2);
fs.mkdirSync(SCRATCH, { recursive: true });
const done = command === "still" ? still(rest[0], rest[1]) : command === "open" ? open(rest[0], rest[1] === "sheet") : command === "lever" ? lever(rest[0]) : command === "diag" ? diag(rest[0], rest[1], Number(rest[2] ?? 60)) : Promise.reject(new Error("still | open | lever"));
done.catch(error => { console.error(error); process.exitCode = 1; });

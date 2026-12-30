/**
 * @file zoom-in.ts
 * @description A trial of really zooming in (2026-12-30): the World Map, every system's folders and every file stand in one
 * scene under one camera. Nothing is laid out while one looks. A skin is closed while it looks small and opens as it comes
 * to fill the window, and closes again on the way out, so how near one is decides everything that is shown.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, DataUtils, EdgesGeometry, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LineBasicMaterial, LineSegments, Matrix3, Mesh, PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, type ShaderMaterial, Vector3, Vector4, WebGLRenderer } from "three";
import { bakeBodySdf } from "../../../../../../../packages/explorer/src/client/views/forceGraphMembraneSdf";
import { parseAddress } from "../../../../../../../packages/engine/src/live-docs/address";
import { pathOutline, sampleOutline } from "../../../../../../../packages/explorer/src/client/views/perspectiveGeometry";
import { readLinkText } from "../../../../../../../packages/explorer/src/client/persistence/link-format";
import { DAY, glowOf, handDown, lightness, NIGHT, openRoom, reaches, shine, type Lit, type Body, type Neighbour, type Point, type Rgb, type Room, type Window } from "./light";
import { balls as ballMaterialOf, change, eyeOpen, glare, type Holes, near, outside, PORES, RIM, shaft, skin, sunColour, through, walls } from "./shaders";

type SlimUnit = [number, number, number, number, SlimFolder | number];
interface SlimFolder { p: string; n: string; r: number; c: number; t: [number, number, number][]; u: SlimUnit[] }
interface Data {
  title: string; page?: string;
  regions: { name: string; tint: string; depth: number; rect: { x: number; y: number; w: number; d: number } }[];
  systems: { name: string; kind?: string; about?: string; sealed: boolean; form: string; box: number[]; nest: SlimFolder | null; windows: Window[] }[];
  roads: { from: string; to: string; kind: string; over?: string }[];
  files: [string, string, number, string[], number[], string, number][];
  trips: { name: string; stops: string[] }[];
  /** What a change touched, and what it is called. */
  changed?: { name: string; files: string[] };
  /** The days of a history: on each what came, what left, what changed, and what each of those uses from then on, by their places in `paths`. */
  paths?: string[]; days?: { name: string; came: number[]; left: number[]; changed: number[]; uses: number[][] }[];
  /** Each cloud as one body: how large, and where each of its files stands in it. */
  gathers: { r: number; at: [number, number, number, number][] }[];
}
interface Folder { path: string; name: string; at: Vector3; r: number; count: number; depth: number; parent: Folder | null; system: System; slim: SlimFolder; scale: number; open: number; light: number; px: number; mesh: Mesh<BufferGeometry, ShaderMaterial> | null; /** Its shape as one sees it from afar, and from near. */ rough: BufferGeometry | null; smooth: BufferGeometry | null; /** Whether what it holds has changed since its shape was made. */ stale: boolean; /** The ball round what is in it on this day, from its own middle and in its own measure. */ now: { x: number; y: number; z: number; r: number }; body: Body; bright: number; pores: Pore[]; heed: number; aside: number; entered: number; rim: Rim | null }
/** A hole in a skin: which way, whether out of it or into it, how wide, whom it leads to, by how many uses, and how far off the skin is there. */
interface Pore { at: Vector3; out: boolean; wide: number; to: { who: Folder | File | Vector3; count: number }[]; count: number; far: number }
interface File { /** How far it has come in, from 0 where it is not there on this day to 1. */ here: number; there: boolean; home: Vector3; heed: number; cloud: number; path: string; name: string; at: Vector3; r: number; folder: Folder; kind: string; names: string[]; count: number; uses: File[]; usedBy: File[]; words: string; light: number; px: number; index: number; body: Body }
interface System { name: string; kind?: string; about?: string; at: Vector3; size: Vector3; sealed: boolean; form: string; root: Folder | null; open: number; px: number; shell: Mesh<BufferGeometry, ShaderMaterial>; edges: LineSegments; inside: Mesh<BufferGeometry, ShaderMaterial> | null; windows: Window[]; room: Room | null; bright: number; shafts: { mesh: Mesh<BufferGeometry, ShaderMaterial>; file: File }[]; floor: Rgb }
type Thing = Folder | File | System;

const data: Data = JSON.parse(document.getElementById("data")!.textContent!);
const KINDS: Record<string, string> = { implementation: "#3f97f0", test: "#8db543", document: "#b36bd4", asset: "#e0a040", unsupported: "#7b828c" };
/** The board by day and by night, in the Explorer's own colours. */
const BOARDS = {
  day: { page: "#dde0e4", rim: "#f6f7f9", face: "#eef1f6", edge: "#6b7686", sealed: "#3b424d", sealedEdge: "#20252d", shade: 0.2, shadow: "#4a5a70", indoors: 0.42, road: "4,106,172", tints: { blue: "#caddf2", orange: "#f4d9bd", green: "#c1e6d4", grey: "#d7dbe0", violet: "#e2d9f2", rose: "#f3d3db" } as Record<string, string> },
  night: { page: "#0d0f12", rim: "#1d222a", face: "#7f90aa", edge: "#a5afc0", sealed: "#14181f", sealedEdge: "#39414e", shade: 0.42, shadow: "#000000", indoors: 0.17, road: "90,216,255", tints: { blue: "#2b3b4f", orange: "#46382a", green: "#283e33", grey: "#343942", violet: "#403455", rose: "#51343b" } as Record<string, string> }
};
let night = false; const board = (): typeof BOARDS.day => night ? BOARDS.night : BOARDS.day;
const OFFERS = "#5ed6f7", USES = "#50f2a8";
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

// ---- everything there is, placed once ----
const DARK = { all: [0, 0, 0] as Rgb, side: [0, 0, 0] as Rgb, way: [0, 1, 0] as Point };
const folders: Folder[] = [], files: File[] = [], systems: System[] = [], byPath = new Map<string, File>(), folderBy = new Map<string, Folder>();
for (const source of data.systems) {
  const [cx, cy, w, d, h, z0] = source.box, at = new Vector3(cx, z0 + h / 2, cy), size = new Vector3(w, h, d);
  const system: System = { name: source.name, kind: source.kind, about: source.about, at, size, sealed: source.sealed, form: source.form, root: null, open: 0, px: 0, shell: null!, edges: null!, inside: null, windows: source.windows ?? [], room: null, bright: 1, shafts: [], floor: [1, 1, 1] };
  systems.push(system);
  const place = (slim: SlimFolder, middle: Vector3, scale: number, parent: Folder | null, depth: number): Folder => {
    const folder: Folder = { path: slim.p, name: slim.n || source.name, at: middle, r: slim.r * scale, count: slim.c, depth, parent, system, slim, scale, open: 0, light: 1, px: 0, mesh: null, rough: null, smooth: null, stale: false, now: { x: 0, y: 0, z: 0, r: slim.r }, body: { at: [middle.x, middle.y, middle.z], r: slim.r * scale, file: false, glow: [0, 0, 0], lit: DARK, inner: [] }, bright: 1, pores: [], heed: 1, aside: 1, entered: parent ? 0 : 1, rim: null };
    folders.push(folder); folderBy.set(`${source.name}:${slim.p}`, folder);
    for (const [x, y, z, r, what] of slim.u) {
      const there = new Vector3(x, y, z).multiplyScalar(scale).add(middle);
      if (typeof what === "number") {
        const [path, kind, count, names, , words, cloud] = data.files[what];
        const file: File = { here: 1, there: true, home: there.clone(), heed: 1, cloud, path, name: path.split("/").pop()!, at: there, r: r * scale, folder, kind, names, count, uses: [], usedBy: [], words, light: 1, px: 0, index: files.length, body: { at: [there.x, there.y, there.z], r: r * scale, file: true, glow: [0, 0, 0], lit: DARK, inner: [] } };
        folder.body.inner.push(file.body);
        files.push(file); byPath.set(path, file);
      } else folder.body.inner.push(place(what, there, scale, folder, depth + 1).body);
    }
    return folder;
  };
  if (source.nest) system.root = place(source.nest, at, 0.47 * Math.min(w, h, d) / source.nest.r, null, 0);
}
data.files.forEach(([path, , , , uses]) => { const from = byPath.get(path); if (from) for (const to of uses) { const file = byPath.get(data.files[to][0]); if (file && file !== from) { from.uses.push(file); file.usedBy.push(from); } } });
/**
 * What a change touched. A file that changed gives light of its own, and every skin round it is lit from within by it: the
 * more changed in there, the brighter, by the logarithm, as holes are measured. So one sees from the board where to go in.
 */
const changed = new Set((data.changed?.files ?? []).flatMap(path => byPath.get(path) ?? [])), changedIn = new Map<Folder | System, number>();
function countChanged(): void { changedIn.clear(); for (const file of changed) { for (let folder: Folder | null = file.folder; folder; folder = folder.parent) changedIn.set(folder, (changedIn.get(folder) ?? 0) + 1); changedIn.set(file.folder.system, (changedIn.get(file.folder.system) ?? 0) + 1); } }
countChanged();
const goldOf = (thing: Folder | System): number => { const count = changedIn.get(thing); if (count && data.days) return 0.08 + 0.92 * Math.sqrt(count / Math.max(1, "root" in thing ? thing.root!.count : thing.count)); return count ? 0.24 + 0.76 * Math.min(1, Math.log(count) / Math.log(50)) : 0; };
let showsChange = false;
const deepest = Math.max(0, ...folders.map(folder => folder.depth));

// ---- the scene ----
const canvas = document.getElementById("scene") as HTMLCanvasElement, over = document.getElementById("lines") as HTMLCanvasElement, labels = document.getElementById("labels")!;
let pen = over.getContext("2d")!;
/** Whether pictures are made by the processor, for want of a graphics card. Then edges are not smoothed, which costs as much as all the rest. */
const byHand = ((): boolean => { const gl = document.createElement("canvas").getContext("webgl2"), info = gl?.getExtension("WEBGL_debug_renderer_info"), name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ""; gl?.getExtension("WEBGL_lose_context")?.loseContext(); return /swiftshader|llvmpipe|basic render|software/iu.test(name); })();
const renderer = new WebGLRenderer({ canvas, antialias: !byHand, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.01, 1e5);
const ground = new Group(); scene.add(ground);
const holesOf = (list: readonly Window[]): Holes => { const fill = (of: (window: Window) => Vector4): { value: Vector4[] } => ({ value: Array.from({ length: 12 }, (_, i) => list[i] ? of(list[i]) : new Vector4()) }); return { uAt: fill(w => new Vector4(...w.at, w.wide)), uOut: fill(w => new Vector4(w.out[0], w.round ? -1 : w.panes, w.out[2], w.high)), uHoles: { value: Math.min(12, list.length) }, uThick: { value: 3.2 } }; };
const TILE = 40;
/** The board, the buildings with their windows, and the walls inside, by day or by night. */
function build(): void {
  const colours = board(); scene.background = new Color(colours.page); for (const old of [...ground.children]) { ground.remove(old); }
  const slab = (x: number, y: number, w: number, d: number, up: number, colour: string, order: number, alpha = 1): void => { const mesh = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), outside(colour, { alpha })); mesh.position.set(x + w / 2, up, y + d / 2); mesh.renderOrder = order; ground.add(mesh); };
  for (const { rect, tint, depth } of data.regions) { slab(rect.x - 16, rect.y - 16, rect.w + 32, rect.d + 32, depth * 0.5, colours.rim, -50 + depth); slab(rect.x, rect.y, rect.w, rect.d, depth * 0.5 + 0.2, colours.tints[tint] ?? colours.tints.grey, -50 + depth); }
  for (const system of systems) {
    const { at, size, sealed } = system, round = system.form === "tank", geometry = round ? new CylinderGeometry(size.x / 2, size.x / 2, size.y, 64) : new BoxGeometry(size.x, size.y, size.z), holes = holesOf(system.root ? system.windows : []);
    system.shell = new Mesh(geometry, outside(sealed ? colours.sealed : colours.face, { lit: true, holes })); system.edges = new LineSegments(new EdgesGeometry(geometry, 30), new LineBasicMaterial({ color: sealed ? colours.sealedEdge : colours.edge, transparent: true }));
    system.shell.renderOrder = 60; system.edges.renderOrder = 61; for (const part of [system.shell, system.edges]) { part.position.copy(at); ground.add(part); }
    slab(at.x - size.x * 0.55 + 10, at.z - size.z * 0.55 + 10, size.x * 1.1, size.z * 1.1, 1.6, colours.shadow, -20, colours.shade);
    if (system.root) { system.inside = new Mesh(geometry.clone(), walls(null, size.clone().multiplyScalar(0.5), round, holes)); system.inside.position.copy(at); system.inside.renderOrder = -10; ground.add(system.inside); }
  }
}
const linear = (colour: string): Rgb => { const c = new Color(colour); return [c.r, c.g, c.b]; };
/** Works the light of every system out: what comes in by its windows, what its walls get of it, and what each skin hands on. */
function light(): void {
  const sky = night ? NIGHT : DAY, colours = board(); sunColour.value.set(...sky.sun);
  for (const system of systems) {
    if (!system.root || !system.inside) continue;
    const { root, at, size, windows } = system, half: Point = [size.x / 2, size.y / 2, size.z / 2], mid: Point = [at.x, at.y, at.z], region = data.regions.filter(({ rect }) => at.x > rect.x && at.x < rect.x + rect.w && at.z > rect.y && at.z < rect.y + rect.d).pop();
    const others: Neighbour[] = systems.filter(other => other !== system).map(other => ({ at: [other.at.x, other.at.y, other.at.z], size: [other.size.x, other.size.y, other.size.z], colour: linear(other.sealed ? colours.sealed : colours.face) }));
    system.floor = linear(region ? colours.tints[region.tint] ?? colours.page : colours.page);
    const placed = windows.map(window => ({ ...window, at: [at.x + window.at[0], at.y + window.at[1], at.z + window.at[2]] as Point })), room = system.room = openRoom(mid, half, system.form === "tank", placed, system.floor, others, sky, root.body.inner);
    // Up: a file with a way out shines, and every skin round it glows with it.
    for (const file of files) if (file.folder.system === system) file.body.glow = [0, 0, 0];
    for (const window of windows) for (const path of window.files) { const file = byPath.get(path); if (file) file.body.glow = shine(sky, room, file.folder.depth); }
    glowOf(root.body);
    // Down: from the windows to what stands in the room, and from skin to skin inward.
    root.body.lit = reaches(room, mid, null, root.body); handDown(root.body);
    for (const body of root.body.inner) { const { side, way } = reaches(room, body.at, null, body); body.lit = { all: body.lit.all, side, way }; if (!body.file) handDown(body); }
    for (const window of placed) for (const path of window.files.slice(0, 6)) { const file = byPath.get(path); if (!file) continue; const way = [0, 1, 2].map(i => window.at[i] - file.body.at[i]), l = Math.hypot(...way) || 1; file.body.lit = { all: file.body.lit.all, side: file.body.lit.side.map((v, i) => v + file.body.glow[i] * 0.5) as Rgb, way: way.map(v => v / l) as Point }; }
    // The walls, the floor and the ceiling: what reaches each place of them past what stands in the way.
    const texels = new Uint16Array(6 * TILE * TILE * 4); let sum = 0;
    for (let tile = 0; tile < 6; tile++) for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
      const u = 2 * (i + 0.5) / TILE - 1, v = 2 * (j + 0.5) / TILE - 1; let p: Point, n: Point;
      if (tile > 3) { p = [u, tile === 5 ? 1 : -1, v]; n = [0, tile === 5 ? -1 : 1, 0]; }
      else if (room.round) { const a = ((tile + (u + 1) / 2) / 4 - 0.5) * 2 * Math.PI; p = [Math.cos(a), v, Math.sin(a)]; n = [-Math.cos(a), 0, -Math.sin(a)]; }
      else { p = tile === 0 ? [1, v, u] : tile === 1 ? [-1, v, u] : tile === 2 ? [u, v, 1] : [u, v, -1]; n = [tile === 0 ? -1 : tile === 1 ? 1 : 0, 0, tile === 2 ? -1 : tile === 3 ? 1 : 0]; }
      const place: Point = [mid[0] + p[0] * half[0] * 0.995, mid[1] + p[1] * half[1] * 0.995, mid[2] + p[2] * half[2] * 0.995], { all, side } = reaches(room, place, n, null), corner = 0.62 + 0.38 * Math.min(1, 3 * (1 - Math.max(Math.abs(u), Math.abs(v))));
      const k = 4 * (j * 6 * TILE + tile * TILE + i); for (let c = 0; c < 3; c++) { const value = all[c] * corner + side[c] * 1.6; sum += value; texels[k + c] = DataUtils.toHalfFloat(value); } texels[k + 3] = DataUtils.toHalfFloat(1);
    }
    system.bright = sum / (18 * TILE * TILE); system.inside.material.uniforms.uDaylight.value.set(...sky.sky);
    shineIn(system);
    const texture = new DataTexture(texels, 6 * TILE, TILE, RGBAFormat, HalfFloatType); texture.minFilter = texture.magFilter = LinearFilter; texture.needsUpdate = true; system.inside.material.uniforms.uLight.value = texture;
    // The light in the air, from each window to the file it falls on.
    for (const old of system.shafts) scene.remove(old.mesh); system.shafts = [];
    for (const window of placed.slice(0, 6)) {
      const file = byPath.get(window.files[0]); if (!file) continue;
      const across: Point = [-window.out[2], 0, window.out[0]], toward = new Vector3(...window.at).sub(file.at).normalize(), last = file.at.clone().addScaledVector(toward, file.r * 1.03), end = Math.max(file.r * 0.68, 0.006 * size.y), sides = window.round ? 12 : 4, points: number[] = [], index: number[] = [], planes: Vector4[] = [];
      const cornerOf = (k: number, w: number, h: number): [number, number] => { if (!window.round) return [[-w, -h], [w, -h], [w, h], [-w, h]][k] as [number, number]; const a = 2 * Math.PI * k / sides; return [Math.cos(a) * w, Math.sin(a) * h]; };
      for (const [q, w, h] of [[window.at, window.wide * 0.96, window.high * 0.96], [[last.x, last.y, last.z], end, end]] as [Point, number, number][]) for (let k = 0; k < sides; k++) { const [a, b] = cornerOf(k, w, h); points.push(q[0] + across[0] * a, q[1] + b, q[2] + across[2] * a); }
      const corner = (k: number): Vector3 => new Vector3(points[3 * k], points[3 * k + 1], points[3 * k + 2]), middle = new Vector3(...window.at).lerp(file.at, 0.5);
      const face = (...list: number[]): void => { const [a, b, c] = list.map(corner), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), outward = n.dot(middle.clone().sub(a)) < 0; if (!outward) n.negate(); planes.push(new Vector4(n.x, n.y, n.z, -n.dot(a))); for (let k = 1; k + 1 < list.length; k++) index.push(list[0], ...(outward ? [list[k], list[k + 1]] : [list[k + 1], list[k]])); };
      for (let k = 0; k < sides; k++) { const l = (k + 1) % sides; face(k, l, sides + l, sides + k); } face(...Array.from({ length: sides }, (_, k) => k)); face(...Array.from({ length: sides }, (_, k) => sides + k));
      const geometry = new BufferGeometry(); geometry.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3)); geometry.setIndex(index);
      const mesh = new Mesh(geometry, shaft(planes, new Vector3(...window.at), last, (window.wide + window.high) / 2)); mesh.renderOrder = 50; mesh.frustumCulled = false; scene.add(mesh); system.shafts.push({ mesh, file });
    }
  }
  for (const folder of folders) { const { all, side } = folder.body.lit; folder.bright = lightness(all) + 0.6 * lightness(side); if (folder.mesh) takeLight(folder); }
  files.forEach((file, i) => { const { all, side, way } = file.body.lit; allOf.setXYZW(i, ...all, lightness(file.body.glow) > 0.01 ? 1 : 0); oneOf.setXYZ(i, ...side); wayOf.setXYZW(i, ...way, changed.has(file) ? 1 : 0); }); allOf.needsUpdate = oneOf.needsUpdate = wayOf.needsUpdate = true;
}
/** The light on a room's walls of what changed in there. */
function shineIn(system: System): void { if (!system.inside) return; const own = [...changed].filter(file => file.folder.system === system), mid = own.reduce((sum, file) => sum.add(file.at), new Vector3()).divideScalar(Math.max(1, own.length)).sub(system.at); system.inside.material.uniforms.uGold.value.set(mid.x, mid.y, mid.z, 0.24 * goldOf(system)); }
/**
 * The pores of every folder's skin: where what is in it uses something outside, or is used from there. One for each neighbour,
 * the outermost folder there that does not hold this one too, and each direction; the larger the more uses it carries.
 */
function pores(): void {
  type To = Pore["to"][number]["who"]; const found = new Map<Folder, Map<To, Map<boolean, number>>>(), chainUp = (file: File): Folder[] => { const list: Folder[] = []; for (let folder: Folder | null = file.folder; folder; folder = folder.parent) list.push(folder); return list; };
  const note = (folder: Folder, to: To, out: boolean): void => { const own = found.get(folder) ?? found.set(folder, new Map()).get(folder)!, ways = own.get(to) ?? own.set(to, new Map()).get(to)!; ways.set(out, (ways.get(out) ?? 0) + 1); };
  const chains = new Map(files.map(file => [file, chainUp(file)])), neighbourOf = (theirs: Folder[], file: File, mine: Folder[]): Folder | File => theirs.filter(folder => !mine.includes(folder)).pop() ?? file;
  for (const from of files) for (const to of from.uses) {
    const a = chains.get(from)!, b = chains.get(to)!; if (from.folder.system !== to.folder.system) continue; const there = neighbourOf(b, to, a), here = neighbourOf(a, from, b);
    for (const folder of a) if (!b.includes(folder)) note(folder, there, true);
    for (const folder of b) if (!a.includes(folder)) note(folder, here, false);
  }
  for (const system of systems) for (const window of system.windows) { const place = new Vector3(...window.at).add(system.at); for (const path of window.files) { const file = byPath.get(path); if (file) for (const folder of chains.get(file)!) if (folder.parent) note(folder, place, window.round); } }
  for (const [folder, all] of found) {
    const list: Pore[] = [...all].flatMap(([to, ways]) => [...ways].map(([out, count]): Pore => ({ at: (to instanceof Vector3 ? to : to.at).clone().sub(folder.at).normalize(), out, wide: 0, to: [{ who: to, count }], count, far: folder.r }))).sort((a, b) => b.count - a.count), many = (count: number): number => 0.055 + 0.15 * Math.min(1, Math.log(count) / Math.log(400));
    // Twelve can be told apart, and carry 95 to 100 of a hundred ties in the codebases measured. Past that the smallest that go the same way share one.
    while (list.length > PORES) { const last = list.pop()!, other = [...list].reverse().find(pore => pore.out === last.out) ?? list[list.length - 1]; other.at.multiplyScalar(other.count).addScaledVector(last.at, last.count).normalize(); other.to.push(...last.to); other.count += last.count; list.sort((a, b) => b.count - a.count); }
    for (const pore of list) pore.wide = many(pore.count);
    for (let round = 0; round < 40; round++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], need = (a.wide + b.wide) * 1.5, gap = b.at.clone().sub(a.at); if (gap.lengthSq() < 1e-6) gap.set(0.01 * (i + 1), 0.02, -0.01 * j); const far = gap.length(); if (far >= need) continue; gap.multiplyScalar((need - far) / far / 2); a.at.sub(gap).normalize(); b.at.add(gap).normalize(); }
    folder.pores = list;
  }
  for (const folder of folders) if (!found.has(folder)) folder.pores = [];
}
function takeLight(folder: Folder): void { const { uAll, uSide, uGlow } = folder.mesh!.material.uniforms, { lit, glow } = folder.body; uAll.value.set(...lit.all); uSide.value.set(...lit.side); uGlow.value.set(...glow).multiplyScalar(0.55); folder.mesh!.material.uniforms.uGold.value = goldOf(folder); }

// Every file is one lit disc that faces the eye: two triangles, whatever its size.
const discs = new InstancedBufferGeometry(); discs.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); discs.setIndex([0, 1, 2, 0, 2, 3]);
const each = (size: number): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(files.length * size), size), where = each(4), tone = each(4), allOf = each(4), oneOf = each(3), wayOf = each(4);
files.forEach((file, i) => { where.setXYZW(i, file.at.x, file.at.y, file.at.z, file.r); const c = new Color(KINDS[file.kind] ?? KINDS.unsupported); tone.setXYZW(i, c.r, c.g, c.b, 1); });
for (const [name, attribute] of Object.entries({ where, tone, all: allOf, one: oneOf, way: wayOf })) discs.setAttribute(name, attribute); discs.instanceCount = files.length;
const drawnFiles = [false, true].map(faint => { const balls = new Mesh(discs, ballMaterialOf(faint)); balls.frustumCulled = false; balls.renderOrder = faint ? 1 : 0; scene.add(balls); return balls; });

/**
 * The skin round what a folder holds, worked out once: a chamber round each body in it, joined to one shape. Twice, in truth:
 * first roughly for all, which is quick and enough for whatever looks no larger than a thumb, and then as smooth as it is seen from near.
 */
function bake(folder: Folder): void {
  // Only what is there has a place in it; what one looks at is made smooth at once.
  const isThere = ([, , , , what]: SlimUnit): boolean => typeof what === "number" ? byPath.get(data.files[what][0])!.there : folderBy.get(`${folder.system.name}:${what.p}`)!.count > 0, order = new Map<number, number>(), u = folder.slim.u.flatMap((unit, i): SlimUnit[] => { if (!isThere(unit)) return []; order.set(i, order.size); const [x, y, z, , what] = unit; if (typeof what === "number") return [unit]; const { now } = folderBy.get(`${folder.system.name}:${what.p}`)!; return [[x + now.x, y + now.y, z + now.z, now.r, what]]; }); if (!u.length) { folder.stale = false; return; }
  const { r } = folder.slim, rough = !folder.rough || folder.stale && folder.px <= 42, ties = folder.slim.t.filter(([a, b]) => order.has(a) && order.has(b)), shape = bakeBodySdf(u.map(([x, y, z, radius]) => ({ x, y, z, radius })), { margin: 0.45 + 0.022 * r, maxGridAxis: rough ? 15 : folder.depth < 3 && u.length <= 12 ? 64 : u.length > 40 ? 30 : u.length > 12 ? 36 : 44, maxRadius: r * 1.06, ...(ties.length ? { edges: ties.map(([a, b, refCount]) => ({ a: order.get(a)!, b: order.get(b)!, refCount })) } : {}) });
  const geometry = new BufferGeometry(); geometry.setAttribute("position", new BufferAttribute(Float32Array.from(shape.positions), 3)); geometry.setAttribute("normal", new BufferAttribute(Float32Array.from(shape.normals), 3)); geometry.setIndex(new BufferAttribute(shape.triangles, 1));
  if (folder.stale) { folder.rough?.dispose(); folder.smooth?.dispose(); folder.rough = geometry; folder.smooth = rough ? null : geometry; folder.stale = false; folder.rim = null; } else if (rough) folder.rough = geometry; else folder.smooth = geometry;
  if (!folder.mesh) { const mesh = folder.mesh = new Mesh(geometry, skin()); mesh.position.copy(folder.at); mesh.scale.setScalar(folder.scale); mesh.renderOrder = 2 + 2 * (deepest - folder.depth); mesh.visible = false; scene.add(mesh); takeLight(folder); }
  cutHoles(folder, shape.positions);
}
/** Puts a folder's holes where they are on its skin. */
function cutHoles(folder: Folder, places: ArrayLike<number>): void {
  const { uPore, uKind, uPores } = folder.mesh!.material.uniforms; folder.pores.forEach((pore, i) => { const { at, out, wide } = pore; let best = 0.5; for (let k = 0; k < places.length; k += 3) { const x = places[k], y = places[k + 1], z = places[k + 2], l = Math.hypot(x, y, z) || 1, along = (x * at.x + y * at.y + z * at.z) / l; if (along > best) { best = along; pore.far = l * folder.scale; } } uPore.value[i].set(at.x, at.y, at.z, wide); uKind.value[i] = out ? 1 : 0; }); uPores.value = folder.pores.length;
}

// ---- where one stands: a point, how much of the world the window is high there, and the direction ----
const eye = { at: new Vector3(), span: 1000, turn: Math.PI / 4, lift: 0.56 };
let width = 1, height = 1, flatLens = false, dirty = true;
/** Far away the lens is long, so the board looks as it does from above; it opens on the way in, and one is inside. */
const lens = (span: number): number => flatLens ? 3 : mix(46, 9, smooth(Math.log(60), Math.log(700), Math.log(span)));
const forward = new Vector3(), side = new Vector3(), up = new Vector3(), scratch = new Vector3();
let distance = 1, perUnit = 1; const toView = new Matrix3();
function aim(): void {
  const angle = lens(eye.span) * Math.PI / 180;
  distance = eye.span / 2 / Math.tan(angle / 2);
  forward.set(-Math.cos(eye.lift) * Math.sin(eye.turn), -Math.sin(eye.lift), -Math.cos(eye.lift) * Math.cos(eye.turn));
  camera.fov = lens(eye.span); camera.aspect = width / height; camera.near = Math.max(0.002, distance * 0.02); camera.far = distance + 6000;
  camera.position.copy(eye.at).addScaledVector(forward, -distance); camera.lookAt(eye.at); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  side.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
  perUnit = height / 2 / Math.tan(angle / 2); near.value = distance; toView.setFromMatrix4(camera.matrixWorldInverse);
}
const deep = (p: Vector3): number => scratch.copy(p).sub(camera.position).dot(forward);
const onScreen = (p: Vector3): { x: number; y: number; deep: number } => { const d = scratch.copy(p).sub(camera.position), z = d.dot(forward), k = perUnit / Math.max(1e-4, z); return { x: width / 2 + d.dot(side) * k, y: height / 2 - d.dot(up) * k, deep: z }; };

// ---- what is shown: decided by how large a thing looks, and by nothing else ----
let held: File | null = null, pointed: Thing | null = null, webbed = false;
const isFile = (thing: Thing | null): thing is File => Boolean(thing && "names" in thing), isFolder = (thing: Thing | null): thing is Folder => Boolean(thing && "slim" in thing);
const chainOf = (point: Vector3): Folder[] => { const chain: Folder[] = []; const system = systems.find(each => each.root && Math.abs(point.x - each.at.x) < each.size.x * 0.56 && Math.abs(point.y - each.at.y) < each.size.y * 0.56 && Math.abs(point.z - each.at.z) < each.size.z * 0.56); let here = system?.root ?? null; while (here) { chain.push(here); const next: Folder | undefined = (childrenOf.get(here) ?? []).find(child => child.at.distanceTo(point) < child.r); here = next ?? null; } return chain; };
const childrenOf = new Map<Folder, Folder[]>(); for (const folder of folders) if (folder.parent) (childrenOf.get(folder.parent) ?? childrenOf.set(folder.parent, []).get(folder.parent)!).push(folder);
const filesOf = new Map<Folder, File[]>(); for (const file of files) (filesOf.get(file.folder) ?? filesOf.set(file.folder, []).get(file.folder)!).push(file);
let chain: Folder[] = [], kin = new Set<File>(), tied = new Set<Pore["to"][number]["who"]>();
/**
 * What belongs with a held file by use alone, called together: its files leave their folders and stand as one body with no
 * folder in it, the held one where it was. It lasts as long as it is asked for, and then each goes home. Nothing else moves.
 */
interface Together { cloud: number; members: { file: File; to: Vector3; lit: Lit }[]; middle: Vector3; r: number; t: number; goal: number; back: Stand }
let together: Together | null = null;
const near01 = (t: number): number => t * t * (3 - 2 * t), called = (): number => together ? near01(together.t) : 0, isCalled = (file: File): boolean => together !== null && together.t > 0.5 && file.cloud === together.cloud;
function gather(file: File): void {
  const body = data.gathers[file.cloud], room = file.folder.system.room; if (!body?.at.length || !room || together) return;
  const scale = file.folder.scale, places = body.at.map(([i, x, y, z]) => ({ file: byPath.get(data.files[i][0])!, at: new Vector3(x, y, z).multiplyScalar(scale) })), own = places.find(each => each.file === file)!.at, middle = file.home.clone().sub(own);
  const whole: Body = { at: [middle.x, middle.y, middle.z], r: body.r * scale, file: false, glow: [0, 0, 0], lit: DARK, inner: places.map(({ file: each, at }) => ({ ...each.body, at: [middle.x + at.x, middle.y + at.y, middle.z + at.z] as Point })) };
  whole.lit = reaches(room, whole.at, null, file.folder.system.root!.body); handDown(whole);
  together = { cloud: file.cloud, members: places.map(({ file: each, at }, i) => ({ file: each, to: at.add(middle), lit: whole.inner[i].lit })), middle, r: body.r * scale, t: 0, goal: 1, back: { at: eye.at.clone(), span: eye.span } };
  fly({ at: middle.clone(), span: body.r * scale * 2.2 });
}
/** Lets those who were called together go home; the camera goes back to where it stood. */
function release(back = true): void { if (!together || together.goal === 0) return; together.goal = 0; if (back) fly(together.back); panel(); wake(); }
function calling(dt: number): boolean {
  if (!together || together.t === together.goal) return false;
  together.t = Math.max(0, Math.min(1, together.t + Math.sign(together.goal - together.t) * dt / 1500)); const k = near01(together.t);
  for (const { file, to, lit } of together.members) { file.at.lerpVectors(file.home, to, k); where.setXYZ(file.index, file.at.x, file.at.y, file.at.z); const own = file.body.lit, part = (a: number, b: number): number => mix(a, b, k); allOf.setXYZ(file.index, part(own.all[0], lit.all[0]), part(own.all[1], lit.all[1]), part(own.all[2], lit.all[2])); oneOf.setXYZ(file.index, part(own.side[0], lit.side[0]), part(own.side[1], lit.side[1]), part(own.side[2], lit.side[2])); }
  where.needsUpdate = allOf.needsUpdate = oneOf.needsUpdate = true; if (together.t === 0 && together.goal === 0) together = null; return true;
}
/** How much of a folder belongs to a cloud: to what the references alone would keep together, whatever folder it lies in. */
const sharesOf = new Map<number, Map<Folder, number>>();
function shareIn(cloud: number): Map<Folder, number> {
  const known = sharesOf.get(cloud); if (known) return known;
  const shares = new Map<Folder, number>(); for (const file of files) if (file.cloud === cloud) for (let folder: Folder | null = file.folder; folder; folder = folder.parent) shares.set(folder, (shares.get(folder) ?? 0) + 1);
  for (const [folder, count] of shares) shares.set(folder, count / folder.count); sharesOf.set(cloud, shares); return shares;
}
/**
 * What is pointed at keeps its light, and so does what it is tied to; what stands beside them grows quiet. With a file held, what
 * belongs with it by use alone stays half lit, in whichever folders it stands, and a folder's skin by how much of that is in it.
 * All of it is taken up over a moment, so that a hand that only passes stirs nothing.
 */
function heeding(dt: number): boolean {
  const of = !held && !drag && flat === 0 && isFolder(pointed) && pointed.pores.length ? pointed : null, k = 1 - Math.exp(-dt / (of || held ? 170 : 110)); tied = new Set(of?.pores.flatMap(pore => pore.to.map(({ who }) => who)) ?? []); let left = false;
  const ease = (thing: Folder | File, goal: number): void => { if (Math.abs(goal - thing.heed) < 0.01) { thing.heed = goal; return; } thing.heed += (goal - thing.heed) * k; left = true; };
  // One passes from folder to folder while one flies, and what stood aside comes back as gently as the other goes.
  const within = new Set(chain), slow = 1 - Math.exp(-dt / 190); for (const folder of folders) { const goal = folder.parent && !within.has(folder) && chain.length ? asideOf(folder) : 1; if (Math.abs(goal - folder.aside) < 0.01) folder.aside = goal; else { folder.aside += (goal - folder.aside) * slow; left = true; } const inside = !folder.parent || within.has(folder) ? 1 : 0; if (Math.abs(inside - folder.entered) < 0.01) folder.entered = inside; else { folder.entered += (inside - folder.entered) * slow; left = true; } }
  const dim = 0.74 ** chain.reduce((sum, folder) => sum + folder.open, 0); if (Math.abs(dim - through.value) < 0.004) through.value = dim; else { through.value += (dim - through.value) * slow; left = true; }
  const golden = showsChange ? 1 : 0; if (Math.abs(golden - change.value) < 0.01) change.value = golden; else { change.value += (golden - change.value) * slow; left = true; }
  const beside = of?.parent ?? null, shares = held && held.cloud >= 0 ? shareIn(held.cloud) : null, near = new Set<Folder>(); if (held) for (const file of [held, ...kin]) for (let folder: Folder | null = file.folder; folder; folder = folder.parent) near.add(folder);
  for (const folder of folders) ease(folder, held ? near.has(folder) ? 1 : 0.42 + 0.5 * Math.sqrt(shares?.get(folder) ?? 0) : of && folder.parent === beside && folder !== of && !tied.has(folder) ? 0.34 : !of && showsChange && !changedIn.has(folder) ? 0.36 : 1);
  for (const file of files) ease(file, held ? file === held || kin.has(file) ? 1 : held.cloud >= 0 && file.cloud === held.cloud ? 0.62 : 0.26 : of && file.folder === beside && !tied.has(file) ? 0.34 : !of && showsChange && !changed.has(file) ? 0.4 : 1);
  return left;
}
function decide(): void {
  chain = chainOf(eye.at); showPlan(); const plan = flat > 0 ? planNow() : undefined, common = !flat && held ? commonOf(membersOf(held)) : null, onPlan = new Set(plan?.files);
  const inChain = new Set(chain), calls = called();
  for (const system of systems) {
    system.px = 0.5 * system.size.y * perUnit / Math.max(1e-3, deep(system.at));
    const off = Math.max(Math.abs(eye.at.x - system.at.x) / system.size.x, Math.abs(eye.at.y - system.at.y) / system.size.y, Math.abs(eye.at.z - system.at.z) / system.size.z) * 2;
    system.open = system.root ? smooth(0.17, 0.42, system.px / height) * (1 - smooth(1.05, 1.9, off)) : 0;
    const shell = system.shell.material; shell.uniforms.uAlpha.value = 1 - system.open; shell.uniforms.uLit.value = goldOf(system) * (1 - smooth(0.02, 0.35, system.open)); shell.depthWrite = system.open < 0.02; system.shell.visible = system.open < 0.99; shell.transparent = system.open > 0.001;
    (system.edges.material as LineBasicMaterial).opacity = mix(1, 0.3, system.open);
    if (system.inside) system.inside.visible = system.px > 24;
    for (const { mesh } of system.shafts) { const shown = smooth(0.25, 0.9, system.open) * (night ? 0.8 : 1) * mix(0.25, 1, smooth(0.10, 0.7, eye.span / system.size.y)) * (1 - 0.9 * smooth(0, 0.6, flat)); mesh.material.uniforms.uShown.value = shown; mesh.visible = shown > 0.01; }
  }
  // Folders come before what they hold, so each finds its holder decided.
  for (const folder of folders) {
    const z = deep(folder.at), holder = folder.parent;
    // One is in it: it is as large as it is round the place one looks at, wherever its middle lies.
    folder.px = inChain.has(folder) ? folder.r * perUnit / distance : z > 0 ? folder.r * perUnit / z : 0;
    // A folder opens as it comes to fill the window, and only the one that is gone into: what is closed stays closed until then.
    // A building's wall is the skin of its outermost folder, so that one opens with it and has no other.
    folder.open = holder ? smooth(0.28, 0.46, folder.px / height) * folder.entered : smooth(0.4, 0.9, folder.system.open);
    // On the last stretch a skin opens for what the 2D map shows in it, however small it looks from here.
    const height2d = plan?.holders.get(folder); if (height2d !== undefined) folder.open = Math.max(folder.open, smooth(0, 0.22, flat));
    const outside = holder && inChain.has(holder) && !inChain.has(folder) ? 1 : 1;
    // Through a window one sees the outermost skins of a building while it is still shut, once it is near enough to look in.
    const seen = !folder.count ? 0 : holder ? holder.light * mix(0.34, 1, holder.open) : Math.max(smooth(0.05, 0.6, folder.system.open), folder.system.windows.length ? smooth(0.05, 0.12, folder.system.px / height) : 0);
    // What one has left behind stays, and grows quiet the further in one is.
    folder.light = seen * folder.aside * outside * folder.heed;
    const deeper = inChain.has(folder) ? chain[folder.depth - chain[0].depth + 1] : undefined, deepest2 = deeper && chain[folder.depth - chain[0].depth + 2];
    const show = (1 - 0.86 * calls) * folder.light * smooth(5, 16, folder.px) * mix(1, 0.42, deeper?.open ?? 0) * mix(1, 0.12, deepest2?.open ?? 0) * (plan ? height2d === undefined ? 1 - 0.9 * smooth(0, 0.55, flat) : 1 - smooth(0.72, 1, turnOf(height2d, plan)) : 1);
    if (!folder.mesh) continue;
    const shape = folder.smooth && (folder.px > 42 || folder.mesh.geometry === folder.smooth && folder.px > 34 || height2d !== undefined) ? folder.smooth : folder.rough!; if (folder.mesh.geometry !== shape) { folder.mesh.geometry = shape; folder.rim = null; }
    folder.mesh.visible = holder !== null && show > (byHand ? 0.07 : 0.02) && (z > -folder.r || Boolean(plan && height2d !== undefined));
    const uniforms = folder.mesh.material.uniforms; uniforms.uOpen.value = folder.open; uniforms.uShown.value = show; uniforms.uHot.value = pointed === folder ? 1 : common === folder ? 0.8 : tied.has(folder) ? 0.55 : 0;
    const goal = plan && height2d !== undefined ? outlineFor(folder, plan) : null, k = distance / perUnit; uniforms.uFlat.value = goal ? turnOf(height2d!, plan!) : 0;
    uniforms.uWay.value.set(...folder.body.lit.way).applyMatrix3(toView);
    if (goal) { const rim = rimOf(folder); uniforms.uFrom.value.set(rim.at[0], rim.at[1], 0, 0); uniforms.uRim.value.set(rim.wide); uniforms.uTo.value.set((goal.x + goal.w / 2 - width / 2) * k, (height / 2 - goal.y - goal.h / 2) * k, goal.w / 2 * k, goal.h / 2 * k); uniforms.uDeep.value = distance; }
    folder.mesh.scale.setScalar(folder.scale * mix(1, 1.035, folder.open));
  }
  let any = false;
  for (const file of files) {
    const folder = file.folder, z = deep(file.at);
    file.px = z > 0 ? file.r * file.here * perUnit / z : 0;
    let light = folder.light * file.heed * mix(0.42, 1, folder.open) * (chain.length && !inChain.has(folder) ? 1 : 1);
    if (chain.length && folder !== chain[chain.length - 1] && inChain.has(folder)) light *= mix(1, folder === chain[chain.length - 2] ? 0.62 : 0.3, chain[chain.indexOf(folder) + 1]?.open ?? 0);
    if (held && (kin.has(file) || file === held)) light = Math.max(light, folder.light);
    if (calls) light = file.cloud === together!.cloud ? mix(light, held && !kin.has(file) && file !== held ? 0.72 : 1, calls) : light * (1 - 0.94 * calls);
    file.light = file.here * light * smooth(0.35, 1.2, file.px); any ||= file.light > 0.012;
    tone.setW(file.index, !plan ? file.light : onPlan.has(file) ? file.light * (1 - smooth(0, 0.08, flat)) : file.light * (1 - 0.9 * smooth(0, 0.6, flat)));
  }
  for (const balls of drawnFiles) balls.visible = any;
  tone.needsUpdate = true;
  // The eye: how bright it is where one is, from the board through each skin one has gone into. It opens in the dark, as far as eyes do, and takes a moment.
  let bright = Math.log(night ? 0.42 : 1); for (const system of systems) if (system.open > 0) bright = mix(bright, Math.log(Math.max(0.02, system.bright)), system.open); for (const folder of chain) bright = mix(bright, Math.log(Math.max(0.012, folder.bright)), folder.open * (1 - 0.4 * flat));
  wanted = Math.exp(-0.70 * bright) * mix(1, board().indoors, Math.max(0, ...systems.map(system => system.open))) * 0.94 ** chain.reduce((sum, folder) => sum + folder.open, 0) * (1 - 0.35 * flat) * (1 - 0.62 * change.value * Math.max(0, ...systems.map(system => system.open))); // What changed is looked for in the dark.
}
// Indoors is darker than outdoors to an eye that has got used to it: the walls of a room by day are a middle grey, and never white.
let wanted = 1; let settling = false; const adapting = (): boolean => settling;
/** Lets the eye get used to the light, and says whether it still is getting used to it. */
function adapt(dt: number): boolean { const left = Math.log(wanted / eyeOpen.value); eyeOpen.value *= Math.exp(left * (1 - Math.exp(-dt / 210))); const bright = 1 + 0.45 * Math.max(0, ...systems.map(system => system.open)) * (1 - 0.5 * flat); glare.value += (bright - glare.value) * (1 - Math.exp(-dt / 420)); (scene.background as Color).set(board().page); for (const c of ["r", "g", "b"] as const) (scene.background as Color)[c] = 1 - (1 - Math.min(0.999, (scene.background as Color)[c])) ** glare.value; return Math.abs(left) > 0.012 || Math.abs(bright - glare.value) > 0.004; }
/** A colour as the eye sees it here, for what is drawn over the scene: the light at a place on something of this colour. */
const seenAs = (colour: Color, body: Body, lift = 1): string => { const { all, side } = body.lit, part = (c: number, i: number): number => 1 - Math.exp(-eyeOpen.value * 2.1 * c * (all[i] + side[i] * 0.55) * lift); return `#${blend.setRGB(part(colour.r, 0), part(colour.g, 1), part(colour.b, 2)).getHexString()}`; };
/** A silhouette from where one stands: its middle, and how far it reaches at each bearing, on the plane one looks at. */
interface Rim { key: string; at: Point; wide: Float32Array }
function rimRound(old: Rim | null, middle: Vector3, r: number, places: ArrayLike<number>, size: number): Rim {
  const key = [eye.at.x, eye.at.y, eye.at.z, eye.span, eye.turn, eye.lift, width, height].join(); if (old?.key === key) return old;
  const wide = new Float32Array(RIM), m = camera.matrixWorldInverse, mid = scratch.copy(middle).applyMatrix4(m), behind = -mid.z < r, z0 = Math.max(1e-3, -mid.z), at: Point = [behind ? 0 : mid.x / z0 * distance, behind ? 0 : mid.y / z0 * distance, 0], point = new Vector3();
  for (let i = 0; i < places.length; i += 3) { point.set(places[i] * size + middle.x, places[i + 1] * size + middle.y, places[i + 2] * size + middle.z).applyMatrix4(m); if (point.z > -distance * 0.05) continue; const x = point.x / -point.z * distance - at[0], y = point.y / -point.z * distance - at[1], bin = Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 0.5) * RIM) % RIM, far = Math.hypot(x, y); if (far > wide[bin]) wide[bin] = far; }
  if (behind) { const most = eye.span * Math.hypot(1, width / height) * 0.9; for (let i = 0; i < RIM; i++) wide[i] = Math.max(wide[i], most); }
  for (let i = 0; i < RIM; i++) if (!wide[i]) { let a = 1, b = 1; while (a < RIM && !wide[(i + RIM - a) % RIM]) a++; while (b < RIM && !wide[(i + b) % RIM]) b++; wide[i] = -mix(Math.abs(wide[(i + RIM - a) % RIM]), Math.abs(wide[(i + b) % RIM]), a / (a + b)); } for (let i = 0; i < RIM; i++) wide[i] = Math.abs(wide[i]) || r * distance / z0;
  const soft = wide.slice(); for (let i = 0; i < RIM; i++) wide[i] = Math.max(soft[i], (soft[(i + 1) % RIM] + soft[(i + RIM - 1) % RIM]) / 2);
  return { key, at, wide };
}
const rimOf = (folder: Folder): Rim => !folder.parent ? rimOfRoom(folder.system) : folder.rim = rimRound(folder.rim, folder.at, folder.r, folder.mesh!.geometry.getAttribute("position").array, folder.scale * 1.035);
/** A room's silhouette, by points along its edges: what holds more than one system's folder begins as the room one is in. */
const roomRims = new Map<System, Rim>(), EDGES = Array.from({ length: 12 * 24 * 3 }, (_, i) => { const edge = Math.floor(i / 72), along = Math.floor(i / 3) % 24 / 23 - 0.5, axis = Math.floor(edge / 4), a = edge % 2 - 0.5, b = Math.floor(edge % 4 / 2) - 0.5, k = i % 3; return k === axis ? along : k === (axis + 1) % 3 ? a : b; });
function rimOfRoom(system: System): Rim { const { x, y, z } = system.size, rim = rimRound(roomRims.get(system) ?? null, system.at, x / 2, EDGES.map((v, i) => v * (i % 3 === 0 ? x : i % 3 === 1 ? y : z)), 1); roomRims.set(system, rim); return rim; }
/** How quiet a folder is that one is not in: as quiet as the folders beside it are open that one is in. */
function asideOf(folder: Folder): number {
  const depth = folder.depth, beside = chain[depth];
  if (!beside || beside.parent !== folder.parent) return 1;
  return mix(1, 0.30, beside.open);
}

// ---- the 2D map: the skin that holds all it shows is known before one arrives, and is the last that opens ----
// A folder is one skin and one outline, all the way: on the last stretch the skins go flat, the innermost first, and the
// balls in them become cards, each where the built 2D map has it. Going back is the same way round.
interface Box { x: number; y: number; w: number; h: number; title?: { x: number; y: number; w: number; size: number } }
/** A built 2D map in a frame of its own. There are two, so that the next can be laid out while the other is read. */
interface Map2d { element: HTMLIFrameElement; standing: boolean; asked: string; shown: string; live: boolean; since: number }
/** A line of the 2D map from the name that is used to the one that uses it, as so many points on the screen. */
interface Wire { used: File; user: File; points: { x: number; y: number }[] }
const WIRE = 20;
interface Plan { wires: Wire[]; cards: Map<string, Box>; folders: Map<string, Box>; files: File[]; common: Folder | null; holders: Map<Folder, number>; tallest: number }
const frames: Map2d[] = [...document.querySelectorAll<HTMLIFrameElement>(".plan")].map(element => ({ element, standing: false, asked: "", shown: "", live: false, since: 0 })), plans = new Map<string, Plan>();
/** The type the map writes its cards' names in, as it says itself, at one pixel. */
let titleFont = "600 1px system-ui, sans-serif";
let queue: string[] = [], subject: File | null = null, flat = 0, flatGoal = 0, turning: { from: number; to: number; begun: number; time: number } | null = null, touched = 0;
const showing = (path: string | undefined): Map2d | undefined => path ? frames.find(each => each.shown === path) : undefined, inFront = (): Map2d | undefined => flat > 0.02 ? showing(subject?.path) : undefined;
const steer = (map: Map2d, path: string): void => { map.asked = path; map.shown = ""; map.since = performance.now(); map.element.contentWindow!.postMessage({ to: path }, "*"); };
/** Has the 2D map of a file stand ready, out of sight. */
function ask(file: File): void { if (frames.some(each => each.asked === file.path)) return; const free = frames.filter(each => each.standing && each !== inFront()).sort((x, y) => x.since - y.since)[0]; if (free) steer(free, file.path); }
/** The innermost folder that holds all of these; none where they stand in several systems. */
function commonOf(list: readonly File[]): Folder | null { let folder: Folder | null = list[0]?.folder ?? null; while (folder && !list.every(file => contains(folder!, file))) folder = folder.parent; return folder; }
/** What a file's 2D map shows, as far as it is known before the map itself says so: the file and all it is tied to. */
const membersOf = (file: File): File[] => plans.get(file.path)?.files ?? [file, ...file.uses, ...file.usedBy];
type Drawn = [string, string, string, number, number, number, number];
function learn(path: string, cards: [string, ...number[]][], outlines: [string, ...number[]][], drawn: Drawn[]): void {
  const list = cards.map(([name]) => byPath.get(name)).filter((file): file is File => Boolean(file)), common = commonOf(list), holders = new Map<Folder, number>();
  for (const file of list) { let height = 0; for (let folder: Folder | null = file.folder; folder; folder = folder.parent) { holders.set(folder, Math.max(holders.get(folder) ?? 0, height++)); if (folder === common) break; } }
  const boxes = (rows: [string, ...number[]][]): Map<string, Box> => new Map(rows.map(([name, x, y, w, h, tx, ty, tw, th, size]) => [name, { x, y, w, h, ...(size ? { title: { x: tx - x, y: ty - y + th / 2, w: tw, size } } : {}) }]));
  const wires = drawn.flatMap(([user, used, d, a, b, x, y]): Wire[] => { const from = byPath.get(used), to = byPath.get(user), outline = from && to && from !== to ? pathOutline(d) : null; return from && to && outline ? [{ used: from, user: to, points: sampleOutline(outline, WIRE).map(point => ({ x: point.x * a + x, y: point.y * b + y })) }] : []; });
  plans.set(path, { wires, cards: boxes(cards), folders: boxes(outlines), files: list, common, holders, tallest: Math.max(1, ...holders.values()) });
}
/** Where one stands to have a file's 2D map before one: at the skin that holds everything on it. */
function before(file: File): Stand { const common = commonOf(membersOf(file)); return common ? { at: common.at.clone(), span: common.r * 2.12 } : around(file.folder.system); }
const planNow = (): Plan | undefined => subject ? plans.get(subject.path) : undefined;
/** How flat something is by now: a skin's turn comes the later, the more skins there are inside it. */
const turnOf = (height: number, plan: Plan): number => { const late = 0.26 * height / plan.tallest; return smooth(late, late + 0.74, flat); };
function lay(to: number, time = 1900): void { turning = { from: flat, to, begun: performance.now(), time: time * Math.max(0.35, Math.abs(to - flat)) }; flatGoal = to; wake(); }
/** The outline that stands for a folder on the 2D map: its own, or the one its only shown folder has. */
function outlineFor(folder: Folder, plan: Plan): Box | null {
  const own = plan.folders.get(folder.path); if (own) return own;
  let best: Box | null = null, length = Infinity; for (const [path, box] of plan.folders) if (path.startsWith(`${folder.path}/`) && path.length < length) { best = box; length = path.length; }
  return best;
}
let toldFloor = "";
function showPlan(): void {
  const front = flat > 0.8 ? showing(subject?.path) : undefined, plan = planNow(); if (front && plan) { const floor = groundAt(plan); if (floor !== toldFloor) { toldFloor = floor; front.element.contentWindow?.postMessage({ floor }, "*"); } } else toldFloor = "";
  for (const map of frames) {
    // A map that stands ready is there already, too faint to be seen: its first painting took half a second, just as the cards came to rest.
    map.element.style.visibility = map === front || map.shown ? "visible" : "hidden"; map.element.style.opacity = String(map === front ? smooth(0.86, 1, flat) : 0.002);
    const live = map === front && flat > 0.995 && !turning; if (live === map.live) continue;
    map.live = live; map.element.style.pointerEvents = live ? "auto" : "none"; map.element.contentWindow?.postMessage({ live }, "*"); if (live) map.element.focus(); else view.focus();
  }
}
addEventListener("message", event => {
  const map = frames.find(each => each.element.contentWindow === event.source); if (!map || !event.data) return;
  const said = event.data as { ready?: boolean; font?: string; shown?: string; cards?: [string, ...number[]][]; folders?: [string, ...number[]][]; lines?: Drawn[]; out?: number; mode?: number; leave?: boolean; where?: string };
  if (said.ready) { map.standing = true; if (map === frames[0]) { queue = [...new Set(data.trips.flatMap(trip => trip.stops).filter(stop => byPath.has(stop)))]; if (held) ask(held); else more(); } else more(); wake(false); }
  if (said.shown && said.cards) { if (said.font) titleFont = said.font; learn(said.shown, said.cards, said.folders ?? [], said.lines ?? []); if (said.shown === map.asked) map.shown = said.shown; if (!held) more(); wake(false); }
  if (said.where !== undefined) follow(map, said.where);
  if (said.out) nearer(Math.exp(Math.min(240, said.out * (said.mode === 1 ? 33 : 1)) * 0.0021), width / 2, height / 2);
  if (said.leave) { stopTrip?.(); lay(0); }
});
/** The stops of a walk are known before it begins, so their 2D maps are laid out ahead, one after another. */
function more(): void {
  if (flight || zoom || turning || drag || performance.now() - moved < 900) { clearTimeout(waiting); waiting = window.setTimeout(more, 300); return; }
  const next = queue.find(path => !plans.has(path)); if (next) { if (frames[0].asked !== next) steer(frames[0], next); return; }
  document.documentElement.dataset.ahead = String(plans.size); if (frames[1].standing) for (const button of trips.querySelectorAll("button")) button.disabled = false;
  const first = byPath.get(queue[0] ?? ""); if (first) { ask(first); rehearse(first); }
}
/** The first drawing of its kind holds everything up while the graphics card gets ready for it, so the last stretch is drawn once where nobody sees it. */
let rehearsed = false;
function rehearse(file: File): void {
  if (rehearsed) return; rehearsed = true;
  const was = { pen, subject, flat }, sheet = document.createElement("canvas"); sheet.width = over.width; sheet.height = over.height; pen = sheet.getContext("2d")!; pen.scale(devicePixelRatio, devicePixelRatio);
  subject = file; for (flat of [0.05, 0.25, 0.5, 0.75, 0.92]) drawTurning();
  pen.getImageData(0, 0, 1, 1); ({ pen, subject, flat } = was);
}
let waiting = 0, moved = 0;
const addressOf = (path: string): string => `${data.page!}?view=local&node=${encodeURIComponent(path)}`;
/** Whoever went on to another file in the 2D map comes out by that file's skins. */
function follow(map: Map2d, where: string): void {
  const code = new URLSearchParams(where.split("#")[0]).get("s")?.replace(/ /gu, "+"), read = code ? readLinkText(code) : null; if (!read?.ok || !read.payload.ask.subject) return;
  const address = parseAddress(read.payload.ask.subject), file = address.ok && "path" in address.value ? byPath.get(address.value.path) : undefined; if (!file || file === subject) return;
  subject = file; map.asked = map.shown = file.path; Object.assign(eye, before(file)); zoom = null; flight = null; held = null; hold(file); if (!plans.has(file.path)) steer(map, file.path); aim(); decide();
}
/** Where on the screen something in the scene stands now, or what is shut round it. */
function standOn(thing: Thing): { x: number; y: number; r: number } { const p = onScreen(thing.at), r = isFile(thing) || isFolder(thing) ? thing.px : 0.62 * Math.max(thing.size.x, thing.size.y) * perUnit / Math.max(1, p.deep); return p.deep > 0 ? { x: p.x, y: p.y, r } : { x: width - p.x, y: height - p.y, r }; }
/** The circle round several. */
const roundAll = (list: { x: number; y: number; r: number }[]): { x: number; y: number; r: number } => { const l = Math.min(...list.map(c => c.x - c.r)), r = Math.max(...list.map(c => c.x + c.r)), t = Math.min(...list.map(c => c.y - c.r)), b = Math.max(...list.map(c => c.y + c.r)); return { x: (l + r) / 2, y: (t + b) / 2, r: Math.max(r - l, b - t) / 2 * (list.length > 1 ? 1.12 : 1.25) }; };
/** Where a file's card comes from. One of another system comes in by the window toward that system, for a hole in a wall is a relation across it; one of a library, which no window leads to, from the side where the library stands. */
function comesFrom(file: File): { x: number; y: number; r: number } {
  const system = file.folder.system; if (!subject || system === subject.folder.system) return standOn(file);
  const window = subject.folder.system.windows.find(each => each.to.includes(system.name) && each.files.length), at = window ? onScreen(new Vector3(...window.at).add(subject.folder.system.at)) : onScreen(system.at), r = window ? Math.max(8, window.wide * perUnit / Math.max(1, at.deep) * 0.8) : 0.05 * height;
  return { x: Math.max(-2 * r, Math.min(width + 2 * r, at.deep > 0 ? at.x : width - at.x)), y: Math.max(-2 * r, Math.min(height + 2 * r, at.deep > 0 ? at.y : height - at.y)), r };
}
const between = (from: { x: number; y: number; r: number }, to: Box, t: number, corner: number): { x: number; y: number; w: number; h: number; c: number } => { const w = mix(2 * from.r, to.w, t), h = mix(2 * from.r, to.h, t); return { x: mix(from.x, to.x + to.w / 2, t) - w / 2, y: mix(from.y, to.y + to.h / 2, t) - h / 2, w, h, c: Math.min(w / 2, h / 2, mix(from.r, corner, t)) }; };
const INKS = new Map<string, Color>(), inkOf = (kind: string): Color => INKS.get(kind) ?? INKS.set(kind, new Color(KINDS[kind] ?? KINDS.unsupported)).get(kind)!, CARD = new Color("#26272d"), wireInk = new Color(), OFFER = new Color(OFFERS), USE = new Color(USES), GOLD = new Color("#ffe638"), EDGE = new Color("#474c57"), blend = new Color();
/** Where a rounded rectangle's edge is from its middle, at a bearing. */
function edgeOf(box: Box, dx: number, dy: number, corner: number): [number, number] {
  const w = box.w / 2, h = box.h / 2, k = Math.min(w / Math.max(1e-6, Math.abs(dx)), h / Math.max(1e-6, Math.abs(dy))), x = dx * k, y = dy * k, c = Math.min(corner, w, h), ex = Math.abs(x) - (w - c), ey = Math.abs(y) - (h - c);
  if (ex <= 0 || ey <= 0) return [x, y]; const l = Math.hypot(ex, ey), less = l > c ? c / l : 1; return [Math.sign(x) * (w - c + ex * less), Math.sign(y) * (h - c + ey * less)];
}
/** The ground of the 2D map: the floor of where one is, in the light there. */
const FLOOR = new Color(0.040, 0.043, 0.050);
const groundAt = (plan: Plan): string => { const { all, side } = (plan.common ?? subject!.folder.system.root!).body.lit, open = Math.min(eyeOpen.value, 9), part = (c: number, i: number): number => Math.min(0.030, 0.0055 + 1 - Math.exp(-open * 1.1 * c * (all[i] + side[i] * 0.6))); return `#${blend.setRGB(part(FLOOR.r, 0), part(FLOOR.g, 1), part(FLOOR.b, 2)).getHexString()}`; };
/** The last stretch, between the balls and the cards: outlines, lines and cards on their way. */
function drawTurning(): void {
  const plan = planNow(); if (!plan || !subject || flat <= 0.001 || flat >= 0.999) return;
  const gone = 1 - smooth(0.93, 1, flat), wall = [...plan.folders.values()].sort((a, b) => b.w * b.h - a.w * a.h)[0], floor = groundAt(plan);
  for (const [path, box] of [...plan.folders].sort((a, b) => a[0].length - b[0].length)) {
    const folder = folderBy.get(`${subject.folder.system.name}:${path}`) ?? folders.find(each => each.path === path) ?? systems.find(each => each.root?.path === path)?.root, system = systems.find(each => each !== subject!.folder.system && each.root === folder && each.open < 0.5);
    const inIt = system || folder ? [] : plan.files.filter(file => path === "" || file.path.startsWith(`${path}/`)), all = inIt.length === plan.files.length, t = turnOf(folder ? plan.holders.get(folder) ?? plan.tallest : all || !inIt.length ? plan.tallest : 0.5, plan);
    if (t < 0.004) continue;
    pen.beginPath();
    if (folder?.mesh && !system || all) { // The outline is the silhouette of the skin, or of the room, all the way.
      const rim = folder?.mesh && !system ? rimOf(folder) : rimOfRoom(subject.folder.system), k = perUnit / distance, cx = width / 2 + rim.at[0] * k, cy = height / 2 - rim.at[1] * k, corner = 12;
      for (let i = 0; i <= RIM; i++) { const a = ((i % RIM) / RIM - 0.5) * 2 * Math.PI, dx = Math.cos(a), dy = -Math.sin(a), r = rim.wide[i % RIM] * k, [ox, oy] = edgeOf(box, dx, dy, corner), x = mix(cx + dx * r, box.x + box.w / 2 + ox, t), y = mix(cy + dy * r, box.y + box.h / 2 + oy, t); if (i) pen.lineTo(x, y); else pen.moveTo(x, y); }
      if (t > 0.985) { pen.beginPath(); pen.roundRect(box.x, box.y, box.w, box.h, corner); }
    } else { const list = (system ? plan.files.filter(file => file.folder.system === system) : inIt).map(comesFrom), now = between(list.length ? roundAll(list) : { x: box.x + box.w / 2, y: box.y + box.h / 2, r: 1 }, box, t, 12); pen.roundRect(now.x, now.y, now.w, now.h, now.c); }
    pen.globalAlpha = gone * (box === wall ? smooth(0.10, 0.9, t) : 0.5 * smooth(0.2, 1, t)); pen.fillStyle = box === wall ? floor : "rgba(255,255,255,.05)"; pen.fill();
    pen.globalAlpha = gone * smooth(0.02, 0.5, t); pen.lineWidth = 1.2; pen.strokeStyle = "#66707f"; pen.stroke();
  }
  const at = new Map<File, ReturnType<typeof between>>(), t = smooth(0.10, 0.94, flat);
  for (const file of plan.files) at.set(file, between(comesFrom(file), plan.cards.get(file.path)!, t, 7));
  // Between two files there is one line, from the side of the one to the side of the other, which opens into as many as the map draws from name to name.
  type Flying = ReturnType<typeof between>; const side = (box: Flying, other: Flying): number => box.x + box.w * smooth(-box.w, box.w, other.x + other.w / 2 - box.x - box.w / 2);
  const between2 = (used: Flying, user: Flying): ((f: number) => { x: number; y: number }) => { const a = { x: side(used, user), y: used.y + used.h / 2 }, b = { x: side(user, used), y: user.y + user.h / 2 }, bend = Math.max(12, Math.abs(b.x - a.x) * 0.5) * (a.x <= b.x ? 1 : -1); return f => { const g = 1 - f, p = g * g * g, q = 3 * g * g * f, r = 3 * g * f * f, s = f * f * f; return { x: p * a.x + q * (a.x + bend) + r * (b.x - bend) + s * b.x, y: (p + q) * a.y + (r + s) * b.y }; }; };
  const open = smooth(0.42, 0.95, flat), drawn = new Set<File>(), line = (points: { x: number; y: number }[], strength: number, ends: number, mine: string): void => {
    const [a, b] = [points[0], points.at(-1)!], ink = pen.createLinearGradient(a.x, a.y, b.x, b.y); ink.addColorStop(0, `#${wireInk.set(mine).lerp(OFFER, ends).getHexString()}`); ink.addColorStop(1, `#${wireInk.set(mine).lerp(USE, ends).getHexString()}`);
    pen.globalAlpha = strength; pen.strokeStyle = ink; pen.beginPath(); points.forEach((point, i) => { if (i) pen.lineTo(point.x, point.y); else pen.moveTo(point.x, point.y); }); pen.stroke();
  };
  pen.lineWidth = 1.8; pen.lineJoin = "round"; const many = new Map<string, number>(); for (const { used, user } of plan.wires) many.set(`${used.path}\0${user.path}`, 1 + (many.get(`${used.path}\0${user.path}`) ?? 0));
  for (const { used, user, points } of plan.wires) {
    const a = at.get(used), b = at.get(user); if (!a || !b) continue; const straight = between2(a, b), mine = used === subject || user === subject; if (mine) { drawn.add(used); drawn.add(user); }
    // Drawn over one another they are no brighter than one, and as they part each has the map's own strength.
    const alone = 1 - (1 - 0.85) ** (1 / many.get(`${used.path}\0${user.path}`)!); line(points.map((point, i) => { const from = straight(i / WIRE); return { x: mix(from.x, point.x, open), y: mix(from.y, point.y, open) }; }), gone * mix(mine ? alone * smooth(0.02, 0.3, flat) : 0, 0.7, open), open, used === subject ? OFFERS : USES);
  }
  const me = at.get(subject);
  if (me) for (const file of plan.files) if (file !== subject && !drawn.has(file)) {
    const box = at.get(file)!, uses = subject.uses.includes(file); if (!uses && !subject.usedBy.includes(file)) continue;
    const straight = uses ? between2(box, me) : between2(me, box); line(Array.from({ length: WIRE + 1 }, (_, i) => straight(i / WIRE)), gone * 0.85 * smooth(0.02, 0.3, flat) * (1 - smooth(0.6, 0.95, flat)), 0, uses ? USES : OFFERS);
  }
  for (const [file, box] of at) {
    const ink = inkOf(file.kind), start = new Color(seenAs(ink, file.body, 1.5)), as = blend.copy(start).lerp(CARD, smooth(0.10, 0.86, t)); pen.globalAlpha = gone * smooth(0, 0.08, flat);
    pen.beginPath(); pen.roundRect(box.x, box.y, box.w, box.h, box.c); pen.fillStyle = `#${as.getHexString()}`; pen.fill();
    if (t < 0.9) { const light = pen.createRadialGradient(box.x + box.w * 0.36, box.y + box.h * 0.26, 0, box.x + box.w / 2, box.y + box.h / 2, Math.max(box.w, box.h) * 0.62); light.addColorStop(0, `rgba(255,255,255,${0.2 * (1 - t)})`); light.addColorStop(1, `rgba(0,0,0,${0.42 * (1 - t)})`); pen.fillStyle = light; pen.fill(); }
    const gold = changed.has(file) ? change.value : 0; pen.lineWidth = mix(2, 1 + 0.6 * gold, t); pen.strokeStyle = `#${blend.copy(start).lerp(EDGE, smooth(0.5, 1, t)).lerp(GOLD, gold).getHexString()}`; pen.stroke();
    const words = gone * smooth(0.55, 0.85, t); if (words > 0.02) { pen.globalAlpha = words; pen.fillStyle = "#f1f3f6"; const card = plan.cards.get(file.path)!, title = card.title ?? { x: 10, y: 18, w: card.w - 20, size: 13 }, scale = box.w / card.w; pen.font = titleFont.replace("1px", `${title.size * scale}px`); pen.textBaseline = "middle"; pen.fillText(file.name, box.x + title.x * scale, box.y + title.y * box.h / card.h, Math.max(10, title.w * scale)); }
  }
  pen.globalAlpha = 1;
}

// ---- names, lines, the way one came ----
interface Name { thing: Thing | string; text: string; more?: string; gold?: boolean; x: number; y: number; weight: number; kind: string }
/** What stands small beside a name: how many files, or, while a change is shown, how many of them it touched. */
const tally = (thing: Folder | System, usual: string | undefined): { more?: string; gold?: boolean } => { const count = showsChange ? changedIn.get(thing) : undefined; return count ? { more: String(count), gold: true } : { more: usual }; };
/** The names in sight, each by what it names: how far it has come out, and where it stands from that. */
const tags = new Map<Thing | string, { element: HTMLElement; seen: number; lit: number; dx: number; dy: number }>();
/** Which names there is room for. One comes and goes in a tenth of a second and gives way only to one that matters clearly more, so that none blinks while things pass one another. Says whether any is still on its way. */
function names(dt: number): boolean {
  labels.style.opacity = String(1 - smooth(0, 0.2, flat)); card.style.opacity = String(1 - smooth(0.05, 0.4, flat)); card.style.pointerEvents = flat > 0.1 ? "none" : "auto";
  const wanted: Name[] = [];
  for (const system of systems) { const p = onScreen(system.at), top = Math.min(...[-0.5, 0.5].flatMap(a => [-0.5, 0.5].map(b => onScreen(new Vector3(system.at.x + a * system.size.x, system.at.y + system.size.y / 2, system.at.z + b * system.size.z)).y))) - 20; if (system.open < 0.5 && Math.max(system.size.x, system.size.y) * perUnit / Math.max(1, p.deep) > 18) wanted.push({ thing: system, text: system.name, ...tally(system, system.kind), x: p.x, y: top, weight: 1e6 * (1 - system.open), kind: "system" }); }
  for (const folder of folders) {
    if (isCalledNow() || !folder.parent || folder.light < (pointed === folder ? 0.1 : 0.42) || folder.px < 15 || folder.open > 0.8 || folder.px > height) continue;
    if ((folder.parent.open) < 0.45) continue;
    const p = onScreen(data.days ? new Vector3(folder.now.x, folder.now.y, folder.now.z).multiplyScalar(folder.scale).add(folder.at) : folder.at); wanted.push({ thing: folder, text: folder.name, ...tally(folder, String(folder.count)), x: p.x, y: p.y, weight: folder.px * folder.light * 3 + (pointed === folder ? 1e7 : 0), kind: "folder" });
  }
  // Of the files, those of the folder one is in have their names, unless another ball stands before them.
  const inner = isCalledNow() ? undefined : [...chain].reverse().find(folder => folder.open > 0.5), beside = inner || isCalledNow() ? (inner ? filesOf.get(inner) ?? [] : together!.members.map(({ file }) => file)).filter(file => file.px > 14).map(file => ({ file, ...onScreen(file.at) })) : [];
  for (const file of files) {
    const mine = file === held || file === pointed, related = held && kin.has(file) && (file.folder.open > 0.5 || isCalled(file)), here = isCalled(file) && file.px > 8 || showsChange && !held && changed.has(file) && file.folder.open > 0.5 && file.px > 6;
    if (!mine && !related && !here && (file.folder !== inner || file.light < 0.5 || file.px < 7 || file.folder.open < 0.6)) continue;
    if (file.folder.open < 0.35 && !mine && !here) continue;
    const p = onScreen(file.at); if (p.deep < distance * 0.4) continue;
    if (!mine && beside.some(other => other.deep < p.deep - other.file.r * 0.3 && other.file !== file && Math.hypot(other.x - p.x, other.y - p.y) < other.file.px * 0.92)) continue;
    if (flat > 0.3) continue;
    wanted.push({ thing: file, text: file.name, x: p.x, y: file.px > 20 ? p.y : p.y + file.px + 13, weight: file.px * file.light * (file.folder === inner ? 2 : here ? 1 + Math.log2(1 + file.usedBy.length) : 1) + (mine ? 2e7 : related ? 1e4 : here ? 5e3 : 0), kind: mine ? "file held" : "file" });
  }
  // Whoever a line leads to has a name; where it leads off the screen, at the edge it leaves by.
  const asked = held ?? pointed; if (asked) { const from = onScreen(asked.at), low = height - 26;
    for (const { who, name, count, out } of reach.slice(0, 18)) {
      const p = onScreen(who instanceof Vector3 ? who : who.at); if (p.deep < 0) continue; let { x, y } = p; const right = width - 70, left = 70, top = 70;
      if (x < left || x > right || y < top || y > low) { const dx = x - from.x, dy = y - from.y, k = Math.min(dx > 0 ? (right - from.x) / dx : dx < 0 ? (left - from.x) / dx : 9, dy > 0 ? (low - from.y) / dy : dy < 0 ? (top - from.y) / dy : 9); x = from.x + dx * Math.max(0, Math.min(1, k)); y = from.y + dy * Math.max(0, Math.min(1, k)); }
      else if (!(who instanceof Vector3) && isFile(who) && who.px <= 20) y += who.px + 13;
      const old = wanted.findIndex(each => each.thing === who); if (old >= 0) wanted.splice(old, 1);
      wanted.push({ thing: who instanceof Vector3 ? name : who, text: name, ...(count > 1 ? { more: String(count) } : {}), x, y, weight: 3e6 + count, kind: `end ${out ? "used" : "user"}` });
    } }
  for (const name of wanted) if ((tags.get(name.thing)?.seen ?? 0) > 0.5) name.weight *= 1.7;
  wanted.sort((a, b) => b.weight - a.weight);
  const taken: [number, number, number, number][] = held ? [[0, card.offsetTop, card.offsetLeft + card.offsetWidth, height]] : [], now = new Set<Thing | string>(); // Nothing over the panel.
  for (const name of wanted) {
    if (now.size >= 46) break;
    if (name.x < -80 || name.x > width + 80 || name.y < 30 || name.y > height + 20) continue;
    const w = 7.2 * (name.text.length + (name.more ? name.more.length + 2 : 0)) + 16, h = name.kind === "system" ? 36 : 22, box: [number, number, number, number] = [name.x - w / 2, name.y - h / 2, name.x + w / 2, name.y + h / 2];
    if (now.has(name.thing) || taken.some(t => t[0] < box[2] + 3 && t[2] > box[0] - 3 && t[1] < box[3] + 2 && t[3] > box[1] - 2)) continue;
    taken.push(box); now.add(name.thing);
    let one = tags.get(name.thing); if (!one) { one = { element: labels.appendChild(document.createElement("div")), seen: 0, lit: 1, dx: 0, dy: 0 }; tags.set(name.thing, one); }
    const { element } = one, words = `${name.text} ${name.kind} ${name.more} ${name.gold}`;
    if (element.dataset.text !== words) { element.dataset.text = words; element.className = `name ${name.kind}`; element.textContent = name.text; if (name.more) { const more = document.createElement("i"); more.textContent = name.more; more.className = name.gold ? "gold" : ""; element.append(more); } }
    one.lit = name.kind === "folder" ? Math.min(1, (name.thing as Folder).light * 1.4) * (1 - smooth(0.55, 0.8, (name.thing as Folder).open)) : name.kind === "system" ? 1 - smooth(0.2, 0.5, (name.thing as System).open) : 1;
    const from = typeof name.thing === "string" ? { x: 0, y: 0 } : onScreen(name.thing.at); one.dx = name.x - from.x; one.dy = name.y - from.y;
  }
  let moving = false;
  for (const [thing, one] of tags) {
    const goal = now.has(thing) ? 1 : 0; one.seen = goal ? Math.min(1, one.seen + dt / 130) : Math.max(0, one.seen - dt / 110);
    if (one.seen === 0 && !goal) { one.element.remove(); tags.delete(thing); continue; }
    if (one.seen !== goal) moving = true;
    const from = typeof thing === "string" ? { x: 0, y: 0 } : onScreen(thing.at);
    one.element.style.transform = `translate(${Math.round(from.x + one.dx)}px, ${Math.round(from.y + one.dy)}px) translate(-50%, -50%)`;
    one.element.style.opacity = String(one.seen * one.lit);
  }
  return moving;
}
/** What stands for a file to whoever looks from here: itself, or the outermost skin round it that is still shut. */
function standsFor(file: File, from: File): Thing {
  if (isCalled(file)) return file;
  let shut: Thing = file;
  for (let folder: Folder | null = file.folder; folder; folder = folder.parent) if (folder.open < 0.45 && !contains(folder, from)) shut = folder;
  if (file.folder.system.open < 0.5) shut = file.folder.system;
  return shut;
}
const contains = (folder: Folder, file: File): boolean => { for (let each: Folder | null = file.folder; each; each = each.parent) if (each === folder) return true; return false; };
function lines(): void {
  pen.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); pen.clearRect(0, 0, width, height);
  const far = 1 - Math.max(0, ...systems.map(system => system.open));
  if (far > 0.02) {
    pen.lineWidth = 1.6; pen.setLineDash([6, 5]);
    for (const { from, to, kind } of data.roads) {
      const a = systems.find(s => s.name === from), b = systems.find(s => s.name === to); if (!a || !b) continue;
      const p = onScreen(a.at), q = onScreen(b.at), hang = kind === "call" ? -0.16 : 0.2, mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2 + hang * Math.hypot(q.x - p.x, q.y - p.y);
      // It goes from window to window; one on a side that is turned away ends where the building hides it.
      const end = (own: System, other: System, round: boolean, middle: { x: number; y: number; deep: number }): { x: number; y: number } => {
        const window = kind === "call" ? own.windows.find(each => each.to.includes(other.name) && each.round === round) : undefined;
        if (window && window.out[0] * forward.x + window.out[2] * forward.z < -0.05) return onScreen(new Vector3(...window.at).add(own.at));
        const l = Math.hypot(mx - middle.x, my - middle.y) || 1, r = Math.min(Math.hypot(q.x - p.x, q.y - p.y) * 0.45, 0.62 * Math.max(own.size.x, own.size.y * 0.8) * perUnit / Math.max(1, middle.deep)); return { x: middle.x + (mx - middle.x) / l * r, y: middle.y + (my - middle.y) / l * r };
      };
      const s = end(a, b, true, p), e = end(b, a, false, q); pen.strokeStyle = `rgba(${board().road},${0.6 * far * (kind === "call" ? 1 : 0.5)})`; pen.beginPath(); pen.moveTo(s.x, s.y); pen.quadraticCurveTo(mx, my, e.x, e.y); pen.stroke();
    }
    pen.setLineDash([]);
  }
  drawTurning();
  if (together) { // The web of all that belongs together, as quiet as it is dense.
    pen.strokeStyle = "rgb(150,170,195)"; pen.lineWidth = 1; pen.globalAlpha = 0.17 * called(); pen.beginPath();
    for (const { file } of together.members) for (const other of file.uses) if (other.cloud === together.cloud) { const a = onScreen(file.at), b = onScreen(other.at); if (a.deep > 0 && b.deep > 0) { pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); } }
    pen.stroke(); pen.globalAlpha = 1;
  }
  if (flat <= 0.12 && !isCalledNow()) { if (webbed) for (const folder of folders) if (folder !== pointed && folder.parent && folder.parent.open > 0.6 && folder.open < 0.5 && folder.px > 9 && folder.light > 0.3) ways(folder, 0.42, 5); if (isFolder(pointed) && !held && pointed.open < 0.6) ways(pointed, 1, PORES); }
  const of = held ?? (isFile(pointed) ? pointed : null); if (!of || flat > 0.12) return;
  const start = onScreen(of.at); if (start.deep < 0) return;
  for (const { who, count, out } of reach) {
    const thing = who as Thing, end = onScreen(thing.at); if (end.deep < distance * 0.12) continue;
    const length = Math.hypot(end.x - start.x, end.y - start.y), r = isFile(thing) ? thing.px * 0.96 : isFolder(thing) ? Math.min(thing.px * 0.96, (length - of.px) * 0.55) : 0; if (length < r + of.px + 2) continue;
    const ux = (end.x - start.x) / length, uy = (end.y - start.y) / length, a = { x: start.x + ux * of.px, y: start.y + uy * of.px }, b = { x: end.x - ux * r, y: end.y - uy * r };
    arrow(a, { x: (a.x + b.x) / 2 - uy * length * 0.07, y: (a.y + b.y) / 2 + ux * length * 0.07 }, b, out, Math.min(9, 1.3 + 0.75 * Math.log2(count)), (held ? 0.82 : 0.6) * (1 - flat / 0.12));
  }
}
/** Out of each hole of a folder's skin to whom it leads, or in from there: how folders are tied is seen where they stand. */
function ways(folder: Folder, strength: number, most: number): void {
  for (const { at, out, to: whom, far } of folder.pores.slice(0, most)) for (const { who: to, count } of whom) {
    const hole = onScreen(new Vector3().copy(at).multiplyScalar(far).add(folder.at)), end = onScreen(to instanceof Vector3 ? to : to.at); if (hole.deep < distance * 0.1 || end.deep < distance * 0.1) continue;
    const middle = onScreen(folder.at), length = Math.hypot(end.x - hole.x, end.y - hole.y), r = to instanceof Vector3 ? 0 : Math.min(to.px * 0.8, length * 0.6), ux = (end.x - hole.x) / (length || 1), uy = (end.y - hole.y) / (length || 1), b = { x: end.x - ux * r, y: end.y - uy * r };
    const lead = Math.max(18, length * 0.4), l = Math.hypot(hole.x - middle.x, hole.y - middle.y) || 1, a = { x: hole.x + (hole.x - middle.x) / l * lead, y: hole.y + (hole.y - middle.y) / l * lead };
    arrow(hole, a, b, out, Math.min(9, 1.2 + 0.75 * Math.log2(count)), 0.85 * strength);
  }
}
/** A line between the thing asked about, at `a`, and another at `b`. Its point is always at the one that is used. */
function arrow(a: { x: number; y: number }, bend: { x: number; y: number }, b: { x: number; y: number }, out: boolean, wide: number, strength: number): void {
  const tip = out ? b : a, l = Math.hypot(tip.x - bend.x, tip.y - bend.y) || 1, x = (tip.x - bend.x) / l, y = (tip.y - bend.y) / l, long = 7 + wide * 1.7, half = 3 + wide * 0.95, neck = { x: tip.x - x * long * 0.8, y: tip.y - y * long * 0.8 }, from = out ? a : neck, to = out ? neck : b;
  pen.strokeStyle = pen.fillStyle = out ? USES : OFFERS; pen.globalAlpha = strength; pen.lineWidth = wide; pen.lineCap = "round"; pen.beginPath(); pen.moveTo(from.x, from.y); pen.quadraticCurveTo(bend.x, bend.y, to.x, to.y); pen.stroke();
  pen.beginPath(); pen.moveTo(tip.x, tip.y); pen.lineTo(tip.x - x * long - y * half, tip.y - y * long + x * half); pen.lineTo(tip.x - x * long + y * half, tip.y - y * long - x * half); pen.closePath(); pen.fill(); pen.globalAlpha = 1;
}
/** Whom the thing asked about is tied to: a held or pointed file by what stands for each other file here, a pointed folder by its holes. */
interface Reach { who: Thing | Vector3; count: number; out: boolean; name: string }
let reach: Reach[] = [];
function reaching(): Reach[] {
  if (flat > 0.12) return [];
  const of = held ?? (isFile(pointed) ? pointed : null); if (!of) return isFolder(pointed) && pointed.open < 0.6 ? pointed.pores.flatMap(({ to, out }) => to.map(({ who, count }): Reach => ({ who, count, out, name: who instanceof Vector3 ? windowName(who, pointed as Folder) : who.name }))) : [];
  // What stands in the same closed folder stays in there with it.
  let shell: Folder | null = null; for (let folder: Folder | null = of.folder; folder; folder = folder.parent) if (folder.open < 0.45) shell = folder;
  const list: Reach[] = []; for (const [others, out] of [[of.uses, true], [of.usedBy, false]] as const) { const bundles = new Map<Thing, number>(); for (const other of others) { if (shell && !isCalled(of) && contains(shell, other)) continue; const stands = standsFor(other, of); if (stands !== of.folder.system) bundles.set(stands, (bundles.get(stands) ?? 0) + 1); } for (const [who, count] of bundles) list.push({ who, count, out, name: who.name }); }
  return list.sort((a, b) => b.count - a.count);
}
const windowName = (place: Vector3, folder: Folder): string => folder.system.windows.find(({ at }) => Math.hypot(at[0] + folder.system.at.x - place.x, at[1] + folder.system.at.y - place.y, at[2] + folder.system.at.z - place.z) < 0.01)?.to.join(", ") || "outside";
const crumbs = document.getElementById("crumbs")!; let said = "";
function way(): void {
  const inside = systems.find(system => system.open > 0.5), parts: { text: string; go: () => void }[] = [{ text: data.title, go: () => fly(home()) }];
  if (inside) { parts.push({ text: inside.name, go: () => fly(around(inside)) }); const own: Folder[] = []; if (subject && flat > 0.5) for (let folder: Folder | null = subject.folder; folder; folder = folder.parent) own.unshift(folder); for (const folder of own.length ? own : chain) if (folder.parent && (own.length || folder.open > 0.5)) parts.push({ text: folder.name, go: () => fly(around(folder)) }); if (subject && flat > 0.5) parts.push({ text: subject.name, go: () => undefined }); }
  const text = parts.map(part => part.text).join("\0"); if (text === said) return; said = text;
  crumbs.replaceChildren(...parts.map(part => { const button = document.createElement("button"); button.textContent = part.text; button.onclick = part.go; return button; }));
}

// ---- the hand ----
interface Stand { at: Vector3; span: number; turn?: number; lift?: number }
const around = (thing: Thing): Stand => isFile(thing) ? { at: thing.at.clone(), span: thing.r * 7.5 } : isFolder(thing) ? { at: thing.at.clone(), span: thing.r * 2.35 } : thing.root ? { at: thing.at.clone(), span: thing.root.r * 2.35 } : { at: thing.at.clone(), span: Math.max(thing.size.x, thing.size.y) * 2.6 };
function home(): Stand {
  const turn = Math.PI / 4, lift = 0.56, right = new Vector3(Math.cos(turn), 0, -Math.sin(turn)), rise = new Vector3(-Math.sin(lift) * Math.sin(turn), Math.cos(lift), -Math.sin(lift) * Math.cos(turn)), seen = [[Infinity, -Infinity], [Infinity, -Infinity]];
  const all = [...data.regions.map(({ rect }) => rect), ...systems.map(({ at, size }) => ({ x: at.x - size.x * 0.7, y: at.z - size.z * 0.7, w: size.x * 1.4, d: size.z * 1.4 }))];
  for (const rect of all) for (const x of [rect.x, rect.x + rect.w]) for (const z of [rect.y, rect.y + rect.d]) for (const y of [0, 100]) { const corner = new Vector3(x, y, z); [right, rise].forEach((axis, i) => { const v = corner.dot(axis); seen[i][0] = Math.min(seen[i][0], v); seen[i][1] = Math.max(seen[i][1], v); }); }
  const [[left, end], [low, high]] = seen, at = right.clone().multiplyScalar((left + end) / 2).addScaledVector(rise, (low + high) / 2);
  return { at, span: Math.max((high - low) * 1.22, (end - left) * 1.12 * height / width), turn, lift };
}
let zoom: { over: Vector3; into: Vector3 | null; goal: number } | null = null, flight: ((now: number) => boolean) | null = null, landed: (() => void) | null = null, stopTrip: (() => void) | null = null;
const most = (): number => home().span * 1.5;
/** One smooth way from here to there that steps back as far as the two are apart and comes in again (van Wijk and Nuij's). */
function fly(to: Stand, done?: () => void): void {
  if (flat > 0) { lay(0, 1300); turned = () => fly(to, done); return; } // Out of a 2D map first, the way one came.
  zoom = null; landed = null;
  const from = { at: eye.at.clone(), span: eye.span, turn: eye.turn, lift: eye.lift }, far = to.at.distanceTo(from.at), rho = 1.25, w0 = from.span, w1 = to.span;
  let length: number, stand: (s: number) => [number, number];
  if (far < 1e-3 * w0) { const k = w1 < w0 ? -1 : 1; length = Math.abs(Math.log(w1 / w0)) / rho; stand = s => [0, w0 * Math.exp(k * rho * s)]; }
  else {
    const b = (end: 0 | 1): number => { const w = end ? w1 : w0; return (w1 * w1 - w0 * w0 + (end ? -1 : 1) * rho ** 4 * far * far) / (2 * w * rho * rho * far); }, r = (v: number): number => Math.log(-v + Math.sqrt(v * v + 1)), r0 = r(b(0)), r1 = r(b(1));
    length = (r1 - r0) / rho; stand = s => { const c = Math.cosh(r0); return [w0 / (rho * rho) * (c * Math.tanh(rho * s + r0) - Math.sinh(r0)) / far, w0 * c / Math.cosh(rho * s + r0)]; };
  }
  const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.max(420, Math.min(7500, 980 * length)), begun = performance.now(), turn = to.turn ?? from.turn, lift = to.lift ?? from.lift;
  landed = done ?? null;
  flight = now => { const t = Math.min(1, (now - begun) / time), e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, [along, span] = stand(e * length); eye.at.lerpVectors(from.at, to.at, t === 1 ? 1 : along); eye.span = t === 1 ? w1 : span; eye.turn = mix(from.turn, turn, e); eye.lift = mix(from.lift, lift, e); return t < 1; };
  wake();
}
const isCalledNow = (): boolean => together !== null && together.t > 0.5;
/** The thing under the pointer: a file that nothing shut is round, else the outermost folder that is shut, else a building. */
function under(x: number, y: number): Thing | null {
  const ray = scratch.clone().copy(forward).multiplyScalar(perUnit).addScaledVector(side, x - width / 2).addScaledVector(up, height / 2 - y).normalize(), o = camera.position;
  let best: Thing | null = null, first = Infinity;
  const hit = (at: Vector3, r: number): number => { const to = at.clone().sub(o), along = to.dot(ray), off = to.lengthSq() - along * along; return off > r * r ? Infinity : along - Math.sqrt(r * r - off); };
  if (!isCalledNow()) for (const folder of folders) if (folder.px > 6 && folder.open < 0.5 && folder.light > 0.12 && (folder.parent ? folder.parent.open >= 0.5 : folder.system.open > 0.5)) { const d = hit(folder.at, folder.r * 0.94); if (d < first && deep(folder.at) > distance * 0.35) { first = d; best = folder; } }
  for (const file of files) if ((isCalledNow() ? isCalled(file) : file.folder.open >= 0.5) && file.px > 2 && file.light > 0.05) { const d = hit(file.at, Math.max(file.r, 5 * deep(file.at) / perUnit)); if (d < first && deep(file.at) > distance * 0.35) { first = d; best = file; } }
  if (best) return best;
  for (const system of systems) if (system.open < 0.5) { const p = onScreen(system.at), r = system.px * 1.15; if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r * 1.05 && p.deep < first) { first = p.deep; best = system; } }
  return best;
}
const view = document.getElementById("view")!; let mouse = { x: 0, y: 0 };
/** What the wheel goes into. As long as it goes on turning and the pointer rests, it keeps to the place first pointed at. */
let going: { aim: Vector3; x: number; y: number; last: number } | null = null;
const pointAt = (x: number, y: number, far: number): Vector3 => camera.position.clone().add(forward.clone().multiplyScalar(perUnit).addScaledVector(side, x - width / 2).addScaledVector(up, height / 2 - y).multiplyScalar(far / perUnit));
/** Turning inward always leads into something: what is pointed at, or where nothing is, what lies nearest in the folder one is in. */
function aimed(x: number, y: number): { thing: Thing | null; over: Vector3 } {
  const now = performance.now(), inside = [...chain].reverse().find(folder => folder.open > 0.5), near = (point: Vector3): Thing | null => {
    let best: Thing | null = null, least = Infinity; const list: Thing[] = isCalledNow() ? together!.members.map(({ file }) => file) : inside ? [...childrenOf.get(inside) ?? [], ...filesOf.get(inside) ?? []] : systems.filter(system => system.root);
    for (const each of list) { const far = each.at.distanceTo(point) - (isFile(each) || isFolder(each) ? each.r : each.size.x / 2); if (far < least) { least = far; best = each; } } return best;
  };
  if (!going || Math.hypot(x - going.x, y - going.y) > 6 || now - going.last > 700) {
    const thing = under(x, y), middle = inside && onScreen(inside.at);
    going = { x, y, last: now, aim: thing ? pointAt(x, y, deep(thing.at)) : inside && middle && Math.hypot(middle.x - x, middle.y - y) > inside.px ? inside.at.clone() : pointAt(x, y, inside ? deep(inside.at) : distance) };
  }
  going.last = now;
  const p = onScreen(going.aim), thing = under(p.x, p.y) ?? near(going.aim); if (thing) going.aim.lerp(thing.at, 0.4);
  return { thing, over: going.aim.clone() };
}
function nearer(by: number, x: number, y: number): void {
  flight = null; landed = null; stopTrip?.();
  const { thing, over } = by < 1 ? aimed(x, y) : { thing: null, over: eye.at.clone() };
  // With a file held, the skin that holds all of its 2D map is the last to go through: the next turns lay that flat.
  // With none held, one goes on inward up to a ball, and its 2D map is where that leads.
  if (data.page && !together) {
    if (by < 1 && !held && flat === 0 && isFile(thing) && thing.px > 0.16 * height) hold(thing);
    const common = held ? commonOf(membersOf(held)) : null, arrived = held && (held.px > 0.16 * height || (common ? common.px > 0.4 * height : held.folder.system.open > 0.9));
    if (by > 1 ? flatGoal > 0 : flatGoal > 0 || (arrived && subject && plans.has(subject.path) && showing(subject.path))) { zoom = null; turning = null; flatGoal = Math.max(0, Math.min(1, flatGoal - Math.log(by) * 1.15)); touched = performance.now(); wake(); return; }
  }
  const least = Math.min(...files.map(file => file.r)) * 1.5, goal = Math.max(by < 1 ? least : 0, Math.min(most(), (zoom?.goal ?? eye.span) * by));
  if (by > 1) { // Stepping back leads out through the middle of what one is in, so that its skin closes round it before one's eyes.
    const middle = [...chain].reverse().find(folder => folder.r * 1.5 > goal * 0.5)?.at ?? systems.find(system => system.open > 0.02)?.at ?? home().at;
    zoom = { over: middle.clone(), into: null, goal }; out = true;
  } else { zoom = { over, into: over, goal }; out = false; }
  wake();
}
let out = false;
view.addEventListener("wheel", event => { event.preventDefault(); const pixels = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? height : 1); nearer(Math.exp(Math.max(-240, Math.min(240, pixels)) * (event.ctrlKey ? 0.01 : 0.0021)), event.offsetX, event.offsetY); }, { passive: false });
let drag: { x: number; y: number; button: number; moved: boolean } | null = null;
view.addEventListener("contextmenu", event => event.preventDefault());
view.addEventListener("pointerdown", event => { drag = { x: event.clientX, y: event.clientY, button: event.shiftKey || event.ctrlKey ? 2 : event.button, moved: false }; view.setPointerCapture(event.pointerId); stopTrip?.(); });
view.addEventListener("pointermove", event => {
  const box = view.getBoundingClientRect(); mouse = { x: event.clientX - box.left, y: event.clientY - box.top };
  if (drag) { const dx = event.clientX - drag.x, dy = event.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 5) return; drag.moved = true; drag.x = event.clientX; drag.y = event.clientY; flight = null; zoom = null;
    if (drag.button === 2) { eye.turn -= dx * 0.006; eye.lift = Math.max(0.08, Math.min(1.5, eye.lift + dy * 0.005)); } else { const k = eye.span / height; eye.at.addScaledVector(side, -dx * k).addScaledVector(up, dy * k); } wake(); return; }
  const now = under(mouse.x, mouse.y); if (now !== pointed) { pointed = now; view.style.cursor = now ? "pointer" : "grab"; wake(); }
});
view.addEventListener("pointerup", () => { const was = drag; drag = null; if (was && !was.moved && was.button === 0) press(under(mouse.x, mouse.y)); });
view.addEventListener("pointerleave", () => { if (pointed && !drag) { pointed = null; wake(); } });
function hold(file: File | null): void { if (together && file?.cloud !== together.cloud) release(!file); held = file; if (file) { subject = file; setTimeout(() => { if (held === file) ask(file); }, 50); } kin = new Set(file ? [...file.uses, ...file.usedBy] : []); panel(); wake(); }
/** A press on what is shut opens it where it is, by going there. A press on a file holds it, and moves nothing; the same press lets go. */
function press(thing: Thing | null): void {
  if (!thing) { if (held) hold(null); return; }
  if (isFile(thing)) { hold(held === thing ? null : thing); return; }
  fly(around(thing));
}
/** To a file by the skin that holds all its 2D map shows; the map itself is laid out on the way there. */
function goTo(file: File, done?: () => void): void {
  release(false);
  const go = (): void => { flatGoal = flat = 0; turning = null; hold(file); fly(data.page ? before(file) : around(file), () => { if (!data.page) { done?.(); return; } const open = (): void => { if (held !== file || flight) return; if (showing(file.path) && plans.has(file.path)) { lay(1); if (done) setTimeout(done, 1950); } else setTimeout(open, 30); }; open(); }); };
  if (flat > 0) { lay(0, 1300); turned = go; } else go();
}
let turned: (() => void) | null = null;
addEventListener("keydown", event => {
  if (event.target instanceof HTMLInputElement) return;
  if (flat > 0 && event.key === "Escape") { stopTrip?.(); lay(0); }
  else if (event.key === "Escape" && together) release();
  else if (event.key === "Escape" || event.key === "Backspace") { const open = [...chain].reverse().find(folder => folder.open > 0.5); stopTrip?.(); fly(open?.parent ? around(open.parent) : open ? home() : home()); }
  else if (event.key === "+" || event.key === "=") nearer(1 / 1.35, mouse.x || width / 2, mouse.y || height / 2); else if (event.key === "-") nearer(1.35, width / 2, height / 2);
});

// ---- the small panel, the trips, the lens ----
const card = document.getElementById("panel")!;
function panel(): void {
  card.hidden = !held; if (!held) return; const file = held;
  const pill = (other: File, colour: string): HTMLElement => { const button = document.createElement("button"); button.className = "pill"; button.style.setProperty("--dot", colour); button.textContent = other.name; button.title = other.path; button.onclick = () => { stopTrip?.(); goTo(other); }; return button; };
  const column = (word: string, list: File[], colour: string): HTMLElement => { const box = document.createElement("div"); const head = document.createElement("b"); head.textContent = `${word} ${list.length}`; head.style.color = colour; box.append(head, ...list.slice(0, 40).map(other => pill(other, colour))); return box; };
  const title = document.createElement("h2"), path = document.createElement("p"), words = document.createElement("p"), two = document.createElement("div"); title.textContent = file.name; path.textContent = file.path; path.className = "path"; words.textContent = file.words; two.className = "two"; two.append(column("uses", file.uses, USES), column("used by", file.usedBy, OFFERS));
  const shut = document.createElement("button"); shut.textContent = "\u00d7"; shut.className = "to2d shut"; shut.setAttribute("aria-label", "Let go"); shut.onclick = () => hold(null);
  const link = document.createElement("button"); link.textContent = "2D"; link.className = "to2d"; link.onclick = () => { stopTrip?.(); goTo(file); };
  const call = document.createElement("button"); call.textContent = "Together"; call.className = "to2d call"; call.title = "What belongs with it by use alone, called out of its folders for a while"; call.classList.toggle("on", together?.goal === 1); call.onclick = () => { stopTrip?.(); if (together) release(); else gather(file); panel(); };
  card.replaceChildren(shut, ...(data.page ? [link] : []), ...(data.gathers[file.cloud]?.at.length ? [call] : []), title, path, ...(file.words ? [words] : []), two);
}
const trips = document.getElementById("trips")!;
for (const trip of data.trips) { const button = document.createElement("button"); button.textContent = trip.name; button.disabled = Boolean(data.page); button.onclick = () => ride(trip.stops, button); trips.append(button); }
function ride(stops: string[], button: HTMLElement): void {
  stopTrip?.(); let at = 0, timer = 0, off = false; button.classList.add("on");
  stopTrip = () => { off = true; clearTimeout(timer); landed = null; turned = null; stopTrip = null; button.classList.remove("on"); };
  const next = (): void => { if (off) return; const stop = stops[at++]; if (stop === undefined) { stopTrip?.(); return; } const file = byPath.get(stop); if (file) goTo(file, () => { timer = window.setTimeout(next, 2400); const after = byPath.get(stops[at] ?? ""); if (after) window.setTimeout(() => ask(after), 300); }); else { const leave = (): void => { hold(null); fly(home(), () => { timer = window.setTimeout(next, 500); }); }; if (flat > 0) { lay(0, 1300); turned = leave; } else leave(); } };
  next();
}
{ const button = document.getElementById("changed") as HTMLButtonElement; button.hidden = !changed.size; button.title = `What ${data.changed?.name ?? ""} changed: ${changed.size} files`; button.onclick = () => { showsChange = !showsChange; button.classList.toggle("on", showsChange); document.body.classList.toggle("changing", showsChange); for (const map of frames) map.element.contentWindow?.postMessage({ changed: showsChange ? data.changed!.files : [] }, "*"); wake(); }; }
const nightButton = document.getElementById("night")!; nightButton.onclick = () => { night = !night; nightButton.classList.toggle("on", night); document.body.classList.toggle("night", night); build(); light(); wake(); };
const webButton = document.getElementById("web")!; webButton.onclick = () => { webbed = !webbed; webButton.classList.toggle("on", webbed); wake(); };
const lensButton = document.getElementById("lens")!; lensButton.onclick = () => { flatLens = !flatLens; lensButton.classList.toggle("on", flatLens); wake(); };
document.getElementById("home")!.onclick = () => { stopTrip?.(); fly(home()); };

// ---- a picture only where something changed ----
let frame = 0, last = 0; const pace: number[] = [];
function wake(byHand = true): void { dirty = true; if (byHand) moved = performance.now(); if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } }
/**
 * How fine the picture is while it moves, as a share of what the screen can show. A machine that cannot keep up gives up
 * fineness and never pace, and once nothing moves any more it draws the picture whole.
 */
let fine = 1, drawnAt = 1, usual = 16, resting = 0, ran = false, late = 0, well = 0;
const FINEST = Math.min(2, devicePixelRatio), COARSEST = 0.3;
function drawAt(share: number): void { if (share === drawnAt) return; drawnAt = share; renderer.setPixelRatio(FINEST * share); renderer.setSize(width, height, false); }
function keepPace(ms: number): void {
  usual = mix(usual, ms, 0.35); late = ms > 38 ? late + 1 : 0; well = ms < 20 ? well + 1 : 0;
  // One late picture says nothing, three on end do. Twice as coarse is a quarter of the work, so a step or two are enough.
  if (late >= 3 && fine > COARSEST) { fine = Math.max(COARSEST, fine * Math.max(0.5, Math.sqrt(26 / usual))); late = 0; usual = 22; }
  else if (well >= 60 && fine < 1) { fine = Math.min(1, fine * 1.3); well = 0; }
}
/** Once at rest: as fine as a picture may be that holds nobody up for longer than a blink. */
function rest(): void { if (frame) return; const whole = Math.min(1, drawnAt * Math.sqrt(280 / Math.max(17, usual))); if (whole > drawnAt * 1.05) { drawAt(whole); renderer.render(scene, camera); } }
function step(now: number): void {
  frame = 0; const dt = Math.max(0, Math.min(120, now - last)); if (ran && (!unbaked.length || unbaked[0].rough)) keepPace(Math.min(1000, now - last)); ran = dirty; pace.push(now - last); if (pace.length > 240) pace.shift(); last = now;
  if (flight) { if (!flight(now)) { flight = null; const done = landed; landed = null; done?.(); } dirty = true; }
  if (zoom) {
    const span = Math.exp(mix(Math.log(eye.span), Math.log(zoom.goal), 1 - Math.exp(-dt / 85)));
    if (out) eye.at.lerp(zoom.over, 1 - (eye.span / span) ** 1.15); else { const nearer = span / eye.span; eye.at.sub(zoom.over).multiplyScalar(nearer).add(zoom.over); if (zoom.into) eye.at.lerp(zoom.into, (1 - nearer) * 0.55); } // What one goes into comes before one.
    eye.span = span; if (Math.abs(Math.log(span / zoom.goal)) < 0.002) zoom = null; dirty = true;
  }
  if (turning) { const t = Math.min(1, (now - turning.begun) / turning.time); flat = mix(turning.from, turning.to, t * t * (3 - 2 * t)); dirty = true; if (t === 1) { flat = turning.to; turning = null; const then = turned; turned = null; if (flat === 0) then?.(); } }
  else if (flat !== flatGoal) { flat = mix(flat, flatGoal, 1 - Math.exp(-dt / 90)); if (Math.abs(flat - flatGoal) < 0.002) flat = flatGoal; dirty = true; }
  else if (flat > 0 && flat < 1) { if (now - touched > 650) lay(flat > 0.5 ? 1 : 0); dirty = true; } // Nobody is left half way.
  if (calling(Math.min(dt, 34))) dirty = true;
  if (arriving(Math.min(dt, 60))) dirty = true;
  settling = adapt(Math.min(dt, 34)); if (heeding(Math.min(dt, 34))) settling = true; if (settling) dirty = true;
  // What the pointer rests on changes while the picture moves under it.
  if (dirty && !drag && flat === 0 && mouse.x) { const now = flight ? null : under(mouse.x, mouse.y); if (now !== pointed) { pointed = now; view.style.cursor = now ? "pointer" : "grab"; } }
  if (dirty) { dirty = false; drawAt(fine); aim(); decide(); reach = reaching(); renderer.render(scene, camera); if (names(Math.min(dt, 34))) dirty = true; lines(); way(); }
  // Skins are worked out ahead, the ones that look largest first, a few thousandths of a second at a time.
  if (unbaked.length) { const until = performance.now() + (flight || zoom || drag ? 3 : 9); unbaked.sort((a, b) => Number(Boolean(a.rough) && !a.stale) - Number(Boolean(b.rough) && !b.stale) || b.px - a.px || a.depth - b.depth); while (unbaked.length && performance.now() < until) { const folder = unbaked[0]; const t = performance.now(); bake(folder); if (folder.smooth || !folder.count) unbaked.shift(); else unbaked.push(unbaked.shift()!); baking += performance.now() - t; if (folder.px > 8) dirty = true; } if (!unbaked.length) { document.documentElement.dataset.ready = String(Math.round(baking)); } }
  if (dirty || adapting() || coming || (together && together.t !== together.goal) || flight || zoom || turning || flat !== flatGoal || (flat > 0 && flat < 1) || unbaked.length) frame = requestAnimationFrame(step);
  else if (drawnAt < 1) { clearTimeout(resting); resting = window.setTimeout(rest, 140); }
}
// ---- a history: every file it ever had has its one place, so that from day to day files come and go and nothing moves ----
let today = -1, coming = false;
function goToDay(day: number): void {
  if (!data.days || !data.paths || day === today) return;
  const there = new Set<number>(), uses = new Map<number, number[]>(); for (const { came, left, uses: now } of data.days.slice(0, day + 1)) { for (const i of came) there.add(i); for (const i of left) there.delete(i); for (const [i, ...to] of now) uses.set(i, to); }
  const fileAt = (i: number): File | undefined => byPath.get(data.paths![i]), before = new Set(files.filter(file => file.there)), inside = new Map(folders.map(folder => [folder, folder.count]));
  for (const file of files) { file.there = false; file.uses = []; file.usedBy = []; } for (const i of there) { const file = fileAt(i); if (file) file.there = true; }
  for (const i of there) { const from = fileAt(i); for (const j of uses.get(i) ?? []) { const to = fileAt(j); if (from && to?.there && to !== from) { from.uses.push(to); to.usedBy.push(from); } } }
  for (const folder of folders) folder.count = 0; for (const file of files) if (file.there) for (let folder: Folder | null = file.folder; folder; folder = folder.parent) folder.count++;
  // As large as what is in it on this day, from the innermost out.
  const was = new Map(folders.map(folder => [folder, folder.now]));
  for (const folder of [...folders].reverse()) {
    const balls = folder.slim.u.flatMap(([x, y, z, r, what]): number[][] => { if (typeof what === "number") return byPath.get(data.files[what][0])!.there ? [[x, y, z, r]] : []; const inner = folderBy.get(`${folder.system.name}:${what.p}`)!; return inner.count ? [[x + inner.now.x, y + inner.now.y, z + inner.now.z, inner.now.r]] : []; }); if (!balls.length) { folder.now = { x: 0, y: 0, z: 0, r: 0 }; continue; }
    // The smallest ball round them, nearly: from the middle of them step by step toward whichever sticks out the most.
    const c = [0, 1, 2].map(k => balls.reduce((sum, ball) => sum + ball[k], 0) / balls.length); let far = 0; for (let step = 0; step < 60; step++) { let most = balls[0]; far = 0; for (const ball of balls) { const d = Math.hypot(ball[0] - c[0], ball[1] - c[1], ball[2] - c[2]) + ball[3]; if (d > far) { far = d; most = ball; } } for (const k of [0, 1, 2]) c[k] += (most[k] - c[k]) * 0.5 / (step + 2); }
    far = Math.max(...balls.map(ball => Math.hypot(ball[0] - c[0], ball[1] - c[1], ball[2] - c[2]) + ball[3])); folder.now = { x: c[0], y: c[1], z: c[2], r: Math.min(folder.slim.r * 1.02, far + 0.6 + 0.022 * far) };
  }
  // The shape of a folder is made anew where something came into it or left it.
  const anew = new Set<Folder>(); for (const file of files) if (file.there !== before.has(file)) anew.add(file.folder); for (const folder of folders) { const a = was.get(folder)!, b = folder.now; if (folder.parent && (Boolean(folder.count) !== Boolean(inside.get(folder)) || Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) + Math.abs(a.r - b.r) > 0.03 * b.r)) anew.add(folder.parent); } for (const folder of anew) { folder.stale = true; if (!unbaked.includes(folder)) unbaked.push(folder); }
  changed.clear(); if (day > 0) for (const i of [...data.days[day].came, ...data.days[day].changed]) { const file = fileAt(i); if (file) changed.add(file); } countChanged();
  files.forEach((file, i) => wayOf.setW(i, changed.has(file) ? 1 : 0)); wayOf.needsUpdate = true; showsChange = day > 0; document.body.classList.toggle("changing", showsChange);
  if (today === -1) for (const file of files) { file.here = file.there ? 1 : 0; where.setW(file.index, file.r * file.here); }
  today = day; coming = true; where.needsUpdate = true; pores(); for (const folder of folders) if (folder.mesh) { takeLight(folder); if (!folder.stale) cutHoles(folder, folder.mesh.geometry.getAttribute("position").array); } for (const system of systems) shineIn(system);
  if (held && !held.there) hold(null); else if (held) hold(held); wake();
}
/** Files come out of nothing at their place, and go back into it. */
function arriving(dt: number): boolean {
  if (!coming) return false; coming = false;
  for (const file of files) { const goal = file.there ? 1 : 0; if (file.here === goal) continue; file.here = Math.max(0, Math.min(1, file.here + (goal - file.here > 0 ? dt : -dt) / 520)); where.setW(file.index, file.r * near01(file.here)); coming = true; }
  where.needsUpdate = true; return true;
}
if (data.days) {
  const bar = document.getElementById("days")!, slide = bar.querySelector("input")!, name = bar.querySelector("output")!, play = bar.querySelector("button")!; let timer = 0; bar.hidden = false; slide.max = String(data.days.length - 1);
  const show = (day: number): void => { goToDay(day); slide.value = String(day); const { name: words, came, left, changed: touched } = data.days![day]; name.textContent = words; name.title = `${came.length} came, ${left.length} left, ${touched.length} changed`; };
  const stop = (): void => { clearInterval(timer); timer = 0; play.classList.remove("on"); play.setAttribute("aria-label", "Play"); play.textContent = "\u25b6"; };
  slide.oninput = () => { stop(); show(Number(slide.value)); };
  play.onclick = () => { if (timer) { stop(); return; } if (today === data.days!.length - 1) show(0); play.classList.add("on"); play.setAttribute("aria-label", "Stop"); play.textContent = "\u25a0"; timer = window.setInterval(() => { if (today >= data.days!.length - 1) stop(); else show(today + 1); }, data.days!.length > 20 ? 1400 : 2100); };
  setTimeout(() => show(0));
}
const unbaked = [...folders]; let baking = 0;
function resize(): void { plans.clear(); for (const map of frames) map.asked = map.shown = ""; if (frames[0].standing) more(); width = view.clientWidth; height = view.clientHeight; renderer.setSize(width, height, false); over.width = width * devicePixelRatio; over.height = height * devicePixelRatio; wake(); }
addEventListener("resize", resize);
build(); pores(); light(); resize(); Object.assign(eye, home()); aim(); decide(); eyeOpen.value = wanted;
// The graphics card makes ready for everything it will be asked to draw before anyone goes anywhere: one picture with all of it on.
{ if (folders[0]) bake(folders[0]); const all: Mesh[] = []; scene.traverse(each => { if (each instanceof Mesh) all.push(each); }); const was = all.map(each => each.visible); for (const each of all) { each.visible = true; each.frustumCulled = false; } renderer.render(scene, camera); all.forEach((each, i) => { each.visible = was[i]; }); }
wake();
if (data.page) frames.forEach((map, i) => { map.element.src = addressOf(data.trips[0]?.stops[i] ?? files[0].path); });
Object.assign(window, { trial: { eye, files, folders, systems, pace, fly, around, home, goTo, plans, before, commonOf, state: () => ({ flat, flatGoal, held: held?.path, frames: frames.map(({ standing, asked, shown, live }) => ({ standing, asked, shown, live })) }), byPath, folderBy, renderer, hold, scene, camera, wake } });

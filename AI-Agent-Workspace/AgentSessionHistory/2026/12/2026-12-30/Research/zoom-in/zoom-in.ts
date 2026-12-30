/**
 * @file zoom-in.ts
 * @description A trial of really zooming in (2026-12-30): the World Map, every system's folders and every file stand in one
 * scene under one camera. Nothing is laid out while one looks. A skin is closed while it looks small and opens as it comes
 * to fill the window, and closes again on the way out, so how near one is decides everything that is shown.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, DataUtils, DoubleSide, EdgesGeometry, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LineBasicMaterial, LineSegments, Matrix3, Mesh, PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, type ShaderMaterial, Vector3, Vector4, WebGLRenderer } from "three";
import { bakeBodySdf, type BodySdfNode, type BodySdfOptions } from "../../../../../../../packages/explorer/src/client/views/forceGraphMembraneSdf";
import { parseAddress } from "../../../../../../../packages/engine/src/live-docs/address";
import { pathOutline, sampleOutline } from "../../../../../../../packages/explorer/src/client/views/perspectiveGeometry";
import { readLinkText } from "../../../../../../../packages/explorer/src/client/persistence/link-format";
import { FILLS, PALE, shineOf, beside, DAY, glowOf, handDown, lightness, NIGHT, openRoom, own, reaches, shine, WIDEST, type Body, type Neighbour, type Point, type Rgb, type Room, type Window } from "./light";
import { skinAt } from "./grow";
import { FORMS, keyOf, runners, shapeUnder, sharedBy, type Beneath, type Curve, type Form } from "./roots";
import { Bubbles, specks } from "./water";
import type { Moment, Note, Ring, Score, Voice } from "../sound/cadence";
import type { Touched, Tuned } from "../sound/tune";
import { Desk } from "../sound/desk";
import { ask as askFor, write as writeOut, type Answer, type Heard, type Question } from "../sound/piece";
import { Instrument, render, type Player } from "../sound/instrument";
import type { SkinAsked, SkinMade } from "./skins";
import { balls as ballMaterialOf, bonds as bondsOf, change, clouds as cloudsOf, eyeOpen, glare, type Holes, least, near, outside, pluck, PORES, RIM, shaft, skin, pool as poolOf, roots as rootsOf, sunColour, swell, through, walls, web as webOf } from "./shaders";

type SlimUnit = [number, number, number, number, SlimFolder | number];
interface SlimFolder { p: string; n: string; h: number; r: number; c: number; u: SlimUnit[] }
interface Data {
  title: string; page?: string;
  regions: { name: string; tint: string; depth: number; rect: { x: number; y: number; w: number; d: number } }[];
  systems: { name: string; kind?: string; about?: string; sealed: boolean; form: string; box: number[]; nest: SlimFolder | null; windows: Window[]; /** What it stands on: see beneath.mts. */ stands?: Beneath[] }[];
  roads: { from: string; to: string; kind: string; over?: string; /** What it reaches there, how that is known, and which file of the one with which of the other. */ door?: { name: string; kind: string }; basis?: string; lines?: [number, number][] }[];
  files: [string, string, number, string[], number[], string, number, number, [number, number, number]][];
  /** How much two files use one another, by their places in `files`: in how many names, both ways together. */
  ties?: [number, number, number][];
  trips: { name: string; stops: { file: string; words?: string }[] }[];
  /** Changes one after another, to be heard; by their files' places in `files`. */
  moments?: Moment[];
  /** What changed before the first of them, since a file has the note it found when it came. */
  past?: Touched[];
  /** From when to when the piece went at which somebody tuned, where that was another one. */
  tuned?: Tuned;
  /** The pitches that were found for them already, so that nobody waits for it: a file's place, and its pitch in octaves. */
  pitches?: [number, number][];
  /** What a change touched, and what it is called. */
  changed?: { name: string; files: string[] };
  /** The days of a history: on each what came, what left, what changed, and what each of those uses from then on, by their places in `paths`. */
  paths?: string[]; days?: { name: string; came: number[]; left: number[]; changed: number[]; uses: number[][]; /** Where each file that is there stands, in the order of its place in `paths`: tenths, three to a file; and where it stands with no folders. */ at: string; free?: string; /** How large the building is, as a share of the largest it ever is. */ room?: number }[];
}
interface Folder { path: string; name: string; at: Vector3; r: number; count: number; depth: number; parent: Folder | null; system: System; slim: SlimFolder; scale: number; open: number; /** How far one has gone into it, and not only come up to it: only then does the rest of the room grow quiet. */ sunk: number; light: number; px: number; mesh: Mesh<BufferGeometry, ShaderMaterial> | null; /** Its shape as one sees it from afar, and from near. */ rough: BufferGeometry | null; smooth: BufferGeometry | null; /** How often it has been given a new shape to have: one that is worked out for an earlier one is let go. */ made: number; /** All that is in it at any depth, and how far its skin stands off from them. */ within: File[]; off: number; /** How far the place one looks at is from the nearest file in it. */ gap: number; body: Body; bright: number; pores: Pore[]; heed: number; aside: number; entered: number; /** How far its skin has come out, on a new day; and how much it counts from where one is: whole for one that can be gone into next, and less for each skin in between. */ born: number; rank: number; rim: Rim | null }
/** A hole in a skin: which way, whether out of it or into it, how wide, whom it leads to, by how many uses, and how far off the skin is there. */
interface Pore { at: Vector3; out: boolean; wide: number; to: { who: Folder | File | Vector3; count: number }[]; count: number; far: number }
interface File { /** The cloud round it, by how many use it; and where it stands by use alone, with no folders. */ halo: number; loose: Vector3; /** Where it stood the day before. */ from: Vector3; /** How far it has come in, from 0 where it is not there on this day to 1. */ here: number; there: boolean; home: Vector3; heed: number; cloud: number; path: string; name: string; at: Vector3; r: number; folder: Folder; kind: string; names: string[]; count: number; uses: File[]; usedBy: File[]; words: string; light: number; px: number; index: number; body: Body }
interface System { name: string; kind?: string; about?: string; at: Vector3; size: Vector3; /** The largest it ever is, and where its middle is then; what share of that it has, and had the day before. */ full: { at: Vector3; size: Vector3 }; share: number; had: number; shadow: Mesh | null; sealed: boolean; form: string; root: Folder | null; open: number; px: number; shell: Mesh<BufferGeometry, ShaderMaterial>; edges: LineSegments; inside: Mesh<BufferGeometry, ShaderMaterial> | null; windows: Window[]; room: Room | null; bright: number; shafts: { mesh: Mesh<BufferGeometry, ShaderMaterial>; file: File }[]; floor: Rgb; stands: Beneath[]; under: Mesh<InstancedBufferGeometry, ShaderMaterial> | null; /** The light its roots throw on the board, and on its own underside. */ pools: Mesh<PlaneGeometry, ShaderMaterial>[]; busy: number }
type Thing = Folder | File | System;

const data: Data = JSON.parse(document.getElementById("data")!.textContent!);
const KINDS: Record<string, string> = { implementation: "#3f97f0", test: "#8db543", document: "#b36bd4", asset: "#e0a040", unsupported: "#7b828c" };
/** The board by day and by night, in the Explorer's own colours; `root` is midway between its two colours for a connector. */
const BOARDS = {
  day: { page: "#dde0e4", rim: "#f6f7f9", face: "#eef1f6", edge: "#6b7686", sealed: "#3b424d", sealedEdge: "#20252d", shade: 0.28, shadow: "#4a5a70", indoors: 0.33, road: "#046aac", uses: "#008e60", root: "#0b9aa8", tints: { blue: "#caddf2", orange: "#f4d9bd", green: "#c1e6d4", grey: "#d7dbe0", violet: "#e2d9f2", rose: "#f3d3db" } as Record<string, string> },
  night: { page: "#0d0f12", rim: "#1d222a", face: "#7f90aa", edge: "#a5afc0", sealed: "#14181f", sealedEdge: "#39414e", shade: 0.42, shadow: "#000000", indoors: 0.17, road: "#5ed6f7", uses: "#50f2a8", root: "#91ebde", tints: { blue: "#2b3b4f", orange: "#46382a", green: "#283e33", grey: "#343942", violet: "#403455", rose: "#51343b" } as Record<string, string> }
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
  const system: System = { name: source.name, kind: source.kind, about: source.about, at, size, full: { at: at.clone(), size: size.clone() }, share: 1, had: 1, shadow: null, sealed: source.sealed, form: source.form, root: null, open: 0, px: 0, shell: null!, edges: null!, inside: null, windows: source.windows ?? [], room: null, bright: 1, shafts: [], floor: [1, 1, 1], stands: source.stands ?? [], under: null, pools: [], busy: 1 };
  systems.push(system);
  const place = (slim: SlimFolder, middle: Vector3, scale: number, parent: Folder | null, depth: number): Folder => {
    const folder: Folder = { path: slim.p, name: slim.n || source.name, at: middle, r: slim.r * scale, count: slim.c, depth, parent, system, slim, scale, open: 0, sunk: 0, light: 1, px: 0, mesh: null, rough: null, smooth: null, made: 0, within: [], off: skinAt(slim.h) * scale, gap: 0, body: { at: [middle.x, middle.y, middle.z], r: slim.r * scale, file: false, glow: [0, 0, 0], lit: DARK, inner: [] }, bright: 1, pores: [], heed: 1, aside: 1, entered: parent ? 0 : 1, born: 1, rank: 1, rim: null };
    folders.push(folder); folderBy.set(`${source.name}:${slim.p}`, folder);
    for (const [x, y, z, r, what] of slim.u) {
      const there = new Vector3(x, y, z).multiplyScalar(scale).add(middle);
      if (typeof what === "number") {
        const [path, kind, count, names, , words, cloud, halo, loose] = data.files[what], ball = (r - halo) * scale;
        const file: File = { halo: halo * scale, loose: new Vector3(...loose).multiplyScalar(scale).add(at), from: there.clone(), here: 1, there: true, home: there.clone(), heed: 1, cloud, path, name: path.split("/").pop()!, at: there, r: ball, folder, kind, names, count, uses: [], usedBy: [], words, light: 1, px: 0, index: files.length, body: { at: [there.x, there.y, there.z], r: ball, file: true, glow: [0, 0, 0], lit: DARK, inner: [] } };
        folder.body.inner.push(file.body);
        files.push(file); byPath.set(path, file); for (let holder: Folder | null = folder; holder; holder = holder.parent) holder.within.push(file);
      } else folder.body.inner.push(place(what, there, scale, folder, depth + 1).body);
    }
    return folder;
  };
  // A folder keeps out as much light as so many files packed close would, however wide they stand.
  const weigh = (body: Body): number => body.file ? body.r ** 3 : (body.r = Math.min(body.r, 1.7 * Math.cbrt(body.inner.reduce((sum, inner) => sum + weigh(inner), 0)))) ** 3;
  if (source.nest) system.root = place(source.nest, at, FILLS * Math.min(w, h, d) / source.nest.r, null, 0);
  if (system.root) weigh(system.root.body);
}
data.files.forEach(([path, , , , uses]) => { const from = byPath.get(path); if (from) for (const to of uses) { const file = byPath.get(data.files[to][0]); if (file && file !== from) { from.uses.push(file); file.usedBy.push(from); } } });
/**
 * What a change touched. A file that changed gives light of its own, and every skin round it is lit from within by it: the
 * more changed in there, the brighter, by the logarithm, as holes are measured. So one sees from the board where to go in.
 */
const changed = new Set((data.changed?.files ?? []).flatMap(path => byPath.get(path) ?? [])), changedIn = new Map<Folder | System, number>();
function countChanged(): void { changedIn.clear(); for (const file of changed) { for (let folder: Folder | null = file.folder; folder; folder = folder.parent) changedIn.set(folder, (changedIn.get(folder) ?? 0) + 1); changedIn.set(file.folder.system, (changedIn.get(file.folder.system) ?? 0) + 1); } }
countChanged();
const goldOf = (thing: Folder | System): number => { const count = changedIn.get(thing); if (count && goes_on) return 0.08 + 0.92 * Math.sqrt(count / Math.max(1, "root" in thing ? thing.root!.count : thing.count)); return count ? 0.24 + 0.76 * Math.min(1, Math.log(count) / Math.log(50)) : 0; };
let showsChange = false;
/** Whether change is what the page goes through, day by day or one after another: then it does not dim all the rest anew each time. */
const goes_on = Boolean(data.days || data.moments);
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
  const slab = (x: number, y: number, w: number, d: number, up: number, colour: string, order: number, alpha = 1): Mesh => { const mesh = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), outside(colour, { alpha })); mesh.position.set(x + w / 2, up, y + d / 2); mesh.renderOrder = order; ground.add(mesh); return mesh; };
  for (const { rect, tint, depth } of data.regions) { slab(rect.x - 16, rect.y - 16, rect.w + 32, rect.d + 32, depth * 0.5, colours.rim, -50 + depth); slab(rect.x, rect.y, rect.w, rect.d, depth * 0.5 + 0.2, colours.tints[tint] ?? colours.tints.grey, -50 + depth); }
  for (const system of systems) {
    const { sealed, full: { at, size } } = system, round = system.form === "tank", geometry = round ? new CylinderGeometry(size.x / 2, size.x / 2, size.y, 64) : new BoxGeometry(size.x, size.y, size.z), holes = holesOf(system.root ? system.windows : []);
    system.shell = new Mesh(geometry, outside(sealed ? colours.sealed : colours.face, { lit: true, holes })); system.edges = new LineSegments(new EdgesGeometry(geometry, 30), new LineBasicMaterial({ color: sealed ? colours.sealedEdge : colours.edge, transparent: true }));
    system.shell.renderOrder = 60; system.edges.renderOrder = 61; for (const part of [system.shell, system.edges]) { part.position.copy(at); ground.add(part); }
    system.shadow = slab(at.x - size.x * 0.55 + 10, at.z - size.z * 0.55 + 10, size.x * 1.1, size.z * 1.1, 1.6, colours.shadow, -20, colours.shade);
    if (system.root) { system.inside = new Mesh(geometry.clone(), walls(null, size.clone().multiplyScalar(0.5), round, holes)); system.inside.position.copy(at); system.inside.renderOrder = -10; ground.add(system.inside); }
  }
  plant();
}
/** Makes a building as large as it is by now, on the ground where it stands. */
function raise(): void {
  for (const system of systems) { if (system.share === 1 && system.had === 1) continue; const { full, had, share } = system, g = mix(had, share, near01(onward)), y = full.at.y - full.size.y / 2 * (1 - g); for (const mesh of [system.shell, system.edges, system.inside]) if (mesh) { mesh.scale.setScalar(g); mesh.position.y = y; } system.shadow?.scale.set(g, 1, g); }
  if (wires) wire();
}
/**
 * What each system stands on, from under its building up into its room, and along the board to where several stand on the
 * same. One package is one piece of it. Its light is by how many files use it, inside and out, and falls on the board by night.
 */
let form: Form = "roots", curves: Curve[] = [], shared: ReturnType<typeof sharedBy> = [], runs: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null, hung: Curve[][] = [];
const boardAt = (x: number, z: number): number => 2.4 + 0.5 * Math.max(0, ...data.regions.filter(({ rect }) => x > rect.x - 16 && x < rect.x + rect.w + 16 && z > rect.y - 16 && z < rect.y + rect.d + 16).map(({ depth }) => depth));
const strip = ((): { points: BufferAttribute; index: number[] } => { const steps = 14, points: number[] = [], index: number[] = []; for (let i = 0; i <= steps; i++) { points.push(i / steps, -1, 0, i / steps, 1, 0); if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); } return { points: new BufferAttribute(new Float32Array(points), 3), index }; })();
function meshOf(list: readonly { curve: Curve; room: boolean; long?: number }[], dark: string, busy: number, colour = board().root): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const geometry = new InstancedBufferGeometry(); geometry.setAttribute("position", strip.points); geometry.setIndex(strip.index); geometry.instanceCount = list.length;
  const fill = (name: string, of: (each: Curve, room: boolean, long: number) => readonly number[]): void => { geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(list.flatMap(({ curve, room, long }) => [...of(curve, room, long ?? 0)])), 4)); }, holding = new Set(list.map(({ curve }) => curve.on));
  fill("a", each => [...each.from, each.wide[0]]); fill("b", each => [...each.bend, each.wide[1]]); fill("c", each => [...each.bend2, each.glow[0]]); fill("d", each => [...each.to, each.glow[1]]); fill("how", (each, room, long) => [room ? 1 : 0, each.open ? -1 : holding.has(each) ? 0 : 1, 0, long]);
  const mesh = new Mesh(geometry, rootsOf(new Color(dark), new Vector3(...linear(colour)), new Vector3(...PALE))); mesh.material.uniforms.uNight.value = night ? 1 : 0; mesh.material.uniforms.uBusy.value = busy; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.userData = { list: list.map(({ curve }) => curve) }; return mesh;
}
/** How strongly all of a system's packages together shine: as many as seven at their brightest, and past that no more than those, however many there are. */
const together = (stands: readonly Beneath[]): number => Math.min(1, 7 / Math.max(1, stands.reduce((sum, { used }) => sum + shineOf(used), 0)));
function plant(): void {
  const dark = night ? "#4d5868" : board().edge, floorOf = (system: System): number => system.at.y - system.size.y / 2;
  hung = systems.map(system => shapeUnder(system.stands, form, [system.at.x, floorOf(system), system.at.z], [system.size.x / 2, system.size.z / 2], floorOf(system) - boardAt(system.at.x, system.at.z)));
  shared = sharedBy(systems.map(({ name, at, size, stands }) => ({ name, at: [at.x, at.z], half: [size.x / 2, size.z / 2], stands }))); const along = runners(shared, hung, boardAt, i => floorOf(systems[i])); curves = [...hung.flat(), ...along];
  for (const { system, under } of systems.map((system, i) => ({ system, under: hung[i] }))) {
    if (!under.length) continue; const { at, size, stands } = system, floor = floorOf(system); system.busy = together(stands);
    const stems = stands.map((root, i) => { const tall = root.high * size.y, x = at.x + root.x, z = at.z + root.z, lean = 0.10 * tall, own = under.find(curve => curve.root === root)!, glow = shineOf(root.used), k = i * 1.7; return { room: true, curve: { from: [x, floor, z], bend: [x, floor + tall * 0.35, z], bend2: [x + Math.sin(k) * lean, floor + tall * 0.7, z + Math.cos(k * 1.7) * lean], to: [x + Math.sin(k + 1) * lean, floor + tall, z + Math.cos(k * 1.7 + 1) * lean], wide: [own.wide[0], own.wide[0]], glow: [glow, glow], open: false, key: root.name, name: own.name, root, on: null } satisfies Curve }; });
    curves.push(...stems.map(({ curve }) => curve)); system.under = meshOf([...under.map(curve => ({ curve, room: false })), ...stems], dark, system.busy); ground.add(system.under);
    // What falls on the board, and on the underside.
    const N = 48, wide = night ? 2 : 1.35, texels = new Uint16Array(N * N * 4), lamps = under.filter(curve => curve.on === null && curve.glow[0] > 0 && curve.root.name === curve.key), high = 0.24 * size.x;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = at.x + ((i + 0.5) / N - 0.5) * size.x * wide, z = at.z + ((j + 0.5) / N - 0.5) * size.z * wide, edge = 1 - smooth(0.55, 1, 2 * Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5)); let sum = 0; for (const lamp of lamps) sum += lamp.glow[0] / (1 + ((lamp.to[0] - x) ** 2 + (lamp.to[2] - z) ** 2) / high ** 2) ** 1.5; for (let c = 0; c < 3; c++) texels[4 * (j * N + i) + c] = DataUtils.toHalfFloat(PALE[c] * sum * system.busy * edge); texels[4 * (j * N + i) + 3] = DataUtils.toHalfFloat(1); }
    const light = new DataTexture(texels, N, N, RGBAFormat, HalfFloatType); light.minFilter = light.magFilter = LinearFilter; light.needsUpdate = true;
    system.pools = [false, true].map(below => { const mesh = new Mesh(new PlaneGeometry(size.x * (below ? 1 : wide), size.z * (below ? 1 : wide)), poolOf(light, !night)), uv = mesh.geometry.getAttribute("uv") as BufferAttribute, p = mesh.geometry.getAttribute("position") as BufferAttribute; for (let k = 0; k < 4; k++) { uv.setXY(k, p.getX(k) / size.x / wide + 0.5, p.getY(k) / size.z / wide + 0.5); p.setXYZ(k, p.getX(k), 0, p.getY(k)); } mesh.geometry.setIndex(below ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]); mesh.material.side = DoubleSide; mesh.position.set(at.x, below ? floor - 0.2 : boardAt(at.x, at.z) - 0.4, at.z); mesh.renderOrder = below ? 62 : -18; mesh.material.uniforms.uMuch.value = night ? below ? 0.09 : 0.055 : below ? 0.12 : 0.12; ground.add(mesh); return mesh; });
  }
  runs = along.length ? meshOf(along.map(curve => ({ curve, room: false })), dark, 1) : null; if (runs) { runs.renderOrder = -15; ground.add(runs); }
  wire();
}
/**
 * What goes from system to system while it runs goes through the walls, as what it is built of comes through the floor: from
 * the file that calls, out by its window, over, in by the other's window, and to the file that is called. Its point is there.
 * Where more files stand behind a window than can be told apart it ends just inside.
 */
let wires: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null;
/** A wire as one can take hold of it: whom it joins, all that goes over it, and its whole way, from what calls to what is called. */
interface Strung { key: string; from: System; to: System; roads: Data["roads"]; over: Curve; ins: Curve[]; outs: Curve[] }
let strung: Strung[] = [];
function wire(): void {
  strung = [];
  if (wires) { ground.remove(wires); wires.geometry.dispose(); wires.material.dispose(); }
  // A building that grows does so from the ground where it stands, and its windows with it.
  const onWall = (system: System, x: number, y: number, z: number): Vector3 => { const { full, had, share } = system, g = mix(had, share, near01(onward)); return new Vector3(x, y, z).multiplyScalar(g).add(new Vector3(full.at.x, full.at.y - full.size.y / 2 * (1 - g), full.at.z)); };
  type P = [number, number, number]; const list: { curve: Curve; room: boolean; long?: number }[] = [], seen = new Set<string>(), NONE: Beneath = { name: "", used: 0, x: 0, z: 0, high: 0, by: [], brings: null, below: [] }, W = 0.42;
  const lay = (from: Vector3, bend: Vector3, bend2: Vector3, to: Vector3, wide: [number, number], dashed: boolean, open = false): Curve => { const a = (v: Vector3): P => [v.x, v.y, v.z]; list.push({ room: false, long: dashed ? from.distanceTo(to) * 1.04 : 0, curve: { from: a(from), bend: a(bend), bend2: a(bend2), to: a(to), wide, glow: [1, 1], open, key, name: "", root: NONE, on: null } }); return list[list.length - 1].curve; };
  let key = ""; const point = (at: Vector3, way: Vector3): void => { const back = at.clone().addScaledVector(way, -4.2); lay(back, back.clone().lerp(at, 0.33), back.clone().lerp(at, 0.67), at, [1.5, 0.02], false); };
  for (const { from, to, kind } of data.roads) {
    const a = systems.find(s => s.name === from), b = systems.find(s => s.name === to); if (kind !== "call" || !a || !b || seen.has(`${from}>${to}`)) continue; seen.add(`${from}>${to}`);
    if (seen.has(`${to}>${from}`)) continue; key = `${from} ${to}`;
    const end = (own: System, other: System): { at: Vector3; out: Vector3; files: File[] } => { const window = own.windows.find(each => each.to.includes(other.name)); if (window) return { at: onWall(own, ...window.at), out: new Vector3(...window.out), files: window.files.flatMap(path => byPath.get(path) ?? []) }; const d = other.at.clone().sub(own.at), x = Math.abs(d.x) > Math.abs(d.z), out = new Vector3(x ? Math.sign(d.x) : 0, 0, x ? 0 : Math.sign(d.z)); return { at: onWall(own, out.x * own.full.size.x / 2, 0, out.z * own.full.size.z / 2), out, files: [] }; };
    const s = end(a, b), e = end(b, a), far = s.at.distanceTo(e.at), k = Math.min(70, far * 0.42), rise = new Vector3(0, far * 0.07, 0);
    const own: Strung = { key, from: a, to: b, roads: data.roads.filter(road => road.kind === "call" && (road.from === from && road.to === to || road.from === to && road.to === from)), over: lay(s.at, s.at.clone().addScaledVector(s.out, k).add(rise), e.at.clone().addScaledVector(e.out, k).add(rise), e.at, [W, W], true), ins: [], outs: [] }; strung.push(own); if (!e.files.length) point(e.at, e.out.clone().negate());
    for (const [{ at, out, files }, inward] of [[s, false], [e, true]] as const) { const few = files.length <= 6; for (const file of few ? files : [null]) { const goal = file ? file.at.clone().addScaledVector(at.clone().sub(file.at).normalize(), file.r + (inward ? 0.4 : 0)) : at.clone().addScaledVector(out, -14), d = at.distanceTo(goal), bend = at.clone().addScaledVector(out, -0.4 * d), bend2 = goal.clone().lerp(bend, 0.35); (inward ? own.ins : own.outs).push(lay(at, bend, bend2, goal, [W, W * 0.8], true, !file)); if (file && inward) point(goal, goal.clone().sub(bend2).normalize()); } }
  }
  wires = list.length ? meshOf(list, board().road, 1, board().road) : null; if (wires) { wires.material.uniforms.uLamp.value = 0; wires.renderOrder = 4; ground.add(wires); lightWires(); }
}
/** The wire that is pointed at or held stands out, and the others stand back while one is held. */
function lightWires(): void { if (!wires) return; const how = wires.geometry.getAttribute("how") as InstancedBufferAttribute, of = grasped?.wire?.key, near = touchedWire?.wire.key; (wires.userData.list as Curve[]).forEach((curve, i) => how.setZ(i, curve.key === near || curve.key === of ? 1 : of ? -1 : 0)); how.needsUpdate = true; }
const linear = (colour: string): Rgb => { const c = new Color(colour); return [c.r, c.g, c.b]; };
/** The files that the sun or the moon falls on, through a window. */
const sunlit = new Set<File>();
/** Works the light of every system out: what comes in by its windows, what its walls get of it, and what each skin hands on. */
function light(): void {
  const sky = night ? NIGHT : DAY, colours = board(); sunColour.value.set(...sky.sun);
  for (const system of systems) {
    if (!system.root || !system.inside) continue;
    const { root, at, size, windows } = system, half: Point = [size.x / 2, size.y / 2, size.z / 2], mid: Point = [at.x, at.y, at.z], region = data.regions.filter(({ rect }) => at.x > rect.x && at.x < rect.x + rect.w && at.z > rect.y && at.z < rect.y + rect.d).pop();
    const others: Neighbour[] = systems.filter(other => other !== system).map(other => ({ at: [other.at.x, other.at.y, other.at.z], size: [other.size.x, other.size.y, other.size.z], colour: linear(other.sealed ? colours.sealed : colours.face) }));
    system.floor = linear(region ? colours.tints[region.tint] ?? colours.page : colours.page);
    const placed = windows.map(window => ({ ...window, wide: window.wide * system.share, high: window.high * system.share, at: [at.x + window.at[0] * system.share, at.y + window.at[1] * system.share, at.z + window.at[2] * system.share] as Point })), room = system.room = openRoom(mid, half, system.form === "tank", placed, system.floor, others, sky, root.body.inner);
    // Up: a file with a way out shines, and every skin round it glows with it.
    // Every other file gives a little of its own, so that many together are bright.
    for (const file of files) if (file.folder.system === system) file.body.glow = own(linear(KINDS[file.kind] ?? KINDS.unsupported));
    for (const window of windows) for (const path of window.files) { const file = byPath.get(path); if (file) { sunlit.add(file); file.body.glow = shine(sky, room, file.folder.depth, linear(KINDS[file.kind] ?? KINDS.unsupported)); } }
    glowOf(root.body); room.lamps = [...root.body.inner].sort((a, b) => b.r * lightness(b.glow) - a.r * lightness(a.glow)).slice(0, 24);
    // What the system stands on shines up from the floor, the more of it the more files use it.
    const much = together(system.stands), below = system.stands.filter(({ used }) => used).map(({ used, x, z, high }): Body => { const tall = high * size.y; return { at: [at.x + x, at.y - size.y / 2 + tall * 0.8, at.z + z], r: 0.05 * size.y, file: false, glow: PALE.map(v => v * shineOf(used) * much * 0.62) as Rgb, lit: DARK, inner: [] }; }); room.lamps.push(...below);
    // Down: from the windows to what stands in the room, and from skin to skin inward.
    root.body.lit = reaches(room, mid, null, root.body); handDown(root.body);
    for (const body of root.body.inner) { const { side, way } = reaches(room, body.at, null, body), { near, from } = beside(body, [...root.body.inner, ...below]), much = lightness(side), to = way.map((v, i) => v * much + from[i]), l = Math.hypot(...to) || 1; body.lit = { all: body.lit.all, side: side.map((v, i) => v + near[i]) as Rgb, way: to.map(v => v / l) as Point }; if (!body.file) handDown(body); }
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
      if (window.files.length > 3) continue; // A beam falls on a file. Where dozens stand behind one window it would fall on nothing in particular.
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
  files.forEach((file, i) => { const { all, side, way } = file.body.lit; allOf.setXYZW(i, ...all, sunlit.has(file) ? 1 : 0); oneOf.setXYZ(i, ...side); wayOf.setXYZW(i, ...way, changed.has(file) ? 1 : 0); }); allOf.needsUpdate = oneOf.needsUpdate = wayOf.needsUpdate = true;
}
/** The light on a room's walls of what changed in there. */
function shineIn(system: System): void { if (!system.inside) return; const own = [...changed].filter(file => file.folder.system === system), mid = own.reduce((sum, file) => sum.add(file.at), new Vector3()).divideScalar(Math.max(1, own.length)).sub(system.at).divideScalar(system.share); system.inside.material.uniforms.uGold.value.set(mid.x, mid.y, mid.z, 0.24 * goldOf(system)); }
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
  for (const system of systems) for (const window of system.windows) { const place = new Vector3(...window.at).add(system.at); for (const path of window.files) { const file = byPath.get(path); if (file) for (const folder of chains.get(file)!) if (folder.parent) for (const out of [false, true]) if (out ? window.outs : window.ins) note(folder, place, out); } }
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
function takeLight(folder: Folder): void { const { uAll, uSide, uGlow } = folder.mesh!.material.uniforms, { lit, glow } = folder.body; uAll.value.set(...lit.all); uSide.value.set(...lit.side); uGlow.value.set(...glow).multiplyScalar(0.35); folder.mesh!.material.uniforms.uGold.value = goldOf(folder); }

// Every file is one lit disc that faces the eye: two triangles, whatever its size.
const discs = new InstancedBufferGeometry(); discs.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); discs.setIndex([0, 1, 2, 0, 2, 3]);
const each = (size: number): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(files.length * size), size), where = each(4), tone = each(4), allOf = each(4), oneOf = each(3), wayOf = each(4);
const halo = new InstancedBufferAttribute(new Float32Array(files.length), 1), leadOf = (file: File): number => Math.log2(1 + file.usedBy.length);
files.forEach((file, i) => { halo.setX(i, file.halo); where.setXYZW(i, file.at.x, file.at.y, file.at.z, file.r); const c = new Color(KINDS[file.kind] ?? KINDS.unsupported); tone.setXYZW(i, c.r, c.g, c.b, 1); });
for (const [name, attribute] of Object.entries({ where, tone, all: allOf, one: oneOf, way: wayOf, halo })) discs.setAttribute(name, attribute); discs.instanceCount = files.length;
const drawnFiles = [false, true].map(faint => { const balls = new Mesh(discs, ballMaterialOf(faint)); balls.frustumCulled = false; balls.renderOrder = faint ? 1 : 0; scene.add(balls); return balls; });
// The cloud round a file that others use, the wider and denser the more there are of them.
{ const clouds = new Mesh(discs, cloudsOf()); clouds.frustumCulled = false; clouds.renderOrder = 1; scene.add(clouds); drawnFiles.push(clouds); }
/** Every tie between two files as one thin line, as quiet as there are many. */
const web = ((): LineSegments<BufferGeometry, ShaderMaterial> => { const lines = new LineSegments(new BufferGeometry(), webOf()); lines.frustumCulled = false; lines.renderOrder = 1; scene.add(lines); return lines; })();
let strands: [File, File][] = [];
/** The density between two files that use one another, the thicker the more names they use. */
const pairOf = (a: string, b: string): string => a < b ? `${a}\0${b}` : `${b}\0${a}`, strengthOf = new Map((data.ties ?? []).map(([i, j, count]) => [pairOf(data.files[i][0], data.files[j][0]), count]));
const dense = ((): Mesh<InstancedBufferGeometry, ShaderMaterial> => { const mesh = new Mesh(new InstancedBufferGeometry(), bondsOf()); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh); return mesh; })();
let pairs: { a: File; b: File; strong: number }[] = [];
function bind(): void {
  const seen = new Set<string>(); pairs = strands.flatMap(([a, b]) => { const key = pairOf(a.path, b.path); if (seen.has(key)) return []; seen.add(key); return [{ a, b, strong: Math.min(1, Math.log2(strengthOf.get(key) ?? 1) / Math.log2(24)) }]; });
  dense.geometry.dispose(); const geometry = dense.geometry = new InstancedBufferGeometry(); geometry.setAttribute("position", new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.instanceCount = pairs.length;
  for (const [name, size] of [["a", 4], ["b", 4], ["toneA", 3], ["toneB", 3], ["how", 3]] as const) geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(pairs.length * size), size));
  const [toneA, toneB, how] = ["toneA", "toneB", "how"].map(name => geometry.getAttribute(name) as InstancedBufferAttribute); pairs.forEach(({ a, b, strong }, i) => { toneA.setXYZ(i, tone.getX(a.index), tone.getY(a.index), tone.getZ(a.index)); toneB.setXYZ(i, tone.getX(b.index), tone.getY(b.index), tone.getZ(b.index)); how.setX(i, strong); });
}
function weave(): void { strands = files.flatMap(from => from.uses.map((to): [File, File] => [from, to])); web.geometry.dispose(); web.geometry = new BufferGeometry(); for (const [name, size] of [["position", 3], ["seen", 1]] as const) web.geometry.setAttribute(name, new BufferAttribute(new Float32Array(strands.length * 2 * size), size)); bind(); stretch(); }
function stretch(): void { const at = web.geometry.getAttribute("position") as BufferAttribute; strands.forEach(([a, b], i) => { at.setXYZ(2 * i, a.at.x, a.at.y, a.at.z); at.setXYZ(2 * i + 1, b.at.x, b.at.y, b.at.z); }); at.needsUpdate = true;
  const [from, to] = ["a", "b"].map(name => dense.geometry.getAttribute(name) as InstancedBufferAttribute); pairs.forEach(({ a, b }, i) => { from.setXYZW(i, a.at.x, a.at.y, a.at.z, a.r * near01(a.here)); to.setXYZW(i, b.at.x, b.at.y, b.at.z, b.r * near01(b.here)); }); from.needsUpdate = to.needsUpdate = true; }

/**
 * The skin round what a folder holds: a surface that stands off from every file in it, at any depth, by as much as there are
 * skins inside, and so follows their shape. Twice, in truth: first roughly for all, which is quick and enough for whatever
 * looks no larger than a thumb, and then as smooth as it is seen from near.
 */
function bake(folder: Folder): void { const asked = skinFor(folder); if (asked) putOn(folder, asked.rough, bakeBodySdf(asked.files, asked.options)); }
/** What is needed to work out a folder's skin as it is needed next, or nothing where it has none. */
function skinFor(folder: Folder): { files: BodySdfNode[]; options: BodySdfOptions; rough: boolean } | null {
  const inside = folder.within.filter(file => file.there); if (inside.length < 2) { if (folder.mesh) folder.mesh.visible = false; folder.rough ??= new BufferGeometry(); folder.smooth ??= folder.rough; return null; }
  const { scale } = folder, rough = !folder.rough && !(data.days && folder.px > 42); return { rough, files: inside.map(file => ({ x: (file.home.x - folder.at.x) / scale, y: (file.home.y - folder.at.y) / scale, z: (file.home.z - folder.at.z) / scale, radius: (file.r + file.halo) / scale })), options: { margin: 0.8 * folder.off / scale, maxGridAxis: rough ? 17 : inside.length > 300 ? 52 : inside.length > 40 ? 44 : 36 } };
}
function putOn(folder: Folder, rough: boolean, shape: SkinMade | ReturnType<typeof bakeBodySdf>): void {
  const { scale } = folder;
  const geometry = new BufferGeometry(); geometry.setAttribute("position", new BufferAttribute(Float32Array.from(shape.positions), 3)); geometry.setAttribute("normal", new BufferAttribute(Float32Array.from(shape.normals), 3)); geometry.setIndex(new BufferAttribute(shape.triangles, 1));
  if (rough) folder.rough = geometry; else { folder.smooth = geometry; folder.rough ??= geometry; }
  if (!folder.mesh) { const mesh = folder.mesh = new Mesh(geometry, skin()); mesh.renderOrder = 2 + 2 * (deepest - folder.depth); mesh.visible = false; scene.add(mesh); takeLight(folder); }
  folder.mesh.position.copy(folder.at); folder.mesh.scale.setScalar(scale);
  // How far off the skin is where a line to a neighbour goes through it.
  for (const pore of folder.pores) { let best = 0.5; for (let k = 0; k < shape.positions.length; k += 3) { const x = shape.positions[k], y = shape.positions[k + 1], z = shape.positions[k + 2], l = Math.hypot(x, y, z) || 1, along = (x * pore.at.x + y * pore.at.y + z * pore.at.z) / l; if (along > best) { best = along; pore.far = l * scale; } } }
}

// ---- where one stands: a point, how much of the world the window is high there, and the direction ----
const eye = { at: new Vector3(), span: 1000, turn: Math.PI / 4, lift: 0.56 };
let width = 1, height = 1, dirty = true;
/** Far away the lens is long, so the board looks as it does from above; it opens on the way in, and one is inside. */
const lens = (span: number): number => mix(46, 9, smooth(Math.log(60), Math.log(700), Math.log(span)));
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
const chainOf = (point: Vector3): Folder[] => { const chain: Folder[] = []; const system = systems.find(each => each.root && Math.abs(point.x - each.full.at.x) < each.full.size.x * 0.56 && Math.abs(point.y - each.full.at.y) < each.full.size.y * 0.56 && Math.abs(point.z - each.full.at.z) < each.full.size.z * 0.56); let here = system?.root ?? null; while (here) { chain.push(here); let next: Folder | null = null; for (const child of childrenOf.get(here) ?? []) if (child.count && (!data.days || child.r * perUnit / distance > 0.46 * height) && (child.gap < child.off || child.at.distanceTo(point) < child.r * 0.45) && (!next || child.gap < next.gap)) next = child; here = freed.t > 0.5 ? null : next; } return chain; };
/** How far the place one looks at is from the nearest file of each folder. */
function measureGaps(point: Vector3): void { for (const folder of folders) folder.gap = Infinity; for (const file of files) if (file.there) { const d = file.at.distanceTo(point) - file.r - file.halo; for (let folder: Folder | null = file.folder; folder && d < folder.gap; folder = folder.parent) folder.gap = d; } }
const childrenOf = new Map<Folder, Folder[]>(); for (const folder of folders) if (folder.parent) (childrenOf.get(folder.parent) ?? childrenOf.set(folder.parent, []).get(folder.parent)!).push(folder);
const filesOf = new Map<Folder, File[]>(); for (const file of files) (filesOf.get(file.folder) ?? filesOf.set(file.folder, []).get(file.folder)!).push(file);
/** How large a folder looks, its half against the window's height, when its skin opens; and when one is so far in that the rest grows quiet. One can go all round a thing, near, with the whole room still in its light. */
const OPENS = data.days ? [0.46, 0.64] : [0.34, 0.50], SINKS = data.days ? [0.46, 0.64] : [0.60, 0.95];
let chain: Folder[] = [], kin = new Set<File>(), tied = new Set<Pore["to"][number]["who"]>();
/**
 * The same files with no folders: every skin goes, and each file drifts to where its uses alone would have it. A file keeps
 * its bearings, since that place was reached from this one. The same press brings the folders back.
 */
const freed = { t: 0, goal: 0 };
const near01 = (t: number): number => t * t * (3 - 2 * t), loosened = (): number => near01(freed.t);
function free(on: boolean): void { freed.goal = on ? 1 : 0; wake(); }
function drifting(dt: number): boolean {
  if (freed.t === freed.goal) return false;
  freed.t = Math.max(0, Math.min(1, freed.t + Math.sign(freed.goal - freed.t) * dt / 1900)); placeFiles(); return true;
}
/** Puts every file where it stands by now: at home in its folder, or part of the way to where use alone would have it. */
const goalOf = new Vector3();
function placeFiles(): void { const k = loosened(), day = near01(onward); for (const file of files) { file.at.lerpVectors(file.home, file.loose, k); if (day < 1) file.at.lerpVectors(file.from, goalOf.copy(file.at), day); where.setXYZ(file.index, file.at.x, file.at.y, file.at.z); } where.needsUpdate = true; stretch(); if (wires) wire(); }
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
  const dim = 0.74 ** chain.reduce((sum, folder) => sum + folder.sunk, 0); if (Math.abs(dim - through.value) < 0.004) through.value = dim; else { through.value += (dim - through.value) * slow; left = true; }
  const golden = showsChange ? 1 : 0; if (Math.abs(golden - change.value) < 0.01) change.value = golden; else { change.value += (golden - change.value) * slow; left = true; }
  const beside = of?.parent ?? null, shares = held && held.cloud >= 0 ? shareIn(held.cloud) : null, near = new Set<Folder>(); if (held) for (const file of [held, ...kin]) for (let folder: Folder | null = file.folder; folder; folder = folder.parent) near.add(folder);
  for (const folder of folders) ease(folder, held ? near.has(folder) ? 1 : 0.42 + 0.5 * Math.sqrt(shares?.get(folder) ?? 0) : of && folder.parent === beside && folder !== of && !tied.has(folder) ? 0.34 : !of && showsChange && !changedIn.has(folder) && !goes_on ? 0.36 : 1);
  for (const file of files) ease(file, held ? file === held || kin.has(file) ? 1 : held.cloud >= 0 && file.cloud === held.cloud ? 0.66 : 0.4 : of && file.folder === beside && !tied.has(file) ? 0.34 : !of && showsChange && !changed.has(file) ? data.moments ? 0.62 : goes_on ? 0.92 : 0.4 : 1);
  return left;
}
function decide(): void {
  measureGaps(eye.at); chain = chainOf(eye.at); showPlan(); const plan = flat > 0 ? planNow() : undefined, common = !flat && held ? commonOf(membersOf(held)) : null, onPlan = new Set(plan?.files);
  const inChain = new Set(chain), calls = loosened();
  for (const system of systems) {
    const { at: middle, size: whole } = system.full; system.px = 0.5 * whole.y * perUnit / Math.max(1e-3, deep(middle));
    const off = Math.max(Math.abs(eye.at.x - middle.x) / whole.x, Math.abs(eye.at.y - middle.y) / whole.y, Math.abs(eye.at.z - middle.z) / whole.z) * 2;
    system.open = system.root ? smooth(0.17, 0.42, system.px / height) * (1 - smooth(1.05, 1.9, off)) : 0;
    const shell = system.shell.material; shell.uniforms.uAlpha.value = 1 - system.open; shell.uniforms.uLit.value = goldOf(system) * (1 - smooth(0.02, 0.35, system.open)); shell.depthWrite = system.open < 0.02; system.shell.visible = system.open < 0.99; shell.transparent = system.open > 0.001;
    (system.edges.material as LineBasicMaterial).opacity = mix(1, 0.3, system.open);
    if (system.inside) system.inside.visible = system.px > 24; if (system.under) system.under.material.uniforms.uOut.value = (1 - system.open) * (1 - smooth(0, 0.3, flat)); for (const mesh of system.pools) mesh.visible = system.open < 0.98; if (wires) wires.material.uniforms.uOut.value = (held ? 0.4 : 1) * (1 - smooth(0, 0.3, flat)) * (data.days ? 1 - Math.max(...systems.map(each => each.open)) : 1) * mix(1, 0.6, smooth(0, 1, chain.length - 1)); if (system.under) system.under.material.uniforms.uOpen.value = Math.max(system.open, system.windows.length ? smooth(0.05, 0.12, system.px / height) : 0) * Math.max(0.10, Math.min(1, (through.value / 0.74) ** 3)) /* Inside a folder what is under the whole house grows quiet. */ * (held ? 0.5 : 1) * (1 - 0.8 * smooth(0, 0.6, flat));
    for (const { mesh } of system.shafts) { const shown = smooth(0.25, 0.9, system.open) * (night ? 0.8 : 1) * 0.4 * mix(0.25, 1, smooth(0.10, 0.7, eye.span / system.size.y)) * (1 - 0.9 * smooth(0, 0.6, flat)); mesh.material.uniforms.uShown.value = shown; mesh.visible = shown > 0.01; }
  }
  // Folders come before what they hold, so each finds its holder decided.
  for (const folder of folders) {
    const z = deep(folder.at), holder = folder.parent;
    // One is in it: it is as large as it is round the place one looks at, wherever its middle lies.
    folder.px = inChain.has(folder) ? folder.r * perUnit / distance : z > 0 ? folder.r * perUnit / z : 0;
    // A folder opens as it comes to fill the window, and only the one that is gone into: what is closed stays closed until then.
    // A building's wall is the skin of its outermost folder, so that one opens with it and has no other.
    folder.open = holder ? smooth(OPENS[0], OPENS[1], folder.px / height) * folder.entered : smooth(0.4, 0.9, folder.system.open);
    folder.sunk = holder ? folder.open * smooth(SINKS[0], SINKS[1], folder.px / height) : folder.open;
    // On the last stretch a skin opens for what the 2D map shows in it, however small it looks from here.
    const height2d = plan?.holders.get(folder); if (height2d !== undefined) folder.sunk = folder.open = Math.max(folder.open, smooth(0, 0.22, flat));
    const outside = holder && inChain.has(holder) && !inChain.has(folder) ? 1 : 1;
    // Through a window one sees the outermost skins of a building while it is still shut, once it is near enough to look in.
    const seen = !folder.count ? 0 : holder ? holder.light * mix(0.9, 1, holder.open) : Math.max(smooth(0.05, 0.6, folder.system.open), folder.system.windows.length ? smooth(0.05, 0.12, folder.system.px / height) : 0);
    // What one has left behind stays, and grows quiet the further in one is.
    folder.light = seen * folder.aside * outside * folder.heed;
    const deeper = inChain.has(folder) ? chain[folder.depth - chain[0].depth + 1] : undefined, deepest2 = deeper && chain[folder.depth - chain[0].depth + 2];
    const show = Math.max(0, 1 - 1.5 * calls) * near01(folder.born) * folder.light * smooth(6, 26, folder.px) * mix(1, 0.42, deeper?.open ?? 0) * mix(1, 0.12, deepest2?.open ?? 0) * (plan ? height2d === undefined ? 1 - 0.9 * smooth(0, 0.55, flat) : 1 - smooth(0.72, 1, turnOf(height2d, plan)) : 1);
    folder.rank = holder ? holder.open + (1 - holder.open) * 0.36 * holder.rank : 1;
    if (!folder.mesh) continue;
    const shape = folder.smooth && (folder.px > 42 || folder.mesh.geometry === folder.smooth && folder.px > 34 || height2d !== undefined) ? folder.smooth : folder.rough!; if (folder.mesh.geometry !== shape) { folder.mesh.geometry = shape; folder.rim = null; }
    folder.mesh.visible = holder !== null && folder.count > 1 && !(childrenOf.get(folder) ?? []).some(inner => inner.count === folder.count) && show > (byHand ? 0.07 : 0.02) && (z > -folder.r || Boolean(plan && height2d !== undefined));
    const uniforms = folder.mesh.material.uniforms; uniforms.uOpen.value = folder.open; uniforms.uGold.value = goldOf(folder); uniforms.uShown.value = show * (plan ? 1 : folder.rank); uniforms.uHot.value = pointed === folder ? 1 : common === folder ? 0.8 : tied.has(folder) ? 0.55 : 0;
    const goal = plan && height2d !== undefined ? outlineFor(folder, plan) : null, k = distance / perUnit; uniforms.uFlat.value = goal ? turnOf(height2d!, plan!) : 0;
    uniforms.uWay.value.set(...folder.body.lit.way).applyMatrix3(toView);
    if (goal) { const rim = rimOf(folder); uniforms.uFrom.value.set(rim.at[0], rim.at[1], 0, 0); uniforms.uRim.value.set(rim.wide); uniforms.uTo.value.set((goal.x + goal.w / 2 - width / 2) * k, (height / 2 - goal.y - goal.h / 2) * k, goal.w / 2 * k, goal.h / 2 * k); uniforms.uDeep.value = distance; }
    folder.mesh.scale.setScalar(folder.scale * mix(1, 1.035, folder.open));
  }
  let any = false;
  for (const file of files) {
    const folder = file.folder, z = deep(file.at);
    file.px = z > 0 ? file.r * file.here * perUnit / z : 0;
    // Every file is seen, however many skins are round it: each skin takes a little, so that what is deep inside is dimmer.
    let light = mix(folder.light, folder.system.root!.light, calls) * file.heed * mix(0.92, 1, folder.open);
    if (chain.length && folder !== chain[chain.length - 1] && inChain.has(folder)) light *= mix(1, folder === chain[chain.length - 2] ? 0.62 : 0.3, chain[chain.indexOf(folder) + 1]?.sunk ?? 0);
    if (held && (kin.has(file) || file === held) || changed.has(file) && showsChange) light = Math.max(light, 0.85 * folder.system.root!.light);
    file.light = file.here * light; any ||= file.light > 0.012;
    tone.setW(file.index, !plan ? file.light : onPlan.has(file) ? file.light * (1 - smooth(0, 0.08, flat)) : file.light * (1 - 0.9 * smooth(0, 0.6, flat)));
  }
  for (const balls of drawnFiles) balls.visible = any;
  swell.value = 1.5 * Math.min(1, 60 / Math.max(1, changed.size)); least.value = (data.days ? 1.5 : 1.1) / perUnit / drawnAt ** 0.7;
  // The web is as quiet as it is dense; what is held or pointed at has lines of its own.
  const quiet = webbed ? 0.5 : mix(0.05, 0.16, calls); web.material.uniforms.uStrength.value = drawnAt * (held ? 0.35 : 1) * Math.min(quiet, quiet * 34 / Math.sqrt(1 + strands.length)) * (1 - smooth(0, 0.3, flat)); web.visible = any && flat < 0.3;
  if (web.visible) { const seen = web.geometry.getAttribute("seen") as BufferAttribute; strands.forEach(([a, b], i) => { const s = Math.min(a.light, b.light); seen.setX(2 * i, s); seen.setX(2 * i + 1, s); }); seen.needsUpdate = true; }
  { const how = dense.geometry.getAttribute("how") as InstancedBufferAttribute; dense.visible = any && flat < 0.3; if (dense.visible) { const quietly = 1 - smooth(0, 0.3, flat); pairs.forEach(({ a, b }, i) => how.setY(i, Math.min(a.light, b.light) * quietly * (!held || a === held || b === held ? 1 : 0.35))); how.needsUpdate = true; } }
  tone.needsUpdate = true;
  // The eye: how bright it is where one is, from the board through each skin one has gone into. It opens in the dark, as far as eyes do, and takes a moment.
  let bright = Math.log(night ? 0.42 : 1); for (const system of systems) if (system.open > 0) bright = mix(bright, Math.log(Math.max(WIDEST, system.bright)), system.open); for (const folder of chain) bright = mix(bright, Math.log(Math.max(0.012, folder.bright)), folder.sunk * (1 - 0.4 * flat));
  wanted = Math.exp(-0.70 * bright) * mix(1, /* Where no window is, it is the same by day and by night. */ systems.some(system => system.open > 0.5 && system.windows.length) ? board().indoors : systems.some(system => system.open > 0.5) ? BOARDS.night.indoors : board().indoors, Math.max(0, ...systems.map(system => system.open))) * 0.94 ** chain.reduce((sum, folder) => sum + folder.sunk, 0) * (1 - 0.35 * flat) * (1 - (data.days ? 0.25 : data.moments ? 0.58 : 0.62) * change.value * Math.max(0, ...systems.map(system => system.open))); // What changed is looked for in the dark.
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
  return mix(1, 0.30, beside.sunk);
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
  if (said.ready) { map.standing = true; if (map === frames[0]) { queue = [...new Set(data.trips.flatMap(trip => trip.stops.map(stop => stop.file)).filter(path => byPath.has(path)))]; if (held) ask(held); else more(); } else more(); wake(false); }
  if (said.shown && said.cards) { if (said.font) titleFont = said.font; learn(said.shown, said.cards, said.folders ?? [], said.lines ?? []); if (said.shown === map.asked) map.shown = said.shown; if (!held) more(); wake(false); }
  if (said.where !== undefined) follow(map, said.where);
  if (said.out) nearer(Math.exp(Math.min(240, said.out * (said.mode === 1 ? 33 : 1)) * 0.0021), width / 2, height / 2);
  if (said.leave) lay(0);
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
  const wanted: Name[] = []; document.body.classList.toggle("inside", systems.some(system => system.open > 0.5));
  for (const system of systems) { const p = onScreen(system.at), top = Math.min(...[-0.5, 0.5].flatMap(a => [-0.5, 0.5].map(b => onScreen(new Vector3(system.at.x + a * system.size.x, system.at.y + system.size.y / 2, system.at.z + b * system.size.z)).y))) - 20; if (system.open < 0.5 && Math.max(system.size.x, system.size.y) * perUnit / Math.max(1, p.deep) > 18) wanted.push({ thing: system, text: system.name, ...tally(system, system.kind), x: p.x, y: top, weight: 1e6 * (1 - system.open), kind: "system" }); }
  for (const folder of folders) {
    if (freed.t > 0.3 || !folder.count || !folder.parent || folder.light < (pointed === folder ? 0.1 : 0.42) || folder.px < 15 || folder.open > 0.8 || folder.px > height) continue;
    if ((folder.parent.open) < 0.45) continue;
    // It stands over its folder and not on it, since what is in there is to be seen.
    const p = onScreen(folder.at); wanted.push({ thing: folder, text: folder.name, ...tally(folder, String(folder.count)), x: p.x, y: Math.max(66, topOf(folder) - 13), weight: folder.px * folder.light * 3 + (pointed === folder ? 1e7 : 0), kind: "folder" });
  }
  // Of the files, those of the folder one is in have their names, unless another ball stands before them.
  const inner = freed.t > 0.5 ? undefined : [...chain].reverse().find(folder => folder.open > 0.5), beside = inner || freed.t > 0.5 ? (inner ? filesOf.get(inner) ?? [] : files).filter(file => file.px > 14).map(file => ({ file, ...onScreen(file.at) })) : [];
  for (const file of files) {
    const mine = file === held || file === pointed, related = held && kin.has(file), here = freed.t > 0.7 && file.px > 5 && file.there || showsChange && !held && !data.days && changed.has(file) && (!data.moments || changed.size <= 9);
    if (!mine && !related && !here && (file.folder !== inner || file.light < 0.5 || file.px < 7 || file.folder.open < 0.6)) continue;
    if (file.folder.open < 0.35 && !mine && !here && !related) continue;
    const p = onScreen(file.at); if (p.deep < distance * 0.4) continue;
    if (!mine && beside.some(other => other.deep < p.deep - other.file.r * 0.3 && other.file !== file && Math.hypot(other.x - p.x, other.y - p.y) < other.file.px * 0.92)) continue;
    if (flat > 0.3) continue;
    wanted.push({ thing: file, text: file.name, x: p.x, y: file.px > 20 ? p.y : p.y + Math.max(2, file.px) + 13, weight: file.px * file.light * (file.folder === inner ? 2 : here ? 1 + leadOf(file) : 1) + (mine ? 2e7 : related ? 1e4 : here && freed.t < 0.5 ? 20 : 0), kind: mine ? "file held" : showsChange && changed.has(file) ? "file changed" : "file" });
  }
  if (touchedWire && !grasped?.wire) { const p = onScreen(touchedWire.at), { from, to, roads } = touchedWire.wire; wanted.push({ thing: `wire ${from.name} ${to.name}`, text: `${from.name} \u2192 ${to.name}`, ...(roads.length > 1 ? { more: String(roads.length) } : {}), x: p.x, y: p.y - 18, weight: 6e7, kind: "file held" }); }
  if (touchedThread) { const p = onScreen(touchedThread.at); wanted.push({ thing: `package ${touchedThread.name}`, text: touchedThread.name, ...(touchedThread.used ? { more: String(touchedThread.used) } : {}), x: p.x, y: p.y - 14, weight: 5e7, kind: "file held" }); }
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
/** The highest point of a folder on the screen. */
const topOf = (folder: Folder): number => { let top = Infinity; for (const file of folder.within) if (file.there) { const p = onScreen(file.at); if (p.deep > 0) top = Math.min(top, p.y - (file.r + file.halo + folder.off) * perUnit / p.deep); } return top; };
/** What stands for a file to whoever looks from here: itself, or, where it is too small to be told, the outermost skin round it that is still shut. */
function standsFor(file: File, from: File): Thing {
  if (file.px > 1.6 || freed.t > 0.5) return file;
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
    // What a system stands on that has a building here but was not read: only that it does is known.
    for (const { from, to, kind } of data.roads) {
      const a = systems.find(s => s.name === from), b = systems.find(s => s.name === to); if (kind === "call" || !a || !b || a.stands.some(root => root.own && root.name === to)) continue;
      const p = onScreen(a.at), q = onScreen(b.at), l = Math.hypot(q.x - p.x, q.y - p.y), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2 + 0.2 * l;
      const end = (own: System, middle: { x: number; y: number; deep: number }): [number, number] => { const far = Math.hypot(mx - middle.x, my - middle.y) || 1, r = Math.min(l * 0.45, 0.62 * Math.max(own.size.x, own.size.y * 0.8) * perUnit / Math.max(1, middle.deep)); return [middle.x + (mx - middle.x) / far * r, middle.y + (my - middle.y) / far * r]; };
      pen.strokeStyle = board().uses; pen.globalAlpha = 0.5 * far; pen.beginPath(); pen.moveTo(...end(a, p)); pen.quadraticCurveTo(mx, my, ...end(b, q)); pen.stroke(); pen.globalAlpha = 1;
    }
    pen.setLineDash([]);
  }
  drawTurning();
  if (flat <= 0.12 && freed.t < 0.5) { if (isFolder(pointed) && !held && pointed.open < 0.6) ways(pointed, 1, PORES); }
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
    // Where it goes through the skin it has a pin, as a line has on a card and on a folder of the 2D map.
    const wide = Math.min(8, 3.2 + 0.7 * Math.log2(count)); pen.globalAlpha = strength; pen.beginPath(); pen.arc(hole.x, hole.y, wide, 0, 2 * Math.PI); pen.fillStyle = "#12151a"; pen.fill(); pen.lineWidth = 2; pen.strokeStyle = out ? USES : OFFERS; pen.stroke(); pen.globalAlpha = 1;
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
  const list: Reach[] = []; for (const [others, out] of [[of.uses, true], [of.usedBy, false]] as const) { const bundles = new Map<Thing, number>(); for (const other of others) { const stands = standsFor(other, of); if (stands !== of.folder.system) bundles.set(stands, (bundles.get(stands) ?? 0) + 1); } for (const [who, count] of bundles) list.push({ who, count, out, name: who.name }); }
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
const around = (thing: Thing): Stand => isFile(thing) ? { at: thing.at.clone(), span: thing.r * 7.5 } : isFolder(thing) ? { at: thing.at.clone(), span: thing.r * 2.0 } : thing.root ? { at: thing.at.clone(), span: thing.root.r * (data.days ? 2.35 : 2.7) } : { at: thing.at.clone(), span: Math.max(thing.size.x, thing.size.y) * 2.6 };
function home(): Stand {
  const turn = Math.PI / 4, lift = 0.56, right = new Vector3(Math.cos(turn), 0, -Math.sin(turn)), rise = new Vector3(-Math.sin(lift) * Math.sin(turn), Math.cos(lift), -Math.sin(lift) * Math.cos(turn)), seen = [[Infinity, -Infinity], [Infinity, -Infinity]];
  const all = [...data.regions.map(({ rect }) => rect), ...systems.map(({ at, size }) => ({ x: at.x - size.x * 0.7, y: at.z - size.z * 0.7, w: size.x * 1.4, d: size.z * 1.4 }))];
  for (const rect of all) for (const x of [rect.x, rect.x + rect.w]) for (const z of [rect.y, rect.y + rect.d]) for (const y of [0, 100]) { const corner = new Vector3(x, y, z); [right, rise].forEach((axis, i) => { const v = corner.dot(axis); seen[i][0] = Math.min(seen[i][0], v); seen[i][1] = Math.max(seen[i][1], v); }); }
  const [[left, end], [low, high]] = seen, at = right.clone().multiplyScalar((left + end) / 2).addScaledVector(rise, (low + high) / 2);
  return { at, span: Math.max((high - low) * 1.22, (end - left) * 1.12 * height / width), turn, lift };
}
let zoom: { over: Vector3; into: Vector3 | null; goal: number } | null = null, flight: ((now: number) => boolean) | null = null, landed: (() => void) | null = null;
const most = (): number => home().span * 1.5;
/** One smooth way from here to there that steps back as far as the two are apart and comes in again (van Wijk and Nuij's). */
/**
 * How far one has come at each moment of a flight or a ride: slowly off, fastest in the middle, slowly in, with no jolt
 * anywhere, as a hand moves to what it reaches for (Flash and Hogan, 1985). Far is as the eye has it: what goes by across
 * the picture, how much larger or smaller it grows, and how far it turns; so a bend is taken more slowly than a straight.
 */
const carriedTo = (t: number): number => t * t * t * (10 + t * (6 * t - 15));
const seenBetween = (a: { at: Vector3; span: number; turn: number }, b: { at: Vector3; span: number; turn: number }): number => Math.hypot(a.at.distanceTo(b.at) / Math.sqrt(a.span * b.span), 0.6 * Math.log(b.span / a.span), 0.35 * (b.turn - a.turn));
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
  flight = now => { const t = Math.min(1, (now - begun) / time), e = carriedTo(t), [along, span] = stand(e * length); eye.at.lerpVectors(from.at, to.at, t === 1 ? 1 : along); eye.span = t === 1 ? w1 : span; eye.turn = mix(from.turn, turn, e); eye.lift = mix(from.lift, lift, e); return t < 1; };
  wake();
}
/** The thing under the pointer: a file large enough to be hit, however many skins are round it, else the outermost folder that is shut and whose skin it is over, else a building. */
function under(x: number, y: number): Thing | null {
  const ray = scratch.clone().copy(forward).multiplyScalar(perUnit).addScaledVector(side, x - width / 2).addScaledVector(up, height / 2 - y).normalize(), o = camera.position, to = new Vector3();
  let best: Thing | null = null, first = Infinity, over: Folder | null = null, front = Infinity;
  for (const file of files) {
    if (!file.there || file.light < 0.05) continue; const along = to.copy(file.at).sub(o).dot(ray); if (along < distance * 0.3) continue;
    const off2 = to.lengthSq() - along * along, r = file.r, own = Math.max(r, (file.folder.open > 0.5 ? 5 : 3) * along / perUnit); if (file.px > 2.6 && off2 < own * own && along < first) { first = along; best = file; }
    // Which skin is the pointer over: the outermost shut one that goes round this file as far out as that.
    let shut: Folder | null = null; for (let folder: Folder | null = file.folder; folder && folder.parent; folder = folder.parent) if (folder.open < 0.5 && folder.px > 6) shut = folder; if (!shut || (shut.parent ? shut.parent.open < 0.5 : false) || freed.t > 0.5) continue;
    const reach = r + file.halo + shut.off; if (off2 < reach * reach && along < front) { front = along; over = shut; }
  }
  if (best ?? over) return best ?? over;
  for (const system of systems) if (system.open < 0.5) { const p = onScreen(system.at), r = system.px * 1.15; if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r * 1.05 && p.deep < first) { first = p.deep; best = system; } }
  return best;
}
/**
 * A drag of the right button. As long as one has gone into nothing in a room, one goes round the middle of what grows there,
 * wherever one looks at it from, so that it stays before one and comes no nearer; and otherwise round the place one looks at.
 */
function turnBy(turn: number, lift: number): void {
  const axes = (): Vector3[] => { const [s, c, l, m] = [Math.sin(eye.turn), Math.cos(eye.turn), Math.sin(eye.lift), Math.cos(eye.lift)]; return [new Vector3(c, 0, -s), new Vector3(-l * s, m, -l * c), new Vector3(-m * s, -l, -m * c)]; };
  const room = systems.find(system => system.open > 0.5 && system.root), middle = room && !held && flat === 0 && chain.every(folder => !folder.parent || folder.sunk < 0.15) ? room.root!.at : eye.at, off = eye.at.clone().sub(middle), along = axes().map(axis => axis.dot(off));
  eye.turn += turn; eye.lift = Math.max(Math.min(0.08, eye.lift), Math.min(1.5, eye.lift + lift)); if (middle !== eye.at) { const at = middle.clone(); axes().forEach((axis, i) => at.addScaledVector(axis, along[i])); eye.at.copy(at); }
}
const view = document.getElementById("view")!; let mouse = { x: 0, y: 0 };
/** What the wheel goes into. As long as it goes on turning and the pointer rests, it keeps to the place first pointed at. */
let going: { aim: Vector3; x: number; y: number; last: number } | null = null;
const pointAt = (x: number, y: number, far: number): Vector3 => camera.position.clone().add(forward.clone().multiplyScalar(perUnit).addScaledVector(side, x - width / 2).addScaledVector(up, height / 2 - y).multiplyScalar(far / perUnit));
/** Turning inward always leads into something: what is pointed at, or where nothing is, what lies nearest in the folder one is in. */
function aimed(x: number, y: number): { thing: Thing | null; over: Vector3 } {
  const now = performance.now(), inside = [...chain].reverse().find(folder => folder.open > 0.5), near = (point: Vector3): Thing | null => {
    let best: Thing | null = null, least = Infinity; const list: Thing[] = freed.t > 0.5 ? files : inside ? [...childrenOf.get(inside) ?? [], ...filesOf.get(inside) ?? []] : systems.filter(system => system.root);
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
  flight = null; landed = null;
  const { thing, over } = by < 1 ? aimed(x, y) : { thing: null, over: eye.at.clone() };
  // With a file held, the skin that holds all of its 2D map is the last to go through: the next turns lay that flat.
  // With none held, one goes on inward up to a ball, and its 2D map is where that leads.
  if (data.page && freed.t === 0) {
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
view.addEventListener("pointerdown", event => { drag = { x: event.clientX, y: event.clientY, button: event.shiftKey || event.ctrlKey ? 2 : event.button, moved: false }; view.setPointerCapture(event.pointerId); });
view.addEventListener("pointermove", event => {
  const box = view.getBoundingClientRect(); mouse = { x: event.clientX - box.left, y: event.clientY - box.top };
  if (drag) { const dx = event.clientX - drag.x, dy = event.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 5) return; drag.moved = true; drag.x = event.clientX; drag.y = event.clientY; flight = null; zoom = null;
    if (drag.button === 2) turnBy(-dx * 0.006, dy * 0.005); else { const k = eye.span / height; eye.at.addScaledVector(side, -dx * k).addScaledVector(up, dy * k); } wake(); return; }
  const now = under(mouse.x, mouse.y), hung = now && isFile(now) ? null : wireAt(mouse.x, mouse.y, now), thread = hung || now && isFile(now) ? null : threadAt(mouse.x, mouse.y, now); if (now !== pointed || thread !== touchedThread || hung?.wire.key !== touchedWire?.wire.key) { pointed = now; touchedThread = thread; touchedWire = hung; touch(); lightWires(); view.style.cursor = now || thread || hung ? "pointer" : "grab"; wake(); }
});
/** The wire under the pointer, and where on it. What stands before it on the screen comes first. */
let touchedWire: { wire: Strung; at: Vector3 } | null = null;
function wireAt(x: number, y: number, over: Thing | null): typeof touchedWire {
  if (flat > 0.1) return null; let best: typeof touchedWire = null, least = 9; const front = over && !isFile(over) && !isFolder(over) ? deep(over.at) - over.size.x * 0.5 : Infinity, inside = systems.find(system => system.open > 0.6);
  for (const wire of strung) for (const curve of [wire.over, ...(inside === wire.from ? wire.outs : []), ...(inside === wire.to ? wire.ins : [])]) { let was = onScreen(new Vector3(...curve.from)); for (let k = 1; k <= 14; k++) { const p = onCurve(curve, k / 14), now = onScreen(p), dx = now.x - was.x, dy = now.y - was.y, t = Math.max(0, Math.min(1, ((x - was.x) * dx + (y - was.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - was.x - dx * t, y - was.y - dy * t); if (was.deep > 0 && now.deep > 0 && d < least && now.deep < front) { least = d; best = { wire, at: p }; } was = now; } }
  return best;
}
/** What one has taken hold of that is no file: a wire, or a package by one of its roots. */
let grasped: { wire?: Strung; curve?: Curve } | null = null;
function grasp(what: typeof grasped): void { if (held) hold(null); grasped = what; touch(); lightWires(); panel(); wake(); }
/** The way along a wire, from the file that calls to the one that is called, or the other way about, as points and how far along each is. */
function wayAlong(wire: Strung, back: boolean, file?: File): { points: Vector3[]; long: number[] } {
  const near = (list: Curve[], file?: File): Curve | undefined => file ? list.find(({ to }) => new Vector3(...to).distanceTo(file.at) < file.r * 1.6 + 1) ?? list[0] : list[0], sampled = (curve: Curve | undefined, turned: boolean): Vector3[] => curve ? Array.from({ length: 25 }, (_, i) => onCurve(curve, turned ? 1 - i / 24 : i / 24)) : [];
  const points = [...sampled(near(wire.outs, back ? file : undefined), true), ...sampled(wire.over, false), ...sampled(near(wire.ins, back ? undefined : file), false)]; if (back) points.reverse(); const goal = file ?? (back ? wire.from : wire.to); if (isFile(goal) || goal.root) points.push(goal.at.clone());
  const long = [0]; points.forEach((p, i) => { if (i) long.push(long[i - 1] + p.distanceTo(points[i - 1])); }); return { points, long };
}
/**
 * Along a wire, the whole way, as somebody goes who rides on it: the camera is on the wire too, a little behind the place one
 * looks at, and so it goes out by the one window and in by the other. The wheel or a drag takes over at any time.
 */
function ride(wire: Strung, back: boolean, file?: File): void {
  if (freed.goal) free(false); if (flat > 0) { lay(0, 1300); turned = () => ride(wire, back, file); return; }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { fly(around(file ?? (back ? wire.from : wire.to)), () => { if (file) hold(file); }); return; }
  zoom = null; const { points, long } = wayAlong(wire, back, file), whole = long[long.length - 1], end = around(file ?? (back ? wire.from : wire.to)), at = (far: number): Vector3 => { const d = Math.max(0, Math.min(whole, far)); let i = 1; while (i < long.length - 1 && long[i] < d) i++; return points[i - 1].clone().lerp(points[i], (d - long[i - 1]) / Math.max(1e-6, long[i] - long[i - 1])); };
  // From the place on it that is nearest to where one is, so that nobody is taken back to go forward.
  let first = 0, least = Infinity; for (let k = 0; k <= 60; k++) { const d = at(whole * k / 60).distanceTo(eye.at); if (d < least - 0.5) { least = d; first = whole * k / 60; } } if (first > whole * 0.8) first = 0;
  const from = { at: eye.at.clone(), span: eye.span, turn: eye.turn, lift: eye.lift }, BEHIND = 40; let turn = eye.turn;
  landed = () => { if (file) hold(file); };
  const stand = (t: number): { at: Vector3; span: number; turn: number; lift: number } => {
    const s = mix(first, whole, t), /* First to the wire, while one still sees far, and only then up to it: so it is in the middle from the start, and no moment is empty. */ there = smooth(0, 0.16, t), join = smooth(0.04, 0.34, t), leave = smooth(0.80, 1, t), place = at(s), way = place.clone().sub(at(s - BEHIND)); if (way.lengthSq() < 9) way.copy(at(first + 12)).sub(at(first)); way.normalize();
    const goalTurn = Math.atan2(-way.x, -way.z), goalLift = Math.max(-0.5, Math.asin(Math.max(-1, Math.min(1, -way.y)))), nearest = turn + Math.atan2(Math.sin(goalTurn - turn), Math.cos(goalTurn - turn)); turn = nearest;
    const spot = place.clone().addScaledVector(new Vector3(0, 1, 0), 1.4 * (1 - leave)).lerp(from.at, 1 - there).lerp(end.at, leave), span = Math.exp(mix(mix(Math.log(from.span), Math.log(34), join), Math.log(end.span), leave)); return { at: spot, span, turn: mix(from.turn, from.turn + Math.atan2(Math.sin(nearest - from.turn), Math.cos(nearest - from.turn)), join), lift: mix(from.lift, mix(goalLift, 0.24, leave), join) };
  };
  // The way is laid out first, and then gone along so that what goes by speeds up and slows down as it does on a flight.
  const stands = Array.from({ length: 481 }, (_, i) => stand(i / 480)), sums = [0]; for (let i = 1; i < stands.length; i++) sums.push(sums[i - 1] + seenBetween(stands[i - 1], stands[i])); const all = sums[480], time = Math.min(8500, 1200 + 640 * all), begun = performance.now(); let i = 1;
  flight = now => { const t = Math.min(1, (now - begun) / time), s = all * carriedTo(t); while (i < 480 && sums[i] < s) i++; const a = stands[i - 1], b = stands[i], k = Math.max(0, Math.min(1, (s - sums[i - 1]) / Math.max(1e-9, sums[i] - sums[i - 1]))); eye.at.lerpVectors(a.at, b.at, k); eye.span = mix(a.span, b.span, k); eye.turn = mix(a.turn, b.turn, k); eye.lift = mix(a.lift, b.lift, k); return t < 1; };
  wake();
}
/** The package that is under the pointer, in a room one is in, under a building or on the board. */
let touchedThread: { curve: Curve; used: number; name: string; at: Vector3 } | null = null;
const onCurve = ({ from, bend, bend2, to }: Curve, t: number): Vector3 => { const u = 1 - t, [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return new Vector3(...[0, 1, 2].map(i => a * from[i] + b * bend[i] + c * bend2[i] + d * to[i]) as [number, number, number]); };
function threadAt(x: number, y: number, over: Thing | null): typeof touchedThread {
  let best: Curve | null = null, least = 8, place: Vector3 | null = null; if (flat > 0.1) return null; const room = systems.find(system => system.open > 0.6), before = over && !isFile(over) && !isFolder(over) ? deep(over.at) - over.size.x * 0.5 : Infinity;
  for (const curve of curves) { const { from, to } = curve, floor = room ? room.at.y - room.size.y / 2 : 0; if (room ? to[1] < floor : to[1] > from[1] && curve.on === null) continue; let was = onScreen(new Vector3(...from)); if (room && was.deep < 1 || Math.hypot(was.x - x, was.y - y) > height) continue;
    for (let k = 1; k <= 4; k++) { const p = onCurve(curve, k / 4), now = onScreen(p), dx = now.x - was.x, dy = now.y - was.y, t = Math.max(0, Math.min(1, ((x - was.x) * dx + (y - was.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - was.x - dx * t, y - was.y - dy * t); if (now.deep > 0 && d < least && now.deep < before) { least = d; best = curve; place = p; } was = now; } }
  if (!best) return null; if (touchedThread?.curve === best) return touchedThread; return { curve: best, used: best.key === best.root.name ? best.root.used : 0, name: best.name, at: place! };
}
/** Whoever is pointed at shines, wherever it stands: under this system and under every other that has it too, with all that leads from it up to the code. */
let shining: Curve | null = null;
function touch(): void {
  const of = touchedThread?.curve ?? grasped?.curve ?? null; if (of === shining) return; shining = of; const lit = new Set<Curve>(), roots = new Set<Beneath>();
  if (of) for (const curve of curves) if (curve.key === of.key) for (let each: Curve | null = curve; each; each = each.on) { lit.add(each); roots.add(each.root); }
  for (const mesh of [...systems.map(({ under }) => under), runs]) if (mesh) { const how = mesh.geometry.getAttribute("how") as InstancedBufferAttribute; (mesh.userData.list as Curve[]).forEach((curve, i) => how.setZ(i, lit.has(curve) || curve.to[1] > curve.from[1] && curve.on === null && roots.has(curve.root) ? 1 : 0)); how.needsUpdate = true; }
}
view.addEventListener("pointerup", () => { const was = drag; drag = null; if (was && !was.moved && was.button === 0) { const now = under(mouse.x, mouse.y); if (now && isFile(now)) press(now); else if (touchedWire) grasp(grasped?.wire?.key === touchedWire.wire.key ? null : { wire: touchedWire.wire }); else if (touchedThread) grasp(grasped?.curve === touchedThread.curve ? null : { curve: touchedThread.curve }); else press(now); } });
view.addEventListener("pointerleave", () => { if (pointed && !drag) { pointed = null; wake(); } });
function hold(file: File | null): void { held = file; if (grasped) { grasped = null; touch(); lightWires(); } if (file) { subject = file; setTimeout(() => { if (held === file) ask(file); }, 50); } kin = new Set(file ? [...file.uses, ...file.usedBy] : []); panel(); wake(); }
/** A press on what is shut opens it where it is, by going there. A press on a file holds it, and moves nothing; the same press lets go. */
function press(thing: Thing | null): void {
  if (!thing) { if (held || grasped) hold(null); return; }
  if (isFile(thing)) { hold(held === thing ? null : thing); return; }
  fly(around(thing));
}
/** To a file by the skin that holds all its 2D map shows; the map itself is laid out on the way there. */
function goTo(file: File, done?: () => void): void {
  if (freed.goal) free(false);
  const go = (): void => { flatGoal = flat = 0; turning = null; hold(file); fly(data.page ? before(file) : around(file), () => { if (!data.page) { done?.(); return; } const open = (): void => { if (held !== file || flight) return; if (showing(file.path) && plans.has(file.path)) { lay(1); if (done) setTimeout(done, 1950); } else setTimeout(open, 30); }; open(); }); };
  if (flat > 0) { lay(0, 1300); turned = go; } else go();
}
let turned: (() => void) | null = null;
addEventListener("keydown", event => {
  if (event.target instanceof HTMLInputElement) return;
  if (told && (event.key === "ArrowRight" || event.key === "ArrowLeft")) { event.preventDefault(); turnTo(told.at + (event.key === "ArrowRight" ? 1 : -1)); return; }
  if (flat > 0 && event.key === "Escape") lay(0);
  else if (event.key === "Escape" && grasped) hold(null);
  else if (event.key === "Escape" || event.key === "Backspace") { const open = [...chain].reverse().find(folder => folder.open > 0.5); fly(open?.parent ? around(open.parent) : open ? home() : home()); }
  else if (event.key === "+" || event.key === "=") nearer(1 / 1.35, mouse.x || width / 2, mouse.y || height / 2); else if (event.key === "-") nearer(1.35, width / 2, height / 2);
});

// ---- the small panel, the trips, the lens ----
const card = document.getElementById("panel")!;
const pill = (other: File, colour: string): HTMLElement => { const button = document.createElement("button"); button.className = "pill"; button.style.setProperty("--dot", colour); button.textContent = other.name; button.title = other.path; button.onclick = () => goTo(other); button.onpointerenter = () => { pointed = other; wake(); }; button.onpointerleave = () => { if (pointed === other) { pointed = null; wake(); } }; return button; };
const says = (tag: string, text: string, kind = ""): HTMLElement => { const element = document.createElement(tag); element.textContent = text; element.className = kind; return element; };
const letGo = (): HTMLElement => { const shut = document.createElement("button"); shut.textContent = "\u00d7"; shut.className = "to2d shut"; shut.setAttribute("aria-label", "Let go"); shut.onclick = () => hold(null); return shut; };
/** Something in a panel that takes one there. */
const goes = (text: string, title: string, colour: string, go: () => void): HTMLElement => { const button = document.createElement("button"); button.className = "pill"; button.style.setProperty("--dot", colour); button.textContent = text; button.title = title; button.onclick = go; return button; };
/** How a wire is known, in the words of the World Map's own panel. */
const KNOWN: Record<string, string> = { source: "from source", contract: "from a service contract", configuration: "from configuration", declared: "declared on this board" };
/** A wire: whom it joins, and over it each way there is, with the file at either end. To press an end is to ride there. */
function ofWire(wire: Strung): HTMLElement[] {
  const to = (end: HTMLElement): HTMLElement => { const pair = document.createElement("span"); pair.className = "to"; pair.append("\u2192", end); return pair; };
  const head = document.createElement("div"); head.className = "ends"; head.append(goes(wire.from.name, `Along the wire to ${wire.from.name}`, USES, () => ride(wire, true)), to(goes(wire.to.name, `Along the wire to ${wire.to.name}`, OFFERS, () => ride(wire, false))));
  return [letGo(), head, ...wire.roads.map(({ from, door, over, basis, lines }) => {
    const box = document.createElement("div"), back = from !== wire.from.name; box.className = "way"; box.append(says("b", door?.name ?? over ?? ""), says("p", [door && over ? over : "", KNOWN[basis ?? ""] ?? ""].filter(Boolean).join(" \u00b7 "), "path"));
    for (const [i, j] of lines ?? []) { const a = byPath.get(data.files[i][0]), b = byPath.get(data.files[j][0]); if (!a || !b) continue; const row = document.createElement("div"); row.className = "ends"; row.append(goes(a.name, a.path, USES, () => ride(wire, !back, a)), to(goes(b.name, b.path, OFFERS, () => ride(wire, back, b)))); box.append(row); }
    return box; })];
}
/** A package: who brought it, down from the one that is declared; which files use that one; and what else on the board has it. */
function ofRoot(curve: Curve): HTMLElement[] {
  const line: Curve[] = []; for (let each: Curve | null = curve; each; each = each.on) if (each.key !== line[0]?.key) line.unshift(each); const { root } = curve, home = systems.find(system => system.stands.includes(root))!, alone = curve.key === root.name, users = root.by.flatMap(i => byPath.get(data.files[i as number]?.[0]) ?? []), others = systems.filter(system => system !== home && system.stands.some(each => each.name === curve.key || each.below.some(([name]) => keyOf(name) === curve.key)));
  const list = (word: string, colour: string, items: HTMLElement[]): HTMLElement[] => { if (!items.length) return []; const box = document.createElement("div"), head = says("b", word); head.style.color = colour; head.style.display = "block"; box.append(head, ...items); return [box]; };
  return [letGo(), says("h2", curve.name), says("p", home.name, "path"), ...(alone ? [] : list("brought by", USES, line.slice(0, -1).map(each => goes(each.name, each.name, USES, () => grasp({ curve: each }))))),
    ...(root.brings && alone ? [says("p", `${root.brings} more come with it`)] : []), ...list(`${alone ? "used by" : `${root.name} is used by`} ${users.length}`, OFFERS, users.slice(0, 40).map(file => pill(file, OFFERS))), ...list("also under", OFFERS, others.map(system => goes(system.name, system.name, OFFERS, () => fly({ ...around({ ...system, root: null } as System), at: system.at.clone().setY(system.at.y - system.size.y * 0.45) }))))];
}
function panel(): void {
  // A story tells of its file itself; whoever holds another meanwhile has that one's panel over it.
  if (!held && grasped) { if (told) storyCard.hidden = true; card.hidden = false; card.replaceChildren(...(grasped.wire ? ofWire(grasped.wire) : ofRoot(grasped.curve!))); return; }
  if (told && held?.path === told.trip.stops[told.at]?.file) { card.hidden = true; storyCard.hidden = false; return; } if (told) storyCard.hidden = Boolean(held);
  const lists = !held && showsChange && !goes_on && !told; card.hidden = !held && !lists; if (lists) { // What changed, by name: resting on one shows where it is.
    const byFolder = new Map<string, File[]>(); for (const file of [...changed].sort((a, b) => a.path < b.path ? -1 : 1)) { const at = file.path.slice(0, file.path.lastIndexOf("/")) || "."; (byFolder.get(at) ?? byFolder.set(at, []).get(at)!).push(file); }
    card.replaceChildren(says("h2", data.changed!.name), says("p", `${changed.size} files`, "path"), ...[...byFolder].map(([at, list]) => { const box = document.createElement("div"); box.append(says("b", at, "at"), ...list.map(file => pill(file, "#ffe638"))); return box; })); return; }
  if (!held) return; const file = held;
  const column = (word: string, list: File[], colour: string): HTMLElement => { const box = document.createElement("div"), head = says("b", `${word} ${list.length}`); head.style.color = colour; box.append(head, ...list.slice(0, 40).map(other => pill(other, colour))); return box; };
  const two = document.createElement("div"); two.className = "two"; two.append(column("uses", file.uses, USES), column("used by", file.usedBy, OFFERS));
  const link = document.createElement("button"); link.textContent = "2D"; link.className = "to2d"; link.onclick = () => goTo(file);
  card.replaceChildren(letGo(), ...(data.page ? [link] : []), says("h2", file.name), says("p", file.path, "path"), ...(file.words && !told ? [says("p", file.words)] : []), two);
}
// ---- a way to be shown, at one's own pace: every step waits, and between two steps one may go anywhere ----
const trips = document.getElementById("trips")!, storyCard = document.getElementById("story")!;
let told: { trip: Data["trips"][number]; at: number } | null = null;
for (const trip of data.trips) { const button = document.createElement("button"); button.textContent = trip.name; button.disabled = Boolean(data.page); button.onclick = () => { if (told?.trip === trip) { endStory(); return; } told = { trip, at: -1 }; button.classList.add("on"); turnTo(0); }; trips.append(button); }
function endStory(): void { told = null; storyCard.hidden = true; for (const button of trips.querySelectorAll("button")) button.classList.remove("on"); panel(); }
function turnTo(at: number): void {
  if (!told || at < 0) return; const { trip } = told; if (at >= trip.stops.length) { endStory(); const leave = (): void => { hold(null); fly(home()); }; if (flat > 0) { lay(0, 1300); turned = leave; } else leave(); return; }
  told = { trip, at }; const file = byPath.get(trip.stops[at].file); if (!file) return;
  const back = document.createElement("button"), next = document.createElement("button"), close = document.createElement("button"), row = document.createElement("div"); back.textContent = "Back"; back.disabled = at === 0; back.onclick = () => turnTo(at - 1); next.textContent = at + 1 < trip.stops.length ? "Next" : "Done"; next.className = "next"; next.onclick = () => turnTo(at + 1); close.textContent = "\u00d7"; close.className = "shut"; close.setAttribute("aria-label", "End"); close.onclick = endStory;
  row.append(back, says("span", `${at + 1} of ${trip.stops.length}`), next); storyCard.replaceChildren(close, says("h2", file.name), says("p", trip.stops[at].words ?? file.words), row); storyCard.hidden = false;
  goTo(file, () => { const after = byPath.get(trip.stops[at + 1]?.file ?? ""); if (after) window.setTimeout(() => ask(after), 300); }); next.focus({ preventScroll: true });
}
{ const button = document.getElementById("changed") as HTMLButtonElement; button.hidden = !changed.size; button.title = `What ${data.changed?.name ?? ""} changed: ${changed.size} files`; button.onclick = () => { showsChange = !showsChange; button.classList.toggle("on", showsChange); document.body.classList.toggle("changing", showsChange); panel(); for (const map of frames) map.element.contentWindow?.postMessage({ changed: showsChange ? data.changed!.files : [] }, "*"); wake(); }; }
const nightButton = document.getElementById("night")!; nightButton.onclick = () => { night = !night; nightButton.classList.toggle("on", night); document.body.classList.toggle("night", night); build(); light(); wake(); };
{ const button = document.getElementById("form") as HTMLButtonElement, names: Record<Form, string> = { roots: "Roots", vines: "Vines", crust: "Crust" }; button.hidden = !systems.some(({ stands }) => stands.length); button.textContent = names[form]; button.onclick = () => { form = FORMS[(FORMS.indexOf(form) + 1) % FORMS.length]; button.textContent = names[form]; touchedThread = shining = null; build(); wake(); }; }
const webButton = document.getElementById("web")!; webButton.onclick = () => { webbed = !webbed; webButton.classList.toggle("on", webbed); wake(); };
document.getElementById("home")!.onclick = () => fly(home());
const foldersButton = document.getElementById("folders")!; foldersButton.onclick = () => { free(!freed.goal); foldersButton.classList.toggle("on", !freed.goal); };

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
  frame = 0; const before = { at: eye.at.clone(), span: eye.span, turn: eye.turn }, carried = Boolean(flight || turning); const dt = Math.max(0, Math.min(120, now - last)); if (ran) keepPace(Math.min(1000, now - last)); ran = dirty; pace.push(now - last); if (pace.length > 240) pace.shift(); last = now;
  if (flight) { if (!flight(now)) { flight = null; const done = landed; landed = null; done?.(); } dirty = true; }
  if (zoom) {
    const span = Math.exp(mix(Math.log(eye.span), Math.log(zoom.goal), 1 - Math.exp(-dt / 85)));
    if (out) eye.at.lerp(zoom.over, 1 - (eye.span / span) ** 1.15); else { const nearer = span / eye.span; eye.at.sub(zoom.over).multiplyScalar(nearer).add(zoom.over); if (zoom.into) eye.at.lerp(zoom.into, (1 - nearer) * 0.55); } // What one goes into comes before one.
    eye.span = span; if (Math.abs(Math.log(span / zoom.goal)) < 0.002) zoom = null; dirty = true;
  }
  if (turning) { const t = Math.min(1, (now - turning.begun) / turning.time); flat = mix(turning.from, turning.to, t * t * (3 - 2 * t)); dirty = true; if (t === 1) { flat = turning.to; turning = null; const then = turned; turned = null; if (flat === 0) then?.(); } }
  else if (flat !== flatGoal) { flat = mix(flat, flatGoal, 1 - Math.exp(-dt / 90)); if (Math.abs(flat - flatGoal) < 0.002) flat = flatGoal; dirty = true; }
  else if (flat > 0 && flat < 1) { if (now - touched > 650) lay(flat > 0.5 ? 1 : 0); dirty = true; } // Nobody is left half way.
  if (sounding(dt, before, carried)) dirty = true; if (watery(dt)) dirty = true;
  if (drifting(Math.min(dt, 34))) dirty = true;
  if (arriving(Math.min(dt, 60))) dirty = true;
  settling = adapt(Math.min(dt, 34)); if (heeding(Math.min(dt, 34))) settling = true; if (settling) dirty = true;
  // What the pointer rests on changes while the picture moves under it.
  if (dirty && !drag && flat === 0 && mouse.x) { const now = flight ? null : under(mouse.x, mouse.y); if (now !== pointed) { pointed = now; view.style.cursor = now ? "pointer" : "grab"; } }
  if (dirty) { dirty = false; drawAt(fine); aim(); decide(); reach = reaching(); renderer.render(scene, camera); if (names(Math.min(dt, 34))) dirty = true; lines(); way(); }
  // Skins are worked out ahead, beside the page, the ones that look largest first.
  if (owed()) feed();
  if (dirty || adapting() || player || wind > 0 || rising || coming || freed.t !== freed.goal || flight || zoom || turning || flat !== flatGoal || (flat > 0 && flat < 1)) frame = requestAnimationFrame(step);
  else if (drawnAt < 1) { clearTimeout(resting); resting = window.setTimeout(rest, 140); }
}
// ---- water: specks and bubbles in the room one is in ----
const rooms = systems.filter(system => system.root).map(system => {
  const own = specks(system.at, system.size, least), used = system.stands.filter(({ used }) => used).map(root => ({ much: shineOf(root.used), users: root.by.flatMap(i => byPath.get(data.files[i as number]?.[0]) ?? []).filter(file => file.folder.system === system), top: new Vector3(system.at.x + root.x, system.at.y - system.size.y / 2 + root.high * system.size.y, system.at.z + root.z) }));
  const bubbles = new Bubbles(() => used, least); scene.add(own, bubbles.mesh); return { system, own, bubbles, stir: 0 };
});
let rising = false; const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The specks show as fast as one moves among them. Bubbles rise while somebody is there, and for a little while after; then the page is at rest and costs nothing. */
function watery(dt: number): boolean {
  rising = false; for (const each of rooms) {
    const { system, own, bubbles } = each, inside = smooth(0.5, 1, system.open) * (1 - smooth(0, 0.4, flat)) * (1 - loosened()); const stirs = flight || zoom || drag?.moved ? 1 : 0; each.stir += (stirs - each.stir) * (1 - Math.exp(-dt / (stirs ? 160 : 700)));
    own.material.uniforms.uShown.value = inside * mix(0.10, 0.34, each.stir) * Math.min(1, through.value * 1.1); own.visible = inside > 0.02; if (inside > 0.02 && each.stir > 0.02) rising = true;
    bubbles.mesh.visible = inside > 0.02; if (inside > 0.02 && !calm && bubbles.rise(Math.min(dt, 50), performance.now() - moved < 14000 || Boolean(player), inside * Math.min(1, through.value * 1.2) * (held ? 0.4 : 1))) rising = true; else if (inside > 0.02 && !calm && (performance.now() - moved < 14000 || player)) rising = true;
  } return rising;
}
// ---- sound: off until asked for. A change is a figure of notes; and where one is carried, not where one goes oneself, there is air ----
let sound: Instrument | null = null, player: Player | null = null, wind = 0, push = 0; const struck = new Map<File, { at: number; much: number }>();
const heights = ((): [number, number] => { const list = files.map(file => file.at.y).sort((a, b) => a - b); return [list[Math.floor(list.length * 0.02)] ?? 0, list[Math.floor(list.length * 0.98)] ?? 1]; })();
const fileOf = (i: number): File | undefined => byPath.get(data.paths ? data.paths[i] : data.files[i]?.[0]);
const piece: Moment[] = data.moments ?? (data.days ?? []).map(({ came, changed, left }, i) => ({ at: i, day: i, came, changed, left }));
const heightOf = new Map(files.map(file => [file, file.at.y]));
/** All that can be heard of each file, by its place in the piece's own list. */
const heardOf = ((): Map<number, Heard> => {
  const map = new Map<number, Heard>(); if (!piece.length) return map; const paths = data.paths ?? data.files.map(([path]) => path), placeOf = new Map(paths.map((path, i) => [path, i])), kinds: Record<string, Voice> = { implementation: "code", test: "test", document: "words" }, sizes = files.map(file => file.r).sort((a, b) => a - b), [small, large] = [sizes[0], sizes[Math.floor(sizes.length * 0.99)]], [low, high] = heights, root = systems.find(system => system.root)!.root!;
  for (const file of files) map.set(placeOf.get(file.path)!, { kind: kinds[file.kind] ?? "thing", place: Math.max(0, Math.min(1, (heightOf.get(file)! - low) / Math.max(1e-6, high - low))), size: Math.max(0, Math.min(1, (file.r - small) / Math.max(1e-6, large - small))), used: Math.min(1, Math.log2(1 + file.usedBy.length) / 7), side: Math.max(-1, Math.min(1, ((file.home.x - root.at.x) * Math.cos(Math.PI / 4) - (file.home.z - root.at.z) * Math.sin(Math.PI / 4)) / root.r)), uses: file.uses.map(to => [placeOf.get(to.path)!, 0.35 + 0.65 * Math.min(1, Math.log2(strengthOf.get(pairOf(file.path, to.path)) ?? 1) / 5)] as const) });
  return map;
})();
declare const TUNER: string; let written: Score | null = null, asked = 0, again: (() => void) | null = null; const hearings = new Map<number, { question: Question; done: () => void }>();
const tunerCode = URL.createObjectURL(new Blob([TUNER], { type: "text/javascript" })); let tuner: Worker | null = null;
/** Who tunes. One that is still at an older question is let go, since nobody waits for that answer any more. */
function freshTuner(): Worker { if (tuner && hearings.size) { tuner.terminate(); tuner = null; for (const { done } of hearings.values()) done(); hearings.clear(); } if (!tuner) { tuner = new Worker(tunerCode); tuner.onmessage = ({ data: { id, answer } }: MessageEvent<{ id: number; answer: Answer }>) => { const one = hearings.get(id); hearings.delete(id); if (one && id === asked) { found(one.question, answer); one.done(); } }; } return tuner; }
let settled: { question: Question; answer: Answer } | null = null; function found(question: Question, answer: Answer): void { settled = { question, answer }; written = writeOut(heardOf, piece, question, answer); desk.told(answer); }
/** Has the pitches found for the settings as they are, beside the page; and then what is heard is written anew. */
function tuneNow(): Promise<void> { const question = askFor(heardOf, piece, desk.settings, data.past, data.tuned), id = ++asked, known = !settled && data.pitches ? new Map(data.pitches) : null; const by = freshTuner(); return new Promise(done => { hearings.set(id, { question, done }); by.postMessage({ id, question, ...(known ? { known: Float64Array.from(question.items, ({ file }) => known.get(file) ?? 0) } : {}) }); }); }
const desk = new Desk(document.getElementById("scale")!, piece.length > 0, piece.some(({ lines }) => lines), what => { if (what === "sound") { if (sound) sound.voicing = desk.settings; return; } const go = (): void => { if (sound) sound.voicing = desk.settings; again?.(); }; if (what === "time" && settled) { const question = { ...settled.question, settings: desk.settings }; written = writeOut(heardOf, piece, question, settled.answer); go(); } else void tuneNow().then(go); });
{ const button = document.getElementById("scales")!, box = document.getElementById("scale")!; button.hidden = !piece.length; button.onclick = () => { box.hidden = !box.hidden; button.classList.toggle("on", !box.hidden); button.setAttribute("aria-expanded", String(!box.hidden)); }; if (piece.length) void tuneNow(); }
/** A note is heard, and its file lights up and fades as it does; one that only rings along glows. */
function strike({ files: list }: Note | Ring, whole: boolean): void { const now = performance.now(); for (const i of list) { const file = fileOf(i); if (file && (whole || !struck.has(file))) struck.set(file, { at: now, much: whole ? 1 : 0.34 }); } wake(false); }
function sounding(dt: number, before: { at: Vector3; span: number; turn: number }, carried: boolean): boolean {
  if (sound) { // As fast as what one sees goes by: across, inward, and round.
    const speed = carried && dt > 0 ? 1000 / dt * seenBetween(before, eye) : 0, was = wind; wind += (speed - wind) * (1 - Math.exp(-dt / 90)); if (wind < 0.02) wind = 0; if (dt > 0) push += ((wind - was) * 1000 / dt - push) * (1 - Math.exp(-dt / 160)); if (!wind) push = 0; sound.wind(wind, push, Math.max(0, ...systems.map(system => system.open)) * (1 - 0.6 * flat)); }
  if (data.moments && (struck.size || player)) { const now = performance.now(); for (const [file, one] of struck) { const much = one.much * Math.exp(-(now - one.at) / 780); if (much < 0.03) { struck.delete(file); changed.delete(file); wayOf.setW(file.index, 0); } else { changed.add(file); wayOf.setW(file.index, much); } } wayOf.needsUpdate = true; }
  return Boolean(player) || struck.size > 0 || wind > 0;
}
const soundButton = document.getElementById("sound")!; soundButton.onclick = () => { if (sound) { stopPlaying?.(); const old = sound.context as AudioContext; sound = null; setTimeout(() => void old.close(), 700); } else { stopPlaying?.(); sound = new Instrument(new AudioContext(), desk.settings); } if (!piece.length) { const button = document.getElementById("scales")!; button.hidden = !sound; if (!sound) { document.getElementById("scale")!.hidden = true; button.classList.remove("on"); button.setAttribute("aria-expanded", "false"); } } soundButton.classList.toggle("on", Boolean(sound)); soundButton.setAttribute("aria-pressed", String(Boolean(sound))); wake(); };
let stopPlaying: (() => void) | null = null;
if (data.moments) {
  pluck.value = 1; const bar = document.getElementById("days")!, slide = bar.querySelector("input")!, name = bar.querySelector("output")!, play = bar.querySelector("button")!, moments = data.moments; bar.hidden = false; bar.classList.add("wordy"); slide.max = String(moments.length - 1); slide.setAttribute("aria-label", "Change"); changed.clear(); countChanged();
  const show = (k: number): void => { slide.value = String(k); const { at, words } = moments[k], day = document.createElement("b"), said = document.createElement("span"); day.textContent = new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric" }); said.textContent = words ?? ""; name.replaceChildren(day, said); };
  const begun = (k: number): void => { show(k); changed.clear(); for (const file of struck.keys()) changed.add(file); for (const list of [moments[k].came, moments[k].changed, moments[k].left]) for (const i of list) { const file = fileOf(i); if (file) changed.add(file); } countChanged(); for (const system of systems) shineIn(system); if (k === moments.length - 1) setTimeout(() => { if (Number(slide.value) === moments.length - 1) stopPlaying?.(); }, 1000 * (written!.length - written!.starts[k])); wake(false); };
  stopPlaying = () => { player?.stop(); player = null; showsChange = false; document.body.classList.remove("changing"); struck.clear(); changed.clear(); countChanged(); files.forEach((_, i) => wayOf.setW(i, 0)); wayOf.needsUpdate = true; play.classList.remove("on"); play.setAttribute("aria-label", "Play"); play.textContent = "\u25b6"; wake(false); };
  play.onclick = () => { if (player) { stopPlaying!(); return; } if (!written) { void tuneNow().then(() => play.click()); return; } if (!sound) soundButton.click(); const from = Number(slide.value) >= moments.length - 1 ? 0 : Number(slide.value); void (sound!.context as AudioContext).resume(); showsChange = true; document.body.classList.add("changing"); play.classList.add("on"); play.setAttribute("aria-label", "Stop"); play.textContent = "\u25a0"; player = sound!.play(written, from ? written.starts[from] : 0, strike, begun); wake(); };
  again = () => { if (player) { stopPlaying!(); play.click(); } };
  slide.oninput = () => { const k = Number(slide.value), on = Boolean(player); stopPlaying!(); show(k); if (on) play.click(); }; show(0);
}
// ---- a history: from day to day files come and go, and what stays moves only as far as what it is tied to has changed ----
let today = -1, coming = false, onward = 1;
/** The skins of the day before, on their way out. */
const ghosts: { folder: Folder; mesh: Mesh<BufferGeometry, ShaderMaterial>; shown: number; t: number }[] = [];
const wordsIn = (packed: string): Int16Array => new Int16Array(Uint8Array.from(atob(packed), letter => letter.charCodeAt(0)).buffer);
function goToDay(day: number): void {
  if (!data.days || !data.paths || day === today) return;
  const there = new Set<number>(), uses = new Map<number, number[]>(); for (const { came, left, uses: now } of data.days.slice(0, day + 1)) { for (const i of came) there.add(i); for (const i of left) there.delete(i); for (const [i, ...to] of now) uses.set(i, to); }
  // The building first: what it holds is placed about its middle.
  { const system = systems.find(each => each.root)!, room = data.days[day].room ?? 1; system.had = today === -1 ? room : system.share; if (room !== system.share) { system.share = room; system.size.copy(system.full.size).multiplyScalar(room); system.at.y = system.full.at.y - system.full.size.y / 2 * (1 - room); } }
  const fileAt = (i: number): File | undefined => byPath.get(data.paths![i]), before = new Set(files.filter(file => file.there)), root = systems.find(system => system.root)!.root!, spots = wordsIn(data.days[day].at), looseSpots = wordsIn(data.days[day].free ?? data.days[day].at), moved = new Set<Folder>(), counts = new Map(folders.map(folder => [folder, folder.count]));
  for (const file of files) { file.there = false; file.uses = []; file.usedBy = []; } for (const i of there) { const file = fileAt(i); if (file) file.there = true; }
  for (const i of there) { const from = fileAt(i); for (const j of uses.get(i) ?? []) { const to = fileAt(j); if (from && to?.there && to !== from) { from.uses.push(to); to.usedBy.push(from); } } }
  [...there].sort((a, b) => a - b).forEach((i, k) => { const file = fileAt(i); if (!file) return; const goal = new Vector3(spots[3 * k], spots[3 * k + 1], spots[3 * k + 2]).multiplyScalar(0.1 * root.scale).add(root.system.at); file.loose.set(looseSpots[3 * k], looseSpots[3 * k + 1], looseSpots[3 * k + 2]).multiplyScalar(0.1 * root.scale).add(root.system.at); file.from.copy(before.has(file) ? file.at : goalOf.lerpVectors(goal, file.loose, loosened())); if (!before.has(file) || file.home.distanceTo(goal) > 0.25 * (file.r + file.halo)) for (let folder: Folder | null = file.folder; folder; folder = folder.parent) moved.add(folder); file.home.copy(goal); if (!before.has(file)) file.at.copy(file.from); });
  for (const file of before) if (!file.there) { file.from.copy(file.at); file.loose.copy(file.at); file.home.copy(file.at); for (let folder: Folder | null = file.folder; folder; folder = folder.parent) moved.add(folder); }
  for (const folder of folders) { folder.count = 0; for (const file of folder.within) if (file.there) folder.count++; }
  // Each folder is as large as what is in it on this day, and its skin is made anew where anything in it came, left or moved.
  for (const folder of moved) {
    const inside = folder.within.filter(file => file.there); if (inside.length && folder.parent) { const c = inside.reduce((sum, file) => sum.add(file.home), new Vector3()).divideScalar(inside.length); let far = 0; for (let round = 0; round < 40; round++) { let most = inside[0]; far = 0; for (const file of inside) { const d = file.home.distanceTo(c) + file.r + file.halo; if (d > far) { far = d; most = file; } } c.lerp(most.home, 0.5 / (round + 2)); } folder.at.copy(c); folder.r = far + folder.off; }
    if (folder.mesh) { if (folder.mesh.visible) ghosts.push({ folder, mesh: folder.mesh, shown: folder.mesh.material.uniforms.uShown.value as number, t: 1 }); else { scene.remove(folder.mesh); } folder.mesh = null; } folder.rough = folder.smooth = null; folder.rim = null; folder.born = 0; folder.made++; if (!unbaked.includes(folder)) unbaked.push(folder);
  }
  void counts; changed.clear(); if (day > 0) for (const i of [...data.days[day].came, ...data.days[day].changed]) { const file = fileAt(i); if (file) changed.add(file); } countChanged();
  files.forEach((file, i) => wayOf.setW(i, changed.has(file) ? 1 : 0)); wayOf.needsUpdate = true; showsChange = day > 0; document.body.classList.toggle("changing", showsChange);
  if (systems.some(system => system.had !== system.share)) light(); if (today === -1) for (const file of files) { file.here = file.there ? 1 : 0; file.from.copy(file.home); file.at.copy(file.home); } today = day; coming = true; onward = 0; weave(); pores(); for (const folder of folders) if (folder.mesh) takeLight(folder); for (const system of systems) shineIn(system);
  if (held && !held.there) hold(null); else if (held) hold(held); wake();
}
/** Files come out of nothing at their place and go back into it, and those that stay drift to where they stand on this day. */
function arriving(dt: number): boolean {
  if (!coming) return false; coming = false; onward = Math.min(1, onward + dt / 900); raise(); placeFiles();
  for (const file of files) { const goal = file.there ? 1 : 0; if (file.here !== goal) { file.here = Math.max(0, Math.min(1, file.here + (goal ? dt : -dt) / 520)); coming = true; } where.setW(file.index, file.r * near01(file.here)); }
  for (const ghost of ghosts) { if (ghost.folder.count > 1 && !ghost.folder.mesh) continue; /* The old skin stays until there is a new one. */ ghost.t = Math.max(0, ghost.t - dt / 700); ghost.mesh.material.uniforms.uShown.value = ghost.shown * ghost.t; if (!ghost.t) { scene.remove(ghost.mesh); ghost.mesh.geometry.dispose(); ghost.mesh.material.dispose(); } }
  for (let i = ghosts.length - 1; i >= 0; i--) if (!ghosts[i].t) ghosts.splice(i, 1); for (const folder of folders) if (folder.born < 1 && folder.mesh) { folder.born = Math.min(1, folder.born + dt / 700); coming = true; }
  if (onward < 1 || ghosts.length) coming = true; where.needsUpdate = true; return true;
}
if (data.days) {
  const bar = document.getElementById("days")!, slide = bar.querySelector("input")!, name = bar.querySelector("output")!, play = bar.querySelector("button")!; let timer = 0; bar.hidden = false; slide.max = String(data.days.length - 1);
  const show = (day: number): void => { goToDay(day); slide.value = String(day); const { name: words, came, left, changed: touched } = data.days![day]; name.textContent = words; name.title = `${came.length} came, ${left.length} left, ${touched.length} changed`; };
  const stop = (): void => { clearInterval(timer); timer = 0; player?.stop(); player = null; play.classList.remove("on"); play.setAttribute("aria-label", "Play"); play.textContent = "\u25b6"; };
  slide.oninput = () => { stop(); show(Number(slide.value)); };
  play.onclick = () => { if (timer) { stop(); return; } if (today === data.days!.length - 1) show(0); play.classList.add("on"); play.setAttribute("aria-label", "Stop"); play.textContent = "\u25a0"; if (sound && written) { const score = written; timer = 1; void (sound.context as AudioContext).resume(); const from = today <= 0 ? 0 : today; player = sound.play(score, from ? score.starts[from] : 0, () => undefined, k => { show(k); if (k === data.days!.length - 1) setTimeout(() => { if (today === k) stop(); }, 1000 * (score.length - score.starts[k])); }); wake(); return; } timer = window.setInterval(() => { if (today >= data.days!.length - 1) stop(); else show(today + 1); }, data.days!.length > 20 ? 1900 : 2300); };
  setTimeout(() => show(0)); stopPlaying = () => { if (timer) stop(); }; again = () => { if (player) { stop(); play.click(); } };
}
const unbaked = [...folders], begunAt = performance.now();
/** Whether a skin is still to be made. In a history, where every day has its own, only those are made finely that look large. */
const owing = (folder: Folder): boolean => !data.days || !folder.rough || folder.px > 42, owed = (): boolean => unbaked.some(owing);
declare const SKINS: string; const skinCode = URL.createObjectURL(new Blob([SKINS], { type: "text/javascript" }));
/** Those who work out skins beside the page, each with the few it has in hand: a picture may take longer to draw than a skin to make, and nobody waits for the next. */
const makers = Array.from({ length: Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 2)) }, () => { const maker = { worker: new Worker(skinCode), busy: [] as { folder: Folder; rough: boolean; from: number }[] }; maker.worker.onmessage = ({ data }: MessageEvent<SkinMade[]>) => { const had = maker.busy; maker.busy = []; had.forEach(({ folder, rough, from }, i) => { if (from !== folder.made) return; putOn(folder, rough, data[i]); if (folder.smooth) unbaked.splice(unbaked.indexOf(folder), 1); dirty = true; }); wake(); feed(); }; return maker; });
function feed(): void {
  const inHand = new Set(makers.flatMap(({ busy }) => busy.filter(({ folder, from }) => from === folder.made).map(({ folder }) => folder))), next = unbaked.filter(folder => owing(folder) && !inHand.has(folder)).sort((a, b) => Number(Boolean(a.rough)) - Number(Boolean(b.rough)) || b.px - a.px || a.depth - b.depth);
  for (const maker of makers) if (!maker.busy.length) { const order: SkinAsked[] = []; let work = 0; while (next.length && work < 1) { const folder = next.shift()!, asked = skinFor(folder); if (!asked) { unbaked.splice(unbaked.indexOf(folder), 1); continue; } maker.busy.push({ folder, rough: asked.rough, from: folder.made }); order.push({ files: asked.files, options: asked.options }); work += asked.rough ? 0.08 : 0.3; } if (order.length) maker.worker.postMessage(order); }
  if (!owed()) document.documentElement.dataset.ready ??= String(Math.round(performance.now() - begunAt));
}
function resize(): void { plans.clear(); for (const map of frames) map.asked = map.shown = ""; if (frames[0].standing) more(); width = view.clientWidth; height = view.clientHeight; renderer.setSize(width, height, false); over.width = width * devicePixelRatio; over.height = height * devicePixelRatio; wake(); }
addEventListener("resize", resize);
build(); pores(); weave(); light(); resize(); Object.assign(eye, home()); { const root = data.days && systems.find(system => system.root); if (root) Object.assign(eye, { at: root.at.clone(), span: root.root!.r * 1.8 }); } aim(); decide(); eyeOpen.value = wanted;
// The graphics card makes ready for everything it will be asked to draw before anyone goes anywhere: one picture with all of it on.
{ if (folders[0]) bake(folders[0]); const all: Mesh[] = []; scene.traverse(each => { if (each instanceof Mesh) all.push(each); }); const was = all.map(each => each.visible); for (const each of all) { each.visible = true; each.frustumCulled = false; } renderer.render(scene, camera); all.forEach((each, i) => { each.visible = was[i]; }); }
wake();
if (data.page) frames.forEach((map, i) => { map.element.src = addressOf(data.trips[0]?.stops[i]?.file ?? files[0].path); });
Object.assign(window, { trial: { eye, files, folders, systems, pace, fly, around, home, goTo, plans, before, commonOf, state: () => ({ flat, flatGoal, held: held?.path, frames: frames.map(({ standing, asked, shown, live }) => ({ standing, asked, shown, live })) }), byPath, folderBy, renderer, hold, scene, camera, wake, ride, grasp, desk, render, tuneNow, piece: () => ({ written, settled }), sound: () => sound, curves: () => curves, wires: () => strung.map(wire => ({ wire, spot: onScreen(onCurve(wire.over, 0.5)) })), plant: (to: Form) => { form = to; build(); light(); wake(); } } });

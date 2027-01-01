/**
 * The one scene (since 2026-12-30): the World Map, every system's folders and every file stand under one camera, so that going
 * nearer is all there is to going in. Nothing is laid out while one looks. A skin is closed while it looks small and opens as it
 * comes to fill the window, and closes again on the way out, so how near one is decides everything that is shown. Here are its
 * camera, its picture, its names, the hand on it, its stories, its calendar and what one hears of it.
 */
import { AlwaysDepth, Box3, Ray, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, DataUtils, DoubleSide, EdgesGeometry, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LineBasicMaterial, LineSegments, Matrix3, Mesh, NoBlending, NormalBlending, PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, type ShaderMaterial, Vector3, Vector4, WebGLRenderer } from "three";


import { landmarksOf, stirOf } from "@live-documentation/engine/live-docs/history/stir";
import type { ToldStep } from "@live-documentation/engine/live-docs/story";

import { showCopied } from "../copy/clipboard";
import { standsAbove } from "../dom";
import { activePalette, rgba, sceneOf } from "../palette";
import { isEditableKeyboardTarget } from "../panels/map-help";
import { bakeBodySdf, type BodySdfNode, type BodySdfOptions } from "../views/forceGraphMembraneSdf";
import { pathOutline, sampleOutline } from "../views/perspectiveGeometry";
import { webglByProcessor } from "../views/webgl-support";
import type { Glance, SceneAddress } from "./address";
import { skinAt } from "./arrange/grow";
import { bearingOn, type Own } from "./bearing";
import { cardIn, leads, leaves, list, says, side as sideOf, sides } from "./card";
import { Footing } from "./footing";
import { Graphics, type Wish } from "./graphics";
import type { Going } from "./graphics-panel";
import { largestOf } from "./landmarks";
import { FILLS, PALE, shineOf, beside, DAY, glowOf, handDown, lightness, NIGHT, openRoom, own, reaches, shine, WIDEST, type Body, type Neighbour, type Point, type Rgb, type Room, type Window } from "./light";
import type { Drawn, MapHost } from "./maps";
import { paint, signsOf, type Painted, type Sign } from "./marks";
import { Newcomer, Plot, snapped, type Progress } from "./newcomer";
import type { Asked, Page, Shown } from "./page";
import type { SceneData, SlimFolder, SlimLink } from "./payload";
import { apart, roomFor, SPOT, stopOf, type Ground } from "./place";
import { facing, nearTurn } from "./ride";
import { growth, keyOf, laid, meetings, runners, shapeUnder, type Beneath, type Curve, type Laid } from "./roots";
import { balls as ballMaterialOf, bonds as bondsOf, change, clouds as cloudsOf, eyeOpen, glare, type Holes, least, near, outside, pluck, PORES, RIM, shade, shaft, skin, pool as poolOf, roots as rootsOf, sunColour, swell, through, walls, web as webOf } from "./shaders";
import type { SkinAsked, SkinMade } from "./skins";
import type { Moment, Note, Ring } from "./sound/cadence";
import { Desk } from "./sound/desk";
import type { Piece } from "./sound/estate";
import { KINDS as VOICE_OF, momentsOf } from "./sound/heard";
import { Instrument, LEAD, PIPES, render, type Player } from "./sound/instrument";
import { Keeper } from "./sound/keep";
import { matterOf, slicesOf } from "./sound/matter";
import { tubeOf } from "./sound/piece";
import { songOf } from "./sound/song";
import type { Length, Matter, Speed, Wanted, Written } from "./sound/tuner";
import { turnedTo, footOf, inSight, lens, wholeOf as boardWhole, type Patch } from "./stand";
import { timeIn } from "./time";
import { dimmed, DIMMED, hopsOf, pressOn, REST, wayLight, withHops, type Looked, type Subject, type Trail } from "./trail";
import { Bubbles, specks, type Vent } from "./water";

/** A silhouette from where one stands: its middle, and how far it reaches at each bearing, on the plane one looks at. */
interface Rim { key: string; at: Point; wide: Float32Array }
interface Folder { path: string; name: string; at: Vector3; r: number; count: number; depth: number; parent: Folder | null; system: System; slim: SlimFolder; scale: number; open: number; /** How far one has gone into it, and not only come up to it: only then does the rest of the room grow quiet. */ sunk: number; light: number; px: number; mesh: Mesh<BufferGeometry, ShaderMaterial> | null; /** Its shape as one sees it from afar, and from near. */ rough: BufferGeometry | null; smooth: BufferGeometry | null; /** How often it has been given a new shape to have: one that is worked out for an earlier one is let go. */ made: number; /** All that is in it at any depth, and how far its skin stands off from them. */ within: File[]; off: number; /** How far the place one looks at is from the nearest file in it. */ gap: number; body: Body; bright: number; pores: Pore[]; heed: number; aside: number; entered: number; /** How far its skin has come out, on a new day; and how much it counts from where one is: whole for one that can be gone into next, and less for each skin in between. */ born: number; rank: number; rim: Rim | null }
/** A hole in a skin: which way, whether out of it or into it, how wide, whom it leads to, by how many uses, and how far off the skin is there. */
interface Pore { at: Vector3; out: boolean; wide: number; to: { who: Folder | File | Vector3; count: number }[]; count: number; far: number }
interface File { /** The cloud round it, by how many use it; and where it stands by use alone, with no folders. */ halo: number; loose: Vector3; /** Where it stood the day before. */ from: Vector3; /** How far it has come in, from 0 where it is not there on this day to 1. */ here: number; there: boolean; home: Vector3; heed: number; cloud: number; path: string; name: string; at: Vector3; r: number; folder: Folder; kind: string; names: string[]; count: number; uses: File[]; usedBy: File[]; words: string; light: number; px: number; index: number; body: Body; /** How large it is in the end, and how large it was drawn on the day before this one. */ full: number; was: number }
interface System { name: string; kind?: string; about?: string; links?: SlimLink[]; /** How much light it has, among what one looks at on the board. */ heed: number; at: Vector3; size: Vector3; /** The largest it ever is, and where its middle is then; what share of that it has, and had the day before. */ full: { at: Vector3; size: Vector3 }; share: number; had: number; shadow: Mesh | null; /** Where in its room what changed shines from, and how strongly: the walls follow it slowly. */ gleam: Vector4; sealed: boolean; form: string; root: Folder | null; open: number; /** How far its walls clear because it is pointed at: whoever sees in knows that one can go in. */ peek: number; px: number; shell: Mesh<BufferGeometry, ShaderMaterial>; edges: LineSegments; inside: Mesh<BufferGeometry, ShaderMaterial> | null; windows: Window[]; room: Room | null; /** What its glass mirrors. */ around: DataTexture | null; bright: number; shafts: { mesh: Mesh<BufferGeometry, ShaderMaterial>; file: File }[]; floor: Rgb; /** What it stands on over all days, and on this one. */ ground: Footing | null; stands: Beneath[]; /** What its roots were planted for. */ planted: string; under: Mesh<InstancedBufferGeometry, ShaderMaterial> | null; /** The light its roots throw on the board, and on its own underside. */ pools: Mesh<PlaneGeometry, ShaderMaterial>[]; busy: number; /** What a reader could not make whole here, and how it is painted on the ground. */ signs: Sign[]; painted: Painted | null }
type Thing = Folder | File | System;

/** Who scans a folder for a new building: it asks the person for one, tells how far it has got, and gives what was read to whoever joins it to the rest. */
export interface Newcomers { ask(at: { x: number; z: number }, panel: HTMLElement, tell: (progress: Progress) => void, off: () => void): void }
/** How a scene is opened: the page round it, where one stands, and what was on. */
export interface Given {
  page: Page; newcomers?: Newcomers;
  stand?: { at: [number, number, number]; span: number; turn: number; lift: number };
  /** Or what one was at before: a file, a folder, a building by its name, or null for the whole board. */
  from?: string | null;
  /** And how one looks at that, against all of it. */
  eye?: Glance;
  /** What was pressed on the board by then, by name, the last of it last. */
  kept?: readonly string[];
  /** One has followed a link: then the whole is seen first, and from there one is taken in to where the link leads. */
  arrives?: boolean;
  /** A file one begins at opens onto its 2D map. */
  down?: boolean;
  /** Goes down to no 2D map. */
  above?: boolean;
  /** How finely it is drawn. */
  wish?: Wish;
  /** The day of the history that is shown first, as 2026-11-20. */
  day?: string;
  night?: boolean; sound?: boolean; /** Every way between two buildings is drawn. */ lines?: boolean; /** The bar of time stays away until it is asked for. */ timeless?: boolean;
  /** Whether files of a kind are to be shown: the boxes in the page's key. All of them, where nobody says. */
  kinds?: (kind: string) => boolean;
  /** Goes to this building once the scene stands: it has just come. */
  toward?: string;
  /** The 2D maps it leads down to. */
  maps?: MapHost[];
}
/** An open scene. */
export interface OpenScene {
  close(): void;
  /** Fulfilled once its first picture is there. */
  readonly ready: Promise<void>;
  /** What can be done and what is on, and how to ask for it. */
  shown(): Shown; readonly ask: Asked;
  /** How its pictures come: how many a second, what one costs, and how large it is. */
  going(): Omit<Going, "wish">;
  /** Where one is, as a link says it; on the way somewhere, where that is or else where one was last at rest. */
  place(): SceneAddress; onTheWay(): boolean;
  /** The same with how one looks at it, for somebody who is to see just this. */
  sight(): SceneAddress;
  /** Whether one stays above the 2D maps. */
  above(): boolean;
  /** Goes to a file, a folder or a building, or with nothing named to the whole board; and to a day. */
  goTo(path: string | null, eye?: Glance): boolean; /** Has just these pressed on the board, and the last of them open; and goes to them, unless one is to stay where one is. */ keep(names: readonly string[], still?: boolean): void; toDay(day: string | undefined): void;
  /** Which file the 2D map is at now, while one is in it. */
  at(path: string): void;
  /** Out of the 2D map. */
  up(): void;
  /** How far one is in it, from 0 to 1. */
  flat(): number;
  /** The ground every building takes. */
  ground(): (Ground & { name: string })[];
  /** The picture as it is now, to stand in for the scene while another is made. */
  still(): HTMLCanvasElement;
  /** What a test or a film asks of it. */
  api: Record<string, unknown>;
}
/** The code of those who work beside the page, as text: the build puts it here. */
declare const TUNER: string, SKINS: string;

/** Opens the one scene on the page. */
export function openScene(data: SceneData, root: ShadowRoot, given: Given): OpenScene {
const over1 = new AbortController(), { signal } = over1, { page } = given; let gone = false;
const SCENE = sceneOf(activePalette()), { kinds: KINDS, boards: BOARDS, offers: OFFERS, uses: USES, plane: PLANE } = SCENE, stage = root.getElementById("stage")!;
let night = given.night ?? false; const board = (): typeof BOARDS.day => night ? BOARDS.night : BOARDS.day;
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

// ---- everything there is, placed once ----
const DARK = { all: [0, 0, 0] as Rgb, side: [0, 0, 0] as Rgb, way: [0, 1, 0] as Point };
const folders: Folder[] = [], files: File[] = [], systems: System[] = [], byPath = new Map<string, File>(), folderBy = new Map<string, Folder>();
for (const source of data.systems) {
  const [cx, cy, w, d, h, z0] = source.box, at = new Vector3(cx, z0 + h / 2, cy), size = new Vector3(w, h, d);
  const system: System = { name: source.name, kind: source.kind, about: source.about, links: source.links, heed: 1, at, size, full: { at: at.clone(), size: size.clone() }, share: 1, had: 1, shadow: null, gleam: new Vector4(), sealed: source.sealed, form: source.form, root: null, open: 0, peek: 0, px: 0, shell: null!, edges: null!, inside: null, windows: source.windows ?? [], room: null, around: null, bright: 1, shafts: [], floor: [1, 1, 1], ground: source.ground ? new Footing(source.ground, data.packages ?? [], data.versions ?? []) : null, stands: [], planted: "", under: null, pools: [], busy: 1, signs: source.marks ? signsOf(source.marks) : [], painted: null };
  systems.push(system);
  const place = (slim: SlimFolder, middle: Vector3, scale: number, parent: Folder | null, depth: number): Folder => {
    const folder: Folder = { path: slim.p, name: slim.n || source.name, at: middle, r: slim.r * scale, count: slim.c, depth, parent, system, slim, scale, open: 0, sunk: 0, light: 1, px: 0, mesh: null, rough: null, smooth: null, made: 0, within: [], off: skinAt(slim.h) * scale, gap: 0, body: { at: [middle.x, middle.y, middle.z], r: slim.r * scale, file: false, glow: [0, 0, 0], lit: DARK, inner: [] }, bright: 1, pores: [], heed: 1, aside: 1, entered: parent ? 0 : 1, born: 1, rank: 1, rim: null };
    folders.push(folder); folderBy.set(`${source.name}:${slim.p}`, folder);
    for (const [x, y, z, r, what] of slim.u) {
      const there = new Vector3(x, y, z).multiplyScalar(scale).add(middle);
      if (typeof what === "number") {
        const [path, kind, count, names, , words, cloud, halo, loose] = data.files[what], ball = (r - halo) * scale;
        const file: File = { halo: halo * scale, loose: new Vector3(...loose).multiplyScalar(scale).add(at), from: there.clone(), here: 1, there: true, home: there.clone(), heed: 1, cloud, path, name: path.split("/").pop()!, at: there, r: ball, folder, kind, names, count, uses: [], usedBy: [], words, light: 1, px: 0, index: files.length, body: { at: [there.x, there.y, there.z], r: ball, file: true, glow: [0, 0, 0], lit: DARK, inner: [] }, full: ball, was: ball };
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
function countChanged(): void { changedIn.clear(); for (const file of changed) if (file.there) { for (let folder: Folder | null = file.folder; folder; folder = folder.parent) changedIn.set(folder, (changedIn.get(folder) ?? 0) + 1); changedIn.set(file.folder.system, (changedIn.get(file.folder.system) ?? 0) + 1); } }
countChanged();
const goldOf = (thing: Folder | System): number => { const count = changedIn.get(thing); if (count && goes_on) return 0.08 + 0.92 * Math.sqrt(count / Math.max(1, "root" in thing ? thing.root!.count : thing.count)); return count ? 0.24 + 0.76 * Math.min(1, Math.log(count) / Math.log(50)) : 0; };
let showsChange = false;
/** Whether change is what the page goes through, day by day or one after another: then it does not dim all the rest anew each time. */
const goes_on = Boolean(data.days || data.moments);
const deepest = Math.max(0, ...folders.map(folder => folder.depth));

// ---- the scene ----
const canvas = root.getElementById("scene") as HTMLCanvasElement, over = root.getElementById("lines") as HTMLCanvasElement, labels = root.getElementById("labels")!;
let pen = over.getContext("2d")!;
/** Whether pictures are made by the processor, for want of a graphics card. The window itself needs no smooth edges: pictures are drawn beside it (graphics.ts). */
const byHand = webglByProcessor(), renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); const graphics = new Graphics(renderer, byHand); graphics.wish = given.wish ?? "auto";
const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.01, 1e5);
const ground = new Group(); scene.add(ground);
const holesOf = (list: readonly Window[]): Holes => { const fill = (of: (window: Window) => Vector4): { value: Vector4[] } => ({ value: Array.from({ length: 12 }, (_, i) => list[i] ? of(list[i]) : new Vector4()) }); return { uAt: fill(w => new Vector4(...w.at, w.wide)), uOut: fill(w => new Vector4(w.out[0], w.round ? -1 : w.panes, w.out[2], w.high)), uHoles: { value: Math.min(12, list.length) }, uThick: { value: 3.2 } }; };
const TILE = 40;
/** How tall the numbers on the ground are: so that they can be read when the whole board is in sight. */
const lettering = Math.max(11, 0.021 * Math.max(...[0, 2].map(k => { const along = data.systems.map(({ box }) => box[k ? 1 : 0]); return Math.max(...along) - Math.min(...along); }), 420));
/** They lie before the side of a building that faces whoever looks, and are read from there. */
function layMarks(): void {
  const quarter = Math.round((eye.turn - Math.PI / 4) / (Math.PI / 2)) * Math.PI / 2, [s, c] = [Math.sin(quarter), Math.cos(quarter)];
  for (const { painted, full: { at, size }, open, share, heed } of systems) { if (!painted) continue; const { mesh, wide, high } = painted, off = (Math.abs(s) > 0.5 ? size.x : size.z) / 2 * share + high * 0.72 + 8, half = (Math.abs(s) > 0.5 ? size.z : size.x) / 2 * share, along = Math.min(0, wide / 2 - half); mesh.rotation.y = quarter; mesh.position.set(at.x + s * off + c * along, boardAt(at.x, at.z) - 0.1, at.z + c * off - s * along); mesh.material.opacity = isNow() ? (1 - smooth(0, 0.3, flat)) * (1 - 0.7 * open) * heed ** 1.5 : 0; mesh.visible = mesh.material.opacity > 0.02; }
}
/** The number under the pointer, and before which building. */
function markAt(x: number, y: number): { system: System; sign: Sign } | null {
  const ray = scratch.clone().copy(forward).multiplyScalar(perUnit).addScaledVector(side, x - width / 2).addScaledVector(up, height / 2 - y); if (ray.y >= 0) return null;
  for (const system of systems) { if (!system.painted?.mesh.visible) continue; const { mesh, wide, high, signs } = system.painted, p = camera.position.clone().addScaledVector(ray, (mesh.position.y - camera.position.y) / ray.y).sub(mesh.position), [s, c] = [Math.sin(mesh.rotation.y), Math.cos(mesh.rotation.y)], u = (p.x * c - p.z * s) / wide + 0.5, v = (p.x * s + p.z * c) / high; if (u < 0 || u > 1 || Math.abs(v) > 0.6) continue; const hit = signs.find(({ from, to }) => u >= from && u <= to); if (hit) return { system, sign: hit.sign }; } return null;
}
/** The parts of the board, each with the buildings on it, and how much light it has. */
const parts = data.regions.map(region => { const { x, y, w, d } = region.rect; return { region, own: systems.filter(({ full: { at } }) => at.x > x && at.x < x + w && at.z > y && at.z < y + d), slabs: [] as Mesh[], /** Its edge, for whoever looks up at the board from below, from where the ground is not drawn. */ frame: null as LineSegments | null, heed: 1 }; });
/** The board, the buildings with their windows, and the walls inside, by day or by night. */
function build(): void {
  const colours = board(); scene.background = new Color(colours.page); for (const old of [...ground.children]) { ground.remove(old); old.traverse(each => { if (each instanceof Mesh || each instanceof LineSegments) { (each.geometry as BufferGeometry).dispose(); for (const one of [each.material].flat() as ShaderMaterial[]) one.dispose(); } }); }
  const slab = (x: number, y: number, w: number, d: number, up: number, colour: string, order: number, alpha = 1): Mesh => { const mesh = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), outside(colour, { alpha, page: colours.page })); mesh.position.set(x + w / 2, up, y + d / 2); mesh.renderOrder = order; ground.add(mesh); return mesh; };
  // The ground is drawn before all else, sheet by sheet. Where that of one part reaches over that of another at the same height the later lies on the earlier, whole and with its rim: told apart by their depth, both would show in teeth.
  parts.forEach((part, i) => { const { rect, tint, depth } = part.region, order = -50 + depth + i / 500; part.slabs = [slab(rect.x - 16, rect.y - 16, rect.w + 32, rect.d + 32, depth * 0.5, colours.rim, order), slab(rect.x, rect.y, rect.w, rect.d, depth * 0.5 + 0.2, colours.tints[tint] ?? colours.tints.grey, order + 1e-3)]; for (const { material } of part.slabs) (material as ShaderMaterial).depthFunc = AlwaysDepth; part.frame = new LineSegments(new EdgesGeometry(new PlaneGeometry(rect.w + 16, rect.d + 16).rotateX(-Math.PI / 2)), new LineBasicMaterial({ color: colours.edge, transparent: true, opacity: 0.55 })); part.frame.position.set(rect.x + rect.w / 2, depth * 0.5, rect.y + rect.d / 2); part.frame.visible = false; ground.add(part.frame); });
  for (const system of systems) {
    const { sealed, full: { at, size } } = system, round = system.form === "tank", geometry = round ? new CylinderGeometry(size.x / 2, size.x / 2, size.y, 64) : new BoxGeometry(size.x, size.y, size.z), holes = holesOf(system.root ? system.windows : []);
    system.shell = new Mesh(geometry, outside(sealed ? colours.sealed : colours.face, { lit: true, holes, page: colours.page })); system.edges = new LineSegments(new EdgesGeometry(geometry, 30), new LineBasicMaterial({ color: sealed ? colours.sealedEdge : colours.edge, transparent: true }));
    system.shell.renderOrder = 60; system.edges.renderOrder = 61; for (const part of [system.shell, system.edges]) { part.position.copy(at); ground.add(part); }
    // A building hangs over the board by the length of its roots: the higher, the softer the shade under it.
    { const soft = Math.min(0.42 * size.x, 0.1 * size.x + 0.5 * (floorOf(system) - boardAt(at.x, at.z))), mesh = system.shadow = new Mesh(new PlaneGeometry(size.x + 2 * soft, size.z + 2 * soft).rotateX(-Math.PI / 2), shade(colours.shadow, colours.shade, size.clone().multiplyScalar(0.5), soft, round)); mesh.position.set(at.x + 10, 1.6, at.z + 10); mesh.renderOrder = -20; ground.add(mesh); }
    system.painted = system.signs.length ? paint(system.signs, lettering, night) : null; if (system.painted) ground.add(system.painted.mesh);
    if (system.root) { system.inside = new Mesh(geometry.clone(), walls(null, size.clone().multiplyScalar(0.5), round, holes)); system.inside.position.copy(at); system.inside.renderOrder = -10; ground.add(system.inside); }
  }
  plant(); raise();
}
/** Makes a building as large as it is by now, on the ground where it stands. */
function raise(): void {
  for (const system of systems) { if (system.share === 1 && system.had === 1) continue; const { full, had, share } = system, g = mix(had, share, near01(onward)), y = full.at.y - full.size.y / 2 * (1 - g); for (const mesh of [system.shell, system.edges, system.inside]) if (mesh) { mesh.scale.setScalar(g); mesh.position.y = y; } system.shadow?.scale.set(g, 1, g); }
  wire();
}
/**
 * What each system stands on, from under its building up into its room, and along the board to where several stand on the
 * same. One package is one piece of it. Its light is by how many files use it, inside and out, and falls on the board by night.
 */
let curves: Curve[] = [], runs: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null; const floorOf = (system: System): number => system.at.y - system.size.y / 2;
/** A curve as one mesh draws it: whether it stands up in a room, and in which building's mesh, or in that of the board. */
interface Rooted { curve: Curve; room: boolean; house: System | null }
/** What a mesh of them draws, and from what to what each goes while one day becomes another. */
interface Planted { list: Curve[]; all: (Rooted & { from: Laid; to: Laid; gone: boolean })[]; busy: [number, number] }
/** Where the roots of several meet, on all days in one place; found once, when the first is planted. */
let meets: ReturnType<typeof meetings> | null = null;
/** Whether all of it is as it is to be on this day, or still on its way there. */
let arrived = true;
/** What fades out on the ground while something else fades in. */
let fading: { mesh: Mesh<PlaneGeometry, ShaderMaterial>; much: number }[] = [];
const boardAt = (x: number, z: number): number => 2.4 + 0.5 * Math.max(0, ...data.regions.filter(({ rect }) => x > rect.x - 16 && x < rect.x + rect.w + 16 && z > rect.y - 16 && z < rect.y + rect.d + 16).map(({ depth }) => depth));
const strip = ((): { points: BufferAttribute; index: number[] } => { const steps = 14, points: number[] = [], index: number[] = []; for (let i = 0; i <= steps; i++) { points.push(i / steps, -1, 0, i / steps, 1, 0); if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); } return { points: new BufferAttribute(new Float32Array(points), 3), index }; })();
function meshOf(list: readonly { curve: Curve; room: boolean; long?: number; fresh?: boolean }[], dark: string, busy: number, colour = board().root): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const geometry = new InstancedBufferGeometry(); geometry.setAttribute("position", strip.points); geometry.setIndex(strip.index); geometry.instanceCount = list.length;
  const fill = (name: string, of: (one: (typeof list)[number], i: number) => readonly number[], from = 0): void => { const all = new Float32Array(4 * list.length); list.forEach((one, i) => { const own = of(one, i); for (let n = 0; n < 4; n++) all[4 * i + n] = own[from + n]; }); geometry.setAttribute(name, new InstancedBufferAttribute(all, 4)); }, holding = new Set(list.map(({ curve }) => curve.on)), ways = list.map(({ curve }) => laid(curve));
  ["a", "b", "c", "d"].forEach((name, k) => fill(name, (_, i) => ways[i], 4 * k)); fill("how", ({ curve, room, long = 0, fresh = false }) => [(room ? 1 : 0) + (fresh ? 2 : 0), curve.open ? -1 : holding.has(curve) ? 0 : 1, 0, long]);
  const mesh = new Mesh(geometry, rootsOf(new Color(dark), new Vector3(...linear(colour)), new Vector3(...PALE))); mesh.material.uniforms.uNight.value = night ? 1 : 0; mesh.material.uniforms.uBusy.value = busy; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.userData = { list: list.map(({ curve }) => curve) }; return mesh;
}
/** What bubbles rise from in each room, until another day. */
const sources = new Map<System, readonly Vent[]>();
/** How strongly all of a system's packages together shine: as many as seven at their brightest, and past that no more than those, however many there are. */
const together = (stands: readonly Beneath[]): number => Math.min(1, 7 / Math.max(1, stands.reduce((sum, { used }) => sum + shineOf(used), 0)));
/** The packages that systems have asked for since the day before, each with where its name belongs: at its end below, or for whoever is in the room at the top of its stem. */
let fresh: { system: System; id: string; root: Beneath; spot: (inside: boolean) => Vector3 }[] | null = null;
const freshRoots = (): NonNullable<typeof fresh> => fresh ??= systems.flatMap(system => { const came = new Set(system.ground?.turnedOn(groundDay()).came); return came.size ? curves.filter(({ on, room, root }) => on === null && !room && came.has(root.name) && system.stands.includes(root)).slice(0, 12).map(({ id, root, to, from }) => ({ system, id, root, spot: (inside: boolean) => inside ? new Vector3(from[0], from[1] + root.high * system.size.y, from[2]) : new Vector3(...to) })) : []; });
/** Whether a building stands before a place, as one looks at it. */
const sight = new Ray(), block = new Box3(), met = new Vector3();
function walled(at: Vector3): boolean { const far = at.distanceTo(camera.position); sight.set(camera.position, met.copy(at).sub(camera.position).normalize().clone()); return systems.some(({ at: middle, size, open, share }) => open < 0.5 && share > 0.01 && sight.intersectBox(block.setFromCenterAndSize(middle, size), met) !== null && met.distanceTo(camera.position) < far - 1); }
/** Which day the ground is asked about: where no days are known there is one. */
const groundDay = (): number => data.days ? today < 0 ? data.days.length - 1 : today : 0;
/** What a building's roots follow from: how many changes there were under it by a day, and how large it is on that day. */
const plantedAs = ({ ground: own, share }: System, day: number): string => own ? `${own.changesBy(day)} ${share}` : "";
/** Every curve as it is drawn at this moment. */
function drawnNow(): Map<string, Rooted & { at: Laid }> {
  const now = new Map<string, Rooted & { at: Laid }>(), t = near01(onward); for (const mesh of [...systems.map(({ under }) => under), runs]) if (mesh) for (const { from, to, gone, ...one } of (mesh.userData as Planted).all) if (!gone || onward < 1) now.set(one.curve.id, { ...one, at: from === to ? to : from.map((v, i) => mix(v, to[i], t)) }); return now;
}
/** Plants all of it as it is on this day; on the way from another day what is new grows from there, and what is gone draws back. */
function plant(growing = false): void {
  const dark = night ? PLANE.rootEdge : board().edge, day = groundDay(), /* Where nothing came, went or grew, and nothing was marked as new, all of it stays as it is. */ stays = new Set(growing && arrived ? systems.filter(system => system.planted === plantedAs(system, day)) : []), was = growing ? drawnNow() : new Map<string, Rooted & { at: Laid }>(), busy = new Map(systems.map(system => [system, system.busy]));
  for (const { under } of stays) if (under) { const own = under.userData as Planted; for (const one of own.all) one.from = one.to; own.busy = [own.busy[1], own.busy[1]]; }
  for (const { mesh } of fading) ground.remove(mesh); if (!growing) for (const { pools } of systems) for (const mesh of pools) ground.remove(mesh); fading = growing ? systems.flatMap(system => stays.has(system) ? [] : system.pools.map(mesh => ({ mesh, much: mesh.material.uniforms.uMuch.value as number }))) : []; for (const mesh of [...systems.map(system => stays.has(system) ? null : system.under), runs]) if (mesh) { ground.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
  meets ??= meetings(systems.map(({ name, full: { at, size }, ground: own }) => ({ name, at: [at.x, at.z], half: [size.x / 2, size.z / 2], ever: own?.ever([size.x / 2, size.z / 2]) ?? [] })));
  for (const system of systems) if (!stays.has(system)) { system.planted = plantedAs(system, day); system.stands = system.ground && system.share > 0.01 ? system.ground.stands(day, [system.size.x / 2, system.size.z / 2]) : []; system.busy = together(system.stands); system.under = null; system.pools = []; }
  const hung = systems.map(system => stays.has(system) ? (system.under?.userData as Planted | undefined)?.list.filter(curve => !curve.room) ?? [] : shapeUnder(system.name, system.stands, [system.at.x, floorOf(system), system.at.z], floorOf(system) - boardAt(system.at.x, system.at.z), system.ground?.deep ?? 1)), along = runners(meets, hung, boardAt, i => floorOf(systems[i]), i => systems[i].share > 0.01);
  const next: Rooted[] = [...hung.flatMap((list, i) => list.map((curve): Rooted => ({ curve, room: false, house: systems[i] }))), ...hung.flatMap((list, i) => list.flatMap((own): Rooted[] => own.on ? [] : [{ curve: stays.has(systems[i]) ? was.get(`in ${own.id}`)!.curve : stemOf(systems[i], own), room: true, house: systems[i] }])), ...along.map((curve): Rooted => ({ curve, room: false, house: null }))]; curves = next.map(({ curve }) => curve);
  const all = growth(was, next), newOnes = new Set(data.days && growing ? systems.flatMap(({ name, ground: own }) => own?.fresh(day).map(id => `${name} ${id}`) ?? []) : []);
  const meshFor = (house: System | null, list: Planted["all"], much: number): typeof runs => { if (!list.length) return null; const mesh = meshOf(list.map(({ curve, room }) => ({ curve, room, fresh: newOnes.has(curve.id.replace(/^(?:in|along) /u, "")) })), dark, much); if (house && list.some(({ curve }) => newOnes.has(curve.id.replace(/^(?:in|along) /u, "")))) house.planted = ""; Object.assign(mesh.userData, { all: list, list: list.filter(({ gone }) => !gone).map(({ curve }) => curve), busy: [house ? busy.get(house)! : 1, much] } satisfies Partial<Planted>); ground.add(mesh); return mesh; };
  for (const [i, system] of systems.entries()) {
    if (stays.has(system)) continue; system.under = meshFor(system, all.filter(({ house }) => house === system), system.busy); if (!hung[i].length) continue; const { at, size } = system, floor = floorOf(system);
    // What falls on the board, and on the underside.
    const N = 24, wide = night ? 2 : 1.35, texels = new Uint16Array(N * N * 4), lamps = hung[i].filter(curve => curve.on === null && curve.glow[0] > 0), high = 0.24 * size.x;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = at.x + ((i + 0.5) / N - 0.5) * size.x * wide, z = at.z + ((j + 0.5) / N - 0.5) * size.z * wide, edge = 1 - smooth(0.55, 1, 2 * Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5)); let sum = 0; for (const lamp of lamps) sum += lamp.glow[0] / (1 + ((lamp.to[0] - x) ** 2 + (lamp.to[2] - z) ** 2) / high ** 2) ** 1.5; for (let c = 0; c < 3; c++) texels[4 * (j * N + i) + c] = DataUtils.toHalfFloat(PALE[c] * sum * system.busy * edge); texels[4 * (j * N + i) + 3] = DataUtils.toHalfFloat(1); }
    const light = new DataTexture(texels, N, N, RGBAFormat, HalfFloatType); light.minFilter = light.magFilter = LinearFilter; light.needsUpdate = true;
    system.pools = [false, true].map(below => { const mesh = new Mesh(new PlaneGeometry(size.x * (below ? 1 : wide), size.z * (below ? 1 : wide)), poolOf(light, !night)), uv = mesh.geometry.getAttribute("uv") as BufferAttribute, p = mesh.geometry.getAttribute("position") as BufferAttribute; for (let k = 0; k < 4; k++) { uv.setXY(k, p.getX(k) / size.x / wide + 0.5, p.getY(k) / size.z / wide + 0.5); p.setXYZ(k, p.getX(k), 0, p.getY(k)); } mesh.geometry.setIndex(below ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]); mesh.material.side = DoubleSide; mesh.position.set(at.x, below ? floor - 0.2 : boardAt(at.x, at.z) - 0.4, at.z); mesh.renderOrder = below ? 62 : -18; mesh.userData.much = night ? below ? 0.09 : 0.055 : 0.12; mesh.userData.rising = growing; ground.add(mesh); return mesh; });
  }
  runs = meshFor(null, all.filter(({ house }) => house === null), 1); if (runs) { runs.renderOrder = -15; runs.material.uniforms.uOut.value = Math.min(1, 30 / Math.max(1, along.length)); } shining = null; fresh = null; sources.clear();
  // Whoever had hold of a package keeps hold of it, also through days on which it is not there.
  if (grasped?.curve) { const { id } = grasped.curve; grasped.curve = curves.find(curve => curve.id === id) ?? grasped.curve; } touchedThread = null; arrived = !growing; reachOut(growing ? 0 : 1); wire();
}
/** A package up in the room: the more files use it the higher it reaches, and the brighter it is. */
function stemOf({ at, size }: System, own: Curve): Curve {
  const { root } = own, tall = root.high * size.y, x = at.x + root.x, y = own.from[1], z = at.z + root.z, lean = 0.10 * tall, glow = shineOf(root.used), k = root.id * 1.7;
  return { from: [x, y, z], bend: [x, y + tall * 0.35, z], bend2: [x + Math.sin(k) * lean, y + tall * 0.7, z + Math.cos(k * 1.7) * lean], to: [x + Math.sin(k + 1) * lean, y + tall, z + Math.cos(k * 1.7 + 1) * lean], wide: [own.wide[0], own.wide[0]], glow: [glow, glow], open: false, room: true, key: root.name, name: own.name, id: `in ${own.id}`, pack: own.pack, under: own.under, root, on: null };
}
/** Draws all of it as far on its way from one day to another as this. */
function reachOut(t: number): void {
  for (const mesh of [...systems.map(({ under }) => under), runs]) if (mesh) {
    const { all, busy: [from, to] } = mesh.userData as Planted; mesh.material.uniforms.uBusy.value = mix(from, to, t); if (mesh.userData.t === t || !all.some(one => one.from !== one.to)) continue; mesh.userData.t = t;
    ["a", "b", "c", "d"].forEach((name, k) => { const own = mesh.geometry.getAttribute(name) as InstancedBufferAttribute, list = own.array as Float32Array; all.forEach(({ from: f, to: g }, i) => { for (let j = 0; j < 4; j++) list[4 * i + j] = mix(f[4 * k + j], g[4 * k + j], t); }); own.needsUpdate = true; });
  }
  for (const { pools } of systems) for (const mesh of pools) { mesh.material.uniforms.uMuch.value = (mesh.userData.much as number) * (mesh.userData.rising ? t : 1); if (t >= 1) mesh.userData.rising = false; } for (const { mesh, much } of fading) mesh.material.uniforms.uMuch.value = much * (1 - t);
  arrived = t >= 1; if (t >= 1 && fading.length) { for (const { mesh } of fading) { ground.remove(mesh); mesh.geometry.dispose(); (mesh.material.uniforms.uLight.value as DataTexture).dispose(); mesh.material.dispose(); } fading = []; }
}
/**
 * What goes from system to system while it runs goes through the walls, as what it is built of comes through the floor: from
 * the file that calls, out by its window, over, in by the other's window, and to the file that is called. Its point is there.
 * Where more files stand behind a window than can be told apart it ends just inside.
 */
let wires: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null;
/** A wire as one can take hold of it: whom it joins, all that goes over it, and its whole way, from what calls to what is called. */
interface Strung { key: string; /** One system is built on the other and does not call it: there is no way to be drawn between them but while a new connection is heard. */ quiet: boolean; from: System; to: System; roads: SceneData["roads"]; over: Curve; ins: Curve[]; outs: Curve[]; /** How far it has come out, from 0 to 1, and how far it stands out. */ seen: number; hot: number }
let strung: Strung[] = [];
function wire(): void {
  const known = new Map(strung.map(each => [each.key, each])); strung = [];
  if (wires) { ground.remove(wires); wires.geometry.dispose(); wires.material.dispose(); }
  // A building that grows does so from the ground where it stands, and its windows with it.
  const onWall = (system: System, x: number, y: number, z: number): Vector3 => { const { full, had, share } = system, g = mix(had, share, near01(onward)); return new Vector3(x, y, z).multiplyScalar(g).add(new Vector3(full.at.x, full.at.y - full.size.y / 2 * (1 - g), full.at.z)); };
  type P = [number, number, number]; const list: { curve: Curve; room: boolean; long?: number }[] = [], seen = new Set<string>(), NONE: Beneath = { id: -1, name: "", used: 0, x: 0, z: 0, foot: [0, 0], high: 0, by: [], brings: null, below: [] }, W = 0.42;
  const lay = (from: Vector3, bend: Vector3, bend2: Vector3, to: Vector3, wide: [number, number], dashed: boolean, open = false): Curve => { const a = (v: Vector3): P => [v.x, v.y, v.z]; list.push({ room: false, long: dashed ? from.distanceTo(to) * 1.04 : 0, curve: { from: a(from), bend: a(bend), bend2: a(bend2), to: a(to), wide, glow: [1, 1], open, key, name: "", id: "", pack: -1, under: "", root: NONE, on: null } }); return list[list.length - 1].curve; };
  let key = ""; const point = (at: Vector3, way: Vector3): void => { const back = at.clone().addScaledVector(way, -4.2); lay(back, back.clone().lerp(at, 0.33), back.clone().lerp(at, 0.67), at, [1.5, 0.02], false); };
  for (const { from, to, kind } of [...data.roads].sort((a, b) => Number(b.kind === "call") - Number(a.kind === "call"))) {
    const a = systems.find(s => s.name === from), b = systems.find(s => s.name === to); if (!a || !b || a.share < 0.01 || b.share < 0.01 || seen.has(`${from}>${to}`)) continue; seen.add(`${from}>${to}`);
    if (seen.has(`${to}>${from}`)) continue; key = `${from} ${to}`;
    const end = (own: System, other: System): { at: Vector3; out: Vector3; files: File[] } => { const window = own.windows.find(each => each.to.includes(other.name)); if (window) return { at: onWall(own, ...window.at), out: new Vector3(...window.out), files: window.files.flatMap(path => byPath.get(path) ?? []).filter(file => file.there) }; const d = other.at.clone().sub(own.at), x = Math.abs(d.x) > Math.abs(d.z), out = new Vector3(x ? Math.sign(d.x) : 0, 0, x ? 0 : Math.sign(d.z)); return { at: onWall(own, out.x * own.full.size.x / 2, 0, out.z * own.full.size.z / 2), out, files: [] }; };
    const s = end(a, b), e = end(b, a), far = s.at.distanceTo(e.at), k = Math.min(70, far * 0.42), rise = new Vector3(0, far * 0.07, 0);
    const own: Strung = { key, quiet: kind !== "call", from: a, to: b, roads: data.roads.filter(road => road.kind === "call" && (road.from === from && road.to === to || road.from === to && road.to === from)), over: lay(s.at, s.at.clone().addScaledVector(s.out, k).add(rise), e.at.clone().addScaledVector(e.out, k).add(rise), e.at, [W, W], true), ins: [], outs: [], seen: known.get(key)?.seen ?? 0, hot: known.get(key)?.hot ?? 0 }; strung.push(own); if (!e.files.length) point(e.at, e.out.clone().negate());
    for (const [{ at, out, files }, inward] of [[s, false], [e, true]] as const) { const few = files.length <= 6; for (const file of few ? files : [null]) { const goal = file ? file.at.clone().addScaledVector(at.clone().sub(file.at).normalize(), file.r + (inward ? 0.4 : 0)) : at.clone().addScaledVector(out, -14), d = at.distanceTo(goal), bend = at.clone().addScaledVector(out, -0.4 * d), bend2 = goal.clone().lerp(bend, 0.35); (inward ? own.ins : own.outs).push(lay(at, bend, bend2, goal, [W, W * 0.8], true, !file)); if (file && inward) point(goal, goal.clone().sub(bend2).normalize()); } }
  }
  wires = list.length ? meshOf(list, board().road, 1, board().road) : null; if (wires) { wires.material.uniforms.uLamp.value = 0; wires.renderOrder = 4; ground.add(wires); lightWires(); }
}
/**
 * Which ways between buildings are drawn: all, where somebody asked for them; and otherwise those of the building that is
 * pointed at, of the one that one is in, and the one that is pressed or told of. "The default state of a world map is to show
 * no connector lines at all … it encourages the user to explore from hop to hop" (the owner, December 18, 2026).
 */
const waysHeard = new Map<string, number>(); let wired = given.lines ?? false; let toldWays: [string, string][] = [];
/** Whether a new connection between two buildings is heard just now. */
const heardNow = (from: string, to: string): boolean => (waysHeard.get(`${from}\0${to}`) ?? 0) > performance.now();
/** How far the way between two buildings is to come out, and whether it stands out from the rest. */
function wayBetween(from: string, to: string): { seen: number; hot: number } {
  const told = grasped?.wire ?? touchedWire?.wire, one = told ? [told.from.name, told.to.name].includes(from) && [told.from.name, told.to.name].includes(to) : toldWays.some(way => way.includes(from) && way.includes(to));
  if (one || heardNow(from, to)) return { seen: 1, hot: 1 }; if (toldWays.length && !grasped) return { seen: wired ? DIMMED : 0, hot: 0 };
  const inside = systems.find(system => system.open > 0.5); if (inside) return { seen: wired || inside.name === from || inside.name === to ? 1 : 0, hot: 0 };
  const now = looked(), seen = wayLight({ from, to }, now, wired); return { seen, hot: now.lead && seen === 1 ? 0.45 : 0 };
}
/** Whoever is one step from a building. */
const hops = hopsOf(data.roads), just = (system: System): Subject => ({ key: system.name, names: [system.name] }), partly = ({ region: { name }, own }: (typeof parts)[number]): Subject => ({ key: `part ${name}`, names: own.map(each => each.name) });
/** What was pressed on the board so far, the last of it last; where one stood before the first press, as long as the hand has not taken the eye elsewhere since; and since when the pointer has been where it is. */
let trail: Trail = [], stoodBefore: Stand | null = null, rested: { on: Thing | string | null; since: number } = { on: null, since: 0 };
/** What the pointer rests on, on the board: a hand that only passes stirs nothing. */
function restsOn(): Subject | null {
  const part = !pointed && mouse.x ? partAt(mouse.x, mouse.y) : undefined, on = pointed && !isFile(pointed) && !isFolder(pointed) && pointed.open < 0.5 ? pointed : part?.name ?? null; if (on !== rested.on) rested = { on, since: performance.now() };
  if (!on || drag || performance.now() - rested.since < 130) return null; return typeof on === "string" ? partly(parts.find(({ region }) => region.name === on)!) : just(on);
}
/** What of the board is before one. */
function looked(): Looked {
  const wire = grasped?.wire, open = wire ? { key: wire.key, names: [wire.from.name, wire.to.name], alone: true } : grasped?.system ? just(grasped.system) : grasped?.part ? partly(grasped.part) : null;
  return { lead: restsOn() ?? open ?? (toldWays.length ? { key: "told", names: toldWays.flat(), alone: true } : null), trail };
}
/** Lets them come out and go; says whether any is still on its way. */
function lightWires(dt = 0): boolean {
  if (!wires) return false; let left = false; const k = 1 - Math.exp(-dt / 110), ease = (now: number, goal: number): number => { if (Math.abs(goal - now) < 0.01) return goal; left = true; return now + (goal - now) * k; };
  for (const each of strung) { const goal = each.quiet && !heardNow(each.from.name, each.to.name) ? { seen: 0, hot: 0 } : wayBetween(each.from.name, each.to.name); each.seen = ease(each.seen, goal.seen); each.hot = ease(each.hot, goal.hot); }
  const how = wires.geometry.getAttribute("how") as InstancedBufferAttribute, by = new Map(strung.map(each => [each.key, each])); (wires.userData.list as Curve[]).forEach((curve, i) => { const each = by.get(curve.key); if (each) how.setZ(i, each.seen < 1 ? each.seen - 1 : each.hot); }); how.needsUpdate = true; return left;
}
const linear = (colour: string): Rgb => { const c = new Color(colour); return [c.r, c.g, c.b]; };
/** The files that the sun or the moon falls on, through a window. */
const sunlit = new Set<File>();
/** Buildings whose light has to be worked out, once there is time between two pictures; and the one in hand. */
const unlit = new Set<System>(); let lighting: { system: System; way: Generator<void> } | null = null;
/** Has the light of these worked out anew: what comes in by their windows, what their walls get of it, and what each skin hands on. */
function light(only: readonly System[] = systems): void { sunColour.value.set(...(night ? NIGHT : DAY).sun); for (const system of only) if (system.root && system.inside) { unlit.add(system); if (lighting?.system === system) lighting = null; } }
/** Works out what light it can in so many milliseconds: first where one is, then what looks largest. A building's light comes when all of it is known, and until then it has the light it had. */
function lightUp(ms: number): void {
  const until = performance.now() + ms; do {
    if (!lighting) { let next: System | null = null; for (const system of unlit) if (!next || system.open > next.open || system.open === next.open && system.px > next.px) next = system; if (!next) return; unlit.delete(next); lighting = { system: next, way: lightIn(next) }; }
    if (lighting.way.next().done) { lighting = null; dirty = true; }
  } while (performance.now() < until);
}
function* lightIn(system: System): Generator<void> {
  const sky = night ? NIGHT : DAY, colours = board(); {
    if (!system.root || !system.inside) return;
    const { root, at, size, windows } = system, half: Point = [size.x / 2, size.y / 2, size.z / 2], mid: Point = [at.x, at.y, at.z], region = data.regions.filter(({ rect }) => at.x > rect.x && at.x < rect.x + rect.w && at.z > rect.y && at.z < rect.y + rect.d).pop();
    const others: Neighbour[] = systems.filter(other => other !== system).map(other => ({ at: [other.at.x, other.at.y, other.at.z], size: [other.size.x, other.size.y, other.size.z], colour: linear(other.sealed ? colours.sealed : colours.face) }));
    system.floor = linear(region ? colours.tints[region.tint] ?? colours.page : colours.page);
    const placed = windows.map(window => ({ ...window, wide: window.wide * system.share, high: window.high * system.share, at: [at.x + window.at[0] * system.share, at.y + window.at[1] * system.share, at.z + window.at[2] * system.share] as Point })), room = system.room = openRoom(mid, half, system.form === "tank", placed, system.floor, others, sky, root.body.inner);
    // Up: a file with a way out shines, and every skin round it glows with it.
    // Every other file gives a little of its own, so that many together are bright.
    for (const file of system.root.within) file.body.glow = own(linear(KINDS[file.kind] ?? KINDS.unsupported));
    for (const window of windows) for (const path of window.files) { const file = byPath.get(path); if (file) { sunlit.add(file); file.body.glow = shine(sky, room, file.folder.depth, linear(KINDS[file.kind] ?? KINDS.unsupported)); } }
    glowOf(root.body); room.lamps = [...root.body.inner].sort((a, b) => b.r * lightness(b.glow) - a.r * lightness(a.glow)).slice(0, 24);
    // What the system stands on shines up from the floor, the more of it the more files use it.
    const much = together(system.stands), below = system.stands.filter(({ used }) => used).map(({ used, x, z, high }): Body => { const tall = high * size.y; return { at: [at.x + x, at.y - size.y / 2 + tall * 0.8, at.z + z], r: 0.05 * size.y, file: false, glow: PALE.map(v => v * shineOf(used) * much * 0.62) as Rgb, lit: DARK, inner: [] }; }); room.lamps.push(...below);
    // Down: from the windows to what stands in the room, and from skin to skin inward.
    root.body.lit = reaches(room, mid, null, root.body); yield* handDown(root.body);
    for (const body of root.body.inner) { const { side, way } = reaches(room, body.at, null, body), { near, from } = beside(body, [...root.body.inner, ...below]), much = lightness(side), to = way.map((v, i) => v * much + from[i]), l = Math.hypot(...to) || 1; body.lit = { all: body.lit.all, side: side.map((v, i) => v + near[i]) as Rgb, way: to.map(v => v / l) as Point }; if (!body.file) yield* handDown(body); else yield; }
    for (const window of placed) for (const path of window.files.slice(0, 6)) { const file = byPath.get(path); if (!file) continue; const way = [0, 1, 2].map(i => window.at[i] - file.body.at[i]), l = Math.hypot(...way) || 1; file.body.lit = { all: file.body.lit.all, side: file.body.lit.side.map((v, i) => v + file.body.glow[i] * 0.5) as Rgb, way: way.map(v => v / l) as Point }; }
    // The walls, the floor and the ceiling: what reaches each place of them past what stands in the way.
    const texels = new Uint16Array(6 * TILE * TILE * 4); let sum = 0;
    for (let tile = 0; tile < 6; tile++) for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
      if (!(i & 7)) yield; const u = 2 * (i + 0.5) / TILE - 1, v = 2 * (j + 0.5) / TILE - 1; let p: Point, n: Point;
      if (tile > 3) { p = [u, tile === 5 ? 1 : -1, v]; n = [0, tile === 5 ? -1 : 1, 0]; }
      else if (room.round) { const a = ((tile + (u + 1) / 2) / 4 - 0.5) * 2 * Math.PI; p = [Math.cos(a), v, Math.sin(a)]; n = [-Math.cos(a), 0, -Math.sin(a)]; }
      else { p = tile === 0 ? [1, v, u] : tile === 1 ? [-1, v, u] : tile === 2 ? [u, v, 1] : [u, v, -1]; n = [tile === 0 ? -1 : tile === 1 ? 1 : 0, 0, tile === 2 ? -1 : tile === 3 ? 1 : 0]; }
      const place: Point = [mid[0] + p[0] * half[0] * 0.995, mid[1] + p[1] * half[1] * 0.995, mid[2] + p[2] * half[2] * 0.995], { all, side } = reaches(room, place, n, null), corner = 0.62 + 0.38 * Math.min(1, 3 * (1 - Math.max(Math.abs(u), Math.abs(v))));
      const k = 4 * (j * 6 * TILE + tile * TILE + i); for (let c = 0; c < 3; c++) { const value = all[c] * corner + side[c] * 1.6; sum += value; texels[k + c] = DataUtils.toHalfFloat(value); } texels[k + 3] = DataUtils.toHalfFloat(1);
    }
    // What glass in the room mirrors: the walls as they are lit, and the sky in each window.
    { const M = 64, mirror = new Uint16Array(6 * M * M * 4), WALL = [0.50, 0.53, 0.58], axes: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]]; for (let tile = 0; tile < 6; tile++) { const own = tile < 4 ? placed.filter(({ out }) => out[0] * axes[tile][0] + out[2] * axes[tile][1] > 0.7) : []; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const u = 2 * (i + 0.5) / M - 1, v = 2 * (j + 0.5) / M - 1, open = own.some(window => { const along = (tile < 2 ? mid[2] + u * half[2] - window.at[2] : mid[0] + u * half[0] - window.at[0]) / window.wide, up_ = (mid[1] + v * half[1] - window.at[1]) / window.high; return window.round ? along * along + up_ * up_ < 1 : Math.max(Math.abs(along), Math.abs(up_)) < 1; }), from = 4 * (Math.floor(j * TILE / M) * 6 * TILE + tile * TILE + Math.floor(i * TILE / M)), k = 4 * (j * 6 * M + tile * M + i); for (let c = 0; c < 3; c++) mirror[k + c] = open ? DataUtils.toHalfFloat(sky.sky[c] * 1.6) : DataUtils.toHalfFloat(DataUtils.fromHalfFloat(texels[from + c]) * WALL[c]); mirror[k + 3] = DataUtils.toHalfFloat(1);
    } } system.around?.dispose(); const seen = system.around = new DataTexture(mirror, 6 * M, M, RGBAFormat, HalfFloatType); seen.minFilter = seen.magFilter = LinearFilter; seen.needsUpdate = true; }
    system.bright = sum / (18 * TILE * TILE); (system.inside.material.uniforms.uDaylight.value as Vector3).set(...sky.sky);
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
  for (const folder of folders) { if (folder.system !== system) continue; const { all, side } = folder.body.lit; folder.bright = lightness(all) + 0.6 * lightness(side); if (folder.mesh) takeLight(folder); }
  for (const file of system.root.within) { const { index: i, body: { lit: { all, side, way } } } = file; allOf.setXYZW(i, ...all, sunlit.has(file) ? 1 : 0); oneOf.setXYZ(i, ...side); wayOf.setXYZ(i, ...way); } allOf.needsUpdate = oneOf.needsUpdate = wayOf.needsUpdate = true;
}
/** The light on a room's walls of what changed in there. */
function shineIn(system: System): void { if (!system.inside) return; const own = [...changed].filter(file => file.folder.system === system), mid = own.reduce((sum, file) => sum.add(file.at), new Vector3()).divideScalar(Math.max(1, own.length)).sub(system.at).divideScalar(system.share); system.gleam.set(mid.x, mid.y, mid.z, 0.24 * goldOf(system)); }
/**
 * The pores of every folder's skin: where what is in it uses something outside, or is used from there. One for each neighbour,
 * the outermost folder there that does not hold this one too, and each direction; the larger the more uses it carries.
 */
/** A folder and all that hold it, from the inside out. */
const holdersOf = new Map(folders.map(each => { const list: Folder[] = []; for (let folder: Folder | null = each; folder; folder = folder.parent) list.push(folder); return [each, list]; }));
function pores(): void {
  type To = Pore["to"][number]["who"]; const found = new Map<Folder, Map<To, Map<boolean, number>>>();
  const note = (folder: Folder, to: To, out: boolean): void => { const own = found.get(folder) ?? found.set(folder, new Map()).get(folder)!, ways = own.get(to) ?? own.set(to, new Map()).get(to)!; ways.set(out, (ways.get(out) ?? 0) + 1); };
  for (const from of files) for (const to of from.uses) {
    if (from.folder === to.folder || from.folder.system !== to.folder.system) continue; const a = holdersOf.get(from.folder)!, b = holdersOf.get(to.folder)!; let same = 0; while (same < a.length && same < b.length && a[a.length - 1 - same] === b[b.length - 1 - same]) same++;
    const mine = a.length - same, theirs = b.length - same, there = theirs ? b[theirs - 1] : to, here = mine ? a[mine - 1] : from; for (let i = 0; i < mine; i++) note(a[i], there, true); for (let i = 0; i < theirs; i++) note(b[i], here, false);
  }
  for (const system of systems) for (const window of system.windows) { const place = new Vector3(...window.at).add(system.at); for (const path of window.files) { const file = byPath.get(path); if (file) for (const folder of holdersOf.get(file.folder)!) if (folder.parent) for (const out of [false, true]) if (out ? window.outs : window.ins) note(folder, place, out); } }
  for (const [folder, all] of found) {
    const list: Pore[] = [...all].flatMap(([to, ways]) => [...ways].map(([out, count]): Pore => ({ at: (to instanceof Vector3 ? to : to.at).clone().sub(folder.at).normalize(), out, wide: 0, to: [{ who: to, count }], count, far: folder.r }))).sort((a, b) => b.count - a.count), many = (count: number): number => 0.055 + 0.15 * Math.min(1, Math.log(count) / Math.log(400));
    // Twelve can be told apart, and carry 95 to 100 of a hundred ties in the codebases measured. Past that the smallest that go the same way share one.
    while (list.length > PORES) { const last = list.pop()!; let i = list.length - 1; while (i >= 0 && list[i].out !== last.out) i--; if (i < 0) i = list.length - 1; const other = list[i]; other.at.multiplyScalar(other.count).addScaledVector(last.at, last.count).normalize(); other.to.push(...last.to); other.count += last.count; for (; i && list[i - 1].count < other.count; i--) list[i] = list[i - 1]; list[i] = other; }
    for (const pore of list) pore.wide = many(pore.count);
    for (let round = 0, near = true; round < 40 && near; round++) { near = false; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], need = (a.wide + b.wide) * 1.5; if (a.at.distanceToSquared(b.at) >= need * need) continue; near = true; const gap = b.at.clone().sub(a.at); if (gap.lengthSq() < 1e-6) gap.set(0.01 * (i + 1), 0.02, -0.01 * j); const far = gap.length(); gap.multiplyScalar((need - far) / far / 2); a.at.sub(gap).normalize(); b.at.add(gap).normalize(); } }
    folder.pores = list;
  }
  for (const folder of folders) if (!found.has(folder)) folder.pores = [];
}
function takeLight(folder: Folder): void { const { uAll, uSide, uGlow, uMirror, uAround, uMid, uHalf } = folder.mesh!.material.uniforms, { around: seen, at, size } = folder.system; uMirror.value = graphics.look.mirror && seen ? 1 : 0; uAround.value = seen; (uMid.value as Vector3).copy(at); (uHalf.value as Vector3).copy(size).multiplyScalar(0.5); const { lit, glow } = folder.body; (uAll.value as Vector3).set(...lit.all); (uSide.value as Vector3).set(...lit.side); (uGlow.value as Vector3).set(...glow).multiplyScalar(0.35); folder.mesh!.material.uniforms.uGold.value = goldOf(folder); }

// Every file is one lit disc that faces the eye: two triangles, whatever its size.
const discs = new InstancedBufferGeometry(); discs.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); discs.setIndex([0, 1, 2, 0, 2, 3]);
const each = (size: number): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(files.length * size), size), where = each(4), tone = each(4), allOf = each(4), oneOf = each(3), wayOf = each(4), notWhole = each(1);
const halo = new InstancedBufferAttribute(new Float32Array(files.length), 1), leadOf = (file: File): number => Math.log2(1 + file.usedBy.length);
for (const file of changed) wayOf.setW(file.index, 1);
files.forEach((file, i) => { halo.setX(i, file.halo); where.setXYZW(i, file.at.x, file.at.y, file.at.z, file.r); const c = new Color(KINDS[file.kind] ?? KINDS.unsupported); tone.setXYZW(i, c.r, c.g, c.b, 1); });
/** Files of which some lines could not be read, as the sign before their building says; what is known of today is shown today. */
const inPart = new Set(data.systems.flatMap(({ marks }) => marks?.unread.first.flatMap(({ file }) => file === undefined ? [] : byPath.get(file) ?? []) ?? [])), markPartly = (): void => { if (!inPart.size) return; for (const file of inPart) notWhole.setX(file.index, isNow() ? 1 : 0); notWhole.needsUpdate = true; }, partlyOf = (thing: unknown): { partly?: true } => inPart.has(thing as File) && isNow() ? { partly: true } : {};
for (const [name, attribute] of Object.entries({ where, tone, all: allOf, one: oneOf, way: wayOf, halo, partly: notWhole })) discs.setAttribute(name, attribute); discs.instanceCount = files.length;
const drawnFiles = [false, true].map(faint => { const balls = new Mesh(discs, ballMaterialOf(faint)); balls.frustumCulled = false; balls.renderOrder = faint ? 1 : 0; scene.add(balls); return balls; });
/** Where a pixel is looked at in several places, a ball that stands in front fills as many of them as it covers, and the rest show what is behind it: so no rim is darker than both. */
const rimmed = (): void => { const many = graphics.look.edges > 0; const material = drawnFiles[0].material; material.alphaToCoverage = many; material.blending = many ? NoBlending : NormalBlending; };
rimmed();
// The cloud round a file that others use, the wider and denser the more there are of them.
{ const clouds = new Mesh(discs, cloudsOf()); clouds.frustumCulled = false; clouds.renderOrder = 1; scene.add(clouds); drawnFiles.push(clouds); }
/** Every tie between two files as one thin line, as quiet as there are many. */
const web = ((): LineSegments<BufferGeometry, ShaderMaterial> => { const lines = new LineSegments(new BufferGeometry(), webOf()); lines.frustumCulled = false; lines.renderOrder = 1; scene.add(lines); return lines; })();
/** Every tie as the numbers of its two files, one after the other: in a large system there are tens of thousands, and they are gone through with every picture. */
let strands = new Uint32Array(); const lights = new Float32Array(files.length);
/** The density between two files that use one another, the thicker the more names they use. */
const pairOf = (a: number, b: number): number => Math.min(a, b) * files.length + Math.max(a, b), strengthOf = new Map((data.ties ?? []).flatMap(([i, j, count]) => { const a = byPath.get(data.files[i][0]), b = byPath.get(data.files[j][0]); return a && b ? [[pairOf(a.index, b.index), count]] : []; }));
const dense = ((): Mesh<InstancedBufferGeometry, ShaderMaterial> => { const mesh = new Mesh(new InstancedBufferGeometry(), bondsOf()); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh); return mesh; })();
let pairs = new Uint32Array(); const pairAt = new Map<number, number>();
function bind(): void {
  pairAt.clear(); const two = new Uint32Array(strands.length); for (let k = 0; k < strands.length; k += 2) { const key = pairOf(strands[k], strands[k + 1]); if (!pairAt.has(key)) { two[2 * pairAt.size] = strands[k]; two[2 * pairAt.size + 1] = strands[k + 1]; pairAt.set(key, pairAt.size); } } pairs = two.slice(0, 2 * pairAt.size);
  dense.geometry.dispose(); const geometry = dense.geometry = new InstancedBufferGeometry(); geometry.setAttribute("position", new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.instanceCount = pairAt.size;
  for (const [name, size] of [["a", 4], ["b", 4], ["toneA", 3], ["toneB", 3], ["how", 3]] as const) geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(pairAt.size * size), size));
  const [toneA, toneB, how] = ["toneA", "toneB", "how"].map(name => geometry.getAttribute(name).array as Float32Array), all = tone.array;
  for (const [key, i] of pairAt) { const a = 4 * pairs[2 * i], b = 4 * pairs[2 * i + 1]; for (let n = 0; n < 3; n++) { toneA[3 * i + n] = all[a + n]; toneB[3 * i + n] = all[b + n]; } how[3 * i] = Math.min(1, Math.log2(strengthOf.get(key) ?? 1) / Math.log2(24)); }
}
/** The lines of the connections that are heard just now: each reaches out from the file that uses the other, stands bright for a moment, and is one among the rest again. */
function drawing(how: InstancedBufferAttribute, quietly: number): void {
  if (!linksNow.size) return; const now = performance.now(), ends = ["a", "b"].map(name => dense.geometry.getAttribute(name) as InstancedBufferAttribute);
  for (const [key, { from, at }] of linksNow) {
    const i = pairAt.get(key), age = (now - at) / 1000; if (i === undefined || age > 2.6) { linksNow.delete(key); if (i !== undefined) { how.setZ(i, 0); stretched = true; } continue; }
    const a = files[pairs[2 * i]], b = files[pairs[2 * i + 1]], other = a === from ? b : a, k = near01(Math.min(1, age / 0.32)), reach = other.at.clone().sub(from.at).multiplyScalar(k).add(from.at), end = ends[a === from ? 1 : 0]; end.setXYZW(i, reach.x, reach.y, reach.z, other.r * near01(other.here) * (0.3 + 0.7 * k)); end.needsUpdate = true;
    how.setZ(i, Math.exp(-age / 0.6) * quietly * Math.min(1, a.here, b.here) * (calm ? -1 : 1));
  }
  if (stretched) { stretched = false; stretch(); }
}
let stretched = false;
function weave(): void {
  let many = 0; for (const { uses } of files) many += uses.length; strands = new Uint32Array(2 * many); let k = 0; for (const { index, uses } of files) for (const to of uses) { strands[k++] = index; strands[k++] = to.index; }
  web.geometry.dispose(); web.geometry = new BufferGeometry(); for (const [name, size] of [["position", 3], ["seen", 1]] as const) web.geometry.setAttribute(name, new BufferAttribute(new Float32Array(strands.length * size), size)); bind(); stretch();
}
/** Where the two ends of every tie are, from where its files are. */
function stretch(): void {
  const at = web.geometry.getAttribute("position") as BufferAttribute, points = at.array, spot = new Float32Array(4 * files.length); for (const { index, at: { x, y, z }, r, here } of files) spot.set([x, y, z, r * near01(here)], 4 * index);
  for (let k = 0; k < strands.length; k++) { const from = 4 * strands[k]; points[3 * k] = spot[from]; points[3 * k + 1] = spot[from + 1]; points[3 * k + 2] = spot[from + 2]; } at.needsUpdate = true;
  ["a", "b"].forEach((name, which) => { const end = dense.geometry.getAttribute(name) as InstancedBufferAttribute, ends = end.array; for (let i = which, k = 0; i < pairs.length; i += 2) { const from = 4 * pairs[i]; for (let n = 0; n < 4; n++) ends[k++] = spot[from + n]; } end.needsUpdate = true; });
}
/**
 * The skin round what a folder holds: a surface that stands off from every file in it, at any depth, by as much as there are
 * skins inside, and so follows their shape. Twice, in truth: first roughly for all, which is quick and enough for whatever
 * looks no larger than a thumb, and then as smooth as it is seen from near.
 */
function bake(folder: Folder): void { const asked = skinFor(folder); if (!asked) return; const { positions, normals, triangles } = bakeBodySdf(asked.files, asked.options); putOn(folder, asked.rough, { positions: Float32Array.from(positions), normals: Float32Array.from(normals), triangles }); }
/** What is needed to work out a folder's skin as it is needed next, or nothing where it has none. */
function skinFor(folder: Folder): { files: BodySdfNode[]; options: BodySdfOptions; rough: boolean } | null {
  const inside = folder.within.filter(file => file.there); if (inside.length < 2) { if (folder.mesh) folder.mesh.visible = false; folder.rough ??= new BufferGeometry(); folder.smooth ??= folder.rough; return null; }
  const { scale } = folder, rough = !folder.rough && !(data.days && folder.px > 42); return { rough, files: inside.map(file => ({ x: (file.home.x - folder.at.x) / scale, y: (file.home.y - folder.at.y) / scale, z: (file.home.z - folder.at.z) / scale, radius: (file.r + file.halo) / scale })), options: { margin: 0.8 * folder.off / scale, maxGridAxis: rough ? 17 : inside.length > 300 ? 52 : inside.length > 40 ? 44 : 36 } };
}
function putOn(folder: Folder, rough: boolean, shape: SkinMade): void {
  const { scale } = folder;
  const geometry = new BufferGeometry(); geometry.setAttribute("position", new BufferAttribute(shape.positions, 3)); geometry.setAttribute("normal", new BufferAttribute(shape.normals, 3)); geometry.setIndex(new BufferAttribute(shape.triangles, 1));
  if (rough) folder.rough = geometry; else { folder.smooth = geometry; folder.rough ??= geometry; }
  if (!folder.mesh) { const mesh = folder.mesh = new Mesh(geometry, skin()); mesh.renderOrder = 2 + 2 * (deepest - folder.depth); mesh.visible = false; scene.add(mesh); takeLight(folder); }
  folder.mesh.position.copy(folder.at); folder.mesh.scale.setScalar(scale);
  // How far off the skin is where a line to a neighbour goes through it.
  if (!folder.pores.length) return; const points = shape.positions, far = new Float32Array(points.length / 3); for (let i = 0, k = 0; i < far.length; i++, k += 3) far[i] = Math.sqrt(points[k] ** 2 + points[k + 1] ** 2 + points[k + 2] ** 2) || 1;
  for (const pore of folder.pores) { const { x, y, z } = pore.at; let best = 0.5; for (let i = 0, k = 0; i < far.length; i++, k += 3) { const along = (points[k] * x + points[k + 1] * y + points[k + 2] * z) / far[i]; if (along > best) { best = along; pore.far = far[i] * scale; } } }
}

// ---- where one stands: a point, how much of the world the window is high there, and the direction ----
const eye = { at: new Vector3(), span: 1000, turn: Math.PI / 4, lift: 0.56 };
let width = 1, height = 1, dirty = true;
const forward = new Vector3(), side = new Vector3(), up = new Vector3(), scratch = new Vector3();
let distance = 1, perUnit = 1; const toView = new Matrix3();
function aim(): void {
  const angle = lens(eye.span) * Math.PI / 180;
  distance = eye.span / 2 / Math.tan(angle / 2);
  forward.set(-Math.cos(eye.lift) * Math.sin(eye.turn), -Math.sin(eye.lift), -Math.cos(eye.lift) * Math.cos(eye.turn));
  camera.fov = lens(eye.span); camera.aspect = width / height; camera.near = Math.max(0.002, distance * 0.02); camera.far = distance + 6000;
  camera.position.copy(eye.at).addScaledVector(forward, -distance); camera.lookAt(eye.at); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  side.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
  for (const { frame } of parts) if (frame) frame.visible = camera.position.y < 0;
  perUnit = height / 2 / Math.tan(angle / 2); near.value = distance; toView.setFromMatrix4(camera.matrixWorldInverse);
}
const deep = ({ x, y, z }: Vector3): number => { const { x: a, y: b, z: c } = camera.position; return (x - a) * forward.x + (y - b) * forward.y + (z - c) * forward.z; };
const onScreen = ({ x, y, z }: Vector3): { x: number; y: number; deep: number } => { const { x: a, y: b, z: c } = camera.position, dx = x - a, dy = y - b, dz = z - c, far = dx * forward.x + dy * forward.y + dz * forward.z, k = perUnit / Math.max(1e-4, far); return { x: width / 2 + (dx * side.x + dy * side.y + dz * side.z) * k, y: height / 2 - (dx * up.x + dy * up.y + dz * up.z) * k, deep: far }; };

// ---- what is shown: decided by how large a thing looks, and by nothing else ----
let held: File | null = null, pointed: Thing | null = null, webbed = false;
const isFile = (thing: Thing | null): thing is File => Boolean(thing && "names" in thing), isFolder = (thing: Thing | null): thing is Folder => Boolean(thing && "slim" in thing);
/** The folder somebody chose, by a press, a search or the wheel. Folders reach into one another, and of two that stand round the same place this is the one that is meant. */
let meant: Folder | null = null;
const chainOf = (point: Vector3): Folder[] => { const chain: Folder[] = []; const system = systems.find(each => each.root && Math.abs(point.x - each.full.at.x) < each.full.size.x * 0.56 && Math.abs(point.y - each.full.at.y) < each.full.size.y * 0.56 && Math.abs(point.z - each.full.at.z) < each.full.size.z * 0.56); let here = system?.root ?? null; while (here) { chain.push(here); let next: Folder | null = null; const chosen = meant && (childrenOf.get(here) ?? []).find(child => holds(child, meant) && child.count && child.at.distanceTo(point) < child.r); if (chosen && (!data.days || chosen.r * perUnit / distance > 0.46 * height)) next = chosen; else for (const child of childrenOf.get(here) ?? []) if (child.count && (!data.days || child.r * perUnit / distance > 0.46 * height) && (child.gap < child.off || child.at.distanceTo(point) < child.r * 0.45) && (!next || child.gap < next.gap)) next = child; here = freed.t > 0.5 ? null : next; } return chain; };
/** Whether a folder is another or holds it. */
function holds(folder: Folder, other: Folder | null): boolean { for (let each = other; each; each = each.parent) if (each === folder) return true; return false; }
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
const PEEK = 0.34, goneInto = (system: System): number => system.open > system.peek ? system.open : 0;
function heeding(dt: number): boolean {
  const of = !held && !drag && flat === 0 && isFolder(pointed) && pointed.pores.length ? pointed : null, k = 1 - Math.exp(-dt / (of || held ? 170 : 110)); tied = new Set(of?.pores.flatMap(pore => pore.to.map(({ who }) => who)) ?? []); let left = false;
  const ease = (thing: Folder | File, goal: number): void => { if (Math.abs(goal - thing.heed) < 0.01) { thing.heed = goal; return; } thing.heed += (goal - thing.heed) * k; left = true; };
  // One passes from folder to folder while one flies, and what stood aside comes back as gently as the other goes.
  const within = new Set(chain), slow = 1 - Math.exp(-dt / 190); for (const folder of folders) { const goal = folder.parent && !within.has(folder) && chain.length ? asideOf(folder) : 1; if (Math.abs(goal - folder.aside) < 0.01) folder.aside = goal; else { folder.aside += (goal - folder.aside) * slow; left = true; } const inside = !folder.parent || within.has(folder) ? 1 : 0; if (Math.abs(inside - folder.entered) < 0.01) folder.entered = inside; else { folder.entered += (inside - folder.entered) * slow; left = true; } }
  const dim = 0.74 ** chain.reduce((sum, folder) => sum + folder.sunk, 0); if (Math.abs(dim - through.value) < 0.004) through.value = dim; else { through.value += (dim - through.value) * slow; left = true; }
  // Of the board, what has to do with what one looks at keeps its light. From in a building all of it is as it is.
  const less = inBuilding() || flat > 0 ? new Map<string, number>() : dimmed(systems.map(({ name }) => name), looked(), hops), light = (one: { heed: number }, goal: number): void => { if (Math.abs(goal - one.heed) < 0.01) one.heed = goal; else { one.heed += (goal - one.heed) * k; left = true; } };
  for (const system of systems) light(system, less.get(system.name) ?? 1); for (const part of parts) light(part, part.own.length ? Math.max(...part.own.map(({ name }) => less.get(name) ?? 1)) : less.size ? REST : 1); if (rested.on && performance.now() - rested.since < 200) left = true;
  for (const system of systems) { const goal = pointed === system && system.root && !drag ? PEEK : 0; if (Math.abs(goal - system.peek) < 0.004) system.peek = goal; else { system.peek += (goal - system.peek) * k; left = true; } }
  // What changed lights the walls. It comes up fast and goes slowly, so that a room does not flicker where one change follows another.
  for (const { inside, gleam } of systems) { const now = inside?.material.uniforms.uGold.value as Vector4 | undefined; if (!now || now.equals(gleam)) continue; if (!now.w) now.set(gleam.x, gleam.y, gleam.z, 0); const near1 = Math.abs(now.w - gleam.w) < 0.002; if (near1 && (!gleam.w || Math.hypot(now.x - gleam.x, now.y - gleam.y, now.z - gleam.z) < 0.5)) now.copy(gleam); else { if (gleam.w) { const w = now.w; now.lerp(gleam, 1 - Math.exp(-dt / 500)); now.w = w; } now.w += (gleam.w - now.w) * (1 - Math.exp(-dt / (gleam.w > now.w ? 260 : 1500))); left = true; } }
  const golden = showsChange ? 1 : 0; if (Math.abs(golden - change.value) < 0.01) change.value = golden; else { change.value += (golden - change.value) * slow; left = true; }
  const beside = of?.parent ?? null, shares = held && held.cloud >= 0 ? shareIn(held.cloud) : null, near = new Set<Folder>(); if (held) for (const file of [held, ...kin]) for (let folder: Folder | null = file.folder; folder; folder = folder.parent) near.add(folder);
  for (const folder of folders) ease(folder, held ? near.has(folder) ? 1 : 0.42 + 0.5 * Math.sqrt(shares?.get(folder) ?? 0) : of && folder.parent === beside && folder !== of && !tied.has(folder) ? 0.34 : !of && showsChange && !changedIn.has(folder) && !goes_on ? 0.36 : 1);
  for (const file of files) ease(file, held ? file === held || kin.has(file) ? 1 : held.cloud >= 0 && file.cloud === held.cloud ? 0.66 : 0.4 : of && file.folder === beside && !tied.has(file) ? 0.34 : !of && showsChange && !changed.has(file) ? data.moments ? 0.62 : goes_on ? 0.92 : 0.4 : 1);
  return left;
}
function decide(): void {
  measureGaps(eye.at); chain = chainOf(eye.at); layMarks(); showPlan(); const plan = flat > 0 ? planNow() : undefined, common = !flat && held ? commonOf(membersOf(held)) : null, onPlan = new Set(plan?.files);
  const inChain = new Set(chain), calls = loosened();
  for (const system of systems) {
    const { at: middle, size: whole } = system.full; system.px = 0.5 * whole.y * perUnit / Math.max(1e-3, deep(middle));
    const off = Math.max(Math.abs(eye.at.x - middle.x) / whole.x, Math.abs(eye.at.y - middle.y) / whole.y, Math.abs(eye.at.z - middle.z) / whole.z) * 2;
    system.open = system.root ? Math.max(system.peek, smooth(0.17, 0.42, system.px / height) * (1 - smooth(1.05, 1.9, off))) : 0;
    const shell = system.shell.material; shell.uniforms.uAlpha.value = 1 - system.open; shell.uniforms.uLit.value = goldOf(system) * (1 - smooth(0.02, 0.35, system.open)); shell.depthWrite = system.open < 0.02; system.shell.visible = system.open < 0.99; shell.transparent = system.open > 0.001;
    shell.uniforms.uHeed.value = system.heed; (system.edges.material as LineBasicMaterial).opacity = mix(1, 0.3, system.open) * system.heed; if (system.shadow) (system.shadow.material as ShaderMaterial).uniforms.uAlpha.value = board().shade * system.heed;
    if (system.inside) system.inside.visible = system.px > 24; if (system.under) system.under.material.uniforms.uOut.value = (1 - system.open) * (1 - smooth(0, 0.3, flat)) * system.heed ** 1.5; for (const mesh of system.pools) mesh.visible = system.open < 0.98; if (wires) wires.material.uniforms.uOut.value = (held ? 0.4 : 1) * (1 - smooth(0, 0.3, flat)) * (data.days ? 1 - Math.max(...systems.map(each => each.open)) : 1) * mix(1, 0.6, smooth(0, 1, chain.length - 1)); if (system.under) system.under.material.uniforms.uOpen.value = Math.max(system.open, system.windows.length ? smooth(0.05, 0.12, system.px / height) : 0) * Math.max(0.10, Math.min(1, (through.value / 0.74) ** 3)) /* Inside a folder what is under the whole house grows quiet. */ * (held ? 0.5 : 1) * (1 - 0.8 * smooth(0, 0.6, flat));
    for (const { mesh } of system.shafts) { const shown = smooth(0.25, 0.9, system.open) * (night ? 0.8 : 1) * 0.4 * mix(0.25, 1, smooth(0.10, 0.7, eye.span / system.size.y)) * (1 - 0.9 * smooth(0, 0.6, flat)); mesh.material.uniforms.uShown.value = shown; mesh.visible = shown > 0.01; }
  }
  for (const { slabs, heed } of parts) for (const slab of slabs) (slab.material as ShaderMaterial).uniforms.uHeed.value = heed;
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
    // Through a window one sees the outermost skins of a building while it is still shut, once it is near enough to look in.
    const seen = !folder.count ? 0 : holder ? holder.light * mix(0.9, 1, holder.open) : Math.max(smooth(0.05, 0.6, folder.system.open), folder.system.windows.length ? smooth(0.05, 0.12, folder.system.px / height) : 0);
    // What one has left behind stays, and grows quiet the further in one is.
    folder.light = seen * folder.aside * folder.heed;
    const deeper = inChain.has(folder) ? chain[folder.depth - chain[0].depth + 1] : undefined, deepest2 = deeper && chain[folder.depth - chain[0].depth + 2];
    const show = Math.max(0, 1 - 1.5 * calls) * near01(folder.born) * folder.light * smooth(6, 26, folder.px) * mix(1, 0.42, deeper?.open ?? 0) * mix(1, 0.12, deepest2?.open ?? 0) * (plan ? height2d === undefined ? 1 - 0.9 * smooth(0, 0.55, flat) : 1 - smooth(0.72, 1, turnOf(height2d, plan)) : 1);
    folder.rank = holder ? holder.open + (1 - holder.open) * 0.36 * holder.rank : 1;
    if (!folder.mesh) continue;
    const shape = folder.smooth && (folder.px > 42 || folder.mesh.geometry === folder.smooth && folder.px > 34 || height2d !== undefined) ? folder.smooth : folder.rough!; if (folder.mesh.geometry !== shape) { folder.mesh.geometry = shape; folder.rim = null; }
    folder.mesh.visible = holder !== null && folder.count > 1 && !(childrenOf.get(folder) ?? []).some(inner => inner.count === folder.count) && show > (byHand ? 0.07 : 0.02) && (z > -folder.r || Boolean(plan && height2d !== undefined));
    const uniforms = folder.mesh.material.uniforms; uniforms.uOpen.value = folder.open; uniforms.uGold.value = goldOf(folder); uniforms.uShown.value = show * (plan ? 1 : folder.rank); uniforms.uHot.value = pointed === folder ? 1 : common === folder ? 0.8 : tied.has(folder) ? 0.55 : 0;
    const goal = plan && height2d !== undefined ? outlineFor(folder, plan) : null, k = distance / perUnit; uniforms.uFlat.value = goal ? turnOf(height2d!, plan!) : 0;
    (uniforms.uWay.value as Vector3).set(...folder.body.lit.way).applyMatrix3(toView);
    if (goal) { const rim = rimOf(folder); (uniforms.uFrom.value as Vector4).set(rim.at[0], rim.at[1], 0, 0); (uniforms.uRim.value as Float32Array).set(rim.wide); (uniforms.uTo.value as Vector4).set((goal.x + goal.w / 2 - width / 2) * k, (height / 2 - goal.y - goal.h / 2) * k, goal.w / 2 * k, goal.h / 2 * k); uniforms.uDeep.value = distance; }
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
    file.light = lights[file.index] = file.here * light; any ||= file.light > 0.012;
    tone.setW(file.index, !plan ? file.light : onPlan.has(file) ? file.light * (1 - smooth(0, 0.08, flat)) : file.light * (1 - 0.9 * smooth(0, 0.6, flat)));
  }
  for (const balls of drawnFiles) balls.visible = any;
  swell.value = 1.5 * Math.min(1, 60 / Math.max(1, changed.size)); least.value = (data.days ? 1.5 : 1.1) / perUnit / graphics.moving ** 0.7;
  // The web is as quiet as it is dense; what is held or pointed at has lines of its own.
  const quiet = webbed ? 0.5 : mix(0.05, 0.16, calls); web.material.uniforms.uStrength.value = graphics.moving * (held ? 0.35 : 1) * Math.min(quiet, quiet * 34 / Math.sqrt(1 + strands.length / 2)) * (1 - smooth(0, 0.3, flat)); web.visible = any && flat < 0.3;
  if (web.visible) { const seen = web.geometry.getAttribute("seen") as BufferAttribute, all = seen.array; for (let k = 0; k < strands.length; k += 2) all[k] = all[k + 1] = Math.min(lights[strands[k]], lights[strands[k + 1]]); seen.needsUpdate = true; }
  { const how = dense.geometry.getAttribute("how") as InstancedBufferAttribute; dense.visible = any && flat < 0.3; if (dense.visible) { const quietly = 1 - smooth(0, 0.3, flat); for (let k = 0, all = how.array, mine = held?.index ?? -1; k < pairs.length; k += 2) { const a = pairs[k], b = pairs[k + 1]; all[1.5 * k + 1] = Math.min(lights[a], lights[b]) * quietly * (mine < 0 || a === mine || b === mine ? 1 : 0.35); } drawing(how, quietly); how.needsUpdate = true; } }
  tone.needsUpdate = true;
  // The eye: how bright it is where one is, from the board through each skin one has gone into. It opens in the dark, as far as eyes do, and takes a moment.
  let bright = Math.log(night ? 0.42 : 1); for (const system of systems) if (goneInto(system) > 0) bright = mix(bright, Math.log(Math.max(WIDEST, system.bright)), system.open); for (const folder of chain) bright = mix(bright, Math.log(Math.max(0.012, folder.bright)), folder.sunk * (1 - 0.4 * flat));
  wanted = Math.exp(-0.70 * bright) * mix(1, /* Where no window is, it is the same by day and by night. */ systems.some(system => system.open > 0.5 && system.windows.length) ? board().indoors : systems.some(system => system.open > 0.5) ? BOARDS.night.indoors : board().indoors, Math.max(0, ...systems.map(system => system.open))) * 0.94 ** chain.reduce((sum, folder) => sum + folder.sunk, 0) * (1 - 0.35 * flat) * (1 - (data.days ? 0.25 : data.moments ? 0.58 : 0.62) * change.value * Math.max(0, ...systems.map(system => system.open))); // What changed is looked for in the dark.
}
// Indoors is darker than outdoors to an eye that has got used to it: the walls of a room by day are a middle grey, and never white.
let wanted = 1; let settling = false; const adapting = (): boolean => settling;
/** Lets the eye get used to the light, and says whether it still is getting used to it. */
function adapt(dt: number): boolean { const left = Math.log(wanted / eyeOpen.value); eyeOpen.value *= Math.exp(left * (1 - Math.exp(-dt / 210))); const bright = 1 + 0.45 * Math.max(0, ...systems.map(system => system.open)) * (1 - 0.5 * flat); glare.value += (bright - glare.value) * (1 - Math.exp(-dt / 420)); (scene.background as Color).set(board().page); for (const c of ["r", "g", "b"] as const) (scene.background as Color)[c] = 1 - (1 - Math.min(0.999, (scene.background as Color)[c])) ** glare.value; return Math.abs(left) > 0.012 || Math.abs(bright - glare.value) > 0.004; }
/** A colour as the eye sees it here, for what is drawn over the scene: the light at a place on something of this colour. */
const seenAs = (colour: Color, body: Body, lift = 1): string => { const { all, side } = body.lit, part = (c: number, i: number): number => 1 - Math.exp(-eyeOpen.value * 2.1 * c * (all[i] + side[i] * 0.55) * lift); return `#${blend.setRGB(part(colour.r, 0), part(colour.g, 1), part(colour.b, 2)).getHexString()}`; };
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
/** Such a map as the scene has it. */
interface Map2d { host: MapHost; element: HTMLElement; standing: boolean; asked: string; shown: string; live: boolean; since: number }
/** A line of the 2D map from the name that is used to the one that uses it, as so many points on the screen. */
interface Wire { used: File; user: File; points: { x: number; y: number }[] }
const WIRE = 20;
interface Plan { wires: Wire[]; cards: Map<string, Box>; folders: Map<string, Box>; files: File[]; common: Folder | null; holders: Map<Folder, number>; tallest: number }
const frames: Map2d[] = (given.maps ?? []).map(host => ({ host, element: host.element, standing: false, asked: "", shown: "", live: false, since: 0 })), plans = new Map<string, Plan>();
/** The type the map writes its cards' names in, as it says itself, at one pixel. */
let titleFont = "600 1px system-ui, sans-serif";
let queue: string[] = [], subject: File | null = null, flat = 0, flatGoal = 0, turning: { from: number; to: number; begun: number; time: number } | null = null, touched = 0;
const showing = (path: string | undefined): Map2d | undefined => path ? frames.find(each => each.shown === path) : undefined, inFront = (): Map2d | undefined => flat > 0.02 ? showing(subject?.path) : undefined;
const steer = (map: Map2d, path: string): void => { map.asked = path; map.shown = ""; map.since = performance.now(); map.host.say({ to: path }); };
/** Has the 2D map of a file stand ready, out of sight. */
function ask(file: File): void { if (!maps(file) || frames.some(each => each.asked === file.path)) return; const free = frames.filter(each => each.standing && each !== inFront()).sort((x, y) => x.since - y.since)[0]; if (free) steer(free, file.path); }
/** The innermost folder that holds all of these; none where they stand in several systems. */
function commonOf(list: readonly File[]): Folder | null { let folder: Folder | null = list[0]?.folder ?? null; while (folder && !list.every(file => contains(folder!, file))) folder = folder.parent; return folder; }
/** What a file's 2D map shows, as far as it is known before the map itself says so: the file and all it is tied to. */
const membersOf = (file: File): File[] => plans.get(file.path)?.files ?? [file, ...file.uses, ...file.usedBy];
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
/** Whether one goes down to the 2D map of a file: where there is one, on the day it was made for, and unless somebody wishes to stay above it. */
let below = !given.above; const maps = (file: File | null = held): boolean => frames.length > 0 && below && isNow() && (!file || file.index >= 0);
let toldFloor = ""; const dusk = root.getElementById("dusk")!;
function showPlan(): void {
  const front = flat > 0.8 ? showing(subject?.path) : undefined, plan = planNow(); if (front && plan) { const floor = groundAt(plan); if (floor !== toldFloor) { toldFloor = floor; front.host.say({ floor }); } } else toldFloor = "";
  // What one came in from, a bright window first of all, is no part of the 2D map: it goes dark as the map comes to stand.
  dusk.style.opacity = String(0.985 * smooth(0.9, 1, flat)); if (plan && flat > 0.88) dusk.style.background = groundAt(plan);
  for (const map of frames) {
    // A map that stands ready is there already, too faint to be seen: its first painting took half a second, just as the cards came to rest.
    map.element.style.visibility = map === front || map.shown && !outdoors ? "visible" : "hidden"; map.element.style.opacity = String(map === front ? smooth(0.86, 1, flat) : 0.002);
    const live = map === front && flat > 0.995 && !turning; if (live === map.live) continue;
    map.live = live; map.element.style.pointerEvents = live ? "auto" : "none"; map.host.say({ live }); if (live) map.element.focus(); else view.focus();
  }
}
for (const map of frames) map.host.hear(said => {
  if (gone) return;
  if (said.ready) { map.standing = true; if (held) ask(held); else more(); wake(false); }
  if (said.shown && said.cards) { if (said.font) titleFont = said.font; learn(said.shown, said.cards, said.folders ?? [], said.lines ?? []); if (said.shown === map.asked) map.shown = said.shown; if (eager && eager === held && said.shown === eager.path) lay(1, 1100); eager = null; if (!held) more(); wake(false); }
  if (said.file !== undefined) follow(map, said.file);
  if (said.out) nearer(Math.exp(Math.min(240, said.out * (said.mode === 1 ? 33 : 1)) * 0.0021), width / 2, height / 2);
  if (said.leave) lay(0);
});
/** The stops of a story are known once it is begun, so their 2D maps are laid out ahead, one after another. Not before: a file that uses hundreds has a map that takes seconds, and most who come go elsewhere. */
function more(): void {
  if (flight || zoom || turning || drag || performance.now() - moved < 900) { clearTimeout(waiting); waiting = window.setTimeout(more, 300); return; }
  const next = queue.find(path => !plans.has(path)); if (next) { if (frames[0].asked !== next) steer(frames[0], next); return; }
  stage.dataset.ahead = String(plans.size);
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
/** Whoever went on to another file in the 2D map comes out by that file's skins. */
function follow(map: Map2d, path: string): void {
  const file = byPath.get(path); if (!file || file === subject) return;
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
const INKS = new Map<string, Color>(), inkOf = (kind: string): Color => INKS.get(kind) ?? INKS.set(kind, new Color(KINDS[kind] ?? KINDS.unsupported)).get(kind)!, CARD = new Color(PLANE.card), wireInk = new Color(), OFFER = new Color(OFFERS), USE = new Color(USES), GOLD = new Color(SCENE.changed), EDGE = new Color(PLANE.cardEdge), blend = new Color();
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
    pen.globalAlpha = gone * (box === wall ? smooth(0.10, 0.9, t) : 0.5 * smooth(0.2, 1, t)); pen.fillStyle = box === wall ? floor : rgba(PLANE.lit, 0.05); pen.fill();
    pen.globalAlpha = gone * smooth(0.02, 0.5, t); pen.lineWidth = 1.2; pen.strokeStyle = PLANE.folder; pen.stroke();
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
    if (t < 0.9) { const light = pen.createRadialGradient(box.x + box.w * 0.36, box.y + box.h * 0.26, 0, box.x + box.w / 2, box.y + box.h / 2, Math.max(box.w, box.h) * 0.62); light.addColorStop(0, rgba(PLANE.lit, 0.2 * (1 - t))); light.addColorStop(1, rgba(PLANE.unlit, 0.42 * (1 - t))); pen.fillStyle = light; pen.fill(); }
    const gold = changed.has(file) ? change.value : 0; pen.lineWidth = mix(2, 1 + 0.6 * gold, t); pen.strokeStyle = `#${blend.copy(start).lerp(EDGE, smooth(0.5, 1, t)).lerp(GOLD, gold).getHexString()}`; pen.stroke();
    const words = gone * smooth(0.55, 0.85, t); if (words > 0.02) { pen.globalAlpha = words; pen.fillStyle = PLANE.words; const card = plan.cards.get(file.path)!, title = card.title ?? { x: 10, y: 18, w: card.w - 20, size: 13 }, scale = box.w / card.w; pen.font = titleFont.replace("1px", `${title.size * scale}px`); pen.textBaseline = "middle"; pen.fillText(file.name, box.x + title.x * scale, box.y + title.y * box.h / card.h, Math.max(10, title.w * scale)); }
  }
  pen.globalAlpha = 1;
}

// ---- names, lines, the way one came ----
interface Name { thing: Thing | string; text: string; more?: string; /** Said instead where there is no room for that. */ less?: string; /** Where else it can stand. */ others?: [number, number][]; /** How large the ball is that it names, whose middle `x` and `y` are then: it stands on whichever side of it there is room. */ ball?: number; gold?: boolean; /** A file that was read only in part: its name has the sign that stands before its building. */ partly?: true; x: number; y: number; weight: number; kind: string }
/** What stands small beside a name: how many files, or, while a change is shown, how many of them it touched. */
const manyFiles = (count: number): string => `${count.toLocaleString("en-US")} ${count === 1 ? "file" : "files"}`;
const tally = (thing: Folder | System, usual: string | undefined): { more?: string; gold?: boolean } => { const count = showsChange ? changedIn.get(thing) : undefined; return count ? { more: String(count), gold: true } : { more: usual }; };
/** The names in sight, each by what it names: how far it has come out, and where it stands from that. */
/** Each name in sight, where it stands: pointed at or pressed it is what it names. */
let named: { thing: Thing; box: [number, number, number, number] }[] = [];
const heedOf = new Map(parts.map(part => [part.region.name, part]));
/** Where the names of the board's parts stand: a press on one shows all of that part. */
let partNames: { name: string; box: [number, number, number, number] }[] = [];
const partAt = (x: number, y: number): SceneData["regions"][number] | undefined => { const found = partNames.find(({ box }) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]); return found && data.regions.find(({ name }) => name === found.name); };
/** How wide words are as they are written on a name. Reckoned by their number they came out a seventh too wide, and a name stood as much farther from its ball than another ball did. */
const probe = document.createElement("canvas").getContext("2d")!, widths = new Map<string, number>(); let family = ""; function lettersOf(text: string, bold: boolean): number { const key = `${bold} ${text}`; let wide = widths.get(key); if (wide === undefined) { probe.font = `${bold ? 600 : 400} 12px ${family ||= getComputedStyle(labels).fontFamily}`; widths.set(key, wide = probe.measureText(text).width); } return wide; }
const tags = new Map<Thing | string, { element: HTMLElement; seen: number; lit: number; dx: number; dy: number; /** On which side of its ball it stands, and how far it still has to go there from the side it stood on. */ side: Side; off: [number, number]; /** Where it stands on the screen. */ box?: readonly [number, number, number, number] }>();
/** The sides of a ball its name can stand on, in the order they are tried. A large ball has its name on it. */
const SIDES = ["on", "below", "right", "left", "above"] as const; type Side = (typeof SIDES)[number];
/** Where the page's own things stand over the picture; looked up again a few times a second. */
let cover: [number, number, number, number][] = [], coverAt = 0;
function covered(): [number, number, number, number][] {
  const now = performance.now(); if (!coverAt) measureCover(); else if (now - coverAt > 180) { coverAt = now; afterLayout.unobserve(view); afterLayout.observe(view); } return [...cover];
}
function measureCover(): void { coverAt = performance.now(); const from = view.getBoundingClientRect(); cover = [...page.room.querySelectorAll<HTMLElement>(":is(.small-panel, .story-card, .perspective-controls, .history-scrubber, #name-line):not([hidden]), .local-help.on")].map(each => each.getBoundingClientRect()).filter(({ width: w }) => w > 0).map(({ left, top, right, bottom }) => [left - from.left, top - from.top, right - from.left, /* No name peeks out of the strip that is left under a bar at the foot. */ bottom > from.bottom - 32 ? height + 40 : bottom - from.top]); }
/** Where things stand is asked when the browser has just laid out the page, which is when this is called: asked in the middle of a picture it lays out all of it once more, and while the 2D map came in that took a fifth of a second each time (January 1, 2027). */
const afterLayout = new ResizeObserver(() => { if (!gone) measureCover(); });
/** Which names there is room for. One comes and goes in a tenth of a second and gives way only to one that matters clearly more, so that none blinks while things pass one another. Says whether any is still on its way. */
function names(dt: number): boolean {
  labels.style.opacity = String(1 - smooth(0, 0.2, flat));
  const wanted: Name[] = []; const inside = systems.some(system => system.open > 0.5), out = !inside && !night; stage.classList.toggle("inside", inside); stage.classList.toggle("flat", flat > 0.5); if (out !== outdoors) page.outside(outdoors = out);
  const within = systems.find(system => system.open > 0.5); // The walls one is between hide the others.
  for (const system of systems) { const p = onScreen(system.at), top = Math.min(...[-0.5, 0.5].flatMap(a => [-0.5, 0.5].map(b => onScreen(new Vector3(system.at.x + a * system.size.x, system.at.y + system.size.y / 2, system.at.z + b * system.size.z)).y))) - 20; if (system.open < 0.5 && (system.share > 0.01 || !data.days) && !(within && within !== system) && Math.max(system.size.x, system.size.y) * perUnit / Math.max(1, p.deep) > 13) wanted.push({ thing: system, text: system.name, ...system.heed < 0.5 ? {} : tally(system, [system.kind, system.root?.count ? manyFiles(system.root.count) : ""].filter(Boolean).join(" \u00b7 ")), ...(system.kind ? { less: system.kind } : {}), x: p.x, y: top, weight: 1e6 * (1 - system.open) * system.heed ** 2, kind: "system" }); }
  // What the author calls a part of the board stands beside its ground, where no building is: at the corner that is nearest, or at another.
  const bodies = inside ? [] : systems.filter(system => system.share > 0.01).map(system => { const { x, y } = onScreen(system.at); return { x, y, r: system.px }; });
  if (!inside) for (const { name, rect: { x, y, w, d } } of data.regions) {
    const corners = [[x - 16, y - 16], [x + w + 16, y - 16], [x - 16, y + d + 16], [x + w + 16, y + d + 16]].map(([cx, cz]) => onScreen(new Vector3(cx, 2, cz))), half = 4.6 * name.length + 10, by = (at: (p: { x: number; y: number }) => number): { x: number; y: number } => corners.reduce((best, p) => at(p) > at(best) ? p : best), low = by(p => p.y), left = by(p => -p.x), right = by(p => p.x), high = by(p => -p.y);
    const [first, ...others] = [[low.x, low.y + 15], [right.x + half, right.y], [left.x - half, left.y], [high.x, high.y - 15]].filter(([px, py]) => px > half && px < width - half && py > 20 && py < height - 20 && !bodies.some(({ x: bx, y: by, r }) => Math.abs(px - bx) < r + half && Math.abs(py - by) < r + 8)) as [number, number][]; if (first) wanted.push({ thing: `part ${name}`, text: name, x: first[0], y: first[1], others, weight: 5e5, kind: "part" });
  }
  for (const folder of folders) {
    if (freed.t > 0.3 || !folder.count || !folder.parent || folder.light < (pointed === folder ? 0.1 : 0.42) || folder.px < 15 || folder.open > 0.8 || folder.px > height) continue;
    if ((folder.parent.open) < 0.45) continue;
    // It stands over its folder and not on it, since what is in there is to be seen.
    const p = onScreen(folder.at); wanted.push({ thing: folder, text: folder.name, ...tally(folder, String(folder.count)), x: p.x, y: Math.max(18, topOf(folder) - 13), weight: folder.px * folder.light * 3 + (pointed === folder ? 1e7 : 0), kind: "folder" });
  }
  // Of the files, those of the folder one is in have their names, unless another ball stands before them.
  const inner = freed.t > 0.5 ? undefined : [...chain].reverse().find(folder => folder.open > 0.5), balls = inner || freed.t > 0.5 ? (inner ? filesOf.get(inner) ?? [] : files).filter(file => file.px > 3 && file.light > 0.3).map(file => ({ file, ...onScreen(file.at) })) : [], beside = balls.filter(({ file }) => file.px > 14);
  for (const file of files) {
    const mine = file === held || file === pointed, related = held && kin.has(file), here = freed.t > 0.7 && file.px > 5 && file.there || showsChange && !held && !data.days && changed.has(file) && (!data.moments || changed.size <= 9);
    if (!mine && !related && !here && (file.folder !== inner || file.light < 0.5 || file.px < 7 || file.folder.open < 0.6)) continue;
    if (file.folder.open < 0.35 && !mine && !here && !related) continue;
    const p = onScreen(file.at); if (p.deep < distance * 0.4) continue;
    if (!mine && beside.some(other => other.deep < p.deep - other.file.r * 0.3 && other.file !== file && Math.hypot(other.x - p.x, other.y - p.y) < other.file.px * 0.92)) continue;
    if (flat > 0.3) continue;
    wanted.push({ thing: file, text: file.name, x: p.x, y: p.y, ball: Math.max(2, file.px), weight: file.px * file.light * (file.folder === inner ? 2 : here ? 1 + leadOf(file) : 1) + (mine ? 2e7 : related ? 1e4 : here && freed.t < 0.5 ? 20 : 0), kind: mine ? "file held" : showsChange && changed.has(file) ? "file changed" : "file", ...partlyOf(file) });
  }
  if (touchedWire && !grasped?.wire) { const p = onScreen(touchedWire.at), { from, to, roads } = touchedWire.wire; wanted.push({ thing: `wire ${from.name} ${to.name}`, text: `${from.name} \u2192 ${to.name}`, ...(roads.length > 1 ? { more: String(roads.length) } : {}), x: p.x, y: p.y - 18, weight: 6e7, kind: "file held" }); }
  if (touchedMark && !grasped?.marked) { const { mesh, wide, high } = touchedMark.system.painted!, [s, c] = [Math.sin(mesh.rotation.y), Math.cos(mesh.rotation.y)], corners = [-1, 1].flatMap(a => [-1, 1].map(b => onScreen(new Vector3(a * c * wide + b * s * high, 0, b * c * high - a * s * wide).multiplyScalar(0.5).add(mesh.position)))); // Below them all, so that it covers none.
    const [first, ...rest] = touchedMark.sign.parts; wanted.push({ thing: `mark ${touchedMark.system.name}`, text: [first, ...rest].map(({ words, mark }) => rest.length ? `${words} ${mark.count}` : words).join(" \u00b7 "), ...(rest.length ? {} : { more: String(touchedMark.sign.count) }), x: onScreen(mesh.position).x, y: Math.min(height - 90, Math.max(...corners.map(({ y }) => y)) + 16), weight: 7e7, kind: "file held" }); }
  if (touchedThread) { const p = onScreen(touchedThread.at); wanted.push({ thing: `package ${touchedThread.name}`, text: touchedThread.name, ...(touchedThread.used ? { more: String(touchedThread.used) } : {}), x: p.x, y: p.y - 14, weight: 5e7, kind: "file held" }); }
  // What came to stand under a building on this day has its name, where one is near enough to tell the roots apart.
  if (showsChange && data.days && !held) for (const { system, id, root, spot } of freshRoots()) { const at = spot(system.open > 0.5); if (system.px < 90 && system.open < 0.5 || walled(at)) continue; const p = onScreen(at); if (p.deep > 0) wanted.push({ thing: `fresh ${id}`, text: root.name, x: p.x, y: p.y + (system.open > 0.5 ? -14 : 16), weight: 5 + Math.min(20, system.px / 20) + root.used / 100, kind: "file changed" }); }
  // Whoever a line leads to has a name; where it leads off the screen, at the edge it leaves by.
  const asked = held ?? pointed; if (asked) { const from = onScreen(asked.at), low = height - 26;
    for (const { who, name, count, out } of reach.slice(0, 18)) {
      const p = onScreen(who instanceof Vector3 ? who : who.at); if (p.deep < 0) continue; let { x, y } = p, ball: number | undefined; const right = width - 70, left = 70, top = 24;
      if (x < left || x > right || y < top || y > low) { const dx = x - from.x, dy = y - from.y, k = Math.min(dx > 0 ? (right - from.x) / dx : dx < 0 ? (left - from.x) / dx : 9, dy > 0 ? (low - from.y) / dy : dy < 0 ? (top - from.y) / dy : 9); x = from.x + dx * Math.max(0, Math.min(1, k)); y = from.y + dy * Math.max(0, Math.min(1, k)); }
      else if (!(who instanceof Vector3) && isFile(who)) ball = Math.max(2, who.px);
      // One that has its name in sight already keeps it where it stands: a name that goes away from the hand cannot be pressed.
      const old = wanted.findIndex(each => each.thing === who); if (old >= 0) { if (wanted[old].kind === "folder") ({ x, y } = wanted[old]); wanted.splice(old, 1); }
      wanted.push({ thing: who instanceof Vector3 ? name : who, text: name, ...(count > 1 ? { more: String(count) } : {}), ...(ball ? { ball } : {}), x, y, weight: 3e6 + count, kind: `end ${out ? "used" : "user"}`, ...partlyOf(who) });
    } }
  for (const name of wanted) if ((tags.get(name.thing)?.seen ?? 0) > 0.5) name.weight *= 1.7;
  // A folder's name that the hand is on its way to stays, whatever ball the hand passes over; that one's own name makes way.
  if (mouse.x) for (const name of wanted) if (typeof name.thing !== "string" && isFolder(name.thing) && (tags.get(name.thing)?.seen ?? 0) > 0.5 && Math.abs(name.x - mouse.x) < 130 && Math.abs(name.y - mouse.y) < 60) name.weight = Math.max(name.weight, 4e7);
  wanted.sort((a, b) => b.weight - a.weight);
  // By day a dark name on a dark building cannot be read.
  const dark = inside || night ? [] : systems.flatMap(system => { const { x, y, deep: far } = onScreen(system.at), r = system.px * 0.86; return system.sealed && far > 0 ? [{ system, box: [x - r, y - r, x + r, y + r] as const }] : []; });
  const taken: [number, number, number, number][] = covered(), now = new Set<Thing | string>(), spots: typeof named = [], parts: typeof partNames = []; // Nothing under a panel or the dock.
  const standing = wanted.flatMap(({ thing }) => { const one = tags.get(thing); return one?.box && one.seen > 0.5 ? [{ thing, box: one.box }] : []; });
  for (const name of wanted) {
    if (now.size >= 46) break;
    if (name.x < -80 || name.x > width + 80 || name.y < 14 || name.y > height + 20) continue;
    const broad = (): number => name.kind === "system" ? Math.max(8.4 * name.text.length, 5.5 * (name.more?.length ?? 0)) + 8 : name.kind === "part" ? 9.2 * name.text.length + 6 : lettersOf(name.text, name.kind.endsWith(" held")) + (name.more ? 7 + lettersOf(name.more, false) : 0) + (name.partly ? 32 : 16); let w = broad(), h = name.kind === "system" ? 36 : 22; const was = tags.get(name.thing), { x: mx, y: my, ball } = name, boxAt = (y: number): [number, number, number, number] => [name.x - w / 2, y - h / 2, name.x + w / 2, y + h / 2], free = (y: number): boolean => { const box = boxAt(y); return !taken.some(t => t[0] < box[2] + 3 && t[2] > box[0] - 3 && t[1] < box[3] + 2 && t[3] > box[1] - 2) && !((name.kind === "system" || name.kind === "part") && dark.some(({ system, box: t }) => system !== name.thing && t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])); };
    const heights = name.kind === "file held" ? [name.y, name.y + 27, name.y - 27] : name.kind === "system" ? [name.y, name.y - 15, name.y + 13, name.y - 30] : [name.y]; let side: Side = "on", y = now.has(name.thing) ? undefined : ball === undefined ? heights.find(free) : undefined;
    if (ball !== undefined && !now.has(name.thing)) {
      // It stays on the side it stands on as long as there is room, so that none jumps to and fro and none goes away from the hand that is on its way to it.
      const spot = (on: Side): [number, number] => on === "on" ? [mx, my] : on === "below" ? [mx, my + ball + 13] : on === "above" ? [mx, my - ball - 13] : [mx + (on === "right" ? 1 : -1) * (ball + 5 + w / 2), my], order = SIDES.filter(on => on !== "on" || ball > 20), kept = was?.seen && order.includes(was.side) ? was.side : undefined, sides = kept ? [kept, ...order.filter(on => on !== kept)] : order, // It is taken for the name of whatever ball is nearest, so beside its own it comes as near to no other.
      alone = ([l, t, r, b]: [number, number, number, number]): boolean => !balls.some(other => other.file !== name.thing && Math.hypot(Math.max(l - other.x, 0, other.x - r), Math.max(t - other.y, 0, other.y - b)) < other.file.px + 5),
        fits = (on: Side): boolean => { [name.x, y] = spot(on); return free(y) && name.x - w / 2 > 2 && name.x + w / 2 < width - 2 && (on === "on" || alone(boxAt(y))); };
      // One that comes takes no place where another stands, if it has a choice: on the way to a name the hand passes over balls, and their names would push that one away from it.
      const clear = (on: Side): boolean => { [name.x, y] = spot(on); const box = boxAt(y); return !standing.some(other => other.thing !== name.thing && other.box[0] < box[2] + 3 && other.box[2] > box[0] - 3 && other.box[1] < box[3] + 2 && other.box[3] > box[1] - 2); };
      const found = (was?.seen ? undefined : sides.find(on => fits(on) && clear(on))) ?? sides.find(fits) ?? [order[0]].find(on => { [name.x, y] = spot(on); return free(y); }); if (found) { side = found; [name.x, y] = spot(found); } else { [name.x, name.y] = spot(order[0]); y = name.kind === "file held" ? [name.y + 27, name.y - 27].find(free) : undefined; }
    }
    if (y === undefined && !now.has(name.thing)) { if (name.less && !name.gold) { name.more = name.less; w = broad(); y = heights.find(free); } /* Its name alone, where there is no room for more. */ if (y === undefined && name.kind === "system" && name.more && !name.gold) { delete name.more; w = broad(); h = 20; y = [name.y + 8, name.y + 20, name.y - 6, name.y - 18].find(free); } for (const [ox, oy] of name.others ?? []) if (y === undefined) { name.x = ox; if (free(oy)) y = oy; } }
    if (y === undefined) continue; name.y = y; const box = boxAt(y);
    taken.push(box); now.add(name.thing); if (typeof name.thing !== "string") spots.push({ thing: name.thing, box }); else if (name.kind === "part") parts.push({ name: name.text, box });
    let one = tags.get(name.thing); if (!one) { one = { element: labels.appendChild(document.createElement("div")), seen: 0, lit: 1, dx: 0, dy: 0, side, off: [0, 0] }; tags.set(name.thing, one); }
    const { element } = one, words = `${name.text} ${name.kind} ${name.more} ${name.gold} ${name.partly}`;
    if (element.dataset.text !== words) { element.dataset.text = words; element.className = `name ${name.kind}${name.partly ? " partly" : ""}`; element.textContent = name.text; if (name.more) { const more = document.createElement("i"); more.textContent = name.more; more.className = name.gold ? "gold" : ""; element.append(more); } }
    one.lit = name.kind === "folder" ? Math.min(1, (name.thing as Folder).light * 1.4) * (1 - smooth(0.55, 0.8, (name.thing as Folder).open)) : name.kind === "system" ? (1 - smooth(0.2, 0.5, goneInto(name.thing as System))) * mix(0.25, 1, (name.thing as System).heed) : name.kind === "part" ? mix(0.25, 1, heedOf.get(name.text)?.heed ?? 1) : 1;
    const from = typeof name.thing === "string" ? { x: 0, y: 0 } : onScreen(name.thing.at); const dx = name.x - from.x, dy = name.y - from.y; if (one.side !== side && one.seen && !matchMedia("(prefers-reduced-motion: reduce)").matches) one.off = [one.dx + one.off[0] - dx, one.dy + one.off[1] - dy]; one.side = side; one.dx = dx; one.dy = dy; one.box = box;
  }
  named = flat > 0 ? [] : spots; partNames = flat > 0 ? [] : parts; let moving = false;
  for (const [thing, one] of tags) {
    const goal = now.has(thing) ? 1 : 0; one.seen = goal ? Math.min(1, one.seen + dt / 130) : Math.max(0, one.seen - dt / 110);
    if (one.seen === 0 && !goal) { one.element.remove(); tags.delete(thing); continue; }
    if (one.seen !== goal) moving = true; one.off = one.off.map(off => Math.abs(off) < 0.5 ? 0 : off * Math.exp(-dt / 60)) as [number, number]; if (one.off[0] || one.off[1]) moving = true;
    const from = typeof thing === "string" ? { x: 0, y: 0 } : onScreen(thing.at);
    one.element.style.transform = `translate(${Math.round(from.x + one.dx + one.off[0])}px, ${Math.round(from.y + one.dy + one.off[1])}px) translate(-50%, -50%)`;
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
      const a = systems.find(s => s.name === from), b = systems.find(s => s.name === to); const told = toldWays.some(way => way.includes(from) && way.includes(to)); if (kind === "call" || !a || !b || !told && a.stands.some(root => root.own && root.name === to)) continue; const { seen } = wayBetween(from, to); if (!seen) continue; pen.setLineDash(told ? [] : [6, 5]);
      const p = onScreen(a.at), q = onScreen(b.at), l = Math.hypot(q.x - p.x, q.y - p.y), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2 + 0.2 * l;
      const end = (own: System, middle: { x: number; y: number; deep: number }): [number, number] => { const far = Math.hypot(mx - middle.x, my - middle.y) || 1, r = Math.min(l * 0.45, 0.62 * Math.max(own.size.x, own.size.y * 0.8) * perUnit / Math.max(1, middle.deep)); return [middle.x + (mx - middle.x) / far * r, middle.y + (my - middle.y) / far * r]; };
      pen.strokeStyle = board().uses; pen.globalAlpha = (told ? 0.9 : 0.5) * far * seen; pen.beginPath(); pen.moveTo(...end(a, p)); pen.quadraticCurveTo(mx, my, ...end(b, q)); pen.stroke(); pen.globalAlpha = 1;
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
    const wide = Math.min(8, 3.2 + 0.7 * Math.log2(count)); pen.globalAlpha = strength; pen.beginPath(); pen.arc(hole.x, hole.y, wide, 0, 2 * Math.PI); pen.fillStyle = PLANE.hole; pen.fill(); pen.lineWidth = 2; pen.strokeStyle = out ? USES : OFFERS; pen.stroke(); pen.globalAlpha = 1;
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
/** The file somebody has gone on to in the 2D map, until one comes out by it. */
let onward2d: File | null = null;
let said = "", outdoors: boolean | undefined;
function way(): void {
  const at = onward2d ?? subject, inside = systems.find(system => system.open > 0.5), parts: { text: string; go: () => void }[] = [{ text: data.title, go: leave }];
  if (inside) { parts.push({ text: inside.name, go: () => fly(around(inside)) }); const own: Folder[] = []; if (at && flat > 0.5) for (let folder: Folder | null = at.folder; folder; folder = folder.parent) own.unshift(folder); for (const folder of own.length ? own : chain) if (folder.parent && (own.length || folder.open > 0.5)) parts.push({ text: folder.name, go: () => fly(intoFolder(folder)) }); if (at && flat > 0.5) parts.push({ text: at.name, go: () => undefined }); }
  const text = parts.map(part => part.text).join("\0"); if (text !== said) { said = text; page.places(parts); } tellPage(); tellPointed();
}
/** What the page was told last: what can be done and what is on, and where one had come to rest. */
const toldPage = { shown: "", place: "" };
/** Whether one is on the way somewhere. */
const onTheWay = (): boolean => Boolean(flight ?? zoom ?? turning) || flat !== flatGoal;
/** Where one is on the way to, as far as that has a name. */
let bound: string | null | undefined;
/** Where one is; on the way, where one is going or else where one was last at rest: an address names no place that is only passed through. */
const restingPlace = (): SceneAddress => { const now = place(); return arrives ? { ...now, at: given.from } : !onTheWay() ? now : bound !== undefined ? { ...now, at: bound } : toldPage.place ? { ...now, at: (JSON.parse(toldPage.place) as SceneAddress).at } : now; };
function tellPage(): void {
  // What a building is is said before it, and in it until one goes on to something there.
  if (grasped?.system && !flight && chain.some(folder => folder.parent && folder.open > 0.6)) { grasped = null; panel(); return; }
  const now = JSON.stringify(shown()), here = JSON.stringify(restingPlace()); if (now === toldPage.shown && here === toldPage.place) return;
  toldPage.shown = now; toldPage.place = here; sayTime(); page.changed();
}
/** What the pointer is on, for the page's line of names. */
let toldPointed = "";
function tellPointed(): void {
  const wire = touchedWire?.wire, what = flat > 0.5 ? null : pointed ? isFile(pointed) ? { name: pointed.name, home: pointed.path.slice(0, -pointed.name.length - 1), kind: "file" as const } : isFolder(pointed) ? { name: pointed.name, home: pointed.path.split("/").slice(0, -1).join("/"), kind: "folder" as const } : { name: pointed.name, ...(pointed.kind ? { home: pointed.kind } : {}), kind: "system" as const }
    : wire ? { name: `${wire.from.name} \u2192 ${wire.to.name}`, ...(wire.roads[0]?.over ? { home: wire.roads[0].over } : {}), kind: "line" as const } : touchedThread ? { name: touchedThread.name, kind: "name" as const } : null, text = JSON.stringify(what); if (text === toldPointed) return; toldPointed = text; page.pointed(what);
}

// ---- the hand ----
interface Stand { at: Vector3; span: number; turn?: number; lift?: number }
/** How far a building's files reach out from its middle on the day that is shown, but for the few that lie furthest out. */
const reachOf = (system: System): number => { const far = files.filter(file => file.there && file.folder.system === system).map(file => file.home.distanceTo(system.at)).sort((a, b) => a - b); return far.length ? far[Math.floor(0.93 * (far.length - 1))] : system.root!.r; };
const around = (thing: Thing): Stand => isFile(thing) ? { at: thing.at.clone(), span: thing.r * 7.5 } : isFolder(thing) ? { at: thing.at.clone(), span: thing.r * 2.0 } : thing.root ? { at: thing.at.clone(), span: data.days ? Math.min(thing.root.r * 2.35, Math.max(thing.root.r * 0.5, reachOf(thing) * 2.9)) : thing.root.r * 2.7 } : { at: thing.at.clone(), span: Math.max(thing.size.x, thing.size.y) * 2.6 };
/** Where one arrives at a file that somebody named: turned so that what it is tied to lies before one. Who walks up to it and presses it stays turned as they are. */
const arriveAt = (file: File): Stand => ({ ...around(file), turn: turnedTo(eye.turn, [...file.uses, ...file.usedBy].filter(({ there }) => there).map(({ at }) => [at.x - file.at.x, at.z - file.at.z] as const)) });
/** What has this name: a file or a folder by its path, a building by its own. */
const thingAt = (at: string): Thing | undefined => { const file = byPath.get(at); return file?.there ? file : folders.find(({ path, parent }) => parent && path === at) ?? systems.find(({ name }) => name === at); };
/** From where all of it is seen: what a look at it is measured against. */
const wholeOf = (at: string | null | undefined): Stand => { const thing = at ? thingAt(at) : undefined; return thing ? around(thing) : home(); };
/** How one looks at a place, against all of it; and a stand where one looks at it so. */
const glanceAt = (at: string | null | undefined): Glance => { const { at: mid, span } = wholeOf(at), d = eye.at.clone().sub(mid).divideScalar(span); return [d.x, d.y, d.z, eye.span / span, Math.atan2(Math.sin(eye.turn), Math.cos(eye.turn)), eye.lift]; };
const standBy = (at: string | null | undefined, [x, y, z, far, turn, lift]: Glance): Stand => { const { at: mid, span } = wholeOf(at); return { at: mid.clone().add(new Vector3(x, y, z).multiplyScalar(span)), span: span * far, turn, lift }; };
/** Whether one is still to be taken to where a link leads: "a person who opens a shared link always starts at the maximum semantic zoom-out and is automatically zoomed in to where the sender put them" (the owner, December 14, 2026). Not where somebody wants no motion. */
let arrives = Boolean(given.arrives && given.from && !matchMedia("(prefers-reduced-motion: reduce)").matches);
/** Where one stands when the page opens: at what one was at before; else before the board, or in the only building there is where what is told is its history. */
function standAtFirst(): void {
  Object.assign(eye, home()); const from = arrives ? undefined : given.from, own = systems.filter(system => system.root), root = data.days && own.length === 1 && own[0], file = from ? byPath.get(from) : undefined, was = file?.there ? file : from ? folders.find(folder => folder.path === from) ?? own.find(({ name }) => name === from) : undefined;
  if (was) Object.assign(eye, isFolder(was) && was.parent ? goInto(was) : was === file ? given.down && maps(file) ? before(file) : arriveAt(file) : around(was as Folder | System)); else if (root && from !== null) Object.assign(eye, around(root)); if (given.eye && !arrives) Object.assign(eye, standBy(from, given.eye)); if (file && was === file) hold(file); wake(false);
}
const home = (turn?: number, lift?: number): Stand => framing(wholeBoard, turn, lift);
/** A part of the board with what stands on it, as one looks at the board now. */
const partOf = ({ rect: { x, y, w, d } }: SceneData["regions"][number]): Stand => framing([{ x: x - 24, y: y - 24, w: w + 48, d: d + 48, high: 90 }], eye.turn, inBuilding() ? undefined : eye.lift);
/** The ground a building stands on, and how high it is. */
const groundOf = ({ full: { at, size } }: System): Patch => ({ x: at.x - size.x * 0.5, y: at.z - size.z * 0.5, w: size.x, d: size.z, high: at.y + size.y * 0.5 });
/** How much of the foot of the picture the dock and what lies under it take, which is more on a narrow screen. */
function underDock(): number { const dock = page.parent.ownerDocument.querySelector<HTMLElement>(".perspective-controls:not([hidden])")?.getBoundingClientRect(); return dock?.width ? view.getBoundingClientRect().bottom - dock.top + 14 : 0; }
const wholeBoard = boardWhole(data, given.newcomers ? SPOT : undefined);
/** Where one stands to have all of this ground in sight, as the board is seen when the page opens: under the bars, over what stands at the foot of the picture, and beside the panel where it takes some of it. */
function framing(all: readonly Patch[], turn?: number, lift?: number, taken = { left: 0, foot: 0 }): Stand & { /** Whether any of it lies under this piece of the screen then. */ under(box: readonly [number, number, number, number]): boolean } {
  const { at, boxes, ...rest } = inSight(all, { width, height, foot: Math.max(footOf(Boolean(bar) && timely), underDock(), taken.foot), left: taken.left }, turn, lift); return { ...rest, at: new Vector3(...at), under: ([x0, y0, x1, y1]) => boxes.some(box => box[0] < x1 && box[2] > x0 && box[1] < y1 && box[3] > y0) };
}
/**
 * Where one stands to see a building, or a part of the board, with all that is one step from it: so that wherever one goes on to,
 * the place one comes from is still before one. As one looks at the board now, and with nothing of it under the open panel.
 */
function beforeHops(subject: Subject): Stand {
  const names = withHops(subject, hops), all = systems.filter(({ name }) => names.has(name)).map(groundOf), turn = eye.turn, lift = inBuilding() ? undefined : eye.lift, from = view.getBoundingClientRect(), { left, top, right, width: wide } = card.element.getBoundingClientRect(), plain = framing(all, turn, lift);
  const panel = [left - from.left - 12, top - from.top - 12, right - from.left + 12, height] as const, ways = !wide || !plain.under(panel) ? [plain] : [framing(all, turn, lift, { left: panel[2], foot: 0 }), framing(all, turn, lift, { left: 0, foot: height - panel[1] })], best = ways.reduce((a, b) => b.span < a.span ? b : a);
  return { at: best.at, span: Math.max(best.span, home(turn, lift).span / 2.4), turn: best.turn, lift: best.lift };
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
/** `toward` says where that is, for whoever is on the way to a place that has a name: a path, a building, or null for the whole board. */
function fly(to: Stand, done?: () => void, toward?: string | null): void {
  bound = toward; if (flat > 0) { lay(0, 1300); turned = () => fly(to, done, toward); return; } // Out of a 2D map first, the way one came.
  zoom = null; landed = null;
  const from = { at: eye.at.clone(), span: eye.span, turn: eye.turn, lift: eye.lift }, far = to.at.distanceTo(from.at), rho = 1.25, w0 = from.span, w1 = to.span;
  let length: number, stand: (s: number) => [number, number];
  if (far < 1e-3 * w0) { const k = w1 < w0 ? -1 : 1; length = Math.abs(Math.log(w1 / w0)) / rho; stand = s => [0, w0 * Math.exp(k * rho * s)]; }
  else {
    const b = (end: 0 | 1): number => { const w = end ? w1 : w0; return (w1 * w1 - w0 * w0 + (end ? -1 : 1) * rho ** 4 * far * far) / (2 * w * rho * rho * far); }, r = (v: number): number => Math.log(-v + Math.sqrt(v * v + 1)), r0 = r(b(0)), r1 = r(b(1));
    length = (r1 - r0) / rho; stand = s => { const c = Math.cosh(r0); return [w0 / (rho * rho) * (c * Math.tanh(rho * s + r0) - Math.sinh(r0)) / far, w0 * c / Math.cosh(rho * s + r0)]; };
  }
  const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.max(420, Math.min(7500, 980 * length)), begun = performance.now(), turn = nearTurn(from.turn, to.turn ?? from.turn), lift = to.lift ?? from.lift;
  landed = done ?? null;
  flight = now => { const t = Math.min(1, (now - begun) / time), e = carriedTo(t), [along, span] = stand(e * length); eye.at.lerpVectors(from.at, to.at, t === 1 ? 1 : along); eye.span = t === 1 ? w1 : span; eye.turn = mix(from.turn, turn, e); eye.lift = mix(from.lift, lift, e); return t < 1; };
  wake();
}
/** The thing under the pointer: what the name there names, else a file large enough to be hit, however many skins are round it, else the outermost folder that is shut and whose skin it is over, else a building. */
function under(x: number, y: number): Thing | null {
  const name = named.find(({ thing, box }) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3] && (tags.get(thing)?.seen ?? 0) > 0.4); if (name) return name.thing;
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
 * One may look up from below as well, by a tenth of a circle: there hang the roots (the owner, January 1, 2027: "a little bit of an ability to look up beyond flat").
 */
const LOWEST = -0.6;
function turnBy(turn: number, lift: number): void {
  const axes = (): Vector3[] => { const [s, c, l, m] = [Math.sin(eye.turn), Math.cos(eye.turn), Math.sin(eye.lift), Math.cos(eye.lift)]; return [new Vector3(c, 0, -s), new Vector3(-l * s, m, -l * c), new Vector3(-m * s, -l, -m * c)]; };
  const room = systems.find(system => system.open > 0.5 && system.root), middle = room && !held && flat === 0 && chain.every(folder => !folder.parent || folder.sunk < 0.15) ? room.root!.at : eye.at, off = eye.at.clone().sub(middle), along = axes().map(axis => axis.dot(off));
  eye.turn += turn; eye.lift = Math.max(LOWEST, Math.min(1.5, eye.lift + lift)); if (middle !== eye.at) { const at = middle.clone(); axes().forEach((axis, i) => at.addScaledVector(axis, along[i])); eye.at.copy(at); }
}
const view = root.getElementById("view")!; let mouse = { x: 0, y: 0 };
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
  stoodBefore = null; flight = null; landed = null; bound = undefined;
  const { thing, over } = by < 1 ? aimed(x, y) : { thing: null, over: eye.at.clone() }; if (by < 1) meant = isFile(thing) ? thing.folder : isFolder(thing) ? thing : null; else eager = null;
  // With a file held, the skin that holds all of its 2D map is the last to go through: the next turns lay that flat.
  // With none held, one goes on inward up to a ball, and its 2D map is where that leads.
  if (maps() && freed.t === 0) {
    if (by < 1 && !held && flat === 0 && isFile(thing) && thing.px > 0.16 * height) hold(thing);
    const common = held ? commonOf(membersOf(held)) : null, arrived = held && (held.px > 0.16 * height || (common ? common.px > 0.4 * height : held.folder.system.open > 0.9));
    if (by > 1 ? flatGoal > 0 : flatGoal > 0 || (arrived && subject && plans.has(subject.path) && showing(subject.path))) { zoom = null; turning = null; flatGoal = Math.max(0, Math.min(1, flatGoal - Math.log(by) * 1.15)); touched = performance.now(); wake(); return; }
    // Its map is still being laid out: nobody goes through the ball meanwhile, and it opens by itself once it can.
    if (by < 1 && held && held.px > 0.16 * height) { eager = held; zoom = { over: held.at.clone(), into: held.at.clone(), goal: Math.max(held.r * 3.4, Math.min(eye.span, zoom?.goal ?? eye.span) * by) }; out = false; wake(); return; }
  }
  const least = Math.min(...files.map(file => file.r)) * 1.5, goal = Math.max(by < 1 ? least : 0, Math.min(most(), (zoom?.goal ?? eye.span) * by));
  if (by > 1) { // Stepping back leads out through the middle of what one is in, so that its skin closes round it before one's eyes.
    const middle = [...chain].reverse().find(folder => folder.r * 1.5 > goal * 0.5)?.at ?? systems.find(system => system.open > 0.02)?.at ?? home().at;
    zoom = { over: middle.clone(), into: null, goal }; out = true;
  } else { zoom = { over, into: over, goal }; out = false; }
  wake();
}
let out = false;
/** The file somebody is on their way into, whose 2D map is not there yet. */
let eager: File | null = null;
view.addEventListener("wheel", event => { event.preventDefault(); const pixels = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? height : 1); nearer(Math.exp(Math.max(-240, Math.min(240, pixels)) * (event.ctrlKey ? 0.01 : 0.0021)), event.offsetX, event.offsetY); }, { passive: false, signal });
let drag: { x: number; y: number; button: number; moved: boolean } | null = null;
view.addEventListener("contextmenu", event => event.preventDefault(), { signal });
view.addEventListener("pointerdown", event => { drag = { x: event.clientX, y: event.clientY, button: event.shiftKey || event.ctrlKey ? 2 : event.button, moved: false }; view.setPointerCapture(event.pointerId); }, { signal });
view.addEventListener("pointermove", event => {
  const box = view.getBoundingClientRect(); mouse = { x: event.clientX - box.left, y: event.clientY - box.top };
  if (drag) { const dx = event.clientX - drag.x, dy = event.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 5) return; drag.moved = true; drag.x = event.clientX; drag.y = event.clientY; flight = null; zoom = null; stoodBefore = null;
    if (drag.button === 2) turnBy(-dx * 0.006, dy * 0.005); else { const k = eye.span / height; eye.at.addScaledVector(side, -dx * k).addScaledVector(up, dy * k); } wake(); return; }
  const now = under(mouse.x, mouse.y), marked = now && (isFile(now) || isFolder(now)) ? null : markAt(mouse.x, mouse.y); if (marked?.sign !== touchedMark?.sign) { touchedMark = marked; view.style.cursor = marked ? "pointer" : "grab"; wake(); } const hung = now && (isFile(now) || isSolid(now, mouse.x, mouse.y)) ? null : wireAt(mouse.x, mouse.y, now), thread = hung || now && (isFile(now) || isSolid(now, mouse.x, mouse.y)) ? null : threadAt(mouse.x, mouse.y, now); if (now !== pointed || thread !== touchedThread || hung?.wire.key !== touchedWire?.wire.key) { pointed = now; touchedThread = thread; touchedWire = hung; touch(); view.style.cursor = now || thread || hung ? "pointer" : "grab"; wake(); }
  seek(!now && !marked && !hung && !thread);
}, { signal });
/** Whether the pointer is on a building's own walls or its name, and not only near it: then the building is meant, whatever goes by before it. */
function isSolid(thing: Thing, x: number, y: number): boolean {
  if (isFile(thing) || isFolder(thing)) return false; if (named.some(({ thing: own, box }) => own === thing && x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3])) return true;
  sight.origin.copy(camera.position); sight.direction.copy(forward).multiplyScalar(perUnit).addScaledVector(side, x - width / 2).addScaledVector(up, height / 2 - y).normalize(); block.setFromCenterAndSize(thing.at, thing.size); return sight.intersectBox(block, met) !== null;
}
/** The wire under the pointer, and where on it. What stands before it on the screen comes first. */
let touchedWire: { wire: Strung; at: Vector3 } | null = null;
function wireAt(x: number, y: number, over: Thing | null): typeof touchedWire {
  if (flat > 0.1) return null; let best: typeof touchedWire = null, least = 9; const front = over && !isFile(over) && !isFolder(over) ? deep(over.at) - over.size.x * 0.5 : Infinity, inside = systems.find(system => system.open > 0.6);
  for (const wire of strung) if (wire.seen > 0.2) for (const curve of [wire.over, ...(inside === wire.from ? wire.outs : []), ...(inside === wire.to ? wire.ins : [])]) { let was = onScreen(new Vector3(...curve.from)); for (let k = 1; k <= 14; k++) { const p = onCurve(curve, k / 14), now = onScreen(p), dx = now.x - was.x, dy = now.y - was.y, t = Math.max(0, Math.min(1, ((x - was.x) * dx + (y - was.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - was.x - dx * t, y - was.y - dy * t); if (was.deep > 0 && now.deep > 0 && d < least && now.deep < front) { least = d; best = { wire, at: p }; } was = now; } }
  return best;
}
/** What one has taken hold of that is no file: a wire, a package by one of its roots, a number on the ground, or a building. */
let grasped: { wire?: Strung; curve?: Curve; marked?: { system: System; sign: Sign }; system?: System; part?: (typeof parts)[number] } | null = null, touchedMark: ReturnType<typeof markAt> = null;
function grasp(what: typeof grasped): void { if (held) hold(null); grasped = what; touch(); panel(); wake(); }
/** The way along a wire, from the file that calls to the one that is called, or the other way about, as points and how far along each is. */
function wayAlong(wire: Strung, back: boolean, file?: File): { points: Vector3[]; long: number[] } {
  const near = (list: Curve[], file?: File): Curve | undefined => file ? list.find(({ to }) => new Vector3(...to).distanceTo(file.at) < file.r * 1.6 + 1) ?? list[0] : list[0], sampled = (curve: Curve | undefined, turned: boolean): Vector3[] => curve ? Array.from({ length: 25 }, (_, i) => onCurve(curve, turned ? 1 - i / 24 : i / 24)) : [];
  const points = [...sampled(near(wire.outs, back ? file : undefined), true), ...sampled(wire.over, false), ...sampled(near(wire.ins, back ? undefined : file), false)]; if (back) points.reverse(); const goal = file ?? (back ? wire.from : wire.to); if (isFile(goal) || goal.root) points.push(goal.at.clone());
  const long = [0]; points.forEach((p, i) => { if (i) long.push(long[i - 1] + p.distanceTo(points[i - 1])); }); return { points, long };
}
/**
 * Along a wire, the whole way, as somebody goes who rides on it: the camera is on the wire too, a little behind the place one
 * looks at, and so it goes out by the one window and in by the other, with what one goes to ahead. The wheel or a drag takes over at any time.
 */
function ride(wire: Strung, back: boolean, file?: File): void {
  if (freed.goal) free(false); if (flat > 0) { lay(0, 1300); turned = () => ride(wire, back, file); return; }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { fly(around(file ?? (back ? wire.from : wire.to)), () => { if (file) hold(file); }); return; }
  zoom = null; const { points, long } = wayAlong(wire, back, file), whole = long[long.length - 1], end = around(file ?? (back ? wire.from : wire.to)), at = (far: number): Vector3 => { const d = Math.max(0, Math.min(whole, far)); let i = 1; while (i < long.length - 1 && long[i] < d) i++; return points[i - 1].clone().lerp(points[i], (d - long[i - 1]) / Math.max(1e-6, long[i] - long[i - 1])); };
  // From the place on it that is nearest to where one is, so that nobody is taken back to go forward.
  let first = 0, least = Infinity; for (let k = 0; k <= 60; k++) { const d = at(whole * k / 60).distanceTo(eye.at); if (d < least - 0.5) { least = d; first = whole * k / 60; } } if (first > whole * 0.8) first = 0;
  const from = { at: eye.at.clone(), span: eye.span, turn: eye.turn, lift: eye.lift }, BEHIND = 40, STEPS = 480;
  landed = () => { if (file) hold(file); };
  const looks = facing(from.turn, Array.from({ length: STEPS + 1 }, (_, i) => at(mix(first, whole, i / STEPS) - BEHIND)), points[points.length - 1]);
  const stand = (i: number): { at: Vector3; span: number; turn: number; lift: number } => {
    const t = i / STEPS, place = at(mix(first, whole, t)), /* First to the wire, while one still sees far, and only then up to it: so it is in the middle from the start, and no moment is empty. */ there = smooth(0, 0.16, t), join = smooth(0.04, 0.34, t), leave = smooth(0.80, 1, t);
    const spot = place.addScaledVector(new Vector3(0, 1, 0), 1.4 * (1 - leave)).lerp(from.at, 1 - there).lerp(end.at, leave), span = Math.exp(mix(mix(Math.log(from.span), Math.log(34), join), Math.log(end.span), leave)); return { at: spot, span, turn: mix(from.turn, looks[i].turn, join), lift: mix(from.lift, mix(looks[i].lift, 0.24, leave), join) };
  };
  // The way is laid out first, and then gone along so that what goes by speeds up and slows down as it does on a flight.
  const stands = Array.from({ length: STEPS + 1 }, (_, i) => stand(i)), sums = [0]; for (let i = 1; i < stands.length; i++) sums.push(sums[i - 1] + seenBetween(stands[i - 1], stands[i])); const all = sums[STEPS], time = Math.min(8500, 1200 + 640 * all), begun = performance.now(); let i = 1;
  flight = now => { const t = Math.min(1, (now - begun) / time), s = all * carriedTo(t); while (i < STEPS && sums[i] < s) i++; const a = stands[i - 1], b = stands[i], k = Math.max(0, Math.min(1, (s - sums[i - 1]) / Math.max(1e-9, sums[i] - sums[i - 1]))); eye.at.lerpVectors(a.at, b.at, k); eye.span = mix(a.span, b.span, k); eye.turn = mix(a.turn, b.turn, k); eye.lift = mix(a.lift, b.lift, k); return t < 1; };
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
let shining: Curve | System | null = null;
function touch(): void {
  // A building that is pressed has its own roots lit that end in another building here, and those of others that end in it: that is how it is joined to whoever is built with it.
  const of = touchedThread?.curve ?? grasped?.curve ?? null, whose = of ? null : grasped?.system ?? null; if ((of ?? whose) === shining) return; shining = of ?? whose; const lit = new Set<Curve>(), roots = new Set<Beneath>();
  if (of) for (const curve of curves) if (curve.key === of.key) for (let each: Curve | null = curve; each; each = each.on) { lit.add(each); roots.add(each.root); }
  if (whose) for (const curve of curves) if (curve.root.own && !curve.room && (curve.key === whose.name || curve.under === whose.name)) lit.add(curve);
  for (const mesh of [...systems.map(({ under }) => under), runs]) if (mesh) { const how = mesh.geometry.getAttribute("how") as InstancedBufferAttribute; (mesh.userData as Planted).all.forEach(({ curve }, i) => how.setZ(i, lit.has(curve) || curve.to[1] > curve.from[1] && curve.on === null && roots.has(curve.root) ? 1 : 0)); how.needsUpdate = true; }
}
view.addEventListener("pointerup", () => { const was = drag; drag = null; if (was && !was.moved && was.button === 0) { const now = under(mouse.x, mouse.y), part = partAt(mouse.x, mouse.y); if (now && (isFile(now) || isSolid(now, mouse.x, mouse.y))) press(now); else if (part) keep(parts.find(({ region }) => region === part)!); else if (touchedMark) grasp(grasped?.marked?.sign === touchedMark.sign ? null : { marked: touchedMark }); else if (touchedWire) grasp(grasped?.wire?.key === touchedWire.wire.key ? null : { wire: touchedWire.wire }); else if (touchedThread) grasp(grasped?.curve === touchedThread.curve ? null : { curve: touchedThread.curve }); else if (!now && plot?.at) plantAt(plot.at); else press(now); } }, { signal });
view.addEventListener("dblclick", () => { const now = under(mouse.x, mouse.y); if (isFile(now)) goTo(now); else if (pressedLast && performance.now() - pressedLast.at < 900) enter(pressedLast.system); }, { signal });
/** The building that was pressed last, and when: the board moves after the first press, and the second of two quick ones means the same. */
let pressedLast: { system: System; at: number } | null = null;
/** Into a building. What was pressed on the board stays as it is, for when one comes out again. */
function enter(system: System): void { if (!system.root) return; hold(null); fly(around(system), undefined, system.name); }
/**
 * Keeps a building or a part of the board: its ways stay drawn, its panel says what it is, and all that is one step from it is
 * before one. The same press again, while the panel is open, lets go of it.
 */
function keep(what: System | (typeof parts)[number], still = false): void {
  const part = "region" in what, subject = part ? partly(what) : just(what), open = part ? grasped?.part === what : grasped?.system === what, was: Stand = { at: eye.at.clone(), span: eye.span, turn: eye.turn, lift: eye.lift }, first = !trail.length && !inBuilding(), next = pressOn(trail, subject, open);
  trail = next.trail; grasp(next.open ? part ? { part: what } : { system: what } : null); if (!next.open) { if (!trail.length) goBack(); return; }
  if (first && !still) stoodBefore = was; page.pressed(part ? { name: what.region.name, kind: "system", go: () => { if (grasped?.part !== what) keep(what); } } : { name: what.name, ...(what.kind ? { home: what.kind } : {}), kind: "system", go: () => { if (grasped?.system !== what) keep(what); } });
  if (still) return; const to = beforeHops(subject), ratio = to.span / eye.span; if (inBuilding() || ratio > 1.15 || ratio < 0.8 || to.at.distanceTo(eye.at) > 0.05 * to.span) fly(to, undefined, null);
}
/** Has just these pressed, by their names, and the last of them open: as a link says it, or as it was before the scene made way for another. `still`: one stands where one is to stand already. */
function keepAll(names: readonly string[], still = false): void {
  const all = names.flatMap(name => systems.find(each => each.name === name) ?? heedOf.get(name) ?? []), last = all.at(-1); trail = all.map(each => "region" in each ? partly(each) : just(each)); stoodBefore = null; if (grasped?.system || grasped?.part || held) hold(null); if (!last) { tellPage(); wake(); return; }
  trail = trail.slice(0, -1); keep(last, still);
}
/** Back to where one stood before the first press. */
function goBack(): void { const to = stoodBefore; stoodBefore = null; if (to && !inBuilding()) fly(to, undefined, null); }
/** Lets go of all that was pressed on the board. */
function letGo(): void { trail = []; if (held || grasped) hold(null); goBack(); tellPage(); wake(); }
view.addEventListener("pointerleave", () => { if (!drag) mouse = { x: 0, y: 0 }; if (pointed && !drag) { pointed = null; wake(); } }, { signal });
/** Out to the whole board, with nothing in hand any more. */
function leave(): void { trail = []; stoodBefore = null; hold(null); fly(home(), undefined, null); }
function hold(file: File | null): void {
  held = file; if (grasped) { grasped = null; touch(); } onward2d = null; if (file) { subject = file; setTimeout(() => { if (held === file) ask(file); }, 50); page.pressed({ name: file.name, home: file.path.slice(0, -file.name.length - 1), kind: "file", go: () => goTo(file) }); } kin = new Set(file ? [...file.uses, ...file.usedBy] : []); panel(); wake();
}
/** A press on what is shut opens it where it is, by going there. A press on a file holds it, and moves nothing; the same press lets go. */
function press(thing: Thing | null): void {
  if (!thing) { if (held || grasped) hold(null); else if (trail.length && !inBuilding()) letGo(); return; }
  if (isFile(thing)) { hold(held === thing ? null : thing); return; }
  if (isFolder(thing)) { if (grasped) hold(null); fly(thing.parent ? goInto(thing) : around(thing)); page.pressed({ name: thing.name, home: thing.path.split("/").slice(0, -1).join("/"), kind: "folder", go: () => fly(goInto(thing)) }); return; }
  // Where there is only one building there is nobody it could have to do with, and a press leads in.
  if (systems.length === 1) { enter(thing); page.pressed({ name: thing.name, ...(thing.kind ? { home: thing.kind } : {}), kind: "system", go: () => enter(thing) }); return; }
  if (pressedLast?.system === thing && performance.now() - pressedLast.at < 400) return; pressedLast = { system: thing, at: performance.now() }; keep(thing);
}
/** To a file by the skin that holds all its 2D map shows; the map itself is laid out on the way there. */
function goTo(file: File, done?: () => void): void {
  if (freed.goal) free(false); if (!wantsToSee(file)) { sought = file; sift(); } if (!file.there && data.days) toToday(true); // Not there on the day one looks at: today it is.
  const go = (): void => { flatGoal = flat = 0; turning = null; hold(file); fly(maps(file) ? before(file) : arriveAt(file), () => { if (!maps(file)) { done?.(); return; } const open = (): void => { if (held !== file || flight) return; if (showing(file.path) && plans.has(file.path)) { lay(1); if (done) setTimeout(done, 1950); } else setTimeout(open, 30); }; open(); }, file.path); };
  bound = file.path; if (flat > 0) { lay(0, 1300); turned = go; } else go();
}
let turned: (() => void) | null = null;
/** Where one is in a folder that somebody opened by a press: near enough for its skin to be open, so that one sees what it holds and the page says where one is. */
const intoFolder = (folder: Folder): Stand => { meant = folder; return { at: folder.at.clone(), span: folder.r / (OPENS[1] - 0.02) }; };
/** The same on the way in, turned a little to where the most of what it holds can be read (bearing.ts). */
const goInto = (folder: Folder): Stand => {
  const to = intoFolder(folder), angle = lens(to.span) * Math.PI / 360, spotOf = ({ x, y, z }: Vector3): [number, number, number] => [x, y, z];
  const own = [...(filesOf.get(folder) ?? []).filter(file => file.there).map((file): Own => ({ at: spotOf(file.home), r: file.r, letters: file.name.length })), ...(childrenOf.get(folder) ?? []).filter(inner => inner.count).map((inner): Own => ({ at: spotOf(inner.at), r: inner.r, letters: inner.name.length + 2 + String(inner.count).length, clear: true }))];
  return { ...to, ...bearingOn(own, spotOf(to.at), { turn: eye.turn, lift: eye.lift }, { width, height, foot: Math.max(footOf(Boolean(bar) && timely), underDock()), distance: to.span / 2 / Math.tan(angle), perUnit: height / 2 / Math.tan(angle) }) };
};
/** To a file or a folder that somebody chose elsewhere on the page, by a search or in a list; says whether it is here. */
function lookFor(path: string | null, eye?: Glance): boolean {
  if (eye && (path === null || thingAt(path))) { const file = path === null ? undefined : byPath.get(path); hold(file ?? null); fly(standBy(path, eye), undefined, path); return true; } if (path === null) { leave(); return true; }
  const file = byPath.get(path); if (file) { if (held !== file || !flight) goTo(file); return true; }
  // Folders with nothing but one folder in them stand as one, under the name of the last.
  const folder = folders.filter(each => each.path === path || each.path.startsWith(`${path}/`)).sort((a, b) => a.path.length - b.path.length)[0] ?? null, within = folder ? [] : files.filter(each => each.path.startsWith(`${path}/`));
  // One with a single file in it is that file.
  if (within.length) { goTo(within[0]); return true; } const system = folder ? undefined : systems.find(({ name }) => name === path); if (system) { hold(null); fly(around(system), undefined, path); return true; } if (!folder) return false;
  if (!folder.count && data.days) toToday(true); hold(null); fly(folder.parent ? goInto(folder) : around(folder.system), undefined, path); return true;
}
/** What the pointer is on, in the words somebody would paste: a path, or the name of what has none. */
const copied = (): string | null => { const wire = touchedWire?.wire; return flat > 0.5 ? null : pointed ? isFile(pointed) || isFolder(pointed) ? pointed.path : pointed.name : wire ? `${wire.from.name} \u2192 ${wire.to.name}` : touchedThread?.name ?? partAt(mouse.x, mouse.y)?.name ?? null; };
// Whatever is pointed at can be copied: "The best softwares are the ones which are just copypaste heaven" (the owner, December 2, 2026).
document.addEventListener("copy", event => {
  const marked = document.getSelection(); if (event.defaultPrevented || !event.clipboardData || !mouse.x || isEditableKeyboardTarget(event.target) || marked && !marked.isCollapsed) return; const text = copied(); if (!text) return;
  event.clipboardData.setData("text/plain", text); event.preventDefault(); const box = view.getBoundingClientRect(), x = box.left + mouse.x, y = box.top + mouse.y; showCopied(text, { left: x, top: y - 4, right: x, bottom: y + 20 });
}, { signal, capture: true });
addEventListener("keydown", event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || isEditableKeyboardTarget(event.target)) return; const key = event.key.toLowerCase();
  if (key === "m") { hearIt(!sound); return; }
  // What stands over the picture answers Escape first, and the 2D map has its own keys.
  if (event.key === "Escape" ? standsAbove() : flat > 0) return;
  const by = event.key === "Escape" || event.key === "Backspace" ? (): void => {
    if (flat > 0) { lay(0); return; } if (event.key === "Escape" && (grasped || held || trail.length && !inBuilding())) { if (inBuilding()) hold(null); else letGo(); return; }
    // One step out: round what one is in, or, for whoever has all of that before them already, round the next that is larger.
    const open = [...chain].reverse().find(folder => folder.open > 0.5); let to: Folder | null = open ?? null; if (to?.parent && eye.span > intoFolder(to).span * 0.85) do to = to.parent; while (to?.parent && intoFolder(to).span < eye.span * 1.15);
    if (!to || to === open && !to.parent) fly(home(), undefined, null); else fly(to.parent ? intoFolder(to) : around(to.system));
  } : ({ d: () => page.light(), f: () => does.fit(), q: () => does.turn(-1), e: () => does.turn(1), t: () => does.above(), "+": () => nearer(1 / 1.35, mouse.x || width / 2, mouse.y || height / 2), "=": () => nearer(1 / 1.35, mouse.x || width / 2, mouse.y || height / 2), "-": () => nearer(1.35, width / 2, height / 2) } as Partial<Record<string, () => void>>)[key];
  if (by) { event.preventDefault(); by(); }
}, { signal });

// ---- for whoever has no mouse: a place to stop at for each thing one could press here ----
const stopsAt = root.getElementById("stops")!, stops = new Map<HTMLButtonElement, Thing>(); let stopsFor = "";
/** Tab goes from building to building on the board, and inside from thing to thing in the folder one is in. Where one stops is as if the pointer were there. */
function layStops(): void {
  const inside = [...chain].reverse().find(folder => folder.open > 0.5), list: Thing[] = flat > 0.5 ? [] : inside ? [...childrenOf.get(inside) ?? [], ...filesOf.get(inside) ?? []].filter(each => isFile(each) ? each.there : each.count).slice(0, 120) : systems.filter(system => system.share > 0.01), key = `${inside?.path ?? ""}\n${list.map(each => isFile(each) || isFolder(each) ? each.path : each.name).join("\n")}`;
  if (key !== stopsFor) {
    stopsFor = key; const had = stopped(); stopsAt.replaceChildren(); stops.clear();
    for (const thing of list) {
      const button = document.createElement("button"); button.type = "button"; button.textContent = thing.name; button.setAttribute("aria-label", [thing.name, isFile(thing) ? thing.kind : manyFiles(isFolder(thing) ? thing.count : thing.root?.count ?? 0)].join(", ")); stops.set(button, thing); stopsAt.append(button);
      button.addEventListener("focus", () => { if (!button.matches(":focus-visible")) return; mouse = { x: 0, y: 0 }; pointed = thing; wake(); }); button.addEventListener("blur", () => { if (pointed === thing && !mouse.x) { pointed = null; wake(); } }); button.addEventListener("click", () => press(thing));
      button.addEventListener("keydown", event => { const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key]; if (way) walk(...way); else if (event.key === "Enter") act(true); else return; event.preventDefault(); event.stopPropagation(); });
    }
    if (had && !list.includes(had)) view.focus({ preventScroll: true }); else if (had) [...stops].find(([, thing]) => thing === had)?.[0].focus({ preventScroll: true });
  }
  const own = [...stops].find(([button]) => button === root.activeElement); if (own) { const [button, thing] = own, p = onScreen(thing.at), r = Math.max(16, Math.min(height / 2, thing.px * (isFile(thing) || isFolder(thing) ? 1 : 1.25))); button.style.width = button.style.height = `${Math.round(2 * r)}px`; button.style.transform = `translate(${Math.round(p.x - r)}px, ${Math.round(p.y - r)}px)`; }
}
/** The thing one has stopped at without a mouse. */
const stopped = (): Thing | null => [...stops].find(([button]) => button === root.activeElement)?.[1] ?? null;
/** To the next thing that way on the screen, from the one one is at, or from the middle. */
function walk(x: number, y: number): void {
  const now = stopped(), from = now ? onScreen(now.at) : { x: width / 2, y: height / 2 }; let best: HTMLButtonElement | null = null, least = Infinity;
  for (const [button, thing] of stops) { if (thing === now) continue; const p = onScreen(thing.at), dx = p.x - from.x, dy = p.y - from.y, along = dx * x + dy * y, off = Math.abs(dx * y) + Math.abs(dy * x), much = now ? along < 4 || off > 2.2 * along ? Infinity : along + 1.7 * off : Math.hypot(dx, dy); if (p.deep > 0 && much < least) { least = much; best = button; } }
  best?.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
}
/** A press on what one has stopped at; or into it: a building or a folder is gone into, and a file is held and then leads to its 2D map. */
function act(into: boolean): void { const thing = stopped() ?? held ?? pointed; if (!thing) return; if (!into) { press(thing); return; } if (isFile(thing)) { if (held === thing) goTo(thing); else hold(thing); } else if (isFolder(thing)) press(thing); else if (thing.root) enter(thing); else press(thing); }

// ---- the card of what is no file, and the stories ----
const card = cardIn(page.parent, () => hold(null));
const fileEnd = (other: File, which: "uses" | "usedBy" | { colour: string }): HTMLElement => leads(other.name, other.path, which, () => goTo(other), on => { pointed = on ? other : pointed === other ? null : pointed; wake(); });
/** How a wire is known, in the words of the World Map's own panel. */
const KNOWN: Record<string, string> = { source: "from source", contract: "from a service contract", configuration: "from configuration", declared: "said on the board, not found in the source" };
/** Takes hold of a package by its name, where it hangs under a building. */
const rootLed = (system: System, name: string, words = name): HTMLElement => { const curve = curves.find(({ on, room, root }) => on === null && !room && root.name === name && system.stands.includes(root)); return curve ? leads(words, curve.name, "uses", () => grasp({ curve }), on => { touchedThread = on ? { curve, used: curve.root.used, name: curve.name, at: new Vector3(...curve.to) } : null; touch(); wake(); }) : says("div", words, "scene-gone"); };
/** What a building stands on, on this day: what came, went and is another version since the day before, and all there is. */
function groundOn(system: System): (HTMLElement | null)[] {
  const { stands } = system; if (!system.ground || !data.days && !stands.length) return []; const { came, left, other, along: [with_, without] } = data.days && today > 0 && showsChange ? system.ground.turnedOn(today) : { came: [], left: [], other: [], along: [0, 0] }, most = 40, more = (all: readonly unknown[]): HTMLElement[] => all.length > most ? [says("p", `and ${all.length - most} more`, "scene-how")] : [];
  const every = stands.reduce((sum, { below }) => sum + below.length, 0), more_ = (n: number, word: string): HTMLElement[] => n ? [says("p", `${n} ${word}`, "scene-how")] : [];
  return [list("Came", [...came.slice(0, most).map(name => rootLed(system, name)), ...more(came), ...more_(with_, "with them")], SCENE.changed), list("Left", [...left.slice(0, most).map(name => rootLed(system, name)), ...more(left), ...more_(without, "with them")]), list("Another version", [...other.slice(0, most).map(([name, from, to]) => rootLed(system, name, `${name} ${from} \u2192 ${to}`)), ...more(other)]),
    list(`Stands on ${stands.length}`, [...(every ? [says("p", `${every.toLocaleString("en-US")} more come with them`, "scene-how")] : []), ...stands.slice(0, most).map(({ name, version }) => rootLed(system, name, version ? `${name} ${version}` : name)), ...more(stands)])];
}
/** A building: what its author says of it, and whom it uses and is used by. */
function ofSystem(system: System): void {
  const other = (road: SceneData["roads"][number]): string => road.from === system.name ? road.to : road.from, ends = (out: boolean): HTMLElement[] => { const by = new Map<string, SceneData["roads"]>(); for (const road of data.roads) if ((out ? road.from : road.to) === system.name && road.from !== road.to) by.set(other(road), [...by.get(other(road)) ?? [], road]); return [...by].map(([name, roads]) => { const there = systems.find(each => each.name === name); return leads(name, [name, ...roads.map(({ over, door }) => door?.name ?? over ?? "").filter(Boolean)].join("\n"), out ? "uses" : "usedBy", () => { if (there) keep(there); }, on => { pointed = on && there ? there : null; wake(); }); }); }, count = system.root?.count ?? 0;
  card.show(system.name, [system.kind, count ? `${count.toLocaleString("en-US")} files` : system.root ? "No files on this day" : "Its files are not in this map"].filter(Boolean).join(" \u00b7 "), system.about ? says("p", system.about, "panel-about") : null, linksOf(system), sides(sideOf("uses", "What it uses", ends(true)), sideOf("usedBy", "What uses it", ends(false))), ...groundOn(system)); if (system.root) card.offers("Open", () => enter(system));
}
/** What its author links to, side by side. */
function linksOf({ links = [] }: { links?: SlimLink[] }): HTMLElement | null { if (!links.length) return null; const row = says("div", "", "scene-links"); row.append(...links.map(leaves)); return row; }
/** A part of the board: what its author says of it, and the buildings on it. */
function ofPart({ region, own }: (typeof parts)[number]): void {
  const count = own.reduce((sum, { root: inside }) => sum + (inside?.count ?? 0), 0);
  card.show(region.name, count ? manyFiles(count) : "", region.about ? says("p", region.about, "panel-about") : null, linksOf(region), list(`Holds ${own.length}`, own.map(system => leads(system.name, system.name, null, () => keep(system), on => { pointed = on ? system : null; wake(); }))));
}
/** A wire: whom it joins, and over it each way there is, with the file at either end. To press an end is to ride there. */
function ofWire(wire: Strung): void {
  card.show(`${wire.from.name} \u2192 ${wire.to.name}`, "", ...wire.roads.map(({ from, door, over, basis, lines }) => {
    const back = from !== wire.from.name, rows = (lines ?? []).flatMap(([i, j]) => { const a = byPath.get(data.files[i][0]), b = byPath.get(data.files[j][0]); if (!a || !b) return []; const row = says("div", "", "scene-way"); row.append(leads(a.name, a.path, "usedBy", () => ride(wire, !back, a)), says("i", "\u2192"), leads(b.name, b.path, "uses", () => ride(wire, back, b))); return [row]; });
    const box = list(door?.name ?? over ?? "", rows.length ? rows : [leads(wire.from.name, `Along it to ${wire.from.name}`, "usedBy", () => ride(wire, true)), leads(wire.to.name, `Along it to ${wire.to.name}`, "uses", () => ride(wire, false))])!, how = [door && over ? over : "", KNOWN[basis ?? ""] ?? ""].filter(Boolean).join(" \u00b7 "); if (how) box.children[0].after(says("p", how, "scene-how")); return box;
  }));
}
/** A package: who brought it, down from the one that is declared; which files use that one; and what else on the board has it. */
function ofRoot(curve: Curve): void {
  const line: Curve[] = []; for (let each: Curve | null = curve; each; each = each.on) if (each.key !== line[0]?.key) line.unshift(each); const { root } = curve, home = systems.find(({ name }) => name === curve.under)!, alone = curve.key === root.name, users = root.by.flatMap(i => byPath.get(data.files[i]?.[0]) ?? []), others = systems.filter(system => system !== home && system.stands.some(each => each.name === curve.key || each.below.some(({ name }) => keyOf(name) === curve.key)));
  if (!curves.includes(curve)) { card.show(curve.key, home.name, says("p", "Not there on this day.", "scene-how"), lifeOf(home, curve)); return; }
  card.show(curve.name, home.name, alone ? null : list("Brought by", line.slice(0, -1).map(each => leads(each.name, each.name, "uses", () => grasp({ curve: each })))), root.brings && alone ? says("p", `${root.brings} more come with it`, "scene-how") : null, list(`${alone ? "Used by" : `${root.name} is used by`} ${users.length}`, users.slice(0, 40).map(file => fileEnd(file, "usedBy"))), list("Also under", others.map(system => leads(system.name, system.name, null, () => fly({ ...around({ ...system, root: null }), at: system.at.clone().setY(system.at.y - system.size.y * 0.45) })))), lifeOf(home, curve));
}
/** The life of a package under a building: when it came, at which versions it was, and when it left, each a day one can go to. */
function lifeOf(system: System, curve: Curve): HTMLElement | null {
  if (!data.days || !system.ground) return null; const turns = system.ground.life(curve.pack), first = data.days[0].at;
  return list("Over time", turns.length > 24 ? [...turns.slice(0, 4).map(row), says("p", `${turns.length - 24} more versions`, "scene-how"), ...turns.slice(-20).map(row)] : turns.map(row));
  function row({ day, what, version }: (typeof turns)[number]): HTMLElement { const { name, at } = data.days![day], button = leads(name, name, null, () => { stopPlaying(); toSlice(day); }); button.append(says("small", [what === "left" ? "left" : what === "came" && at !== first ? "came" : "", version].filter(Boolean).join(" "))); if (day === today) button.setAttribute("aria-current", "date"); return button; }
}
/** What a number on the ground counts, the first of them by name, each with the file that says so. */
function ofMark({ system, sign }: { system: System; sign: Sign }): void {
  const colour = night ? sign.night : sign.day; card.show(system.name, "", ...sign.parts.map(({ words, mark: { count, first } }) => list(`${words} ${count}`, [...first.map(({ what, file }) => { const row = says("div", "", "scene-way"), at = file === undefined ? undefined : byPath.get(file); if (file !== what) { const named = says("span", what.split("/").slice(-2).join("/")); named.title = what; row.append(named); } if (at) row.append(fileEnd(at, { colour })); return row; }), ...(count > first.length ? [says("p", `and ${count - first.length} more`, "scene-how")] : [])], sign.night)));
}
/** What a change touched, by name: resting on one shows where it is. */
function ofChange(): void {
  const byFolder = new Map<string, File[]>(); for (const file of [...changed].sort((a, b) => a.path < b.path ? -1 : 1)) { const at = file.path.slice(0, file.path.lastIndexOf("/")) || "."; (byFolder.get(at) ?? byFolder.set(at, []).get(at)!).push(file); }
  card.show(data.changed!.name, `${changed.size} files`, ...[...byFolder].map(([at, all]) => list(at, all.map(file => fileEnd(file, { colour: SCENE.changed })))));
}
/** What files were called until their folders were moved, each with the days before which that was so, the earliest first. */
const calledOf = new Map<string, [before: number, path: string][]>(); for (const [i, before, path] of data.was ?? []) { const at = data.paths![i]; (calledOf.get(at) ?? calledOf.set(at, []).get(at)!).push([before, path]); }
const calledThen = (file: File): string => calledOf.get(file.path)?.find(([before]) => before > today)?.[1] ?? file.path;
/** The files there are today. */
let thereToday: Set<File> | null = null; const nowThere = (): Set<File> => { if (thereToday) return thereToday; const there = new Set<number>(); for (const { came, left } of data.days!) { for (const i of came) there.add(i); for (const i of left) there.delete(i); } return thereToday = new Set([...there].flatMap(i => fileOf(i) ?? [])); };
/** A file on a day that is past, by what the history knows of that day. The page's own panel tells of today. */
function ofThen(file: File): void {
  const path = calledThen(file), sorted = (all: File[]): File[] => [...all].sort((a, b) => a.name < b.name ? -1 : 1), last = data.days!.length - 1;
  card.show(file.name, path.slice(0, -file.name.length - 1), sides(sideOf("uses", "What it uses", sorted(file.uses).map(other => fileEnd(other, "uses"))), sideOf("usedBy", "What uses it", sorted(file.usedBy).map(other => fileEnd(other, "usedBy")))), !nowThere().has(file) ? says("p", "No longer there today.", "scene-how") : path === file.path ? null : list("Today", [leads(file.path, file.path, null, () => { stopPlaying(); toSlice(last); })]));
}
function panel(): void {
  const past = held && !isNow() ? held : null; if (newcomer) return; page.held(past ? null : held?.path ?? null);
  // Whoever lets go of something and sets off at once is on the way by then.
  queueMicrotask(() => { if (!gone) tellPage(); });
  if (past) ofThen(past); else if (held) card.hide(); else if (grasped) { if (grasped.wire) ofWire(grasped.wire); else if (grasped.marked) ofMark(grasped.marked); else if (grasped.system) ofSystem(grasped.system); else if (grasped.part) ofPart(grasped.part); else ofRoot(grasped.curve!); } else if (showsChange && !goes_on && !telling) ofChange(); else card.hide();
}
/** A story is being told, step by step, at the listener's own pace: between two steps one may go anywhere. */
let telling = false;
/** Goes to what a step is about, and to the day it speaks of; fulfilled once one is there, or on one's way elsewhere. */
function tell(steps: readonly ToldStep[], at: number): Promise<void> {
  const stop = stopOf(steps[at]), file = byPath.get(stop.file ?? ""), system = systems.find(({ name }) => name === stop.system), folder = folders.find(({ path }) => path === stop.folder), region = data.regions.find(({ name }) => name === stop.region), ways = [stop, ...(steps[at].all ?? []).map(held => stopOf({ words: "", held }))].flatMap(({ wire }) => wire ? [wire] : []);
  telling = true; toldWays = ways; queue = steps.slice(at).map(stopOf).flatMap(({ file: path, day }) => path && (day === undefined || !data.days) && byPath.has(path) ? [path] : []);
  if (data.days) { let k = data.days.length - 1; while (k > 0 && data.days[k].at > (stop.day ?? Infinity)) k--; stopPlaying(); toSlice(k); if (stop.day !== undefined) does.time(true); }
  return new Promise(done => {
    if (file) { goTo(file, done); return; } const own = ways.length ? systems.filter(({ name }) => ways.some(way => way.includes(name))) : [];
    // What goes from one building to another is seen with both of them before one.
    // A place that had nothing in it yet, or has nothing any more, is no place to stand in: then all of the board is shown.
    const there = (own1: Folder | null | undefined): boolean => !data.days || !own1 || own1.count > 0;
    const go = (): void => { hold(null); fly(folder && there(folder) ? folder.parent ? goInto(folder) : around(folder.system) : system && there(system.root) ? around(system) : own.length ? framing(own.map(groundOf)) : region ? partOf(region) : home(), done); };
    if (flat > 0) { lay(0, 1300); turned = go; } else go();
  });
}
function toldAll(): void { if (!telling) return; telling = false; toldWays = []; queue = []; panel(); wake(); }
/** The file that stands foremost, for whoever wants the 2D map and holds none. */
const foremost = (): File | null => { let best: File | null = null, most = 0; for (const file of files) { if (!file.there || file.light < 0.3 || file.px < 2) continue; const p = onScreen(file.at); if (p.deep <= 0 || p.x < 0 || p.x > width || p.y < 20 || p.y > height) continue; const much = file.px / (1 + 2.4 * Math.hypot(p.x - width / 2, p.y - height / 2) / height); if (much > most) { most = much; best = file; } } return best; };
const inBuilding = (): System | undefined => systems.find(system => system.open > 0.5 && system.root);
/** Whoever has the whole board before them has it so from the other side too; nobody else is taken anywhere. */
const roundBoard = (turn: number, lift: number): Stand | null => !inBuilding() && eye.span > 0.8 * home(eye.turn, eye.lift).span ? home(turn, lift) : null;
/** What can be done from outside of the picture. */
const does: Asked = {
  fit: () => { const inside = inBuilding(), all = inside ? around(inside) : home(); if (inside && !flat && !held && Math.abs(Math.log(eye.span / all.span)) < 0.06 && eye.at.distanceTo(all.at) < 0.06 * all.span) { does.release(); fly(home()); } else fly(all); },
  turn: by => { const quarter = Math.PI / 2, turn = (Math.round((eye.turn - Math.PI / 4) / quarter) + by) * quarter + Math.PI / 4; fly(roundBoard(turn, eye.lift) ?? { at: eye.at.clone(), span: eye.span, turn }); },
  above: () => { const lift = eye.lift > 1.2 ? 0.56 : 1.5; fly(roundBoard(eye.turn, lift) ?? { at: eye.at.clone(), span: eye.span, lift }); },
  folders: on => { if (on === !freed.goal) return; free(!on); tellPage(); },
  lines: on => { if (inBuilding()) webbed = on; else { wired = on; if (!on && trail.length) { trail = []; if (grasped?.system || grasped?.part) hold(null); } } tellPage(); wake(); },
  changed: on => { showsChange = on; stage.classList.toggle("changing", on); panel(); for (const map of frames) map.host.say({ changed: on ? data.changed?.files ?? [] : [] }); wake(); },
  time: on => { if (!bar || on === timely) return; timely = on; bar.hide(!on); if (!on) stopPlaying(); sayTime(); tellPage(); },
  sound: on => hearIt(on),
  night: on => { if (on === night) return; night = on; stage.classList.toggle("night", night); build(); light(); wake(); },
  kinds: () => { const now = kindsNow(); if (now === kindsShown) return; kindsShown = now; sought = null; sift(); },
  below: on => { if (on === below) return; below = on; if (!on && flat > 0) lay(0); panel(); },
  into: () => { const file = held ?? foremost(); if (!file) return; if (!below) below = true; goTo(file); },
  release: () => hold(null),
  push: (x, y) => { flight = null; zoom = null; stoodBefore = null; eye.at.addScaledVector(side, x * eye.span).addScaledVector(up, -y * eye.span); wake(); },
  orbit: (turn, lift) => { flight = null; stoodBefore = null; turnBy(turn, lift); wake(); }, near: by => { const thing = stopped(), p = thing ? onScreen(thing.at) : { x: width / 2, y: height / 2 }; nearer(by, p.x, p.y); }, walk, act,
  step: by => { if (data.days) { stopPlaying(); toSlice(Math.max(0, Math.min(data.days.length - 1, today + by))); } },
  light: path => { pointed = path === null ? null : byPath.get(path) ?? null; wake(); },
  tell, told: toldAll,
  wish: wish => { graphics.wish = wish; rimmed(); for (const folder of folders) if (folder.mesh) takeLight(folder); wake(); }
};
/** What is on, and what can be done. */
const shown = (): Shown => { const inside = inBuilding(); return { inside: Boolean(inside), flat: flat > 0.5, held: held?.path ?? null, folders: !freed.goal, lines: inside ? webbed : wired || trail.length > 0, maps: frames.length > 0 && isNow(), below, changed: data.changed && changed.size + Number(showsChange) ? showsChange : null, time: bar ? timely : null, sound: Boolean(sound) }; };

// ---- a building somebody puts on the board ----
const plot = given.newcomers ? new Plot() : null; let newcomer: Newcomer | null = null, seeking = 0; if (plot) { plot.mesh.renderOrder = -13; scene.add(plot.mesh); }
const onGround = (x: number, y: number): { x: number; z: number } | null => { const ray = scratch.clone().copy(forward).multiplyScalar(perUnit).addScaledVector(side, x - width / 2).addScaledVector(up, height / 2 - y); if (ray.y >= -1e-6) return null; const p = camera.position.clone().addScaledVector(ray, (2.4 - camera.position.y) / ray.y); return snapped(p.x, p.z); };
/** The ground every building takes, at its largest. */
const grounds = (): Ground[] => systems.map(({ full: { at: { x, z }, size } }) => ({ x, z, wide: Math.max(size.x, size.z) }));
/** Whether a building this wide could stand here with air round it. */
const isFree = (at: { x: number; z: number }, wide: number): boolean => grounds().every(own => apart({ ...at, wide }, own));
/** A free place is offered once the pointer rests on the ground, and is gone as soon as it is on anything else. */
function seek(free: boolean): void {
  clearTimeout(seeking); if (!plot) return; const from = free && !newcomer && !playing && !held && flat === 0 && systems.every(system => system.open < 0.02); const at = from ? onGround(mouse.x, mouse.y) : null, there = at && Math.abs(at.x) + Math.abs(at.z) < 60000 && isFree(at, 2 * SPOT) ? at : null;
  if (there && plot.at?.x === there.x && plot.at.z === there.z) return; if (plot.at) { plot.show(null, 0); wake(false); } if (there) seeking = window.setTimeout(() => { if (plot.show(there, boardAt(there.x, there.z) + 0.3)) wake(false); view.style.cursor = "pointer"; }, 130);
}
function plantAt(first: { x: number; z: number }): void {
  const at = { ...first };
  if (!given.newcomers || newcomer) return; if (held || grasped) hold(null); plot?.show(null, 0); const low = boardAt(at.x, at.z) + 0.2; newcomer = new Newcomer(at, low, 46, board().plot); scene.add(newcomer.group);
  const own = newcomer, look = (): void => { const { wide, middle } = own.size; fly({ at: new Vector3(at.x, middle * 0.72, at.z), span: 330 + wide * 1.9 }); }, away = (): void => { scene.remove(own.group); newcomer = null; panel(); wake(); }; let wide = own.size.wide; look(); card.element.hidden = false;
  given.newcomers.ask(at, card.element, progress => { own.tell(progress, performance.now()); if (own.size.wide !== wide) { wide = own.size.wide; Object.assign(at, roomFor({ ...first, wide }, grounds())); own.move(at); look(); } wake(false); }, away);
}

// ---- a picture only where something changed ----
let frame = 0, last = 0; const pace: number[] = [];
/** Whether the graphics card has made ready for all there is to draw. Until then nothing is drawn, and whoever opened the scene goes on showing what was there. */
let warm = false;
function wake(byHand = true): void { if (gone) return; dirty = true; if (!warm) return; if (byHand) moved = performance.now(); if (!frame) { if (!stepping) last = performance.now(); frame = requestAnimationFrame(step); } }
let stepping = false;
let resting = 0, ran = false, busy = 0;
/** Whether the page did something else since the last picture: took in skins, or went to another day. That says nothing of how fast it draws. */
let aside = false;
/** Whether names on the picture still come or go: they are no part of it. */
let naming = false;
/** How large a picture may be that the processor draws without holding anybody up for longer than a blink. */
let bearable = 0;
/**
 * At rest a picture grows finer by itself: first as many pixels as the window has, and then one after another put together, each
 * a part of a pixel aside. Where the processor draws, one is drawn and waited for, to learn how many pixels it can bear.
 */
function rest(): void {
  resting = 0; if (frame || gone || document.hidden) return; const { look: { rest: most } } = graphics; let share = graphics.resting;
  if (byHand) { const began = performance.now(), gl = renderer.getContext(), drawn = bearable || graphics.drawn; graphics.draw(scene, camera, drawn, Infinity); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); const next = Math.min(graphics.resting, drawn * Math.sqrt(280 / Math.max(4, performance.now() - began))); if (next > drawn * 1.05) bearable = next; share = drawn; if (next <= drawn * 1.05 && graphics.together >= most) return; }
  else { graphics.draw(scene, camera, share, Infinity); if (graphics.together >= most) return; } void share; later();
}
const later = (): void => { clearTimeout(resting); resting = window.setTimeout(() => { resting = requestAnimationFrame(rest); }, byHand ? 60 : 0); };
/** The camera as it stood for the last picture. */
let stood = "";
function step(now: number): void {
  frame = 0; if (gone) return; stepping = true; try { move(now); } finally { stepping = false; }
}
/** One picture, if anything has changed since the last. */
function move(now: number): void {
  const before = { at: eye.at.clone(), span: eye.span, turn: eye.turn }, carried = Boolean(flight || turning); const dt = Math.max(0, Math.min(120, now - last)); if (ran && !aside) graphics.came(Math.min(1000, now - last), busy); aside = false; const began = performance.now(); ran = dirty; pace.push(now - last); if (pace.length > 240) pace.shift(); last = now;
  const going = onTheWay(); if (flight) { if (!flight(now)) { flight = null; const done = landed; landed = null; done?.(); } dirty = true; }
  if (zoom) {
    const span = Math.exp(mix(Math.log(eye.span), Math.log(zoom.goal), 1 - Math.exp(-dt / 85)));
    if (out) eye.at.lerp(zoom.over, 1 - (eye.span / span) ** 1.15); else { const nearer = span / eye.span; eye.at.sub(zoom.over).multiplyScalar(nearer).add(zoom.over); if (zoom.into) eye.at.lerp(zoom.into, (1 - nearer) * 0.55); } // What one goes into comes before one.
    eye.span = span; if (Math.abs(Math.log(span / zoom.goal)) < 0.002) zoom = null; dirty = true;
  }
  if (turning) { const t = Math.min(1, (now - turning.begun) / turning.time); flat = mix(turning.from, turning.to, t * t * (3 - 2 * t)); dirty = true; if (t === 1) { flat = turning.to; turning = null; const then = turned; turned = null; if (flat === 0) then?.(); } }
  else if (flat !== flatGoal) { flat = mix(flat, flatGoal, 1 - Math.exp(-dt / 90)); if (Math.abs(flat - flatGoal) < 0.002) flat = flatGoal; dirty = true; }
  else if (flat > 0 && flat < 1) { if (now - touched > 650) lay(flat > 0.5 ? 1 : 0); dirty = true; } // Nobody is left half way.
  if (sounding(dt, before, carried)) dirty = true; if (plot?.frame(Math.min(dt, 34), board().plot.spot)) dirty = true; if (newcomer?.frame(Math.min(dt, 60), now)) dirty = true;
  if (drifting(Math.min(dt, 34))) dirty = true; for (const [key, until] of waysHeard) if (until < now) waysHeard.delete(key); if (linksNow.size || waysHeard.size) dirty = true; // What is heard is seen to its end, also where time stands still.
  if (arriving(Math.min(dt, 60))) dirty = true;
  settling = adapt(Math.min(dt, 34)); if (heeding(Math.min(dt, 34))) settling = true; if (lightWires(Math.min(dt, 34))) settling = true; if (settling) dirty = true;
  // What the pointer rests on changes while the picture moves under it.
  if (dirty && !drag && flat === 0 && mouse.x) { const now = flight ? null : under(mouse.x, mouse.y); if (now !== pointed) { pointed = now; view.style.cursor = now || partAt(mouse.x, mouse.y) ? "pointer" : "grab"; } }
  if (unlit.size || lighting) { aside = true; lightUp(7); }
  // What moves by itself in the water moves slowly and may leave a trace; what changes where one looks leaves a short one; and where one goes oneself nothing of the last picture fits any more.
  const changes = dirty; if (watery(dt)) dirty = true;
  if (dirty || naming) { dirty = false; aim(); decide(); reach = reaching(); const stands = [...camera.matrixWorld.elements, ...camera.projectionMatrix.elements].join(), same = stands === stood; stood = stands; graphics.glowing = (1 - flat) * (night ? 1 : Math.max(0, ...systems.map(system => system.open))); graphics.draw(scene, camera, graphics.moving, !same ? 1 : changes ? 3 : 10); naming = names(Math.min(dt, 34)); lines(); way(); layStops(); }
  if (going && !onTheWay()) { bound = undefined; tellPage(); }
  // Skins are worked out ahead, beside the page, the ones that look largest first.
  if (owed()) feed(); busy = performance.now() - began;
  if (dirty || naming || rising || unlit.size || lighting || plot && !plot.mesh.visible === (plot.at !== null) || adapting() || playing || wind > 0 || rising || coming || freed.t !== freed.goal || flight || zoom || turning || flat !== flatGoal || (flat > 0 && flat < 1)) frame ||= requestAnimationFrame(step);
  else { bearable = 0; later(); }
}
// ---- water: specks and bubbles in the room one is in ----
/** Where bubbles rise from in a room, on this day: each package, the top of its stem, and who uses it. */
function sourcesOf(system: System): readonly Vent[] {
  const known = sources.get(system); if (known) return known; const { at, size, stands } = system, list = stands.map((root): Vent => ({ id: root.id, much: shineOf(root.used), users: root.by.flatMap(i => byPath.get(data.files[i]?.[0]) ?? []).filter(file => file.folder.system === system && file.there), top: new Vector3(at.x + root.x, floorOf(system) + root.high * size.y, at.z + root.z) })); sources.set(system, list); return list;
}
const rooms = systems.filter(system => system.root).map(system => {
  const own = specks(system.full.at, system.full.size, least);
  const bubbles = new Bubbles(() => sourcesOf(system), least); scene.add(own, bubbles.mesh); return { system, own, bubbles, stir: 0 };
});
let rising = false; const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The specks show as fast as one moves among them. Bubbles rise while somebody is there, and for a little while after; then the page is at rest and costs nothing. */
function watery(dt: number): boolean {
  rising = false; const { look: { water } } = graphics; for (const each of rooms) {
    const { system, own, bubbles } = each, inside = smooth(0.5, 1, system.open) * (1 - smooth(0, 0.4, flat)) * (1 - loosened()) * Number(water); const stirs = flight || zoom || drag?.moved ? 1 : 0; each.stir += (stirs - each.stir) * (1 - Math.exp(-dt / (stirs ? 160 : 700)));
    own.material.uniforms.uShown.value = inside * mix(0.10, 0.34, each.stir) * Math.min(1, through.value * 1.1); own.visible = inside > 0.02; if (inside > 0.02 && each.stir > 0.02) rising = true;
    bubbles.mesh.visible = inside > 0.02; if (!bubbles.mesh.visible) bubbles.still(); if (inside > 0.02 && !calm && bubbles.rise(Math.min(dt, 50), performance.now() - moved < 14000 && !playing, inside * Math.min(1, through.value * 1.2) * (held ? 0.4 : 1))) rising = true; else if (inside > 0.02 && !calm && (performance.now() - moved < 14000 || playing)) rising = true;
  } return rising;
}
// ---- time: off until asked for. Changes are heard as notes, each from the building it was made in; and where one is carried, not where one goes oneself, there is air ----
let sound: Instrument | null = null, player: Player | null = null, wind = 0, push = 0, used = 0; const struck = new Map<File, { at: number; much: number }>();
const fileOf = (i: number): File | undefined => byPath.get(data.paths ? data.paths[i] : data.files[i]?.[0]);
const piece: Moment[] = momentsOf(data);
/** The calendar cut into what the slider goes through: the days of a history with the changes of each, or else one change after another. */
const slices: number[][] = slicesOf(data, piece);
const houseOf = (i: number): number => { const file = fileOf(i); return file ? systems.indexOf(file.folder.system) : -1; }, houseBy = Int16Array.from({ length: (data.paths ?? data.files).length }, (_, i) => houseOf(i));
/** How long the whole may take, in seconds: every change by itself where nothing is said. */
let speed: Speed | undefined, /** How fast the piece goes that is written. */ goesBy: Speed | undefined;
let chapters: Written["chapters"] = [], written: Piece | null = null, asked = 0, waits: { id: number; done: (answered: boolean) => void } | null = null; let tuner: Worker | null = null;
/** What somebody has asked for before the piece was written: that it plays, and that it is saved, and as what. */
const wished: Record<"play" | "MP3" | "MIDI", boolean> = { play: false, MP3: false, MIDI: false };
/** When it last began by itself, because it had been asked for before it was written. Who presses again just then is still asking for it, and has not seen yet that it plays. */
let beganLate = -Infinity; const STILL_ASKING = 400;
const tunerCode = URL.createObjectURL(new Blob([TUNER], { type: "text/javascript" }));
/** All there is to hear, put together when it is first asked for. */
let matter: Matter | null = null; const allToHear = (): Matter => matter ??= matterOf(data);
/** Connections that are drawn just now since they are heard, by the pair of files, each from the one that uses the other. */
const linksNow = new Map<number, { from: File; at: number }>();
/** Draws a connection while its string is heard: from the file that reaches out to the one it reaches, or out of the one building and into the other. */
function drawLink([i, j]: readonly [from: number, to: number], long: number): void { const from = fileOf(i), to = fileOf(j); if (!from || !to) return; const a = from.folder.system, b = to.folder.system, now = performance.now(); if (a === b) linksNow.set(pairOf(from.index, to.index), { from, at: now }); else for (const key of [`${a.name}\0${b.name}`, `${b.name}\0${a.name}`]) waysHeard.set(key, now + 1000 * Math.max(0.7, long)); }
/** Who tunes and writes, beside the page. One that is still at an older question is let go, since nobody waits for that answer any more. */
function freshTuner(): Worker {
  if (tuner && waits) { tuner.terminate(); tuner = null; waits.done(false); waits = null; } if (tuner) return tuner;
  tuner = new Worker(tunerCode); tuner.onmessage = ({ data: { id, answer, piece: made, speed: own, lengths: all, chapters: parts } }: MessageEvent<Written>) => { if (waits?.id !== id) return; const { done } = waits; waits = null; written = made; speed = goesBy = own; chapters = parts; desk.told(answer); lengths = all; sayTime(); const plays = wished.play && !playing; if (plays) { startPlaying(); beganLate = performance.now(); } done(!plays); for (const as of ["MP3", "MIDI"] as const) if (wished[as]) { wished[as] = false; keepSong(as); } };
  // One that fails is let go, and nobody is kept waiting for it: what plays goes on as it was.
  tuner.onerror = () => { tuner?.terminate(); tuner = null; for (const as of ["play", "MP3", "MIDI"] as const) wished[as] = false; if (!keeper.busy) bar?.kept(null); const last = waits; waits = null; if (written) speed = goesBy; last?.done(false); sayTime(); };
  tuner.postMessage({ matter: allToHear() }); return tuner;
}
/** Has the piece written as it is wanted now: with other notes, or only told otherwise. False where something else was wanted before it was there, or where it plays already as it is now. */
function tuneNow(retune = true): Promise<boolean> { const by = freshTuner(), id = ++asked; return new Promise(done => { waits = { id, done }; by.postMessage({ wanted: { id, settings: desk.settings, ...(speed ? { speed } : {}), retune } satisfies Wanted }); }); }
/** Which kinds are wanted, as one word. */
const kindsNow = (): string => Object.keys(VOICE_OF).filter(kind => given.kinds?.(kind) ?? true).join(); let kindsShown = kindsNow();
const desk = new Desk(page.desk, piece.length > 0, piece.some(({ lines }) => lines), what => { if (sound) sound.voicing = desk.heard; if (what !== "sound") writeAnew(what === "tuning"); }, what => { hearIt(true); void (sound!.context as AudioContext).resume(); if (what === "air") sound!.blow(pipesHere()); else if (!playing) sound!.tap(what); }, () => keepSong("MIDI"));
/** Saves the whole of it as it is written now, in the voices it has, or as soon as it is written; a second press before it is done lets it go. Nothing of what plays is touched. */
const keeper = new Keeper(share => bar?.kept(share));
function keepSong(as: "MP3" | "MIDI"): void { if (as === "MP3" && keeper.busy) { keeper.stop(); return; } if (!written || !speed || waits) { /* Nothing is written yet, or only what was asked for before. */ wished[as] = as === "MIDI" || !wished[as]; if (as === "MP3") bar?.kept(wished[as] ? 0 : null); if (!waits) void tuneNow(); return; } const song = songOf(data, allToHear(), { piece: written, speed, chapters }, desk.heard); if (as === "MP3") keeper.sound(song); else keeper.notes(song); }
/** Silences the voices of the kinds that are hidden. */
function muteHidden(): void { desk.hide(Object.entries(VOICE_OF).flatMap(([kind, voice]) => given.kinds?.(kind) ?? true ? [] : [voice])); if (sound) sound.voicing = desk.heard; }
if (kindsNow() !== Object.keys(VOICE_OF).join()) muteHidden();
/** A note is heard, or would be, and its file lights up and fades as it does; one that only rings along glows. */
function strike(note: Note | Ring, whole: boolean): void { const now = performance.now(), { files: list } = note; if ("link" in note && note.link && note.way !== "in") drawLink(note.link, note.long ?? 0); if ("root" in note && note.root !== undefined && !calm) { const vent = rooms.find(({ system }) => system === systems[note.house!]); if (vent?.bubbles.mesh.visible) vent.bubbles.blow(note.root, note.long ?? 1, Math.min(1, 0.3 + note.loud)); } for (const i of list) { const file = fileOf(i); if (!file) continue; if (whole) awaited.delete(file); if (whole || !struck.has(file)) struck.set(file, { at: now, much: whole ? 1 : 0.34 }); } }
/** How every building is heard from where one is. */
function hearAll(): void {
  if (!sound || !player) return; const within = systems.find(system => system.open > 0.5), deepIn = Math.max(0, ...systems.map(system => system.open));
  systems.forEach((system, i) => { if (!system.root) return; const { full: { at, size } } = system, p = onScreen(at), glass = system.windows.reduce((sum, { wide, high }) => sum + 4 * wide * high, 0) / (2 * size.y * (size.x + size.z)), /* As large as it would look if one turned to it, so that it does not grow quiet at once where one turns away. */ large = Math.min(1, 0.5 * size.y * perUnit / Math.max(1, camera.position.distanceTo(at)) / height / 0.24) * (p.deep > 0 ? 1 : 0.8); sound!.hear(i, { open: system.open, glazed: Math.min(1, glass * 4), near: large, side: 1.4 * (p.x / width - 0.5), right: [side.x, side.z], off: ((eye.at.x - at.x) * side.x + (eye.at.z - at.z) * side.z) / (0.5 * size.x), away: within === system ? 0 : deepIn }); });
}
/** The packages that air goes over where one is: those most used under the room one is in, the more of them the nearer one is to its floor; or under the building one is beneath. */
function pipesHere(): { hertz: number; near: number }[] {
  const near = systems.flatMap(system => { if (!system.stands.length) return []; const { at, size, open } = system, floor = floorOf(system), far = Math.hypot(Math.max(0, Math.abs(eye.at.x - at.x) - size.x / 2), Math.max(0, Math.abs(eye.at.z - at.z) - size.z / 2)), by = open > 0.4 ? open * (1 - 0.75 * Math.max(0, Math.min(1, (eye.at.y - floor) / size.y))) : (1 - smooth(0, 0.6 * size.x, far)) * (1 - smooth(0, 0.8 * size.y, Math.abs(eye.at.y - floor))) * (1 - smooth(size.y, 4 * size.y, eye.span)); return by > 0.02 ? [{ system, by }] : []; }).sort((a, b) => b.by - a.by)[0]; if (!near) return [];
  const notes = desk.tubes, { system: { stands, ground: own }, by } = near; const pipes = new Map<number, number>(); for (const { id, used } of stands) { if (!used || pipes.size === PIPES) break; const hertz = tubeOf(notes, own!.weight(id)); if (!pipes.has(hertz)) pipes.set(hertz, by * shineOf(used)); } return [...pipes].map(([hertz, much]) => ({ hertz, near: much }));
}
function sounding(dt: number, before: { at: Vector3; span: number; turn: number }, carried: boolean): boolean {
  if (sound) { // As fast as what one sees goes by: across, inward, and round.
    const speed = carried && dt > 0 ? 1000 / dt * seenBetween(before, eye) : 0, was = wind; wind += (speed - wind) * (1 - Math.exp(-dt / 90)); if (wind < 0.02) wind = 0; if (dt > 0) push += ((wind - was) * 1000 / dt - push) * (1 - Math.exp(-dt / 160)); if (!wind) push = 0;
    // An ear gets used to what stays the same: what is heard is how one sets off, turns and slows, and hardly the long way between.
    used += (wind - used) * (1 - Math.exp(-dt / (wind > used ? 650 : 260))); sound.wind(1.5 * Math.max(0.2 * wind, wind - 0.72 * used), push, Math.max(0, ...systems.map(system => system.open)) * (1 - 0.6 * flat), wind ? pipesHere() : []); hearAll(); }
  if (playing) tellMusic();
  if (struck.size || playing) { const now = performance.now(); for (const [file, one] of struck) { const much = one.much * Math.exp(-(now - one.at) / 780); if (much < 0.03) { struck.delete(file); changed.delete(file); wayOf.setW(file.index, 0); } else { changed.add(file); wayOf.setW(file.index, much); } } wayOf.needsUpdate = true; if (now - counted > 90) { counted = now; countChanged(); for (const system of systems) shineIn(system); } }
  return Boolean(playing) || struck.size > 0 || wind > 0;
}
let counted = 0;
/** Sound is off until somebody asks for it, and one press or the letter M turns it on and off. What plays goes on from where it is. */
function hearIt(on: boolean): void {
  if (on === Boolean(sound)) return; player?.stop(); player = null;
  if (on) { sound = new Instrument(new AudioContext(), desk.heard); void (sound.context as AudioContext).resume(); if (playing) player = sound.play(playing.piece.score, secondsNow() + LEAD, file => houseBy[file]); } else { const old = sound!, context = old.context as AudioContext; sound = null; setTimeout(() => { old.close(); void context.close(); }, 700); }
  tellPage(); wake();
}
/** What is being played: a piece, when its beginning was, and how much of it has been told. */
let playing: { piece: Piece; zero: number; note: number; ring: number; slice: number; told: number } | null = null;
const secondsNow = (): number => playing && Number.isFinite(playing.zero) ? (performance.now() - playing.zero) / 1000 : playing ? -Infinity : 0, firstFrom = <T,>(list: readonly T[], at: (one: T) => number, from: number): number => { const i = list.findIndex(one => at(one) >= from - 0.01); return i < 0 ? list.length : i; };
/** How long the piece can take, once it is written; which step of the calendar is shown; and the change that is told of just now. */
let lengths: readonly Length[] = [], slice = 0, saying = -1;
/** Files that came on the day that is shown, and whose change has not been played yet. */
const awaited = new Set<File>();
/** Tells what has come up to now: the day, the change, and every file that is struck. */
function tellMusic(): void {
  if (!playing) return; const { piece: { score, slices: begins, told } } = playing, now = secondsNow();
  while (playing.slice < begins.length && begins[playing.slice] <= now) { const k = playing.slice++; if (playing.slice < begins.length && begins[playing.slice] <= now) continue; for (const file of awaited) awaited.delete(file); toSlice(k, true); }
  let last = -1; while (playing.told < told.length && told[playing.told].at <= now) last = told[playing.told++].moment; if (last >= 0) sayMoment(last);
  while (playing.note < score.notes.length && score.notes[playing.note].at <= now) strike(score.notes[playing.note++], true); while (playing.ring < score.rings.length && score.rings[playing.ring].at + score.rings[playing.ring].rise * 0.5 <= now) strike(score.rings[playing.ring++], false);
  if (now >= score.length) stopPlaying();
}
/**
 * How much moved on each day where one is: in the file that is held, in the folder or the building one has gone into, or on the
 * whole board. Where nothing is known but the changes themselves, by the lines they touched.
 */
let muchOf: { key: string; much: number[] } | null = null;
/** What one is at, by a name that no other place has, and whether a file is part of it. */
function ownHere(): { key: string; part: boolean; isMine: (i: number) => boolean } {
  const folder = [...chain].reverse().find(each => each.parent && each.open > 0.5), inside = inBuilding(), own = held ? [held] : folder?.within ?? inside?.root?.within; let mine: Set<File> | undefined;
  return { key: held?.path ?? folder?.path ?? inside?.name ?? "", part: Boolean(own && own.length < files.length), isMine: i => { mine ??= new Set(own ?? files); const file = fileOf(i); return Boolean(file && mine.has(file)); } };
}
function muchHere(): { much: number[]; part: boolean } {
  const { key, part, isMine } = ownHere(); if (muchOf?.key === key) return { much: muchOf.much, part }; let there = 0;
  const much = data.days?.some(({ stirs }) => stirs) ? data.days.map(({ came, left, stirs = [] }) => { for (const i of came) if (isMine(i)) there++; for (const i of left) if (isMine(i)) there--; let sum = 0; for (let k = 0; k < stirs.length; k += 2) if (isMine(stirs[k])) sum += stirs[k + 1] / 10; return stirOf([sum], there); })
    : slices.map(list => list.reduce((sum, k) => { const { came, changed: touched, left, lines } = piece[k]; return sum + [...came, ...touched, ...left].reduce((all, i, n) => all + (isMine(i) ? Math.log2(1 + (lines?.[n] ?? 20) / 20) : 0), 0); }, 0));
  muchOf = { key, much }; return { much, part };
}
/** Of the changes of a day the one that touched most, for its words to be read. */
const largestOn = slices.map(list => largestOf(list, piece));
/** And of those the one that touched most where one is, so that a file that is held tells by its first mark why it came. */
function largestHere(k: number): number { const { part, isMine } = ownHere(), own = part ? largestOf(slices[k], piece, isMine) : -1; return own < 0 ? largestOn[k] : own; }
/** What came, left and changed on a day, or with a change where no days are known; and that as a few signs. */
const countsOn = (k: number): (readonly [list: readonly number[], sign: string, word: string])[] => { const one = data.days?.[k] ?? piece[k]; return one ? ([[one.came, "+", "came"], [one.left, "\u2212", "left"], [one.changed, "~", "changed"]] as const).filter(([own]) => own.length) : []; }, countOf = (counts: ReturnType<typeof countsOn>): string => counts.map(([own, sign]) => `${sign}${own.length}`).join(" ");
/** The bar of time, where anything is known of the past: a mark for every day, or for every change. */
const bar = piece.length || data.days ? timeIn(page.parent, page.room, slices.map((_, k) => ({ at: data.days ? data.days[k].at : piece[k].at, name: data.days ? data.days[k].name : dayWords(piece[k].at), words: largestOn[k] < 0 ? "" : piece[largestOn[k]].words ?? "", count: countOf(countsOn(k)) })), data.days ? { one: "day", many: "days" } : { one: "change", many: "changes" }, {
  go: (k, resting) => { clearTimeout(resting1); const on = Boolean(playing); if (on) stopPlaying(); if (!resting && took > 60) { ahead = k; sayTime(); resting1 = window.setTimeout(() => { ahead = null; toSlice(k); }, 160); return; } ahead = null; toSlice(k); if (on) startPlaying(); },
  play: on => { if (on) startPlaying(); else if (performance.now() - beganLate > STILL_ASKING) stopPlaying(); }, goes: wanted => { speed = wanted; writeAnew(false); }, keep: () => keepSong("MP3")
}) : null;
/** How long it took to go to another day, in milliseconds: while a hand moves along the bar only days that come quickly are gone to on the way. */
let took = 0, resting1 = 0, ahead: number | null = null, timely = Boolean(bar) && !given.timeless; if (bar && timely) bar.hide(false);
function dayWords(at: number): string { return new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC", ...(piece.length && new Date(piece[0].at).getUTCFullYear() !== new Date(piece.at(-1)!.at).getUTCFullYear() ? { year: "numeric" } : {}) }); }
/** Has the bar say which day it is and what came, left and changed on it. */
function sayTime(): void {
  if (!bar || !timely) return; const k = ahead ?? slice, day = data.days?.[k], said = playing && saying >= 0 ? saying : data.days ? largestHere(k) : k, counts = countsOn(k);
  bar.show({ step: k, playing: Boolean(playing), ...muchHere(), name: day ? day.name : dayWords(piece[k].at), count: countOf(counts), counted: counts.map(([own, , word]) => `${own.length} ${own.length === 1 ? "file" : "files"} ${word}`).join(", "), words: piece[said]?.words ?? "", lengths, speed });
}
function sayMoment(k: number): void { saying = k; sayTime(); }
/** To the last day there is. Where nobody asked for a day the bar says that it is another. */
function toToday(unasked = false): void { stopPlaying(); toSlice(slices.length - 1); if (unasked) bar?.jumped(); }
/** Stands at a day of the history, or at a change. */
function toSlice(k: number, played = false): void {
  slice = k; if (data.days) { const began = performance.now(); goToDay(k, played); took = performance.now() - began; } sayTime(); if (!played) tellPage();
}
function stopPlaying(): void {
  wished.play = false; if (!playing) return; player?.stop(); player = null; playing = null; awaited.clear(); struck.clear(); if (data.days) markDay(today); else { showsChange = false; changed.clear(); countChanged(); files.forEach((_, i) => wayOf.setW(i, 0)); wayOf.needsUpdate = true; } stage.classList.toggle("changing", showsChange); saying = -1; sayTime(); coming = Boolean(data.days); wake(false);
}
function startPlaying(): void {
  if (!written) { wished.play = true; if (!waits) void tuneNow(); return; } const last = slices.length - 1, from = slice >= last ? 0 : slice, at = from ? written.slices[from] : 0, { score, told } = written; stopPlaying();
  playing = { piece: written, zero: performance.now() - 1000 * (at - LEAD), note: firstFrom(score.notes, one => one.at, at), ring: firstFrom(score.rings, one => one.at, at), slice: from, told: firstFrom(told, one => one.at, at) }; if (sound) { void (sound.context as AudioContext).resume(); const own = playing; own.zero = Infinity; player = sound.play(score, at, file => houseBy[file], soon => { own.zero = performance.now() + 1000 * (soon - at); wake(false); }); }
  pluck.value = 1; showsChange = true; changed.clear(); files.forEach((_, i) => wayOf.setW(i, 0)); wayOf.needsUpdate = true; countChanged(); stage.classList.add("changing"); sayTime(); wake();
}
function again(answered: boolean): void { if (answered && playing) startPlaying(); }
/** Writes the piece as it was just asked for and goes on with it. Where that takes more than a moment, what plays stands back until then and the bar says that it is being written. */
function writeAnew(retune: boolean): void { const late = setTimeout(() => { if (playing) sound?.yields(true); bar?.writes(true); }, 250); void tuneNow(retune).then(answered => { clearTimeout(late); if (waits) return; sound?.yields(false); bar?.writes(false); again(answered); }); }
if (bar) {
  if (!data.days) { changed.clear(); countChanged(); }
  // One stands where the whole of it will have room, on whichever day one begins.
  setTimeout(() => { if (gone) return; toSlice(data.days ? data.days.length - 1 : 0); if (!given.stand) standAtFirst(); if (data.days && given.day) { toSlice(dayAt(given.day)); /* All of a building is seen with room to grow in; a folder is where it is on that day. */ const at = byPath.get(given.from ?? "")?.folder ?? folders.find(({ path, parent }) => parent && path === given.from); if (!given.stand && (given.eye || at?.parent && at.count)) standAtFirst(); } });
}
// ---- a history: from day to day files come and go, and what stays moves only as far as what it is tied to has changed ----
let today = -1, coming = false, onward = 1;
/** Whether the day that is shown is the one that was scanned: packages, and what could not be read, are known of no other. */
const isNow = (): boolean => !data.days || today === data.days.length - 1;
if (!data.days) markPartly();
/** The skins of the day before, on their way out. */
const ghosts: { folder: Folder; mesh: Mesh<BufferGeometry, ShaderMaterial>; shown: number; t: number }[] = [];
const wordsIn = (packed: string): Int16Array => { const text = atob(packed), bytes = new Uint8Array(text.length); for (let i = 0; i < bytes.length; i++) bytes[i] = text.charCodeAt(i); return new Int16Array(bytes.buffer); };
/** Which files are there after a day, and what each of them uses then; kept, since one mostly goes from day to day. */
const then = { day: -1, there: new Set<number>(), uses: new Map<number, readonly number[]>(), /** How large each file is against the end, where that is another. */ sizes: new Map<number, number>() };
function thenAt(day: number): typeof then { if (day < then.day) { then.day = -1; then.there.clear(); then.uses.clear(); then.sizes.clear(); } while (then.day < day) { const { came, left, uses, sizes = [] } = data.days![++then.day]; for (let k = 0; k < sizes.length; k += 2) then.sizes.set(sizes[k], sizes[k + 1] / 100); for (const i of came) then.there.add(i); for (const i of left) then.there.delete(i); for (const [i, ...to] of uses) then.uses.set(i, to); } return then; }
/** For each building its files by their places in the list of paths, in order: that is how its days are written. */
const ownPlaces = data.paths ? ((): Map<System, number[]> => { const map = new Map<System, number[]>(); data.paths.forEach((path, i) => { const system = byPath.get(path)?.folder.system; if (system) (map.get(system) ?? map.set(system, []).get(system)!).push(i); }); return map; })() : null;
/** The last day of the history that was not after this one, or the first of all; the last where none is named. */
function dayAt(day: string | undefined): number { const all = data.days!, end = day ? Date.parse(`${day}T23:59:59.999Z`) : Infinity; let i = all.length - 1; while (i > 0 && all[i].at > end) i--; return i; }
/** Where one is, as a link says it: the file that is held, or else the innermost skin one has gone into. */
function place(): SceneAddress {
  const inside = systems.find(system => system.open > 0.5), folder = [...chain].reverse().find(each => each.parent && each.open > 0.5);
  return { at: held?.path ?? folder?.path ?? inside?.name ?? null, ...(below ? {} : { above: true }), ...(inside || held || !trail.length ? {} : { kept: trail.map(({ key }) => key.replace(/^part /u, "")) }), ...(isNow() ? {} : { day: new Date(data.days![today].at).toISOString().slice(0, 10) }) };
}
/** What of its packages lights a room, told as one word: with another, the light in it is to be worked out anew. */
const lampsOf = ({ stands }: System): string => stands.flatMap(({ id, used }) => used ? [`${id} ${Math.round(4 * shineOf(used))}`] : []).join();
/** Marks what came and what changed on a day; on the first of all there is nothing to tell apart. */
function markDay(day: number): void { changed.clear(); if (day > 0) for (const i of [...data.days![day].came, ...data.days![day].changed]) { const file = fileOf(i); if (file) changed.add(file); } countChanged(); files.forEach((file, i) => wayOf.setW(i, changed.has(file) ? 1 : 0)); wayOf.needsUpdate = true; showsChange = day > 0; pluck.value = 0; stage.classList.toggle("changing", showsChange); for (const system of systems) shineIn(system); }
/** The file that somebody went to by its name although its kind is hidden: it is shown nevertheless. */
let sought: File | null = null;
/** Whether a file is of a kind that somebody wants to see. One that is not is treated as one that is not there on the day: it has no ball, no name, no wires and no sound, and what stays, stays where it is. */
const wantsToSee = (file: File): boolean => file === sought || (given.kinds?.(file.kind) ?? true);
/** All files with what they use, where no days are known. */
const allOfIt = (): { there: ReadonlySet<number>; uses: ReadonlyMap<number, readonly number[]> } => ({ there: new Set(data.files.keys()), uses: new Map(data.files.map(([, , , , uses], i) => [i, uses])) });
/**
 * Shows the kinds that are wanted by now, on the day that is shown already. What is not to be seen is not to be heard, and that is
 * all that becomes of it: its voice is mute, as a channel is on a mixing desk. The piece stays as it is written, so every file
 * keeps its note, a change of hidden files takes its time in silence, and nothing else grows louder.
 */
function sift(): void { goToDay(today, false, true); muteHidden(); }
function goToDay(day: number, played = false, sifted = false): void {
  if (!sifted && (!data.days || !ownPlaces || day === today)) return; aside = true; if (flat > 0 && !sifted) lay(0, 900); const { there, uses } = data.days ? thenAt(day) : allOfIt(), first = !sifted && today === -1, moved = new Set<Folder>(), before = new Set(files.filter(file => file.there)), relit: System[] = [];
  // Whoever is in a folder stays in it: it may stand elsewhere on this day, and be larger.
  // Each ball goes on from the size at which it is drawn, also where the last day had not quite arrived.
  if (data.days) data.paths!.forEach((_, i) => { const file = fileOf(i); if (!file) return; const drawn = first || !file.there ? 0 : mix(file.was, file.r, near01(onward)); file.r = file.full * (then.sizes.get(i) ?? 1); file.was = drawn || file.r; });
  const mine = first || sifted || flight || !chain.length ? null : [...chain].reverse().find(folder => folder.parent && folder.open > 0.5) ?? null, was = mine ? { at: mine.at.clone(), r: mine.r } : null;
  for (const file of files) { file.there = false; file.uses = []; file.usedBy = []; } for (const i of there) { const file = fileOf(i); if (file) file.there = wantsToSee(file); }
  for (const i of there) { const from = fileOf(i); if (from?.there) for (const j of uses.get(i) ?? []) { const to = fileOf(j); if (to?.there && to !== from) { from.uses.push(to); to.usedBy.push(from); } } }
  for (const [which, system] of systems.entries()) {
    const slim = data.systems[which].days?.[day]; if (!slim || !system.root) continue; const { root, full } = system, fine = data.systems[which].fine! * root.scale, spots = wordsIn(slim.at), looseSpots = wordsIn(slim.free ?? slim.at);
    // The building first: what it holds is placed about its middle. A building in which nothing is yet has not been begun.
    const room = there.size && spots.length ? slim.room : 0.0001; system.had = first ? room : system.share; if (room !== system.share) { system.share = room; system.size.copy(full.size).multiplyScalar(room); system.at.y = full.at.y - full.size.y / 2 * (1 - room); } if (system.had !== system.share) relit.push(system);
    let k = 0; for (const i of ownPlaces?.get(system) ?? []) {
      if (!there.has(i)) continue; const file = fileOf(i)!, n = 3 * k++, goal = new Vector3(spots[n], spots[n + 1], spots[n + 2]).multiplyScalar(fine).add(system.at), known = before.has(file);
      file.loose.set(looseSpots[n], looseSpots[n + 1], looseSpots[n + 2]).multiplyScalar(fine).add(system.at); file.from.copy(known ? file.at : goalOf.lerpVectors(goal, file.loose, loosened())); if (file.there && (!known || file.home.distanceTo(goal) > 0.25 * (file.r + file.halo) || Math.abs(file.r - file.was) > 0.15 * (file.r + file.halo))) for (let folder: Folder | null = file.folder; folder; folder = folder.parent) moved.add(folder); file.home.copy(goal); if (!known) { file.at.copy(file.from); if (played && !first && file.there) awaited.add(file); }
    }
  }
  if (!data.days) for (const file of files) if (file.there && !before.has(file)) { file.from.copy(file.at); for (let folder: Folder | null = file.folder; folder; folder = folder.parent) moved.add(folder); }
  for (const file of before) if (!file.there) { file.from.copy(file.at); if (data.days) { file.loose.copy(file.at); file.home.copy(file.at); } for (let folder: Folder | null = file.folder; folder; folder = folder.parent) moved.add(folder); }
  for (const folder of folders) { folder.count = 0; for (const file of folder.within) if (file.there) folder.count++; }
  // Each folder is as large as what is in it on this day, and its skin is made anew where anything in it came, left or moved.
  for (const folder of moved) {
    const inside = folder.within.filter(file => file.there); if (inside.length && folder.parent) { const c = inside.reduce((sum, file) => sum.add(file.home), new Vector3()).divideScalar(inside.length); let far = 0; for (let round = 0; round < 40; round++) { let most = inside[0]; far = 0; for (const file of inside) { const d = file.home.distanceTo(c) + file.r + file.halo; if (d > far) { far = d; most = file; } } c.lerp(most.home, 0.5 / (round + 2)); } folder.at.copy(c); folder.r = far + folder.off; }
    if (folder.mesh) { if (folder.mesh.visible) ghosts.push({ folder, mesh: folder.mesh, shown: folder.mesh.material.uniforms.uShown.value as number, t: 1 }); else { scene.remove(folder.mesh); } folder.mesh = null; } folder.rough = folder.smooth = null; folder.rim = null; folder.born = 0; folder.made++; if (!waiting2.has(folder)) { waiting2.add(folder); unbaked.push(folder); }
  }
  if (mine && was && mine.count) {
    const by = mine.at.clone().sub(was.at); eye.at.add(by); if (zoom) zoom.over.add(by); for (const file of files) if (file.folder.system === mine.system) file.from.add(by); for (const { folder, mesh } of ghosts) if (folder.system === mine.system) mesh.position.add(by);
    const span = (zoom?.goal ?? eye.span) * Math.max(0.5, Math.min(2, mine.r / was.r)); if (Math.abs(Math.log(span / eye.span)) > 0.02) { zoom = { over: mine.at.clone(), into: null, goal: Math.min(most(), span) }; out = false; }
  }
  today = day; markPartly(); if (sifted) countChanged(); else if (playing) { showsChange = true; } else markDay(first && isNow() ? 0 : day); // A page that opens shows what there is; what a day changed is marked once somebody goes from day to day.
  const lamps = new Map(systems.map(system => [system, lampsOf(system)])); if (sifted) { sources.clear(); wire(); } else plant(!first); coming = true; for (const system of systems) if (lampsOf(system) !== lamps.get(system) && !relit.includes(system)) relit.push(system);
  if (relit.length || first || sifted) light(first || sifted ? systems : relit); if (first) for (const file of files) { file.here = file.there ? 1 : 0; file.from.copy(file.home); file.at.copy(file.home); } onward = 0; weave(); pores(); for (const folder of folders) if (folder.mesh) takeLight(folder); for (const system of systems) shineIn(system);
  if (held && !held.there) hold(null); else if (held) hold(held); else if (grasped) panel(); wake();
}
/** Files come out of nothing at their place and go back into it, and those that stay drift to where they stand on this day. */
function arriving(dt: number): boolean {
  if (!coming) return false; coming = false; onward = Math.min(1, onward + dt / 900); raise(); reachOut(near01(onward)); placeFiles();
  for (const file of files) { const goal = file.there && !awaited.has(file) ? 1 : 0; if (file.here !== goal) { file.here = Math.max(0, Math.min(1, file.here + (goal ? dt : -dt) / 520)); coming = true; } where.setW(file.index, mix(file.was, file.r, near01(onward)) * near01(file.here)); }
  for (const ghost of ghosts) { if (ghost.folder.count > 1 && !ghost.folder.mesh) continue; /* The old skin stays until there is a new one. */ ghost.t = Math.max(0, ghost.t - dt / 700); ghost.mesh.material.uniforms.uShown.value = ghost.shown * ghost.t; if (!ghost.t) { scene.remove(ghost.mesh); ghost.mesh.geometry.dispose(); ghost.mesh.material.dispose(); } }
  for (let i = ghosts.length - 1; i >= 0; i--) if (!ghosts[i].t) ghosts.splice(i, 1); for (const folder of folders) if (folder.born < 1 && folder.mesh) { folder.born = Math.min(1, folder.born + dt / 700); coming = true; }
  if (onward < 1 || ghosts.length || playing) coming = true; where.needsUpdate = true; return true;
}
const unbaked: Folder[] = [...folders], waiting2 = new Set(folders), begunAt = performance.now();
/** Whether a skin is still to be made. In a history, where every day has its own, only those are made finely that look large. */
const owing = (folder: Folder): boolean => !data.days || !folder.rough || folder.px > 42, owed = (): boolean => unbaked.some(owing);
const skinCode = URL.createObjectURL(new Blob([SKINS], { type: "text/javascript" }));
/** Those who work out skins beside the page, each with the few it has in hand: a picture may take longer to draw than a skin to make, and nobody waits for the next. */
const makers = Array.from({ length: Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 2)) }, () => { const maker = { worker: new Worker(skinCode), busy: [] as { folder: Folder; rough: boolean; from: number }[] }; maker.worker.onmessage = ({ data }: MessageEvent<SkinMade[]>) => { aside = true; const had = maker.busy; maker.busy = []; had.forEach(({ folder, rough, from }, i) => { if (from !== folder.made) return; putOn(folder, rough, data[i]); if (folder.smooth) { unbaked.splice(unbaked.indexOf(folder), 1); waiting2.delete(folder); } dirty = true; }); wake(); feed(); }; return maker; });
function feed(): void {
  const inHand = new Set(makers.flatMap(({ busy }) => busy.filter(({ folder, from }) => from === folder.made).map(({ folder }) => folder))), next = unbaked.filter(folder => owing(folder) && !inHand.has(folder)).sort((a, b) => Number(Boolean(a.rough)) - Number(Boolean(b.rough)) || b.px - a.px || a.depth - b.depth);
  for (const maker of makers) if (!maker.busy.length) { const order: SkinAsked[] = []; let work = 0; while (next.length && work < 1) { const folder = next.shift()!, asked = skinFor(folder); if (!asked) { unbaked.splice(unbaked.indexOf(folder), 1); waiting2.delete(folder); continue; } maker.busy.push({ folder, rough: asked.rough, from: folder.made }); order.push({ files: asked.files, options: asked.options }); work += asked.rough ? 0.08 : 0.3; } if (order.length) maker.worker.postMessage(order); }
  if (!owed()) stage.dataset.ready ??= String(Math.round(performance.now() - begunAt));
}
function resize(): void {
  // The 2D map that is in front stays there, and says where everything on it stands now; what was laid out ahead was for another room.
  const front = flatGoal > 0.5 ? showing(subject?.path) : undefined; for (const path of plans.keys()) if (path !== front?.shown) plans.delete(path); for (const map of frames) if (map === front) map.host.say({ look: true }); else map.asked = map.shown = ""; if (frames[0]?.standing && !front) more();
  width = view.clientWidth; height = view.clientHeight; renderer.setSize(width, height, false); over.width = width * devicePixelRatio; over.height = height * devicePixelRatio; wake(); }
// The page gives the picture more room and less, as when a path is asked for over it.
const room = new ResizeObserver(() => { if (view.clientWidth !== width || view.clientHeight !== height) resize(); }); room.observe(view);
build(); if (data.days) goToDay(data.days.length - 1); else { if (!files.every(wantsToSee)) { goToDay(today, false, true); for (const file of files) file.here = Number(file.there); } pores(); weave(); light(); } resize(); standAtFirst(); if (given.stand) { const { at: [x, y, z], span, turn, lift } = given.stand; eye.at.set(x, y, z); Object.assign(eye, { span, turn, lift }); } stage.classList.toggle("night", night); aim(); decide(); eyeOpen.value = wanted;
/**
 * The graphics card makes ready for everything it will be asked to draw before anyone goes anywhere, beside the page where the
 * browser can do that: what it has to be taught takes seconds, and the page would stand still for as long. Then one picture with all of it on.
 */
const ready = (async (): Promise<void> => {
  if (folders[0]) bake(folders[0]); lightUp(60); await graphics.ready(scene, camera); if (gone) return;
  const all: Mesh[] = []; scene.traverse(each => { if (each instanceof Mesh) all.push(each as Mesh); }); const was = all.map(each => each.visible); for (const each of all) { each.visible = true; each.frustumCulled = false; } graphics.draw(scene, camera, 1); all.forEach((each, i) => { each.visible = was[i]; });
  warm = true; last = performance.now(); step(last); if (arrives) setTimeout(() => { arrives = false; if (!gone && !flight && !drag && !zoom && !lookFor(given.from!, given.eye)) leave(); }, 420); else if (given.down && held && maps(held)) goTo(held); /* One who looks from where somebody else stood stays there. */ if (given.kept?.length && !held && !inBuilding()) keepAll(given.kept, Boolean(given.eye));
  // The tune is found beside the page while somebody looks about, so that it is there when it is asked for.
  if (piece.length) setTimeout(() => { if (!gone && !written && !waits) void tuneNow(); }, 1500);
})();
if (given.sound) hearIt(true);
{ const come = given.toward === undefined ? undefined : systems.find(({ name }) => name === given.toward); if (come) setTimeout(() => { if (!gone) fly(around(come)); }, 900); }
/** Lets everything go, so that another scene can stand here. */
function close(): void { stopPlaying(); hearIt(false); gone = true; over1.abort(); cancelAnimationFrame(frame); room.disconnect(); afterLayout.disconnect(); for (const { worker } of makers) worker.terminate(); tuner?.terminate(); keeper.stop(); URL.revokeObjectURL(skinCode); URL.revokeObjectURL(tunerCode); labels.replaceChildren(); card.element.remove(); bar?.dispose(); page.held(null); page.pointed(null); clearTimeout(resting); cancelAnimationFrame(resting); graphics.dispose(); renderer.dispose(); renderer.forceContextLoss(); }
/** How it goes: by the pictures that came while it moved last. */
const pacing = (): Omit<Going, "wish"> => { const list = pace.slice(-60).filter(ms => ms > 1 && ms < 400).sort((a, b) => a - b), canvas = renderer.domElement, share = graphics.moving; return { byProcessor: byHand, second: list.length > 8 ? 1000 / list[list.length >> 1] : null, cost: graphics.cost, size: [Math.round(canvas.width * share), Math.round(canvas.height * share)] }; };
return { close, ready, going: pacing, place: restingPlace, onTheWay, shown, ask: does, above: () => !below, goTo: lookFor, keep: keepAll, sight: () => { const now = restingPlace(); return flat > 0.5 || onTheWay() ? now : { ...now, eye: glanceAt(now.at) }; }, toDay: day => { if (data.days && dayAt(day) !== today) toSlice(dayAt(day)); }, at: path => { const file = byPath.get(path) ?? null, next = file === subject ? null : file; if (next !== onward2d) { onward2d = next; way(); } }, up: () => lay(0), flat: () => flat, ground: () => grounds().map((own, i) => ({ name: systems[i].name, ...own })),
  still: () => { const picture = document.createElement("canvas"); graphics.draw(scene, camera, graphics.resting); const canvas = renderer.domElement; picture.width = canvas.width; picture.height = canvas.height; picture.getContext("2d")!.drawImage(canvas, 0, 0); return picture; }, api: { graphics, eye, files, folders, systems, pace, fly, around, home, goTo, plans, before, commonOf, state: () => ({ flat, flatGoal, held: held?.path, pointed: pointed && pointed.name, frames: frames.map(({ standing, asked, shown, live }) => ({ standing, asked, shown, live })) }), byPath, folderBy, renderer, hold, scene, camera, wake, ride, grasp, desk, render, tuneNow, piece: () => written, drawnNow: () => [...[...linksNow.keys()].map(key => [Math.floor(key / files.length), key % files.length].map(i => files[i].path).sort()), ...[...waysHeard.keys()].map(key => key.split("\0"))], sound: () => sound, player: () => player, curves: () => curves, wires: () => strung.filter(({ quiet }) => !quiet).map(wire => ({ wire, spot: onScreen(onCurve(wire.over, 0.5)) })), plantAt, onGround, does, shown, much: muchHere, slices, toSlice, step: () => slice, landmarks: () => landmarksOf(muchHere().much), screenOf: (x: number, y: number, z: number) => onScreen(new Vector3(x, y, z)) } };
}

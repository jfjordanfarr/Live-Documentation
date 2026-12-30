/**
 * @file zoom-in.ts
 * @description A trial of really zooming in (2026-12-30): the World Map, every system's folders and every file stand in one
 * scene under one camera. Nothing is laid out while one looks. A skin is closed while it looks small and opens as it comes
 * to fill the window, and closes again on the way out, so how near one is decides everything that is shown.
 */
import { AmbientLight, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, EdgesGeometry, FrontSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShaderMaterial, Vector3, Vector4, WebGLRenderer } from "three";
import { bakeBodySdf } from "../../../../../../../packages/explorer/src/client/views/forceGraphMembraneSdf";
import { parseAddress } from "../../../../../../../packages/engine/src/live-docs/address";
import { readLinkText } from "../../../../../../../packages/explorer/src/client/persistence/link-format";

type SlimUnit = [number, number, number, number, SlimFolder | number];
interface SlimFolder { p: string; n: string; r: number; c: number; u: SlimUnit[] }
interface Data {
  title: string; page?: string;
  regions: { name: string; tint: string; depth: number; rect: { x: number; y: number; w: number; d: number } }[];
  systems: { name: string; kind?: string; about?: string; sealed: boolean; form: string; box: number[]; nest: SlimFolder | null }[];
  roads: { from: string; to: string; kind: string; over?: string }[];
  files: [string, string, number, string[], number[], string][];
  trips: { name: string; stops: string[] }[];
}
interface Folder { path: string; name: string; at: Vector3; r: number; count: number; depth: number; parent: Folder | null; system: System; slim: SlimFolder; scale: number; open: number; light: number; px: number; mesh: Mesh<BufferGeometry, ShaderMaterial> | null; baked: boolean }
interface File { path: string; name: string; at: Vector3; r: number; folder: Folder; kind: string; names: string[]; count: number; uses: File[]; usedBy: File[]; words: string; light: number; px: number; index: number }
interface System { name: string; kind?: string; about?: string; at: Vector3; size: Vector3; sealed: boolean; form: string; root: Folder | null; open: number; px: number; shell: Mesh; edges: LineSegments; inside: Mesh | null }
type Thing = Folder | File | System;

const data: Data = JSON.parse(document.getElementById("data")!.textContent!);
const INK = new Color("#24282f"), KINDS: Record<string, string> = { implementation: "#3f97f0", test: "#8db543", document: "#b36bd4", asset: "#e0a040", unsupported: "#7b828c" };
const TINTS: Record<string, string> = { blue: "#caddf2", orange: "#f4d9bd", green: "#c1e6d4", grey: "#d7dbe0", violet: "#e2d9f2", rose: "#f3d3db" };
const OFFERS = "#5ed6f7", USES = "#50f2a8";
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

// ---- everything there is, placed once ----
const folders: Folder[] = [], files: File[] = [], systems: System[] = [], byPath = new Map<string, File>(), folderBy = new Map<string, Folder>();
for (const source of data.systems) {
  const [cx, cy, w, d, h, z0] = source.box, at = new Vector3(cx, z0 + h / 2, cy), size = new Vector3(w, h, d);
  const system: System = { name: source.name, kind: source.kind, about: source.about, at, size, sealed: source.sealed, form: source.form, root: null, open: 0, px: 0, shell: null!, edges: null!, inside: null };
  systems.push(system);
  const place = (slim: SlimFolder, middle: Vector3, scale: number, parent: Folder | null, depth: number): Folder => {
    const folder: Folder = { path: slim.p, name: slim.n || source.name, at: middle, r: slim.r * scale, count: slim.c, depth, parent, system, slim, scale, open: 0, light: 1, px: 0, mesh: null, baked: false };
    folders.push(folder); folderBy.set(`${source.name}:${slim.p}`, folder);
    for (const [x, y, z, r, what] of slim.u) {
      const there = new Vector3(x, y, z).multiplyScalar(scale).add(middle);
      if (typeof what === "number") {
        const [path, kind, count, names, , words] = data.files[what];
        const file: File = { path, name: path.split("/").pop()!, at: there, r: r * scale, folder, kind, names, count, uses: [], usedBy: [], words, light: 1, px: 0, index: files.length };
        files.push(file); byPath.set(path, file);
      } else place(what, there, scale, folder, depth + 1);
    }
    return folder;
  };
  if (source.nest) system.root = place(source.nest, at, 0.47 * Math.min(w, h, d) / source.nest.r, null, 0);
}
data.files.forEach(([path, , , , uses]) => { const from = byPath.get(path); if (from) for (const to of uses) { const file = byPath.get(data.files[to][0]); if (file && file !== from) { from.uses.push(file); file.usedBy.push(from); } } });
const deepest = Math.max(0, ...folders.map(folder => folder.depth));

// ---- the scene ----
const canvas = document.getElementById("scene") as HTMLCanvasElement, over = document.getElementById("lines") as HTMLCanvasElement, pen = over.getContext("2d")!, labels = document.getElementById("labels")!;
const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.01, 1e5);
scene.background = new Color("#dde0e4");
scene.add(new AmbientLight("#ffffff", 1.9));
const sun = new DirectionalLight("#fff8ec", 1.7); sun.position.set(-0.55, 1, 0.35); scene.add(sun);
const ground = new Group(); scene.add(ground);
const slab = (x: number, y: number, w: number, d: number, up: number, colour: string, order: number): void => {
  const mesh = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: colour }));
  mesh.position.set(x + w / 2, up, y + d / 2); mesh.renderOrder = order; ground.add(mesh);
};
for (const { rect, tint, depth } of data.regions) { slab(rect.x - 16, rect.y - 16, rect.w + 32, rect.d + 32, depth * 0.5, "#f6f7f9", -50 + depth); slab(rect.x, rect.y, rect.w, rect.d, depth * 0.5 + 0.2, TINTS[tint] ?? TINTS.grey, -50 + depth); }
for (const system of systems) {
  const { at, size, sealed } = system, geometry = system.form === "tank" ? new CylinderGeometry(size.x / 2, size.x / 2, size.y, 48) : new BoxGeometry(size.x, size.y, size.z);
  system.shell = new Mesh(geometry, new MeshLambertMaterial({ color: sealed ? "#343b46" : "#e9edf3", transparent: true, side: FrontSide }));
  system.edges = new LineSegments(new EdgesGeometry(geometry, 30), new LineBasicMaterial({ color: sealed ? "#20252d" : "#6b7686", transparent: true }));
  system.shell.renderOrder = 60; system.edges.renderOrder = 61;
  for (const part of [system.shell, system.edges]) { part.position.copy(at); scene.add(part); }
  if (system.root) {
    system.inside = new Mesh(geometry.clone(), new ShaderMaterial({ side: BackSide, transparent: true, depthWrite: false, uniforms: { uShow: { value: 0 }, uUp: { value: size.y / 2 } },
      vertexShader: "varying vec3 vAt; varying vec3 vN; void main(){ vAt = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "uniform float uShow, uUp; varying vec3 vAt; varying vec3 vN; void main(){ float up = vAt.y / uUp; vec3 wall = mix(vec3(.108,.120,.145), vec3(.170,.186,.218), smoothstep(-1., 1., up)); wall *= abs(vN.y) > .5 ? .86 : (abs(vN.x) > .5 ? 1. : .92); gl_FragColor = vec4(wall, uShow); }" }));
    system.inside.position.copy(at); system.inside.renderOrder = -10; scene.add(system.inside);
  }
  const shade = new Mesh(new PlaneGeometry(size.x * 1.1, size.z * 1.1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: "#5b6b80", transparent: true, opacity: 0.2 }));
  shade.position.set(at.x + 10, 1.6, at.z + 10); shade.renderOrder = -20; scene.add(shade);
}

// Every file is one lit disc that faces the eye: two triangles, whatever its size.
const discs = new InstancedBufferGeometry(); discs.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); discs.setIndex([0, 1, 2, 0, 2, 3]);
const where = new InstancedBufferAttribute(new Float32Array(files.length * 4), 4), tone = new InstancedBufferAttribute(new Float32Array(files.length * 4), 4);
files.forEach((file, i) => { where.setXYZW(i, file.at.x, file.at.y, file.at.z, file.r); const c = new Color(KINDS[file.kind] ?? KINDS.unsupported); tone.setXYZW(i, c.r, c.g, c.b, 1); });
discs.setAttribute("where", where); discs.setAttribute("tone", tone); discs.instanceCount = files.length;
const near = { value: 0 };
const FADE = "float veil(float depth, float near){ return smoothstep(near * .30, near * .62, depth); }";
const ballMaterial = new ShaderMaterial({ transparent: true, uniforms: { uNear: near },
  vertexShader: `attribute vec4 where; attribute vec4 tone; varying vec2 vAt; varying vec4 vTone; varying float vDeep; void main(){ vAt = position.xy; vTone = tone; vec4 mid = modelViewMatrix * vec4(where.xyz, 1.); vDeep = -mid.z; mid.xy += position.xy * where.w * 1.03; gl_Position = projectionMatrix * mid; if (tone.a < .012) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `uniform float uNear; varying vec2 vAt; varying vec4 vTone; varying float vDeep; ${FADE}
    void main(){ float rr = dot(vAt, vAt); if (rr > 1.) discard; vec3 n = vec3(vAt, sqrt(1. - rr)); float lit = max(0., dot(n, normalize(vec3(-.45, .72, .55)))); float edge = smoothstep(1., 1. - max(.02, fwidth(rr) * 1.6), rr);
      vec3 c = vTone.rgb * (.36 + .78 * lit) + vec3(.35) * pow(lit, 18.) * .5; float a = vTone.a * edge * veil(vDeep, uNear); if (a < .01) discard; gl_FragColor = vec4(c, a); #include <colorspace_fragment>
    }`.replace("; #include", ";\n#include") });
const balls = new Mesh(discs, ballMaterial); balls.frustumCulled = false; balls.renderOrder = 0; scene.add(balls);

const skinMaterial = (): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uNear: near, uOpen: { value: 0 }, uLight: { value: 1 }, uHot: { value: 0 }, uFlat: { value: 0 }, uDeep: { value: 1 }, uFrom: { value: new Vector4() }, uTo: { value: new Vector4() } },
  // On its way to its outline a skin goes flat towards the eye, its round shape spread out to the corners.
  vertexShader: "uniform float uFlat, uDeep; uniform vec4 uFrom, uTo; varying vec3 vN; varying vec3 vV; varying float vDeep; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); if (uFlat > 0.) { vec3 q = (mv.xyz - uFrom.xyz) / uFrom.w; float m = max(abs(q.x), abs(q.y)); vec2 s = m > 1e-4 ? q.xy * length(q.xy) / m : q.xy; mv.xyz = mix(mv.xyz, vec3(uTo.xy + s * uTo.zw, -uDeep + q.z * uTo.w * .04), uFlat); } vN = normalMatrix * normal; vV = -mv.xyz; vDeep = -mv.z; gl_Position = projectionMatrix * mv; }",
  fragmentShader: `uniform float uNear, uOpen, uLight, uHot; varying vec3 vN; varying vec3 vV; varying float vDeep; ${FADE}
    void main(){ vec3 n = normalize(vN), v = normalize(vV); float face = abs(dot(n, v)), rim = pow(1. - face, 2.4); float top = .5 + .5 * n.y;
      vec3 shut = mix(vec3(.20,.24,.30), vec3(.52,.60,.70), .25 + .5 * top) + rim * vec3(.42,.46,.50); vec3 open = vec3(.62,.70,.80);
      float aShut = gl_FrontFacing ? mix(.40, .97, rim) : 0.; float aOpen = .015 + rim * .40; vec3 c = mix(shut, open, uOpen) + uHot * vec3(.10,.14,.18);
      gl_FragColor = vec4(c, mix(aShut, aOpen, uOpen) * uLight * veil(vDeep, uNear)); }` });
/** The skin round what a folder holds, worked out once: a chamber round each body in it, joined to one shape. */
function bake(folder: Folder): void {
  folder.baked = true;
  const { u, r } = folder.slim, skin = bakeBodySdf(u.map(([x, y, z, radius]) => ({ x, y, z, radius })), { margin: 0.45 + 0.022 * r, maxGridAxis: u.length > 40 ? 30 : u.length > 12 ? 36 : 44, maxRadius: r * 1.06 });
  const geometry = new BufferGeometry(); geometry.setAttribute("position", new BufferAttribute(Float32Array.from(skin.positions), 3)); geometry.setAttribute("normal", new BufferAttribute(Float32Array.from(skin.normals), 3)); geometry.setIndex(new BufferAttribute(skin.triangles, 1));
  const mesh = new Mesh(geometry, skinMaterial()); mesh.position.copy(folder.at); mesh.scale.setScalar(folder.scale); mesh.renderOrder = 2 + 2 * (deepest - folder.depth); mesh.visible = false;
  folder.mesh = mesh; scene.add(mesh);
}

// ---- where one stands: a point, how much of the world the window is high there, and the direction ----
const eye = { at: new Vector3(), span: 1000, turn: Math.PI / 4, lift: 0.56 };
let width = 1, height = 1, flatLens = false, dirty = true;
/** Far away the lens is long, so the board looks as it does from above; it opens on the way in, and one is inside. */
const lens = (span: number): number => flatLens ? 3 : mix(46, 9, smooth(Math.log(60), Math.log(700), Math.log(span)));
const forward = new Vector3(), side = new Vector3(), up = new Vector3(), scratch = new Vector3();
let distance = 1, perUnit = 1;
function aim(): void {
  const angle = lens(eye.span) * Math.PI / 180;
  distance = eye.span / 2 / Math.tan(angle / 2);
  forward.set(-Math.cos(eye.lift) * Math.sin(eye.turn), -Math.sin(eye.lift), -Math.cos(eye.lift) * Math.cos(eye.turn));
  camera.fov = lens(eye.span); camera.aspect = width / height; camera.near = Math.max(0.002, distance * 0.02); camera.far = distance + 6000;
  camera.position.copy(eye.at).addScaledVector(forward, -distance); camera.lookAt(eye.at); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  side.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
  perUnit = height / 2 / Math.tan(angle / 2); near.value = distance;
}
const deep = (p: Vector3): number => scratch.copy(p).sub(camera.position).dot(forward);
const onScreen = (p: Vector3): { x: number; y: number; deep: number } => { const d = scratch.copy(p).sub(camera.position), z = d.dot(forward), k = perUnit / Math.max(1e-4, z); return { x: width / 2 + d.dot(side) * k, y: height / 2 - d.dot(up) * k, deep: z }; };

// ---- what is shown: decided by how large a thing looks, and by nothing else ----
let held: File | null = null, pointed: Thing | null = null;
const isFile = (thing: Thing | null): thing is File => Boolean(thing && "names" in thing), isFolder = (thing: Thing | null): thing is Folder => Boolean(thing && "slim" in thing);
const chainOf = (point: Vector3): Folder[] => { const chain: Folder[] = []; const system = systems.find(each => each.root && Math.abs(point.x - each.at.x) < each.size.x * 0.56 && Math.abs(point.y - each.at.y) < each.size.y * 0.56 && Math.abs(point.z - each.at.z) < each.size.z * 0.56); let here = system?.root ?? null; while (here) { chain.push(here); const next: Folder | undefined = (childrenOf.get(here) ?? []).find(child => child.at.distanceTo(point) < child.r); here = next ?? null; } return chain; };
const childrenOf = new Map<Folder, Folder[]>(); for (const folder of folders) if (folder.parent) (childrenOf.get(folder.parent) ?? childrenOf.set(folder.parent, []).get(folder.parent)!).push(folder);
const filesOf = new Map<Folder, File[]>(); for (const file of files) (filesOf.get(file.folder) ?? filesOf.set(file.folder, []).get(file.folder)!).push(file);
let chain: Folder[] = [], kin = new Set<File>();
function decide(): void {
  chain = chainOf(eye.at); showPlan(); const plan = flat > 0 ? planNow() : undefined, common = !flat && held ? commonOf(membersOf(held)) : null, onPlan = new Set(plan?.files);
  const inChain = new Set(chain);
  for (const system of systems) {
    system.px = 0.5 * system.size.y * perUnit / Math.max(1e-3, deep(system.at));
    const off = Math.max(Math.abs(eye.at.x - system.at.x) / system.size.x, Math.abs(eye.at.y - system.at.y) / system.size.y, Math.abs(eye.at.z - system.at.z) / system.size.z) * 2;
    system.open = system.root ? smooth(0.17, 0.42, system.px / height) * (1 - smooth(1.05, 1.9, off)) : 0;
    const shell = system.shell.material as MeshLambertMaterial, fade = system.root ? 1 : 1 - 0.0 * off;
    shell.opacity = fade * (1 - system.open); shell.depthWrite = system.open < 0.02; system.shell.visible = shell.opacity > 0.01;
    (system.edges.material as LineBasicMaterial).opacity = mix(1, 0.35, system.open);
    if (system.inside) { (system.inside.material as ShaderMaterial).uniforms.uShow.value = smooth(0, 0.55, system.open); system.inside.visible = system.open > 0.004; }
  }
  // Folders come before what they hold, so each finds its holder decided.
  for (const folder of folders) {
    const z = deep(folder.at), holder = folder.parent;
    // One is in it: it is as large as it is round the place one looks at, wherever its middle lies.
    folder.px = inChain.has(folder) ? folder.r * perUnit / distance : z > 0 ? folder.r * perUnit / z : 0;
    folder.open = smooth(0.24, 0.50, folder.px / height);
    // On the last stretch a skin opens for what the 2D map shows in it, however small it looks from here.
    const height2d = plan?.holders.get(folder); if (height2d !== undefined) folder.open = Math.max(folder.open, smooth(0, 0.22, flat));
    const outside = holder && inChain.has(holder) && !inChain.has(folder) ? 1 : 1;
    const seen = holder ? holder.light * mix(0.34, 1, holder.open) : smooth(0.05, 0.6, folder.system.open);
    // What one has left behind stays, and grows quiet the further in one is.
    const aside = holder && !inChain.has(folder) && chain.length ? asideOf(folder) : 1;
    folder.light = seen * aside * outside;
    const deeper = inChain.has(folder) ? chain[folder.depth - chain[0].depth + 1] : undefined, deepest2 = deeper && chain[folder.depth - chain[0].depth + 2];
    const show = folder.light * smooth(5, 16, folder.px) * mix(1, 0.42, deeper?.open ?? 0) * mix(1, 0.12, deepest2?.open ?? 0) * (plan ? height2d === undefined ? 1 - 0.9 * smooth(0, 0.6, flat) : 1 - smooth(0.55, 0.95, turnOf(height2d, plan)) : 1);
    if (!folder.mesh) continue;
    folder.mesh.visible = show > 0.02 && (z > -folder.r || Boolean(plan && height2d !== undefined));
    const uniforms = folder.mesh.material.uniforms; uniforms.uOpen.value = folder.open; uniforms.uLight.value = show; uniforms.uHot.value = pointed === folder ? 1 : common === folder ? 0.8 : 0;
    const goal = plan && height2d !== undefined ? outlineFor(folder, plan) : null, k = distance / perUnit; uniforms.uFlat.value = goal ? turnOf(height2d!, plan!) : 0;
    if (goal) { const mid = scratch.copy(folder.at).applyMatrix4(camera.matrixWorldInverse); uniforms.uFrom.value.set(mid.x, mid.y, mid.z, folder.r); uniforms.uTo.value.set((goal.x + goal.w / 2 - width / 2) * k, (height / 2 - goal.y - goal.h / 2) * k, goal.w / 2 * k, goal.h / 2 * k); uniforms.uDeep.value = distance; }
    folder.mesh.scale.setScalar(folder.scale * mix(1, 1.035, folder.open));
  }
  for (const file of files) {
    const folder = file.folder, z = deep(file.at);
    file.px = z > 0 ? file.r * perUnit / z : 0;
    let light = folder.light * mix(0.42, 1, folder.open) * (chain.length && !inChain.has(folder) ? 1 : 1);
    if (chain.length && folder !== chain[chain.length - 1] && inChain.has(folder)) light *= mix(1, folder === chain[chain.length - 2] ? 0.62 : 0.3, chain[chain.indexOf(folder) + 1]?.open ?? 0);
    if (held) light = kin.has(file) || file === held ? Math.max(light, folder.light) : light * 0.45;
    file.light = light * smooth(0.35, 1.2, file.px);
    tone.setW(file.index, !plan ? file.light : onPlan.has(file) ? file.light * (1 - smooth(0, 0.08, flat)) : file.light * (1 - 0.9 * smooth(0, 0.6, flat)));
  }
  tone.needsUpdate = true;
}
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
interface Plan { cards: Map<string, Box>; folders: Map<string, Box>; files: File[]; common: Folder | null; holders: Map<Folder, number>; tallest: number }
const frames: Map2d[] = [...document.querySelectorAll<HTMLIFrameElement>(".plan")].map(element => ({ element, standing: false, asked: "", shown: "", live: false, since: 0 })), plans = new Map<string, Plan>();
let queue: string[] = [], subject: File | null = null, flat = 0, flatGoal = 0, turning: { from: number; to: number; begun: number; time: number } | null = null, touched = 0;
const showing = (path: string | undefined): Map2d | undefined => path ? frames.find(each => each.shown === path) : undefined, inFront = (): Map2d | undefined => flat > 0.02 ? showing(subject?.path) : undefined;
const steer = (map: Map2d, path: string): void => { map.asked = path; map.shown = ""; map.since = performance.now(); map.element.contentWindow!.postMessage({ to: path }, "*"); };
/** Has the 2D map of a file stand ready, out of sight. */
function ask(file: File): void { if (frames.some(each => each.asked === file.path)) return; const free = frames.filter(each => each.standing && each !== inFront()).sort((x, y) => x.since - y.since)[0]; if (free) steer(free, file.path); }
/** The innermost folder that holds all of these; none where they stand in several systems. */
function commonOf(list: readonly File[]): Folder | null { let folder: Folder | null = list[0]?.folder ?? null; while (folder && !list.every(file => contains(folder!, file))) folder = folder.parent; return folder; }
/** What a file's 2D map shows, as far as it is known before the map itself says so: the file and all it is tied to. */
const membersOf = (file: File): File[] => plans.get(file.path)?.files ?? [file, ...file.uses, ...file.usedBy];
function learn(path: string, cards: [string, ...number[]][], outlines: [string, ...number[]][]): void {
  const list = cards.map(([name]) => byPath.get(name)).filter((file): file is File => Boolean(file)), common = commonOf(list), holders = new Map<Folder, number>();
  for (const file of list) { let height = 0; for (let folder: Folder | null = file.folder; folder; folder = folder.parent) { holders.set(folder, Math.max(holders.get(folder) ?? 0, height++)); if (folder === common) break; } }
  const boxes = (rows: [string, ...number[]][]): Map<string, Box> => new Map(rows.map(([name, x, y, w, h, tx, ty, tw, th, size]) => [name, { x, y, w, h, ...(size ? { title: { x: tx - x, y: ty - y + th / 2, w: tw, size } } : {}) }]));
  plans.set(path, { cards: boxes(cards), folders: boxes(outlines), files: list, common, holders, tallest: Math.max(1, ...holders.values()) });
}
/** Where one stands to have a file's 2D map before one: at the skin that holds everything on it. */
function before(file: File): Stand { const common = commonOf(membersOf(file)); return common ? { at: common.at.clone(), span: common.r * 2.12 } : around(file.folder.system); }
const planNow = (): Plan | undefined => subject ? plans.get(subject.path) : undefined;
/** How flat something is by now: a skin's turn comes the later, the more skins there are inside it. */
const turnOf = (height: number, plan: Plan): number => { const late = 0.38 * height / plan.tallest; return smooth(late, late + 0.62, flat); };
function lay(to: number, time = 1150): void { turning = { from: flat, to, begun: performance.now(), time: time * Math.max(0.35, Math.abs(to - flat)) }; flatGoal = to; wake(); }
/** The outline that stands for a folder on the 2D map: its own, or the one its only shown folder has. */
function outlineFor(folder: Folder, plan: Plan): Box | null {
  const own = plan.folders.get(folder.path); if (own) return own;
  let best: Box | null = null, length = Infinity; for (const [path, box] of plan.folders) if (path.startsWith(`${folder.path}/`) && path.length < length) { best = box; length = path.length; }
  return best;
}
function showPlan(): void {
  const front = flat > 0.8 ? showing(subject?.path) : undefined;
  for (const map of frames) {
    map.element.style.visibility = map === front ? "visible" : "hidden"; map.element.style.opacity = String(smooth(0.86, 1, flat));
    const live = map === front && flat > 0.995 && !turning; if (live === map.live) continue;
    map.live = live; map.element.style.pointerEvents = live ? "auto" : "none"; map.element.contentWindow?.postMessage({ live }, "*"); if (live) map.element.focus(); else view.focus();
  }
}
addEventListener("message", event => {
  const map = frames.find(each => each.element.contentWindow === event.source); if (!map || !event.data) return;
  const said = event.data as { ready?: boolean; shown?: string; cards?: [string, ...number[]][]; folders?: [string, ...number[]][]; out?: number; mode?: number; leave?: boolean; where?: string };
  if (said.ready) { map.standing = true; if (map === frames[0]) { queue = [...new Set(data.trips.flatMap(trip => trip.stops).filter(stop => byPath.has(stop)))]; if (held) ask(held); else more(); } else more(); wake(false); }
  if (said.shown && said.cards) { learn(said.shown, said.cards, said.folders ?? []); if (said.shown === map.asked) map.shown = said.shown; if (!held) more(); wake(false); }
  if (said.where !== undefined) follow(map, said.where);
  if (said.out) nearer(Math.exp(Math.min(240, said.out * (said.mode === 1 ? 33 : 1)) * 0.0021), width / 2, height / 2);
  if (said.leave) { stopTrip?.(); lay(0); }
});
/** The stops of a walk are known before it begins, so their 2D maps are laid out ahead, one after another. */
function more(): void {
  if (flight || zoom || turning || drag || performance.now() - moved < 900) { clearTimeout(waiting); waiting = window.setTimeout(more, 300); return; }
  const next = queue.find(path => !plans.has(path)); if (next) { if (frames[0].asked !== next) steer(frames[0], next); return; }
  document.documentElement.dataset.ahead = String(plans.size); if (frames[1].standing) for (const button of trips.querySelectorAll("button")) button.disabled = false;
  const first = byPath.get(queue[0] ?? ""); if (first) ask(first);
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
const outerOf = (file: File): Thing => { if (subject && file.folder.system !== subject.folder.system && file.folder.system.open < 0.5) return file.folder.system; return file; };
const between = (from: { x: number; y: number; r: number }, to: Box, t: number, corner: number): { x: number; y: number; w: number; h: number; c: number } => { const w = mix(2 * from.r, to.w, t), h = mix(2 * from.r, to.h, t); return { x: mix(from.x, to.x + to.w / 2, t) - w / 2, y: mix(from.y, to.y + to.h / 2, t) - h / 2, w, h, c: Math.min(w / 2, h / 2, mix(from.r, corner, t)) }; };
const INKS = new Map<string, Color>(), inkOf = (kind: string): Color => INKS.get(kind) ?? INKS.set(kind, new Color(KINDS[kind] ?? KINDS.unsupported)).get(kind)!, CARD = new Color("#26272d"), EDGE = new Color("#474c57"), blend = new Color();
/** The last stretch, between the balls and the cards: outlines, lines and cards on their way. */
function drawTurning(): void {
  const plan = planNow(); if (!plan || !subject || flat <= 0.001 || flat >= 0.999) return;
  const gone = 1 - smooth(0.93, 1, flat), wall = [...plan.folders.values()].sort((a, b) => b.w * b.h - a.w * a.h)[0];
  for (const [path, box] of [...plan.folders].sort((a, b) => a[0].length - b[0].length)) {
    const folder = folderBy.get(`${subject.folder.system.name}:${path}`) ?? folders.find(each => each.path === path) ?? systems.find(each => each.root?.path === path)?.root, system = systems.find(each => each !== subject!.folder.system && each.root === folder && each.open < 0.5);
    const inIt = system || folder ? [] : plan.files.filter(file => path === "" || file.path.startsWith(`${path}/`)), all = inIt.length === plan.files.length;
    const from = system ? standOn(system) : folder ? standOn(folder) : inIt.length && !all ? roundAll(inIt.map(file => standOn(outerOf(file)))) : { x: width / 2, y: height / 2, r: Math.hypot(width, height) * 0.8 }, t = turnOf(folder ? plan.holders.get(folder) ?? plan.tallest : all || !inIt.length ? plan.tallest : 0.5, plan), now = between(from, box, t, 12);
    if (t < 0.01) continue;
    pen.beginPath(); pen.roundRect(now.x, now.y, now.w, now.h, now.c); pen.globalAlpha = smooth(0.25, 1, t) * gone; pen.fillStyle = box === wall ? `rgba(13,14,17,${0.34 + 0.6 * smooth(0.4, 1, t)})` : "rgba(28,30,34,.34)"; pen.fill(); pen.lineWidth = 1.2; pen.strokeStyle = "#5a6270"; pen.stroke();
  }
  const at = new Map<File, ReturnType<typeof between>>(), t = turnOf(0, plan);
  for (const file of plan.files) { const from = standOn(outerOf(file)); if (outerOf(file) !== file) from.r = Math.min(from.r, 0.03 * height); at.set(file, between(from, plan.cards.get(file.path)!, t, 7)); }
  const me = at.get(subject);
  if (me) for (const file of plan.files) if (file !== subject) {
    const box = at.get(file)!, uses = subject.uses.includes(file); if (!uses && !subject.usedBy.includes(file)) continue;
    const left = box.x + box.w / 2 < me.x + me.w / 2, a = { x: left ? me.x : me.x + me.w, y: me.y + me.h / 2 }, b = { x: left ? box.x + box.w : box.x, y: box.y + box.h / 2 }, bend = Math.max(12, Math.abs(b.x - a.x) * 0.5) * (left ? -1 : 1);
    pen.globalAlpha = gone * smooth(0.02, 0.3, flat) * 0.85; pen.strokeStyle = uses ? USES : OFFERS; pen.lineWidth = 1.8; pen.beginPath(); pen.moveTo(a.x, a.y); pen.bezierCurveTo(a.x + bend, a.y, b.x - bend, b.y, b.x, b.y); pen.stroke();
  }
  for (const [file, box] of at) {
    const ink = inkOf(file.kind), as = blend.copy(ink).lerp(CARD, smooth(0.04, 0.42, t)); pen.globalAlpha = gone * smooth(0, 0.08, flat);
    pen.beginPath(); pen.roundRect(box.x, box.y, box.w, box.h, box.c); pen.fillStyle = `#${as.getHexString()}`; pen.fill();
    if (t < 0.9) { const light = pen.createRadialGradient(box.x + box.w * 0.36, box.y + box.h * 0.26, 0, box.x + box.w / 2, box.y + box.h / 2, Math.max(box.w, box.h) * 0.62); light.addColorStop(0, `rgba(255,255,255,${0.2 * (1 - t)})`); light.addColorStop(1, `rgba(0,0,0,${0.42 * (1 - t)})`); pen.fillStyle = light; pen.fill(); }
    pen.lineWidth = mix(2, 1, t); pen.strokeStyle = `#${blend.copy(ink).lerp(EDGE, smooth(0.5, 1, t)).getHexString()}`; pen.stroke();
    const words = gone * smooth(0.55, 0.85, t); if (words > 0.02) { pen.globalAlpha = words; pen.fillStyle = "#f1f3f6"; const card = plan.cards.get(file.path)!, title = card.title ?? { x: 10, y: 18, w: card.w - 20, size: 13 }, scale = box.w / card.w; pen.font = `600 ${title.size * scale}px "Segoe UI", system-ui, sans-serif`; pen.textBaseline = "middle"; pen.fillText(file.name, box.x + title.x * scale, box.y + title.y * box.h / card.h, Math.max(10, title.w * scale)); }
  }
  pen.globalAlpha = 1;
}

// ---- names, lines, the way one came ----
const pool: HTMLElement[] = [];
interface Name { thing: Thing; text: string; more?: string; x: number; y: number; weight: number; kind: string }
function names(): void {
  labels.style.opacity = String(1 - smooth(0, 0.2, flat)); card.style.opacity = String(1 - smooth(0.05, 0.4, flat)); card.style.pointerEvents = flat > 0.1 ? "none" : "auto";
  const wanted: Name[] = [];
  for (const system of systems) { const p = onScreen(system.at), top = Math.min(...[-0.5, 0.5].flatMap(a => [-0.5, 0.5].map(b => onScreen(new Vector3(system.at.x + a * system.size.x, system.at.y + system.size.y / 2, system.at.z + b * system.size.z)).y))) - 20; if (system.open < 0.5 && Math.max(system.size.x, system.size.y) * perUnit / Math.max(1, p.deep) > 18) wanted.push({ thing: system, text: system.name, more: system.kind, x: p.x, y: top, weight: 1e6 * (1 - system.open), kind: "system" }); }
  for (const folder of folders) {
    if (!folder.parent || folder.light < (pointed === folder ? 0.1 : 0.42) || folder.px < 15 || folder.open > 0.8 || folder.px > height) continue;
    if ((folder.parent.open) < 0.45) continue;
    const p = onScreen(folder.at); wanted.push({ thing: folder, text: folder.name, more: String(folder.count), x: p.x, y: p.y, weight: folder.px * folder.light * 3 + (pointed === folder ? 1e7 : 0), kind: "folder" });
  }
  // Of the files, those of the folder one is in have their names, unless another ball stands before them.
  const inner = [...chain].reverse().find(folder => folder.open > 0.5), beside = inner ? (filesOf.get(inner) ?? []).filter(file => file.px > 14).map(file => ({ file, ...onScreen(file.at) })) : [];
  for (const file of files) {
    const mine = file === held || file === pointed, related = held && kin.has(file) && file.folder.open > 0.5;
    if (!mine && !related && (file.folder !== inner || file.light < 0.5 || file.px < 7 || file.folder.open < 0.6)) continue;
    if (file.folder.open < 0.35 && !mine) continue;
    const p = onScreen(file.at); if (p.deep < distance * 0.4) continue;
    if (!mine && beside.some(other => other.deep < p.deep - other.file.r * 0.3 && other.file !== file && Math.hypot(other.x - p.x, other.y - p.y) < other.file.px * 0.92)) continue;
    if (flat > 0.3) continue;
    wanted.push({ thing: file, text: file.name, x: p.x, y: file.px > 20 ? p.y : p.y + file.px + 13, weight: file.px * file.light * (file.folder === inner ? 2 : 1) + (mine ? 2e7 : related ? 1e4 : 0), kind: mine ? "file held" : "file" });
  }
  wanted.sort((a, b) => b.weight - a.weight);
  const taken: [number, number, number, number][] = []; let used = 0;
  for (const name of wanted) {
    if (used >= 46) break;
    if (name.x < -80 || name.x > width + 80 || name.y < 30 || name.y > height + 20) continue;
    const w = 7.2 * (name.text.length + (name.more ? name.more.length + 2 : 0)) + 16, h = name.kind === "system" ? 36 : 22, box: [number, number, number, number] = [name.x - w / 2, name.y - h / 2, name.x + w / 2, name.y + h / 2];
    if (taken.some(t => t[0] < box[2] + 3 && t[2] > box[0] - 3 && t[1] < box[3] + 2 && t[3] > box[1] - 2)) continue;
    taken.push(box);
    const element = pool[used] ?? (pool[used] = labels.appendChild(document.createElement("div"))); used++;
    if (element.dataset.text !== name.text + name.kind + name.more) { element.dataset.text = name.text + name.kind + name.more; element.className = `name ${name.kind}`; element.textContent = name.text; if (name.more) { const more = document.createElement("i"); more.textContent = name.more; element.append(more); } }
    element.style.transform = `translate(${Math.round(name.x)}px, ${Math.round(name.y)}px) translate(-50%, -50%)`;
    element.style.opacity = String(name.kind === "folder" ? Math.min(1, (name.thing as Folder).light * 1.4) * (1 - smooth(0.55, 0.8, (name.thing as Folder).open)) : name.kind === "system" ? 1 - smooth(0.2, 0.5, (name.thing as System).open) : 1);
    element.hidden = false;
  }
  for (let i = used; i < pool.length; i++) pool[i].hidden = true;
}
/** What stands for a file to whoever looks from here: itself, or the outermost skin round it that is still shut. */
function standsFor(file: File, from: File): Thing {
  let shut: Thing = file;
  for (let folder: Folder | null = file.folder; folder; folder = folder.parent) if (folder.open < 0.45 && !contains(folder, from)) shut = folder;
  if (file.folder.system !== from.folder.system && file.folder.system.open < 0.5) shut = file.folder.system;
  return shut;
}
const contains = (folder: Folder, file: File): boolean => { for (let each: Folder | null = file.folder; each; each = each.parent) if (each === folder) return true; return false; };
function lines(): void {
  pen.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); pen.clearRect(0, 0, width, height);
  const board = 1 - Math.max(0, ...systems.map(system => system.open));
  if (board > 0.02) {
    pen.lineWidth = 1.6; pen.setLineDash([6, 5]);
    for (const { from, to, kind } of data.roads) { const a = systems.find(s => s.name === from), b = systems.find(s => s.name === to); if (!a || !b) continue; const p = onScreen(a.at), q = onScreen(b.at), hang = kind === "call" ? -0.16 : 0.2, length = Math.hypot(q.x - p.x, q.y - p.y); const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2 + hang * length, edge = (s: System, z: number): number => 0.62 * Math.max(s.size.x, s.size.y * 0.8) * perUnit / Math.max(1, z), away = (from: { x: number; y: number }, r: number): { x: number; y: number } => { const l = Math.hypot(mx - from.x, my - from.y) || 1; return { x: from.x + (mx - from.x) / l * r, y: from.y + (my - from.y) / l * r }; };
      const s = away(p, Math.min(length * 0.45, edge(a, p.deep))), e = away(q, Math.min(length * 0.45, edge(b, q.deep))); pen.strokeStyle = `rgba(4,106,172,${0.6 * board * (kind === "call" ? 1 : 0.5)})`; pen.beginPath(); pen.moveTo(s.x, s.y); pen.quadraticCurveTo(mx, my, e.x, e.y); pen.stroke(); }
    pen.setLineDash([]);
  }
  drawTurning();
  const of = held ?? (isFile(pointed) ? pointed : null); if (!of || flat > 0.12) return;
  const start = onScreen(of.at); if (start.deep < 0) return;
  for (const [list, colour] of [[of.uses, USES], [of.usedBy, OFFERS]] as const) {
    const bundles = new Map<Thing, number>(); for (const other of list) { const stands = standsFor(other, of); bundles.set(stands, (bundles.get(stands) ?? 0) + 1); }
    for (const [thing, count] of bundles) {
      const end = onScreen(thing.at); if (end.deep < distance * 0.12) continue;
      const r = isFile(thing) || isFolder(thing) ? thing.px * 0.96 : 0, length = Math.hypot(end.x - start.x, end.y - start.y); if (length < r + of.px) continue;
      const ux = (end.x - start.x) / length, uy = (end.y - start.y) / length, a = { x: start.x + ux * of.px, y: start.y + uy * of.px }, b = { x: end.x - ux * r, y: end.y - uy * r };
      pen.strokeStyle = colour; pen.globalAlpha = (held ? 0.82 : 0.6) * (1 - flat / 0.12); pen.lineWidth = Math.min(9, 1.3 + 0.85 * (count - 1)); pen.lineCap = "round";
      pen.beginPath(); pen.moveTo(a.x, a.y); pen.quadraticCurveTo((a.x + b.x) / 2 - uy * length * 0.07, (a.y + b.y) / 2 + ux * length * 0.07, b.x, b.y); pen.stroke();
      pen.globalAlpha = 1; pen.fillStyle = colour; pen.beginPath(); pen.arc(b.x, b.y, 2.2 + pen.lineWidth / 2, 0, 7); pen.fill();
    }
  }
}
const crumbs = document.getElementById("crumbs")!; let said = "";
function way(): void {
  const inside = systems.find(system => system.open > 0.5), parts: { text: string; go: () => void }[] = [{ text: data.title, go: () => fly(home()) }];
  if (inside) { parts.push({ text: inside.name, go: () => fly(around(inside)) }); for (const folder of chain) if (folder.parent && folder.open > 0.5) parts.push({ text: folder.name, go: () => fly(around(folder)) }); if (subject && flat > 0.5) parts.push({ text: subject.name, go: () => undefined }); }
  const text = parts.map(part => part.text).join("\0"); if (text === said) return; said = text;
  crumbs.replaceChildren(...parts.map(part => { const button = document.createElement("button"); button.textContent = part.text; button.onclick = part.go; return button; }));
}

// ---- the hand ----
interface Stand { at: Vector3; span: number; turn?: number; lift?: number }
const around = (thing: Thing): Stand => isFile(thing) ? { at: thing.at.clone(), span: thing.r * 7.5 } : isFolder(thing) ? { at: thing.at.clone(), span: thing.r * 2.35 } : thing.root ? { at: thing.at.clone(), span: thing.root.r * 2.35 } : { at: thing.at.clone(), span: Math.max(thing.size.x, thing.size.y) * 2.6 };
function home(): Stand {
  const turn = Math.PI / 4, lift = 0.56, right = new Vector3(Math.cos(turn), 0, -Math.sin(turn)), rise = new Vector3(-Math.sin(lift) * Math.sin(turn), Math.cos(lift), -Math.sin(lift) * Math.cos(turn)), seen = [[Infinity, -Infinity], [Infinity, -Infinity]];
  for (const { rect } of data.regions) for (const x of [rect.x, rect.x + rect.w]) for (const z of [rect.y, rect.y + rect.d]) for (const y of [0, 100]) { const corner = new Vector3(x, y, z); [right, rise].forEach((axis, i) => { const v = corner.dot(axis); seen[i][0] = Math.min(seen[i][0], v); seen[i][1] = Math.max(seen[i][1], v); }); }
  const [[left, end], [low, high]] = seen, at = right.clone().multiplyScalar((left + end) / 2).addScaledVector(rise, (low + high) / 2);
  return { at, span: Math.max((high - low) * 1.22, (end - left) * 1.12 * height / width), turn, lift };
}
let zoom: { over: Vector3; into: Vector3 | null; goal: number } | null = null, flight: ((now: number) => boolean) | null = null, landed: (() => void) | null = null, stopTrip: (() => void) | null = null;
const most = (): number => home().span * 1.5;
/** One smooth way from here to there that steps back as far as the two are apart and comes in again (van Wijk and Nuij's). */
function fly(to: Stand, done?: () => void): void {
  if (flat > 0) { lay(0, 900); turned = () => fly(to, done); return; } // Out of a 2D map first, the way one came.
  zoom = null; landed = null;
  const from = { at: eye.at.clone(), span: eye.span, turn: eye.turn, lift: eye.lift }, far = to.at.distanceTo(from.at), rho = 1.25, w0 = from.span, w1 = to.span;
  let length: number, stand: (s: number) => [number, number];
  if (far < 1e-3 * w0) { const k = w1 < w0 ? -1 : 1; length = Math.abs(Math.log(w1 / w0)) / rho; stand = s => [0, w0 * Math.exp(k * rho * s)]; }
  else {
    const b = (end: 0 | 1): number => { const w = end ? w1 : w0; return (w1 * w1 - w0 * w0 + (end ? -1 : 1) * rho ** 4 * far * far) / (2 * w * rho * rho * far); }, r = (v: number): number => Math.log(-v + Math.sqrt(v * v + 1)), r0 = r(b(0)), r1 = r(b(1));
    length = (r1 - r0) / rho; stand = s => { const c = Math.cosh(r0); return [w0 / (rho * rho) * (c * Math.tanh(rho * s + r0) - Math.sinh(r0)) / far, w0 * c / Math.cosh(rho * s + r0)]; };
  }
  const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.max(420, Math.min(7000, 860 * length)), begun = performance.now(), turn = to.turn ?? from.turn, lift = to.lift ?? from.lift;
  landed = done ?? null;
  flight = now => { const t = Math.min(1, (now - begun) / time), e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, [along, span] = stand(e * length); eye.at.lerpVectors(from.at, to.at, t === 1 ? 1 : along); eye.span = t === 1 ? w1 : span; eye.turn = mix(from.turn, turn, e); eye.lift = mix(from.lift, lift, e); return t < 1; };
  wake();
}
/** The thing under the pointer: a file that nothing shut is round, else the outermost folder that is shut, else a building. */
function under(x: number, y: number): Thing | null {
  const ray = scratch.clone().copy(forward).multiplyScalar(perUnit).addScaledVector(side, x - width / 2).addScaledVector(up, height / 2 - y).normalize(), o = camera.position;
  let best: Thing | null = null, first = Infinity;
  const hit = (at: Vector3, r: number): number => { const to = at.clone().sub(o), along = to.dot(ray), off = to.lengthSq() - along * along; return off > r * r ? Infinity : along - Math.sqrt(r * r - off); };
  for (const folder of folders) if (folder.px > 6 && folder.open < 0.5 && folder.light > 0.12 && (folder.parent ? folder.parent.open >= 0.5 : folder.system.open > 0.5)) { const d = hit(folder.at, folder.r * 0.94); if (d < first && deep(folder.at) > distance * 0.35) { first = d; best = folder; } }
  for (const file of files) if (file.folder.open >= 0.5 && file.px > 2 && file.light > 0.05) { const d = hit(file.at, Math.max(file.r, 5 * deep(file.at) / perUnit)); if (d < first && deep(file.at) > distance * 0.35) { first = d; best = file; } }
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
    let best: Thing | null = null, least = Infinity; const list: Thing[] = inside ? [...childrenOf.get(inside) ?? [], ...filesOf.get(inside) ?? []] : systems.filter(system => system.root);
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
  if (data.page) {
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
function hold(file: File | null): void { held = file; if (file) { subject = file; setTimeout(() => { if (held === file) ask(file); }, 50); } kin = new Set(file ? [...file.uses, ...file.usedBy] : []); panel(); wake(); }
/** A press on what is shut opens it where it is, by going there. A press on a file holds it, and moves nothing; the same press lets go. */
function press(thing: Thing | null): void {
  if (!thing) { if (held) hold(null); return; }
  if (isFile(thing)) { hold(held === thing ? null : thing); return; }
  fly(around(thing));
}
/** To a file by the skin that holds all its 2D map shows; the map itself is laid out on the way there. */
function goTo(file: File, done?: () => void): void {
  const go = (): void => { flatGoal = flat = 0; turning = null; hold(file); fly(data.page ? before(file) : around(file), () => { if (!data.page) { done?.(); return; } const open = (): void => { if (held !== file || flight) return; if (showing(file.path) && plans.has(file.path)) { lay(1); if (done) setTimeout(done, 1200); } else setTimeout(open, 30); }; open(); }); };
  if (flat > 0) { lay(0, 900); turned = go; } else go();
}
let turned: (() => void) | null = null;
addEventListener("keydown", event => {
  if (event.target instanceof HTMLInputElement) return;
  if (flat > 0 && event.key === "Escape") { stopTrip?.(); lay(0); }
  else if (event.key === "Escape" || event.key === "Backspace") { const open = [...chain].reverse().find(folder => folder.open > 0.5); stopTrip?.(); fly(open?.parent ? around(open.parent) : open ? home() : home()); }
  else if (event.key === "+" || event.key === "=") nearer(1 / 1.35, mouse.x || width / 2, mouse.y || height / 2); else if (event.key === "-") nearer(1.35, width / 2, height / 2);
});

// ---- the small panel, the trips, the lens ----
const card = document.getElementById("panel")!;
function panel(): void {
  card.hidden = !held; if (!held) return; const file = held;
  const pill = (other: File, colour: string): HTMLElement => { const button = document.createElement("button"); button.className = "pill"; button.style.setProperty("--dot", colour); button.textContent = other.name; button.title = other.path; button.onclick = () => { stopTrip?.(); goTo(other); }; return button; };
  const column = (list: File[], colour: string): HTMLElement => { const box = document.createElement("div"); const head = document.createElement("b"); head.textContent = String(list.length); head.style.color = colour; box.append(head, ...list.slice(0, 40).map(other => pill(other, colour))); return box; };
  const title = document.createElement("h2"), path = document.createElement("p"), words = document.createElement("p"), two = document.createElement("div"); title.textContent = file.name; path.textContent = file.path; path.className = "path"; words.textContent = file.words; two.className = "two"; two.append(column(file.uses, USES), column(file.usedBy, OFFERS));
  const link = document.createElement("button"); link.textContent = "2D"; link.className = "to2d"; link.onclick = () => { stopTrip?.(); goTo(file); };
  card.replaceChildren(...(data.page ? [link] : []), title, path, ...(file.words ? [words] : []), two);
}
const trips = document.getElementById("trips")!;
for (const trip of data.trips) { const button = document.createElement("button"); button.textContent = trip.name; button.disabled = Boolean(data.page); button.onclick = () => ride(trip.stops, button); trips.append(button); }
function ride(stops: string[], button: HTMLElement): void {
  stopTrip?.(); let at = 0, timer = 0, off = false; button.classList.add("on");
  stopTrip = () => { off = true; clearTimeout(timer); landed = null; turned = null; stopTrip = null; button.classList.remove("on"); };
  const next = (): void => { if (off) return; const stop = stops[at++]; if (stop === undefined) { stopTrip?.(); return; } const file = byPath.get(stop); if (file) goTo(file, () => { timer = window.setTimeout(next, 2400); const after = byPath.get(stops[at] ?? ""); if (after) window.setTimeout(() => ask(after), 300); }); else { const leave = (): void => { hold(null); fly(home(), () => { timer = window.setTimeout(next, 500); }); }; if (flat > 0) { lay(0, 900); turned = leave; } else leave(); } };
  next();
}
const lensButton = document.getElementById("lens")!; lensButton.onclick = () => { flatLens = !flatLens; lensButton.classList.toggle("on", flatLens); wake(); };
document.getElementById("home")!.onclick = () => { stopTrip?.(); fly(home()); };

// ---- a picture only where something changed ----
let frame = 0, last = 0; const pace: number[] = [];
function wake(byHand = true): void { dirty = true; if (byHand) moved = performance.now(); if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } }
function step(now: number): void {
  frame = 0; const dt = Math.min(60, now - last); pace.push(now - last); if (pace.length > 240) pace.shift(); last = now;
  if (flight) { if (!flight(now)) { flight = null; const done = landed; landed = null; done?.(); } dirty = true; }
  if (zoom) {
    const span = Math.exp(mix(Math.log(eye.span), Math.log(zoom.goal), 1 - Math.exp(-dt / 85)));
    if (out) eye.at.lerp(zoom.over, 1 - (eye.span / span) ** 1.15); else { const nearer = span / eye.span; eye.at.sub(zoom.over).multiplyScalar(nearer).add(zoom.over); if (zoom.into) eye.at.lerp(zoom.into, (1 - nearer) * 0.55); } // What one goes into comes before one.
    eye.span = span; if (Math.abs(Math.log(span / zoom.goal)) < 0.002) zoom = null; dirty = true;
  }
  if (turning) { const t = Math.min(1, (now - turning.begun) / turning.time); flat = mix(turning.from, turning.to, t * t * (3 - 2 * t)); dirty = true; if (t === 1) { flat = turning.to; turning = null; const then = turned; turned = null; if (flat === 0) then?.(); } }
  else if (flat !== flatGoal) { flat = mix(flat, flatGoal, 1 - Math.exp(-dt / 90)); if (Math.abs(flat - flatGoal) < 0.002) flat = flatGoal; dirty = true; }
  else if (flat > 0 && flat < 1) { if (now - touched > 650) lay(flat > 0.5 ? 1 : 0); dirty = true; } // Nobody is left half way.
  if (dirty) { dirty = false; aim(); decide(); renderer.render(scene, camera); names(); lines(); way(); }
  // Skins are worked out ahead, the ones that look largest first, a few thousandths of a second at a time.
  if (unbaked.length) { const until = performance.now() + (flight || zoom || drag ? 3 : 9); unbaked.sort((a, b) => b.px - a.px || a.depth - b.depth); while (unbaked.length && performance.now() < until) { const folder = unbaked.shift()!; const t = performance.now(); bake(folder); baking += performance.now() - t; if (folder.px > 8) dirty = true; } if (!unbaked.length) { document.documentElement.dataset.ready = String(Math.round(baking)); } }
  if (dirty || flight || zoom || turning || flat !== flatGoal || (flat > 0 && flat < 1) || unbaked.length) frame = requestAnimationFrame(step);
}
const unbaked = [...folders]; let baking = 0;
function resize(): void { plans.clear(); for (const map of frames) map.asked = map.shown = ""; if (frames[0].standing) more(); width = view.clientWidth; height = view.clientHeight; renderer.setSize(width, height, false); over.width = width * devicePixelRatio; over.height = height * devicePixelRatio; wake(); }
addEventListener("resize", resize);
resize(); Object.assign(eye, home()); aim(); wake();
if (data.page) frames.forEach((map, i) => { map.element.src = addressOf(data.trips[0]?.stops[i] ?? files[0].path); });
Object.assign(window, { trial: { eye, files, folders, systems, pace, fly, around, home, goTo, plans, before, commonOf, state: () => ({ flat, flatGoal, held: held?.path, frames: frames.map(({ standing, asked, shown, live }) => ({ standing, asked, shown, live })) }), byPath, folderBy, renderer, hold } });

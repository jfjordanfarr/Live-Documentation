/**
 * Stands where Three's WebGLRenderer and the scene's `Fineness` stand: it is given the same scene and the same camera, reads
 * from them what there is to draw, and has workers draw it, each a strip of the picture, with no WebGL at all.
 */
import { DataUtils, Matrix4, Vector3, Vector2, NormalBlending, type Camera, type Scene } from "three-itself";
import { Chooser } from "fineness-itself";
declare const WASM: string, WORKER: string, LEVELS: string; declare global { interface Window { __scene?: unknown } }
const index = (g: any): ArrayLike<number> => g.index.array;
export type Wish = "auto" | "sharp" | "fast";
const bytes = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), c => c.charCodeAt(0));

const srgb1 = (v: number): number => v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
interface Strip { worker: Worker; busy: boolean; ms: number; back?: ArrayBuffer }
type Any = any; // The prototype reads Three's objects by their shape.

/** What the pictures cost and when they came, for whoever measures. */
export const log: { at: number; ms: number; all: number; share: number; sum: number; asked: number }[] = [];

export class Soft {
  static one: Soft | null = null;
  readonly canvas: HTMLCanvasElement; private readonly pen: CanvasRenderingContext2D; readonly strips: Strip[];
  width = 1; height = 1; ratio = 1; private ids = new WeakMap<object, { id: number; version: number; copy: Float32Array | null }>(); private next = 16; private fresh: [number, ArrayBufferView][] = [];
  private out: number[] = []; private inHand = 0; private got: Any[] = []; private wanted: (() => void) | null = null; private n = 0; private last: Float32Array | null = null; private lastView: number[] = []; private cuts: number[] = []; private sum = 0; private resting = 0; asked = 0; private shareNow = 1; settledAt = 0; chooser = new Chooser(5); stats = { words: 0, buffers: 0, read: 0 }; passes = 16;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas; this.pen = canvas.getContext("2d", { alpha: false, willReadFrequently: true })!; const code = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" })), wasm = bytes(WASM), many = Number(new URLSearchParams(location.search).get("workers")) || Math.max(1, Math.min(8, navigator.hardwareConcurrency - (navigator.hardwareConcurrency > 4 ? 2 : 1)));
    this.maker = new Worker(URL.createObjectURL(new Blob([LEVELS], { type: "text/javascript" }))); this.maker.onmessage = ({ data: { key, all } }) => { const g = this.making.get(key); this.making.delete(key); if (g) this.coarse.set(g, all); if (!this.making.size) { this.last = null; window.__scene && (window as Any).__scene.wake(false); } };
    this.strips = Array.from({ length: many }, () => { const strip: Strip = { worker: new Worker(code), busy: false, ms: 1 }; strip.worker.postMessage({ wasm }); strip.worker.onmessage = ({ data }) => this.came(strip, data); return strip; }); Soft.one = this; Object.assign(window, { __soft: this, __softLog: log });
  }
  /** Where a worker keeps this list of numbers; sent when it is new or another than it was. */
  private keep(of: object, version: number, make: () => ArrayBufferView, compare = -1): number {
    let own = this.ids.get(of); if (!own) this.ids.set(of, own = { id: this.next++, version: NaN, copy: null }); if (own.version === version) return own.id; own.version = version; const list = make();
    if (compare >= 0 && list instanceof Float32Array) { const was = own.copy; if (was && was.length === list.length) { let same = true; for (let i = 0; i < list.length; i++) { const d = was[i] - list[i]; if (d > compare || d < -compare) { same = false; break; } } if (same) { if (compare) own.version = NaN; return own.id; } was.set(list); } else own.copy = list.slice(); }
    this.fresh.push([own.id, list]); this.stats.buffers += list.byteLength; return own.id;
  }
  private attribute(geometry: Any, name: string): number { const a = geometry.getAttribute(name); /* How faint a thing is may lag by a hundredth while all of it moves: then not every picture sends every file anew. */ return this.keep(a, a.version, () => a.array as Float32Array, !this.fine && (name === "tone" || name === "seen" || name === "how") ? 0.012 : 0); }
  private add(kind: number, ...list: number[]): void { this.out.push(kind, list.length + 2, ...list); }

  /** What there is to draw, in the order in which a graphics card would be given it. */
  private read(scene: Scene, camera: Any): void {
    scene.updateMatrixWorld(); this.out = []; const solid: Any[] = [], clear: Any[] = [], at = new Vector3(), view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), walk = (o: Any): void => { if (!o.visible) return; if (o.isMesh || o.isLineSegments) { const z = at.setFromMatrixPosition(o.matrixWorld).applyMatrix4(view).z; (o.material.transparent ? clear : solid).push({ o, z }); } for (const child of o.children) walk(child); }; walk(scene);
    solid.sort((a, b) => a.o.renderOrder - b.o.renderOrder || a.z - b.z); clear.sort((a, b) => a.o.renderOrder - b.o.renderOrder || b.z - a.z || a.o.id - b.o.id); for (const { o } of [...solid, ...clear]) this.one(o, camera);
  }
  private one(o: Any, camera: Any): void {
    const { geometry: g, material: m, position: p, scale } = o, u = m.uniforms;
    if (!u) {
      if (o.isLineSegments) { const a = g.getAttribute("position"), c = m.color; if (m.opacity > 0.01) this.add(6, a.count / 2, this.keep(a, a.version, () => a.array), scale.x, p.x, p.y, p.z, srgb1(c.r), srgb1(c.g), srgb1(c.b), m.opacity); return; }
      if (m.map && m.opacity > 0.01) { const sheet = m.map.image as HTMLCanvasElement, a = g.getAttribute("position"), id = this.keep(m.map, m.map.version, () => { const d = sheet.getContext("2d")!.getImageData(0, 0, sheet.width, sheet.height).data, f = new Float32Array(d.length); for (let i = 0; i < d.length; i += 4) { const al = d[i + 3] / 255; f[i] = d[i] / 255 * al; f[i + 1] = d[i + 1] / 255 * al; f[i + 2] = d[i + 2] / 255 * al; f[i + 3] = al; } return f; }); const q = (k: number): number[] => { const v = new Vector3().fromBufferAttribute(a, k).applyMatrix4(o.matrixWorld); return [v.x, v.y, v.z]; }; this.add(16, id, sheet.width, sheet.height, m.opacity, ...q(0), ...q(1), ...q(3), ...q(2)); }
      return;
    }
    const inst = (name: string): number => this.attribute(g, name), part = g.parameters;
    if (u.uColour && !u.uHalf) {
      const glare = u.uGlare.value as number, c = u.uColour.value, out = (v: number): number => srgb1(1 - (1 - Math.min(0.999, v)) ** glare), alpha = u.uAlpha.value as number;
      if (part?.width !== undefined && part.depth === undefined) { const w = part.width / 2 * scale.x, d = part.height / 2 * scale.z; if (o.renderOrder === -20) this.add(2, p.x, p.y, p.z, w * 0.96, d * 0.96, Math.min(w, d) * 0.22, out(c.r), out(c.g), out(c.b), alpha * 1.15); else this.add(1, 4, out(c.r), out(c.g), out(c.b), alpha, m.depthWrite ? 1 : 0, p.x - w, p.y, p.z - d, p.x + w, p.y, p.z - d, p.x + w, p.y, p.z + d, p.x - w, p.y, p.z + d); return; }
      if (alpha > 0.004) this.building(5, o, [c.r, c.g, c.b], alpha, u.uLit.value * u.uChange.value, m.depthWrite, 0); return;
    }
    if (u.uHalf) { const t = u.uLight.value; if (t) this.building(4, o, u.uDaylight.value.toArray(), 1, 0, true, this.texture(t)); return; }
    if (u.uFaint) { this.add(7, g.instanceCount, inst("where"), inst("tone"), inst("all"), inst("one"), inst("way"), u.uFaint.value); return; }
    if (u.uRim) { if (u.uShown.value < 0.004) return; const all = this.coarse.get(g); if (!all) { this.coarse.set(g, []); const key = this.next++; this.making.set(key, g); this.maker.postMessage({ key, P: g.getAttribute("position").array, N: g.getAttribute("normal").array, I: index(g) }); } if (!all?.length) return; if (!g.boundingSphere) g.computeBoundingSphere(); const way = new Vector3().copy(u.uWay.value).applyMatrix4(new Matrix4().extractRotation(camera.matrixWorld)); const r = (g.boundingSphere.center.length() + g.boundingSphere.radius) * scale.x;
      const far = Math.max(r * 0.25, at.copy(p).sub(camera.position).length() - r * 0.5), pixel = scale.x * this.height * this.ratio * this.shareNow * 0.5 / Math.tan(camera.fov * Math.PI / 360) / far; let own = all[0]; for (const each of all) if (each.edge * pixel <= (this.fine ? 5 : 12)) own = each;
      this.add(12, this.keep(own.points, 0, () => own.points), own.count, this.keep(own.index, 0, () => own.index), own.index.BYTES_PER_ELEMENT === 4 ? 1 : 0, own.index.length / 3, p.x, p.y, p.z, scale.x, r, u.uOpen.value, u.uShown.value, u.uHot.value, u.uGold.value, ...u.uAll.value.toArray(), ...u.uSide.value.toArray(), way.x, way.y, way.z, ...u.uGlow.value.toArray(), this.fine ? 0 : 1); return; }
    if (u.uStrength) { const n = g.getAttribute("position").count / 2; if (n && u.uStrength.value > 0.0015) this.add(9, n, inst("position"), inst("seen"), u.uStrength.value / (this.fine ? this.coarseness : 1), this.fine ? 1 : n > 4000 ? 3 : 1); return; }
    if (u.uMuch) { const t = u.uLight.value, a = g.getAttribute("position"), v = g.getAttribute("uv"), w = part.width / 2, d = part.height / 2, day = m.blending === NormalBlending; if (u.uMuch.value > 0.001) this.add(3, p.x, p.y, p.z, w, d, u.uMuch.value, day ? 1 : 0, 0, this.texture(t), t.image.width, (v.getX(1) - v.getX(0)) / (a.getX(1) - a.getX(0)), (v.getY(2) - v.getY(0)) / (a.getZ(2) - a.getZ(0))); return; }
    if (u.uPlane) { const a = g.getAttribute("position"), planes = u.uPlane.value as Any[], f = u.uFrom.value, t = u.uTo.value; this.add(13, planes.length, this.keep(planes, 0, () => Float32Array.from(planes.flatMap(q => q.toArray()))), this.keep(a, a.version, () => a.array), a.count, u.uShown.value, u.uWide.value, f.x, f.y, f.z, t.x, t.y, t.z); return; }
    if (u.uLamp) { if (g.instanceCount) this.add(11, g.instanceCount, inst("a"), inst("b"), inst("c"), inst("d"), inst("how"), u.uOpen.value, u.uOut.value, u.uNight.value, u.uLamp.value, u.uBusy.value, ...u.uDark.value.toArray(), ...u.uPale.value.toArray(), ...u.uGlow.value.toArray()); return; }
    if (g.getAttribute("speck")) { this.add(14, g.instanceCount, inst("speck"), u.uShown.value); return; }
    if (g.getAttribute("bubble")) { this.add(15, g.instanceCount, inst("bubble"), u.uShown.value); return; }
    if (g.getAttribute("toneA")) { if (g.instanceCount) this.add(10, g.instanceCount, inst("a"), inst("b"), inst("toneA"), inst("toneB"), inst("how")); return; }
    if (g.getAttribute("halo")) this.add(8, g.instanceCount, inst("where"), inst("tone"), inst("all"), inst("one"), inst("way"), inst("halo"));
  }
  private coarse = new WeakMap<object, Level[]>(); private making = new Map<number, object>(); private readonly maker: Worker; private fine = false; private coarseness = 1;
  private texture(t: Any): number { return this.keep(t, t.version, () => Float32Array.from(t.image.data as Uint16Array, v => DataUtils.fromHalfFloat(v))); }
  private building(kind: number, o: Any, colour: number[], alpha: number, lit: number, keep: boolean, light: number): void {
    const { geometry: { parameters: q }, position: p, material: { uniforms: u } } = o, round = q.radiusTop !== undefined, n = u.uHoles?.value ?? 0, holes = n ? this.keep(u.uAt.value, 0, () => Float32Array.from(u.uAt.value.flatMap((v: Any, i: number) => [...v.toArray(), ...u.uOut.value[i].toArray()]))) : 0;
    this.add(kind, p.x, p.y, p.z, round ? q.radiusTop : q.width / 2, q.height / 2, round ? q.radiusTop : q.depth / 2, o.scale.x, round ? 1 : 0, n, holes, u.uThick?.value ?? 0, ...colour, alpha, lit, keep ? 1 : 0, light);
  }

  /** Draws the scene as it is now, or as it is once the picture in hand is done. */
  draw(scene: Scene, camera: Any, share: number, uniforms: Any): void {
    this.asked = performance.now(); if (this.inHand && !this.sum) { this.wanted = () => this.draw(scene, camera, share, uniforms); return; }
    const t0 = performance.now(); this.coarseness = share; this.fine = false; this.shareNow = share; this.read(scene, camera); this.again = (): Float32Array => { this.fine = true; this.shareNow = 1; this.read(scene, camera); this.fine = false; return Float32Array.from(this.out); }; const list = Float32Array.from(this.out), e = camera.matrixWorldInverse.elements as number[], c = new Vector3().setFromMatrixPosition(camera.matrixWorld), b = (scene as Any).background, f = 0.5 / Math.tan(camera.fov * Math.PI / 360), v = uniforms();
    const view = [f, e[0], e[4], e[8], e[1], e[5], e[9], -e[2], -e[6], -e[10], c.x, c.y, c.z, camera.near, v.near, v.eye, v.glare, v.through, v.change, v.least, v.swell, ...v.sunny, ...v.sun, srgb1(b.r), srgb1(b.g), srgb1(b.b), v.pluck]; this.stats.read = performance.now() - t0; this.stats.words = list.length;
    // What only rises as bubbles at rest is not worth a whole new picture: it waits.
    const still = this.last && this.last !== null && !this.fresh.some(([id]) => id !== this.water(list)) && view.every((x, i) => Math.abs(x - this.lastView[i]) <= (i < 14 ? 1e-6 : 2e-3) * Math.abs(x) + 1e-9) && same(list, this.last); if (still) { if (this.fresh.length) this.owed = this.fresh.splice(0); return; }
    clearTimeout(this.resting); this.last = list; this.lastView = view; this.settling = false; const send = (): void => { this.sum = 0; this.settledAt = 0; this.post(list, view, share, 0); }; if (this.inHand) { this.wanted = send; return; } send();
  }
  private again: (() => Float32Array) | null = null; private owed: [number, ArrayBufferView][] = []; settling = false; private water(list: Float32Array): number { let i = 0; while (i < list.length) { if (list[i] === 15) return list[i + 3]; i += list[i + 1]; } return -1; }
  private post(list: Float32Array | null, view: number[], share: number, sum: number): void {
    const w = Math.round(this.width * this.ratio * share), h = Math.round(this.height * this.ratio * share), N = this.strips.length; if (sum < 2) this.cut(h); let [jx, jy] = [0, 0]; if (sum) { const k = sum; jx = (0.5 + k * 0.7548776662466927) % 1 - 0.5; jy = (0.5 + k * 0.5698402909980532) % 1 - 0.5; }
    const buffers = [...(sum ? [] : this.owed.splice(0)), ...this.fresh.splice(0)], n = ++this.n; this.inHand = N; this.got = []; this.started = performance.now(); const [f, ...rest] = view; /* The scene has small balls drawn larger and ties fainter while it moves coarsely. At rest they are what they are. */ if (sum) rest[18] *= this.coarseness ** 0.7;
    const W = Math.round(this.width * this.ratio), H = Math.round(this.height * this.ratio), small = w !== W || h !== H, row = (i: number): number => i === N ? H : Math.round(this.cuts[i] * H / h);
    this.strips.forEach((strip, i) => strip.worker.postMessage({ n, buffers, ...(list ? { list } : {}), ...(small ? { big: [W, h, H, row(i), row(i + 1)] } : {}), back: strip.back, sum, view: new Float32Array([w, small ? Math.max(0, this.cuts[i] - 3) : this.cuts[i], small ? Math.min(h, this.cuts[i + 1] + 3) : this.cuts[i + 1], 1, f * h, w / 2 + jx, h / 2 + jy, ...rest]) }, strip.back ? [strip.back] : [])); for (const strip of this.strips) strip.back = undefined; this.size = [W, H]; this.drawnAt = share;
  }
  private started = 0; private size = [1, 1]; private drawnAt = 1; /** Whether one picture is in hand and another waits: then there is no use in working out a third. */ get full(): boolean { return this.inHand > 0 && this.wanted !== null; }
  /** Gives each worker as many rows as it can draw in the same time as the others, by what the rows cost before. */
  private cut(h: number): void {
    const N = this.strips.length, old = this.cuts.length === N + 1 ? this.cuts.map(y => y * h / this.cuts[N]) : Array.from({ length: N + 1 }, (_, i) => i * h / N), total = this.strips.reduce((s, { ms }) => s + ms, 0), goal = total / N, cuts = [0]; let i = 0, left = this.strips[0].ms, y = 0;
    for (let k = 1; k < N; k++) { let need = goal; while (need > left && i < N - 1) { need -= left; i++; y = old[i]; left = this.strips[i].ms; } const rate = this.strips[i].ms / Math.max(1e-6, old[i + 1] - old[i]); y += need / Math.max(1e-9, rate); left -= need; cuts.push(y); } cuts.push(h);
    this.cuts = cuts.map((v, k) => k === 0 ? 0 : k === N ? h : Math.round(v * 0.6 + old[k] * 0.4)); for (let k = 1; k < N; k++) this.cuts[k] = Math.max(this.cuts[k - 1] + 4, Math.min(h - 4 * (N - k), this.cuts[k]));
  }
  private came(strip: Strip, data: Any): void {
    strip.ms = Math.max(0.05, data.ms); strip.back = data.pixels.buffer; this.got.push(data); if (--this.inHand) return; const [w, h] = this.size, show = !this.sum || this.sum < 5 || this.sum % 4 === 0 || this.sum === this.passes; 
    if (show && !(this.sum && this.wanted)) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } for (const { pixels, y0, y1 } of this.got) if (y1 > y0) this.pen.putImageData(new ImageData(pixels, w, y1 - y0), 0, y0); }
    const now = performance.now(), ms = Math.max(...this.got.map(({ ms }) => ms)); log.push({ at: now, ms, all: now - this.started, share: this.drawnAt, sum: this.sum, asked: this.asked, parts: this.got.map(({ parts }) => parts) } as Any); if (log.length > 3000) log.shift(); if (!this.sum) this.chooser.took(Math.max(ms, 0.9 * (now - this.started)));
    if (this.first) { this.first(); this.first = null; } if (this.wanted) { const go = this.wanted; this.wanted = null; go(); if (this.inHand) return; } clearTimeout(this.resting); if (!this.sum) this.resting = window.setTimeout(() => this.rest(), 60); else if (this.sum < this.passes) this.rest(); else this.settledAt ||= now;
  }
  first: (() => void) | null = null;
  /** Nothing moves: the picture is drawn whole, and again and again, each time from a hair beside, until its edges are smooth. */
  private rest(): void { if (this.inHand || !this.last) { return; } this.settling = true; this.sum++; this.post(this.sum === 1 ? this.again!() : null, this.lastView, 1, this.sum); }
  close(): void { this.maker.terminate(); for (const { worker } of this.strips) worker.terminate(); clearTimeout(this.resting); if (Soft.one === this) Soft.one = null; }
}
const at = new Vector3();
/** A skin as so many points and triangles, and how long their edges are. */
interface Level { points: Float32Array; count: number; index: Uint16Array | Uint32Array; edge: number }
/** Whether two lists draw the same, but for what hangs and rises in the water. */
function same(a: Float32Array, b: Float32Array): boolean { if (a.length !== b.length) return false; let i = 0; while (i < a.length) { const n = a[i + 1]; if (a[i] !== 14 && a[i] !== 15) for (let j = i; j < i + n; j++) if (a[j] !== b[j] && Math.abs(a[j] - b[j]) > 2e-3 * Math.abs(a[j])) return false; i += n; } return true; }

/** As much of Three's renderer as the scene asks for by name. */
export class WebGLRenderer {
  private readonly soft: Soft; readonly domElement: HTMLCanvasElement;
  constructor({ canvas }: { canvas: HTMLCanvasElement }) { this.domElement = canvas; this.soft = new Soft(canvas); }
  setPixelRatio(r: number): void { this.soft.ratio = r; } getPixelRatio(): number { return this.soft.ratio; } setSize(w: number, h: number): void { this.soft.width = w; this.soft.height = h; } getSize(v: Vector2): Vector2 { return v.set(this.soft.width, this.soft.height); }
  compileAsync(): Promise<void> { return Promise.resolve(); } render(): void { /* The scene warms a graphics card up with it. */ } dispose(): void { this.soft.close(); } forceContextLoss(): void { /* There is none. */ } getContext(): Any { return { readPixels() {}, getExtension: () => null }; }
}

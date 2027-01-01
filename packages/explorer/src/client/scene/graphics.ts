/**
 * How the scene is drawn: how finely, how smooth its edges are, and whether what gives light has a glow round it. Somebody may
 * choose, as in a game; left to itself it is as fine as the machine can keep up with. The owner, January 1, 2027: "good video
 * game-like graphics settings so I can make certain perf tradeoffs".
 *
 * Every picture is drawn beside the window first, several places to a pixel, and then laid over it. While nothing moves it is drawn
 * again and again, each time a part of a pixel aside, and all of them are put together: so at rest every edge becomes smooth,
 * also on a weak machine, and what is dark has no bands.
 */
import { type Camera, HalfFloatType, LinearFilter, Mesh, NoBlending, NormalBlending, OrthographicCamera, type PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, UnsignedByteType, Vector2, type WebGLRenderer, WebGLRenderTarget } from "three";

/** What somebody may choose, each by itself. */
export interface Look {
  /** How many pixels are drawn for one of the window's, each way; "auto" is one, and fewer where the machine falls behind. */
  resolution: number | "auto";
  /** At how many places of a pixel an edge is looked at. */
  edges: 0 | 4 | 8;
  /** How many pictures are put together once nothing moves. */
  rest: number;
  /** How much of a glow there is round what gives light, from 0 to 1. */
  glow: number;
  /** Whether glass shows the windows and walls round it. */
  mirror: boolean;
  /** Whether there are specks and bubbles in the water. */
  water: boolean;
}
/** The levels there are. Each asks more of a machine than the one before. */
export const LEVELS = {
  low: { resolution: 0.6, edges: 0, rest: 8, glow: 0, mirror: false, water: false },
  medium: { resolution: 1, edges: 4, rest: 16, glow: 0, mirror: false, water: true },
  high: { resolution: 1, edges: 8, rest: 32, glow: 0.5, mirror: true, water: true },
  ultra: { resolution: 2, edges: 8, rest: 64, glow: 0.5, mirror: true, water: true }
} as const satisfies Record<string, Look>;
/** The name of a level, or "auto": whatever suits the machine; or what somebody put together. */
export type Wish = keyof typeof LEVELS | "auto" | Look;
/** What a wish comes to on a machine with a graphics card, or on one whose processor draws. */
export const lookOf = (wish: Wish, byProcessor: boolean): Look => typeof wish === "object" ? wish : wish !== "auto" ? LEVELS[wish] : byProcessor ? { ...LEVELS.low, resolution: "auto", water: true } : { ...LEVELS.high, resolution: "auto" };
/** What somebody kept, as far as it still makes sense. */
export function wishOf(kept: unknown): Wish {
  if (typeof kept === "string") return kept === "auto" || Object.hasOwn(LEVELS, kept) ? kept as Wish : "auto"; if (typeof kept !== "object" || kept === null) return "auto";
  const { resolution, edges, rest, glow, mirror, water } = kept as Partial<Look>, base = LEVELS.high, number = (v: unknown, or: number, low: number, high: number): number => typeof v === "number" && Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : or;
  return { resolution: resolution === "auto" ? "auto" : number(resolution, base.resolution, 0.3, 2), edges: edges === 0 || edges === 4 || edges === 8 ? edges : base.edges, rest: Math.round(number(rest, base.rest, 1, 64)), glow: number(glow, base.glow, 0, 1), mirror: mirror ?? base.mirror, water: water ?? base.water };
}

/** The shares of the window's own pixels, each way, at which a picture is drawn where the machine falls behind: a step is about a third less work. The last three are for a machine without a graphics card. */
export const SHARES = [1, 0.84, 0.7, 0.59, 0.5, 0.4, 0.3] as const;
/** Past how many milliseconds a picture is late to an eye, whatever the window can show in a second. */
const LATE = 24;
/**
 * Chooses the share from how the pictures come. It is the pace that counts, and not what a picture costs the card: a card that has little to do runs
 * slowly to save power, and then a picture that it would draw in two milliseconds takes it twelve. Until January 1, 2027 the
 * cost alone was asked, and strong machines drew coarse pictures at their leisure.
 */
export class Chooser {
  private step = 0; private readonly late: boolean[] = []; private easy = 0;
  /** `last` is the step below which it never goes; `patience` how many pictures it looks at before it gives up fineness. */
  constructor(private readonly last: number, private readonly patience: number) {}
  /** The share at which the next picture is drawn. */
  get share(): number { return SHARES[this.step]; }
  /**
   * A picture came `ms` after the one before. `own` is how much of that the page itself was busy, which no coarser picture would
   * shorten, and `card` what the card says it took to draw, where it says so.
   */
  came(ms: number, own: number, card: number | null): void {
    const drew = card ?? ms - own, as = (to: number): number => drew * (SHARES[to] / SHARES[this.step]) ** 2, late = ms > LATE && own < 0.55 * ms && drew > 0.5 * ms; this.late.push(late); if (this.late.length > this.patience) this.late.shift(); this.easy = ms > LATE ? 0 : this.easy + 1;
    if (late && this.step < this.last && this.late.length === this.patience && this.late.filter(Boolean).length > 0.7 * this.patience) { let to = this.step + 1; while (to < this.last && as(to) > 0.7 * LATE) to++; this.step = to; this.late.length = this.easy = 0; }
    else if (this.step && this.easy >= 40 && as(this.step - 1) < 0.6 * LATE) { this.step--; this.late.length = this.easy = 0; }
  }
}

/** A small picture made large: the curve through four pixels each way (Catmull and Rom), a little steeper, and never lighter or darker than the four around, so that an edge gets no halo. A large one is made small by four looks at it. Then the glow, and half a step of grain, so that what goes slowly from dark to light does so without bands. */
const LAY = `uniform sampler2D uPicture, uGlowing; uniform vec2 uSize, uDrawn, uOut; uniform float uGlow; varying vec2 vAt;
vec3 at(vec2 p) { return texture2D(uPicture, clamp(p, vec2(.5), uDrawn - .5) / uSize).rgb; }
void main() {
  vec2 p = vAt * uDrawn; vec3 sum; if (uDrawn.x > uOut.x * 1.01) { vec2 r = .25 * uDrawn / uOut; sum = .25 * (at(p + r) + at(p - r) + at(p + vec2(r.x, -r.y)) + at(p + vec2(-r.x, r.y))); }
  else if (uDrawn.x > uOut.x * .99) sum = at(p);
  else { vec2 c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, m = c + w2 / w;
    sum = at(m) * w.x * w.y + at(vec2(m.x, c.y - 1.)) * w.x * w0.y + at(vec2(m.x, c.y + 2.)) * w.x * w3.y + at(vec2(c.x - 1., m.y)) * w0.x * w.y + at(vec2(c.x + 2., m.y)) * w3.x * w.y; sum /= w.x * w.y + w.x * (w0.y + w3.y) + w.y * (w0.x + w3.x);
    vec3 a = at(c), b = at(c + vec2(1., 0.)), d = at(c + vec2(0., 1.)), e = at(c + 1.); sum = clamp(sum + .6 * (sum - .25 * (a + b + d + e)), min(min(a, b), min(d, e)), max(max(a, b), max(d, e))); }
  // A glow falls on what is darker than it, and what gives the light keeps its own colour.
  if (uGlow > 0.) { vec3 glow = texture2D(uGlowing, vAt).rgb; glow *= min(2.2, .85 / max(.01, max(glow.r, max(glow.g, glow.b)))); sum += uGlow * max(vec3(0.), glow - sum); }
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; gl_FragColor = vec4(sum + grain / 255., 1.);
}`;
/** What is bright, half as large; then smaller and smaller; and back up, each mixed into the next, so that a glow is strong close by and reaches far, and nowhere stronger than what gives it. */
const BRIGHT = `uniform sampler2D uPicture; uniform vec2 uSize, uDrawn; varying vec2 vAt; vec3 at(vec2 p) { vec3 c = min(texture2D(uPicture, clamp(p, vec2(.5), uDrawn - .5) / uSize).rgb, vec3(1.)); float most = max(c.r, max(c.g, c.b)); return c * smoothstep(.62, .95, most); }
void main() { vec2 p = vAt * uDrawn, r = uDrawn / uSize * vec2(1.); gl_FragColor = vec4(.25 * (at(p + r) + at(p - r) + at(p + vec2(r.x, -r.y)) + at(p + vec2(-r.x, r.y))), 1.); }`;
const SMALLER = "uniform sampler2D uPicture; uniform vec2 uStep; varying vec2 vAt; void main() { vec3 c = .5 * texture2D(uPicture, vAt).rgb; for (int i = 0; i < 4; i++) c += .125 * texture2D(uPicture, vAt + uStep * vec2(i < 2 ? 1. : -1., i == 0 || i == 3 ? 1. : -1.)).rgb; gl_FragColor = vec4(c, 1.); }";
const LARGER = "uniform sampler2D uPicture; uniform vec2 uStep; uniform float uMuch; varying vec2 vAt; void main() { vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(uPicture, vAt + uStep * vec2(x, y)).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16.; gl_FragColor = vec4(c, uMuch); }";
const KEEP = "uniform sampler2D uPicture; uniform float uPart; varying vec2 vAt; void main() { gl_FragColor = vec4(texture2D(uPicture, vAt).rgb, uPart); }";
const FLAT = "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }";
/** How many times smaller the smallest of a glow is, by halves. */
const HALVES = 5;
/** Places in a pixel, one after another, so that any number of them are spread evenly (Halton). */
function aside(i: number): readonly [number, number] { const at = (base: number): number => { let f = 1, r = 0, n = i; while (n > 0) { f /= base; r += f * (n % base); n = Math.floor(n / base); } return r - 0.5; }; return [at(2), at(3)]; }
/** As many pixels as are drawn at most, whatever somebody asks for. */
const MOST = 24e6;

/** Draws a scene into a canvas as somebody likes it. */
export class Graphics {
  private own: Look; private asked: Wish = "auto"; /** At which share of the window's pixels the picture was drawn that one sees. */ drawn = 1;
  /** How many pictures the one that one sees is put together of, and how many were drawn since something else was to be seen: each of those lies a part of a pixel elsewhere. */ together = 0; private since = 0;
  /** How much of a glow suits where one is: none on a board by day, whose ground would glow. */ glowing = 0;
  private chooser: Chooser; private readonly window = new Vector2(); private readonly sheet = new Scene(); private readonly eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private readonly quad: Mesh<PlaneGeometry, ShaderMaterial>; private readonly passes: Record<"lay" | "bright" | "smaller" | "larger" | "keep", ShaderMaterial>;
  private picture: WebGLRenderTarget | null = null; private kept: WebGLRenderTarget | null = null; private halves: WebGLRenderTarget[] = [];
  private readonly gl: WebGL2RenderingContext; private readonly clock: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private query: WebGLQuery | null = null;
  /** How long the card took for a picture of late, in milliseconds, where it says so. */ cost: number | null = null;
  constructor(private readonly renderer: WebGLRenderer, /** Whether the processor draws, for want of a graphics card. */ readonly byProcessor: boolean) {
    // To ask the card after each program whether it is sound holds the page up for a second while it opens, and a visitor can do nothing about it.
    renderer.debug.checkShaderErrors = false; this.gl = renderer.getContext() as WebGL2RenderingContext; this.clock = byProcessor ? null : this.gl.getExtension("EXT_disjoint_timer_query_webgl2") as typeof this.clock; this.chooser = this.choose(); this.own = lookOf("auto", byProcessor);
    const pass = (fragmentShader: string, uniforms: ShaderMaterial["uniforms"], blending: ShaderMaterial["blending"] = NoBlending): ShaderMaterial => new ShaderMaterial({ depthTest: false, depthWrite: false, transparent: blending !== NoBlending, blending, vertexShader: FLAT, fragmentShader, uniforms: { uPicture: { value: null }, ...uniforms } });
    this.passes = { lay: pass(LAY, { uGlowing: { value: null }, uSize: { value: new Vector2() }, uDrawn: { value: new Vector2() }, uOut: { value: new Vector2() }, uGlow: { value: 0 } }), bright: pass(BRIGHT, { uSize: { value: new Vector2() }, uDrawn: { value: new Vector2() } }), smaller: pass(SMALLER, { uStep: { value: new Vector2() } }), larger: pass(LARGER, { uStep: { value: new Vector2() }, uMuch: { value: 0.6 } }, NormalBlending), keep: pass(KEEP, { uPart: { value: 1 } }, NormalBlending) };
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.passes.lay); this.quad.frustumCulled = false; this.sheet.add(this.quad);
  }
  private choose(): Chooser { return this.byProcessor ? new Chooser(SHARES.length - 1, 3) : new Chooser(3, 12); }
  /** What is asked for. */
  get wish(): Wish { return this.asked; }
  /**
   *
   */
  set wish(wish: Wish) { this.asked = wish; this.own = lookOf(wish, this.byProcessor); this.chooser = this.choose(); this.together = this.since = 0; this.let(); }
  /** What that comes to. */
  get look(): Readonly<Look> { return this.own; }
  /** The share at which a picture is drawn while it moves. */
  get moving(): number { const { resolution } = this.own; return resolution === "auto" ? this.chooser.share : Math.min(resolution, Math.max(1, this.room)); }
  /** The share at which it is drawn once it rests. */
  get resting(): number { const { resolution } = this.own; return resolution === "auto" ? 1 : Math.max(1, this.moving); }
  /** How many pixels more than the window's there is room for, each way. */
  private get room(): number { const { x, y } = this.renderer.getDrawingBufferSize(this.window); return Math.sqrt(MOST / Math.max(1, x * y)); }
  /** The picture before came so late, and the page was busy with other things for so much of it. */
  came(ms: number, own: number): void { if (this.own.resolution === "auto") this.chooser.came(ms, own, this.clock ? this.cost : null); }
  /** Has the card make ready for what comes with the scene itself, before the first picture. */
  async ready(scene: Scene, camera: Camera): Promise<void> { const { renderer, quad } = this, /* A program is made for what it draws on, and all but the last of the passes draw on plain sheets. */ plain = this.kept ??= this.plain(this.target(1).width, this.target(1).height); renderer.setRenderTarget(this.target(1)); const own = renderer.compileAsync(scene, camera); const rest = Object.values(this.passes).map(material => { quad.material = material; renderer.setRenderTarget(material === this.passes.lay ? null : plain); return renderer.compileAsync(this.sheet, this.eye); }); renderer.setRenderTarget(null); await Promise.all([own, ...rest]); }
  private let(): void { this.picture?.dispose(); this.kept?.dispose(); for (const each of this.halves) each.dispose(); this.picture = this.kept = null; this.halves = []; }
  /** Lets all it holds go. */
  dispose(): void { this.let(); for (const material of Object.values(this.passes)) material.dispose(); this.quad.geometry.dispose(); }
  /** What a picture is drawn on: as large as it may become, so that nothing has to be made anew while one moves. */
  private target(share: number): WebGLRenderTarget {
    const { x, y } = this.renderer.getDrawingBufferSize(this.window), most = Math.max(1, share, this.moving), width = Math.ceil(x * most), height = Math.ceil(y * most), had = this.picture; if (had && had.width === width && had.height === height) return had; had?.dispose();
    const made = this.picture = new WebGLRenderTarget(width, height, { samples: this.own.edges, type: this.byProcessor ? UnsignedByteType : HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true, resolveDepthBuffer: false, generateMipmaps: false });
    // It holds colours as the window has them, and not as light: glass and glow were matched by eye with colours mixed so. Three.js lets that be said only of what is drawn for a headset.
    made.texture.colorSpace = SRGBColorSpace; (made as WebGLRenderTarget & { isXRRenderTarget?: boolean }).isXRRenderTarget = true; this.kept?.dispose(); this.kept = null; for (const each of this.halves) each.dispose(); this.halves = []; return made;
  }
  private plain(width: number, height: number): WebGLRenderTarget { return new WebGLRenderTarget(width, height, { type: this.byProcessor ? UnsignedByteType : HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false }); }
  private run(material: ShaderMaterial, from: WebGLRenderTarget, to: WebGLRenderTarget | null): void { material.uniforms.uPicture.value = from.texture; this.quad.material = material; this.renderer.setRenderTarget(to); this.renderer.render(this.sheet, this.eye); }
  /**
   * Draws a picture. `memory` says of how many at most it is put together with those before: one where something else is to be seen
   * than before, a few where what moves may leave a trace, and as many as there are where nothing has moved.
   */
  draw(scene: Scene, camera: PerspectiveCamera, share: number, memory = 1): void {
    const { renderer, gl, clock, passes, own } = this, asks = clock && memory === 1 && this.answered() ? gl.createQuery() : null; if (asks) gl.beginQuery(clock!.TIME_ELAPSED_EXT, asks); if (share !== this.drawn) memory = 1; this.drawn = share; const auto = renderer.autoClear;
    const picture = this.target(share), { x: outX, y: outY } = renderer.getDrawingBufferSize(this.window), width = Math.round(outX * share), height = Math.round(outY * share); this.together = memory > 1 ? Math.min(this.together + 1, memory) : 1; const many = this.since = memory > 1 ? this.since + 1 : 1;
    if (many > 1) { const [x, y] = aside(many - 1); camera.setViewOffset(width, height, x, y, width, height); } picture.viewport.set(0, 0, width, height); picture.scissor.set(0, 0, width, height); picture.scissorTest = width !== picture.width; renderer.autoClear = true; renderer.setRenderTarget(picture); renderer.render(scene, camera); if (many > 1) camera.clearViewOffset(); let shown = picture;
    if (own.rest > 1) { this.kept ??= this.plain(picture.width, picture.height); const { kept } = this; passes.keep.uniforms.uPart.value = 1 / this.together; renderer.autoClear = false; this.run(passes.keep, picture, kept); if (many > 1) shown = kept; }
    const glow = own.glow * this.glowing; if (glow > 0.01) this.shine(shown, width, height);
    const { lay } = passes, { uniforms } = lay; (uniforms.uSize.value as Vector2).set(picture.width, picture.height); (uniforms.uDrawn.value as Vector2).set(width, height); (uniforms.uOut.value as Vector2).set(outX, outY); uniforms.uGlow.value = glow > 0.01 ? glow : 0; uniforms.uGlowing.value = this.halves[0]?.texture ?? null; renderer.autoClear = false; this.run(lay, shown, null); renderer.autoClear = auto;
    if (asks) { gl.endQuery(clock!.TIME_ELAPSED_EXT); this.query = asks; }
  }
  /** Spreads what is bright. */
  private shine(from: WebGLRenderTarget, width: number, height: number): void {
    const { renderer, passes, window: { x, y } } = this; if (!this.halves.length) for (let i = 1; i <= HALVES; i++) this.halves.push(this.plain(Math.max(1, Math.ceil(x / 2 ** i)), Math.max(1, Math.ceil(y / 2 ** i)))); const { halves } = this; renderer.autoClear = false;
    (passes.bright.uniforms.uSize.value as Vector2).set(from.width, from.height); (passes.bright.uniforms.uDrawn.value as Vector2).set(width, height); this.run(passes.bright, from, halves[0]); for (let i = 1; i < HALVES; i++) { (passes.smaller.uniforms.uStep.value as Vector2).set(1 / halves[i - 1].width, 1 / halves[i - 1].height); this.run(passes.smaller, halves[i - 1], halves[i]); }
    for (let i = HALVES - 1; i > 0; i--) { (passes.larger.uniforms.uStep.value as Vector2).set(1 / halves[i].width, 1 / halves[i].height); this.run(passes.larger, halves[i], halves[i - 1]); }
  }
  /** Takes in what the last measured picture cost, once the card has said it. False while it has not. */
  private answered(): boolean {
    const { gl, clock, query } = this; if (!query) return true; if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return false;
    if (!gl.getParameter(clock!.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) as number / 1e6; this.cost = this.cost === null ? ms : this.cost + 0.3 * (ms - this.cost); } gl.deleteQuery(query); this.query = null; return true;
  }
}

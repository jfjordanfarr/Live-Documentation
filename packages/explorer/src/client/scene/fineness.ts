/**
 * How finely the scene is drawn, so that it keeps its pace on a weak machine and is whole on a strong one. What a picture costs
 * is asked of the graphics card itself where the browser lets one ask: a page that is busy with something else is late too, and
 * nobody sees the better for a coarse picture then. A picture drawn small is laid over the window by a filter that keeps its
 * edges, not by the browser, which blurs them.
 */
import { type Camera, FramebufferTexture, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, type WebGLRenderer } from "three";

/** What somebody asked for: as fine as this machine can keep up with, always whole, or always coarse while it moves. */
export type Wish = "auto" | "sharp" | "fast";
/** The shares of the window's own pixels, each way, at which a picture is drawn: a step is about a third less work. The last two are for a machine without a graphics card. */
export const SHARES = [1, 0.84, 0.7, 0.59, 0.5, 0.4, 0.3] as const;
/** How long a picture may take the card, in milliseconds, so that sixty fit into a second and the page has room beside it. */
const BUDGET = 11;

/** Chooses the share from what the pictures before cost. One late picture says nothing, three on end do; and it takes twenty easy ones to go back up, so that it does not go to and fro. */
export class Chooser {
  private step = 0; private over = 0; private under = 0;
  /** `last` is the step below which it never goes. */
  constructor(private readonly last: number) {}
  /** The share at which the next picture is drawn. */
  get share(): number { return SHARES[this.step]; }
  /** A picture at the present share cost so much. */
  took(ms: number): void {
    const as = (to: number): number => ms * (SHARES[to] / SHARES[this.step]) ** 2;
    this.over = ms > BUDGET ? this.over + 1 : 0; this.under = this.step > 0 && as(this.step - 1) < 0.85 * BUDGET ? this.under + 1 : 0;
    if (this.over >= 3 && this.step < this.last) { let to = this.step + 1; while (to < this.last && as(to) > BUDGET) to++; this.step = to; this.over = this.under = 0; } else if (this.under >= 20) { this.step--; this.over = this.under = 0; }
  }
  /** Where nobody can ask the card, how late a picture came has to do. `own` is how much of that the page itself was busy, which no coarser picture would shorten. */
  felt(ms: number, own: number): void { if (ms > 24 && own > 0.55 * ms) return; this.took(ms > 38 ? BUDGET * Math.min(4, ms / 20) : ms < 20 ? 0 : 0.9 * BUDGET); }
}

/** A small picture made large: the curve through four pixels each way (Catmull and Rom), a little steeper, and never lighter or darker than the four around, so that an edge gets no halo. */
const ENLARGE = `uniform sampler2D uPicture; uniform vec2 uSize, uDrawn; varying vec2 vAt;
vec3 at(vec2 p) { return texture2D(uPicture, clamp(p, vec2(.5), uDrawn - .5) / uSize).rgb; }
void main() {
  vec2 p = vAt * uDrawn, c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, m = c + w2 / w;
  vec3 sum = at(m) * w.x * w.y + at(vec2(m.x, c.y - 1.)) * w.x * w0.y + at(vec2(m.x, c.y + 2.)) * w.x * w3.y + at(vec2(c.x - 1., m.y)) * w0.x * w.y + at(vec2(c.x + 2., m.y)) * w3.x * w.y;
  sum /= w.x * w.y + w.x * (w0.y + w3.y) + w.y * (w0.x + w3.x);
  vec3 a = at(c), b = at(c + vec2(1., 0.)), d = at(c + vec2(0., 1.)), e = at(c + 1.); gl_FragColor = vec4(clamp(sum + .6 * (sum - .25 * (a + b + d + e)), min(min(a, b), min(d, e)), max(max(a, b), max(d, e))), 1.);
}`;

/** Draws a scene into a canvas at the share that suits, and measures what that cost. */
export class Fineness {
  /** What is asked for; whoever sets it has the next picture drawn so. */
  wish: Wish = "auto"; /** At which share the picture was drawn that one sees. */ drawn = 1;
  private readonly chooser: Chooser; private readonly small = new FramebufferTexture(1, 1); private readonly size = new Vector2(); private readonly sheet = new Scene(); private readonly eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private readonly enlarge: ShaderMaterial;
  private readonly gl: WebGL2RenderingContext; private readonly clock: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private query: WebGLQuery | null = null;
  constructor(private readonly renderer: WebGLRenderer, /** Whether the processor draws, for want of a graphics card. */ byProcessor: boolean) {
    this.gl = renderer.getContext() as WebGL2RenderingContext; this.clock = byProcessor ? null : this.gl.getExtension("EXT_disjoint_timer_query_webgl2") as typeof this.clock; this.chooser = new Chooser(byProcessor ? SHARES.length - 1 : 4);
    this.small.minFilter = this.small.magFilter = LinearFilter; this.enlarge = new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uPicture: { value: this.small }, uSize: { value: this.size }, uDrawn: { value: new Vector2() } }, vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: ENLARGE });
    const all = new Mesh(new PlaneGeometry(2, 2), this.enlarge); all.frustumCulled = false; this.sheet.add(all);
  }
  /** The share at which a picture is drawn while it moves. */
  get moving(): number { return this.wish === "sharp" ? 1 : this.wish === "fast" ? 0.5 : this.chooser.share; }
  /** Whether the card says itself what a picture costs. */
  get measured(): boolean { return this.clock !== null; }
  /** What has to be ready before the first picture that is drawn small. */
  get beside(): [Scene, Camera] { return [this.sheet, this.eye]; }
  /** The picture before came so late; heard only where the card cannot be asked. */
  felt(ms: number, own: number): void { if (!this.clock) this.chooser.felt(ms, own); }
  /** Draws a picture. */
  draw(scene: Scene, camera: Camera, share: number): void {
    const { renderer, gl, clock, size, small } = this, asks = clock && share === this.moving && this.answered() ? gl.createQuery() : null; if (asks) gl.beginQuery(clock!.TIME_ELAPSED_EXT, asks);
    renderer.getSize(size); const { x: width, y: height } = size, ratio = renderer.getPixelRatio(); this.drawn = share;
    if (share === 1) renderer.render(scene, camera); else {
      renderer.getDrawingBufferSize(size); if (small.image.width !== size.x || small.image.height !== size.y) { small.dispose(); Object.assign(small.image, { width: size.x, height: size.y }); small.needsUpdate = true; }
      renderer.setViewport(0, 0, width * share, height * share); (this.enlarge.uniforms.uDrawn.value as Vector2).set(Math.round(width * share * ratio), Math.round(height * share * ratio)); renderer.render(scene, camera); renderer.copyFramebufferToTexture(small); renderer.setViewport(0, 0, width, height); renderer.render(this.sheet, this.eye);
    }
    if (asks) { gl.endQuery(clock!.TIME_ELAPSED_EXT); this.query = asks; }
  }
  /** Takes in what the last measured picture cost, once the card has said it. False while it has not. */
  private answered(): boolean {
    const { gl, clock, query } = this; if (!query) return true; if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return false;
    if (!gl.getParameter(clock!.GPU_DISJOINT_EXT)) this.chooser.took(gl.getQueryParameter(query, gl.QUERY_RESULT) as number / 1e6); gl.deleteQuery(query); this.query = null; return true;
  }
}

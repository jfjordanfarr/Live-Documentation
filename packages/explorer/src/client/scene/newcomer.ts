/**
 * A building that somebody puts on the board: a free place is pressed, clear glass stands there, a folder is chosen for it,
 * and while that is read the ground tells how far it has got. The building takes up a further spot of the ground each time
 * it holds enough files for it, the spots fill one after another as the files are read, and every file that has been read
 * lies in the glass. Nothing is said of a file yet but that it is there: its kind and its place come with the scan.
 */
import { BoxGeometry, BufferAttribute, Color, DoubleSide, EdgesGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector2 } from "three";

import { activePalette, sceneOf } from "../palette";
import { SPOT, spotsFor } from "./place";

/** How far a scan has got. */
export interface Progress { /** In a few words, as the page says it. */ words: string; files: number; /** How many of them have been read. */ done: number; part: number }
/** The board's colours for what is not built yet. */
export interface Glass { edge: string; spot: string; ball: string }
const MOST = 6000, ease = (now: number, goal: number, dt: number, ms: number): number => Math.abs(goal - now) < 0.002 ? goal : now + (goal - now) * (1 - Math.exp(-dt / ms));
/** The ground a building of so many spots takes, as a sheet on which the first of them are filled, from the middle outward. */
function sheet(colour: string): Mesh<PlaneGeometry, ShaderMaterial> {
  return new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uSpots: { value: 2 }, uFull: { value: 0 }, uShown: { value: 0 }, uColour: { value: new Color(colour) }, uSize: { value: new Vector2(1, 1) } },
    vertexShader: "varying vec2 vAt; void main(){ vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    // Each spot has its turn by how far it lies from the middle; two as far as each other, by which way.
    fragmentShader: "uniform float uSpots, uFull, uShown; uniform vec3 uColour; varying vec2 vAt; void main(){ vec2 cell = floor(vAt * uSpots), in1 = abs(fract(vAt * uSpots) - .5), off = cell + .5 - uSpots * .5; float rank = (dot(off, off) + (atan(off.y, off.x) / 6.2832 + .5) * .9) / (uSpots * uSpots * .5 + .4), edge = max(in1.x, in1.y), w = fwidth(vAt.x * uSpots) * 1.2, inside = 1. - smoothstep(.455 - w, .455, edge), rim = inside * smoothstep(.41 - w, .41, edge), full = smoothstep(rank - .02, rank + .02, uFull); gl_FragColor = vec4(uColour, uShown * (rim * .85 + inside * mix(.10, .52, full)));\n#include <colorspace_fragment>\n}" }));
}
/** The free place under the pointer, as large as the smallest building. */
export class Plot {
  readonly mesh = sheet(sceneOf(activePalette()).boards.day.plot.spot); private shown = 0; private goal = 0; at: { x: number; z: number } | null = null;
  /** Shows a place, or none. Says whether that is another one than before. */
  show(at: { x: number; z: number } | null, high: number): boolean { const other = at?.x !== this.at?.x || at?.z !== this.at?.z; this.at = at; this.goal = at ? 1 : 0; if (at) { this.mesh.position.set(at.x, high, at.z); this.mesh.scale.set(2 * SPOT, 1, 2 * SPOT); } return other; }
  /** One picture of it: shown or not, and in which colour; true while it still changes. */
  frame(dt: number, colour: string): boolean { this.shown = ease(this.shown, this.goal, dt, 70); const { uShown, uColour } = this.mesh.material.uniforms; uShown.value = this.shown; (uColour.value as Color).set(colour); this.mesh.visible = this.shown > 0.01; return this.shown !== this.goal; }
}
/** The place nearest to a point of the ground on which a smallest building stands on whole spots. */
export const snapped = (x: number, z: number): { x: number; z: number } => ({ x: Math.round(x / SPOT) * SPOT, z: Math.round(z / SPOT) * SPOT });

/** A building on its way. */
export class Newcomer {
  readonly group = new Group(); private readonly ground: Mesh<PlaneGeometry, ShaderMaterial>; private readonly faces: Mesh<BoxGeometry, MeshBasicMaterial>; private readonly edges: LineSegments; private readonly balls: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private side = 0.2; private full = 0; private count = 0; private told: Progress = { words: "", files: 0, done: 0, part: 0 }; private spots = 2; private readonly where = new Float32Array(MOST * 4);
  constructor(private at: { x: number; z: number }, private readonly low: number, private readonly floats: number, glass: Glass) {
    this.ground = sheet(glass.spot); this.ground.position.y = low; const box = new BoxGeometry(1, 1, 1); this.faces = new Mesh(box, new MeshBasicMaterial({ color: glass.edge, transparent: true, opacity: 0.07, depthWrite: false, side: DoubleSide })); this.edges = new LineSegments(new EdgesGeometry(box), new LineBasicMaterial({ color: glass.edge, transparent: true, opacity: 0.95 }));
    const discs = new InstancedBufferGeometry(); discs.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); discs.setIndex([0, 1, 2, 0, 2, 3]); discs.setAttribute("ball", new InstancedBufferAttribute(this.where, 4)); discs.instanceCount = 0;
    this.balls = new Mesh(discs, new ShaderMaterial({ transparent: true, uniforms: { uSide: { value: 84 }, uNow: { value: 0 }, uColour: { value: new Color(glass.ball) } },
      vertexShader: "uniform float uSide, uNow; attribute vec4 ball; varying vec2 vAt; void main(){ vAt = position.xy; float fall = clamp((uNow - ball.w) / 620., 0., 1.); vec3 p = ball.xyz; p.y = mix(.5, p.y, fall * fall * (3. - 2. * fall)); vec4 at = modelViewMatrix * vec4(p * uSide, 1.); at.xy += position.xy * (1.1 + uSide * .0042) * min(1., fall * 6.); gl_Position = projectionMatrix * at; }",
      fragmentShader: "uniform vec3 uColour; varying vec2 vAt; void main(){ float rr = dot(vAt, vAt); if (rr > 1.) discard; vec3 n = vec3(vAt, sqrt(1. - rr)); gl_FragColor = vec4(uColour * (.45 + .62 * max(0., dot(n, normalize(vec3(-.35, .7, .6))))), smoothstep(1., .82, rr));\n#include <colorspace_fragment>\n}" })); this.balls.frustumCulled = false;
    this.group.position.set(at.x, 0, at.z); this.group.add(this.ground, this.faces, this.edges, this.balls); this.ground.renderOrder = -14; this.faces.renderOrder = 60; this.edges.renderOrder = 61; this.balls.renderOrder = 58;
  }
  /** How wide it is, and how far up its middle: what a camera needs to have it before it. */
  get size(): { wide: number; middle: number } { const wide = this.spots * SPOT; return { wide, middle: this.low + this.floats + wide / 2 }; }
  /** Stands somewhere else from now on: what is in the folder needs more room than there was. */
  move(at: { x: number; z: number }): void { this.at = { ...at }; }
  /** Takes in how far the scan has got. */
  tell(progress: Progress, now: number): void {
    this.told = progress; this.spots = spotsFor(progress.files); const shown = Math.min(MOST, progress.done), rows = Math.max(progress.files, 1);
    // They fill the glass from below, as water does, in the order in which they are read.
    for (; this.count < shown; this.count++) { const k = this.count * 4, level = -0.46 + 0.80 * (this.count / Math.min(MOST, rows)); let h = Math.imul(this.count + 1, 0x9e3779b1); const next = (): number => { h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; }; this.where[k] = (next() - 0.5) * 0.92; this.where[k + 1] = level + (next() - 0.5) * 0.05; this.where[k + 2] = (next() - 0.5) * 0.92; this.where[k + 3] = now + next() * 90; }
    this.balls.geometry.instanceCount = this.count; (this.balls.geometry.getAttribute("ball") as InstancedBufferAttribute).needsUpdate = true;
  }
  /** Moves on. Says whether anything still moves. */
  frame(dt: number, now: number): boolean {
    const { position } = this.group; position.x = Math.abs(this.at.x - position.x) < 0.2 ? this.at.x : ease(position.x, this.at.x, dt, 260); position.z = Math.abs(this.at.z - position.z) < 0.2 ? this.at.z : ease(position.z, this.at.z, dt, 260);
    const goal = this.spots * SPOT; this.side = ease(this.side, goal, dt, 210); this.full = ease(this.full, this.told.part, dt, 160); const { side } = this, middle = this.low + this.floats + side / 2; for (const part of [this.faces, this.edges]) { part.scale.setScalar(Math.max(0.01, side)); part.position.y = middle; }
    this.ground.scale.set(goal, 1, goal); this.ground.material.uniforms.uSpots.value = this.spots; this.ground.material.uniforms.uFull.value = this.full; this.ground.material.uniforms.uShown.value = 1; this.balls.position.y = middle; this.balls.material.uniforms.uSide.value = side; this.balls.material.uniforms.uNow.value = now;
    return position.x !== this.at.x || position.z !== this.at.z || side !== goal || this.full !== this.told.part || this.count > 0 && now - this.where[this.count * 4 - 1] < 800 || this.told.part > 0 && this.told.part < 1;
  }
}

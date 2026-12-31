/**
 * @file water.ts
 * @description What makes a room look filled with water: specks that hang in it, seen while one moves among them; bubbles; and
 * light that loses its red on the way, which the walls take care of (shaders.ts). A bubble is no ornament: it leaves a
 * package and rises to a file that uses it, and more of them leave what is used more.
 */
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from "three";

const quad = (count: number): InstancedBufferGeometry => { const geometry = new InstancedBufferGeometry(); geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.instanceCount = count; return geometry; };
/** How many specks drift in a room. */
export const SPECKS = 700;
/** How many bubbles rise in a pool. */
export const BUBBLES = 26;
/** Specks at rest in a room. So that nobody takes one for a file they are far fainter, have no colour of their own, and are hardly there while nothing moves. */
export function specks(middle: Vector3, size: Vector3, pixel: { value: number }): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const geometry = quad(SPECKS), at = new Float32Array(SPECKS * 4); let seed = 11; const random = (): number => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 2 ** 32; };
  for (let i = 0; i < SPECKS; i++) at.set([middle.x + (random() - 0.5) * size.x * 0.97, middle.y + (random() - 0.5) * size.y * 0.97, middle.z + (random() - 0.5) * size.z * 0.97, 0.5 + random()], 4 * i); geometry.setAttribute("speck", new InstancedBufferAttribute(at, 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uShown: { value: 0 }, uPixel: pixel },
    vertexShader: "uniform float uPixel; attribute vec4 speck; varying vec2 vAt; varying float vMuch; void main(){ vAt = position.xy; vec4 at = modelViewMatrix * vec4(speck.xyz, 1.); float deep = -at.z; vMuch = smoothstep(2., 14., deep) * (1. - smoothstep(60., 150., deep)) * speck.w; at.xy += position.xy * max(.085 * speck.w, uPixel * deep * .95); gl_Position = projectionMatrix * at; }",
    fragmentShader: "uniform float uShown; varying vec2 vAt; varying float vMuch; void main(){ float a = pow(max(0., 1. - dot(vAt, vAt)), 1.5) * vMuch * uShown; if (a < .004) discard; gl_FragColor = vec4(.80, .93, .92, a);\n#include <colorspace_fragment>\n}" }));
  mesh.frustumCulled = false; mesh.renderOrder = 55; return mesh;
}
interface Bubble { from: Vector3; to: Vector3; bend: Vector3; t: number; time: number; size: number }
/** Bubbles on their way from a package to a file that uses it. */
export class Bubbles {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>; private readonly list: Bubble[] = []; private next = 0.6; private readonly at = new InstancedBufferAttribute(new Float32Array(BUBBLES * 4), 4);
  /** `sources`: every package that is used, the top of its stem, how much it is used, and the files that use it. */
  constructor(private readonly sources: () => readonly { top: Vector3; much: number; users: readonly { at: Vector3; r: number }[] }[], pixel: { value: number }) {
    const geometry = quad(0); geometry.setAttribute("bubble", this.at);
    this.mesh = new Mesh(geometry, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uShown: { value: 0 }, uPixel: pixel },
      vertexShader: "uniform float uPixel; attribute vec4 bubble; varying vec2 vAt; void main(){ vAt = position.xy; vec4 at = modelViewMatrix * vec4(bubble.xyz, 1.); at.xy += position.xy * (bubble.w > 0. ? max(bubble.w, uPixel * -at.z * 2.2 * min(1., bubble.w * 4.)) : 0.); gl_Position = projectionMatrix * at; }",
      fragmentShader: "uniform float uShown; varying vec2 vAt; void main(){ float r = length(vAt); if (r > 1.) discard; float rim = smoothstep(.55, .92, r) * (1. - smoothstep(.92, 1., r)), light = smoothstep(.34, 0., length(vAt - vec2(-.36, .42))); gl_FragColor = vec4(mix(vec3(.55, .95, .90), vec3(1.), light), (rim * .62 + light * .75 + .05) * uShown);\n#include <colorspace_fragment>\n}" }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 56;
  }
  /** Moves them on. Says whether any is still under way; new ones leave only while `more` is asked for. */
  rise(dt: number, more: boolean, shown: number): boolean {
    this.mesh.material.uniforms.uShown.value = shown; this.next -= dt / 1000;
    if (more && this.next <= 0 && this.list.length < BUBBLES) {
      const sources = this.sources(), sum = sources.reduce((all, { much }) => all + much, 0); let pick = Math.random() * sum; const source = sources.find(({ much }) => (pick -= much) <= 0);
      if (source?.users.length) { const { at, r } = source.users[Math.floor(Math.random() * source.users.length)], far = source.top.distanceTo(at); this.list.push({ from: source.top.clone(), to: at.clone().addScaledVector(source.top.clone().sub(at).normalize(), r), bend: source.top.clone().lerp(at, 0.45).add(new Vector3((Math.random() - 0.5) * 0.3 * far, 0.12 * far, (Math.random() - 0.5) * 0.3 * far)), t: 0, time: 2.2 + far / 13, size: 0.20 + 0.16 * Math.random() }); }
      this.next = (0.35 + 0.9 * Math.random()) * Math.max(0.5, Math.min(2.2, 9 / Math.max(1, sum)));
    }
    let n = 0; for (const bubble of [...this.list]) { bubble.t += dt / 1000 / bubble.time; if (bubble.t >= 1) { this.list.splice(this.list.indexOf(bubble), 1); continue; } const { t, from, bend, to } = bubble, u = 1 - t, wobble = 0.22 * Math.sin(t * bubble.time * 5) * Math.min(1, 4 * t * u + 0.2), k = u * u, l = 2 * u * t, m = t * t; this.at.setXYZW(n++, k * from.x + l * bend.x + m * to.x + wobble, k * from.y + l * bend.y + m * to.y, k * from.z + l * bend.z + m * to.z + wobble * 0.7, bubble.size * Math.min(1, 8 * t) * (t > 0.96 ? 1 + 14 * (t - 0.96) : 1)); }
    this.mesh.geometry.instanceCount = n; this.at.needsUpdate = true; return n > 0;
  }
}

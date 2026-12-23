/**
 * The cloud round a sphere of the 3D Local Map: how many files use this one. A sphere's size says how much is in a file;
 * its cloud says how much leans on it. A large file few things use stands bare, and a small file half the code uses is a
 * small bright body in a thick haze. Where many used files stand together, their clouds add up.
 *
 * The count is the Knowledge Center's ("Most used"): files that use this one, documents left out. Nothing is scaled to the
 * scan, so the same haze means the same count everywhere.
 */

import { BufferAttribute, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform, type Scene } from "three";

import type { ExplorerLinkPayload } from "../../shared/types";
import { resolveLinkEndpoint } from "../graph-helpers";
import { activePalette } from "../palette";
import { membranePaletteTokens } from "./forceGraphMembranes";

/** From this many users on, a cloud grows no thicker. */
const FULL_COUNT = 160;
/** How far the haze of a file at the full count reaches past its sphere, in the picture's units. */
const FULL_REACH = 100;

/** How thick a file's cloud is, 0 to 1. One or two users make none: nearly every file has them, and a haze round all says nothing. */
export function cloudDensity(users: number): number {
  if (!(users > 2)) return 0;
  return Math.min(1, Math.log2(users / 2) / Math.log2(FULL_COUNT / 2));
}

/** How far the haze reaches past the sphere, in the picture's units. */
export const cloudReach = (density: number): number => FULL_REACH * density ** 1.4;

/** How many files use each file. */
export function usersOf(links: Iterable<Pick<ExplorerLinkPayload, "source" | "target">>, isDocument: (id: string) => boolean): Map<string, number> {
  const users = new Map<string, Set<string>>();
  for (const link of links) {
    const source = resolveLinkEndpoint(link.source), target = resolveLinkEndpoint(link.target);
    if (source === target || isDocument(source)) continue;
    (users.get(target) ?? users.set(target, new Set()).get(target)!).add(source);
  }
  return new Map([...users].map(([id, set]) => [id, set.size]));
}

/**
 * A square turned to the camera at the sphere's centre. Each fragment reads the density a line of sight gathers there,
 * which for a cloud that thins evenly outward falls away as a bell. Unlit, and it writes no depth: it veils what stands
 * behind it and hides nothing in front.
 */
function cloudMaterial(focus: { uFocusPass: IUniform; uFocusCutoff: IUniform }): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uCloud: { value: new Color() }, uStrength: { value: 0 }, uFocusPass: focus.uFocusPass, uFocusCutoff: focus.uFocusCutoff },
    vertexShader: `
      attribute vec4 cloudPlace;
      attribute vec3 cloudLook;
      varying vec2 vLocal;
      varying float vCore;
      varying float vAlpha;
      varying float vRawOpacity;
      void main() {
        vec4 centre = modelViewMatrix * vec4(cloudPlace.xyz, 1.0);
        float reach = cloudPlace.w + cloudLook.y;
        vLocal = position.xy;
        vCore = cloudPlace.w / reach;
        vAlpha = cloudLook.z * cloudLook.x * smoothstep(8.0, 60.0, -centre.z);
        vRawOpacity = cloudLook.z;
        gl_Position = projectionMatrix * (centre + vec4(position.xy * reach, 0.0, 0.0));
      }`,
    fragmentShader: `
      uniform vec3 uCloud;
      uniform float uStrength;
      uniform float uFocusPass;
      uniform float uFocusCutoff;
      varying vec2 vLocal;
      varying float vCore;
      varying float vAlpha;
      varying float vRawOpacity;
      void main() {
        if (uFocusPass > 0.5) {
          bool inFocus = vRawOpacity >= uFocusCutoff;
          if (uFocusPass < 1.5 && inFocus) discard;
          if (uFocusPass > 1.5 && !inFocus) discard;
        }
        float out_ = clamp((length(vLocal) - vCore) / max(1.0 - vCore, 0.001), 0.0, 1.0);
        float bell = exp(-4.2 * out_ * out_) * (1.0 - smoothstep(0.7, 1.0, out_));
        float alpha = bell * uStrength * vAlpha;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uCloud, alpha);
        #include <colorspace_fragment>
      }`
  });
}

/** How many files use a file, and the radius its sphere has at full size, which tells how far a drawn sphere is shrunk. */
export interface Leaning { users: number; radius: number }

/** A drawn sphere: free, or inside a closed folder's skin. */
interface Body { id: string; x: number; y: number; z: number; radius: number; alpha: number }

/** All the clouds of a scene, in one draw call. They are of one colour, so the order they are drawn in does not show. */
export function createClouds(scene: Scene, focus: { uFocusPass: IUniform; uFocusCutoff: IUniform }) {
  const material = cloudMaterial(focus), mesh = new Mesh(new InstancedBufferGeometry(), material);
  mesh.name = "Spatial clouds"; mesh.frustumCulled = false; mesh.renderOrder = 9.5; mesh.visible = false; mesh.raycast = () => {};
  scene.add(mesh);
  let room = 0, place = new InstancedBufferAttribute(new Float32Array(0), 4), look = new InstancedBufferAttribute(new Float32Array(0), 3);
  /** Room for so many clouds, in a new geometry: Three holds one to the number of instances it first had. */
  const reserve = (count: number): void => {
    if (count <= room) return;
    room = Math.max(count, 2 * room, 64);
    mesh.geometry.dispose();
    const geometry = mesh.geometry = new InstancedBufferGeometry();
    geometry.index = new BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1);
    geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
    place = new InstancedBufferAttribute(new Float32Array(4 * room), 4).setUsage(DynamicDrawUsage);
    look = new InstancedBufferAttribute(new Float32Array(3 * room), 3).setUsage(DynamicDrawUsage);
    geometry.setAttribute("cloudPlace", place); geometry.setAttribute("cloudLook", look);
  };
  const recolour = (): void => {
    const { lightGround, rimColor } = membranePaletteTokens(activePalette());
    (material.uniforms.uCloud.value as Color).set(rimColor);
    material.uniforms.uStrength.value = lightGround ? 0.45 : 0.72;
  };
  recolour();
  return {
    recolour,
    /** Draw the clouds of the bodies drawn this frame. */
    draw(leaning: ((id: string) => Leaning | undefined) | undefined, bodies: () => Iterable<Body>): void {
      const drawn: Array<{ body: Body; density: number; reach: number }> = [];
      if (leaning) for (const body of bodies()) {
        const lean = leaning(body.id), density = lean ? cloudDensity(lean.users) : 0;
        if (density > 0) drawn.push({ body, density, reach: cloudReach(density) * Math.min(1, body.radius / lean!.radius) });
      }
      reserve(drawn.length);
      drawn.forEach(({ body: { x, y, z, radius, alpha }, density, reach }, slot) => { place.setXYZW(slot, x, y, z, radius); look.setXYZ(slot, density, reach, alpha); });
      place.needsUpdate = look.needsUpdate = true;
      mesh.geometry.instanceCount = drawn.length;
      mesh.visible = drawn.length > 0;
    },
    dispose(): void { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); }
  };
}

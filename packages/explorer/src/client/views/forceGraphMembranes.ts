/**
 * Fast, palette-aware, single-draw-call 3D electron-density membranes for the 3D Local Map (2026-12-14).
 *
 * Wraps the pure zero-`three` SDF engine (`forceGraphMembraneSdf.ts`) in a single non-pickable WebGL
 * `THREE.Mesh` (`"Spatial membranes"`, 1 draw call) carrying a per-vertex group index `aGroup` reading
 * `uniform float uGroupAlpha[24]`, so hover, selection, and History dimming update in microseconds with
 * `0 ms` geometry rebuilds and `0` redraws at rest. Every colour derives strictly from `activePalette().scene`
 * across dark palettes and `Paper` light ground.
 */

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Camera,
  type Scene
} from "three";

import { activePalette, channels, groundKey, type Palette } from "../palette";
import type { SpatialLayout } from "../types";
import {
  createSpatialLightingUniforms,
  DOOR_BOUNCE_MEMBRANE_UNIFORMS_PARS,
  MAX_DOOR_LIGHTS,
  spatialLightRig,
  type SpatialLightingUniforms,
  type WorldSky
} from "./forceGraphLighting";
import {
  buildMembraneGeometry,
  MAX_MEMBRANE_GROUPS,
  type MembraneGroup,
  type MembraneGroupRange
} from "./forceGraphMembraneSdf";

export {
  bakeBodySdf,
  buildMembraneGeometry,
  collectMembraneGroups,
  groupFieldParams,
  MAX_GROUP_CAPSULE_EDGES,
  MAX_MEMBRANE_GROUPS,
  MAX_MEMBRANE_VERTICES,
  MIN_MEMBRANE_GROUP_SIZE,
  openMembranePads,
  type BakedBodySdf,
  type BodySdfNode,
  type BodySdfOptions,
  type MembraneCollectInput,
  type MembraneCollectLink,
  type MembraneCollectNode,
  type MembraneEdge,
  type MembraneGeometry,
  type MembraneGroup,
  type MembraneGroupRange,
  type MembraneNode
} from "./forceGraphMembraneSdf";

/** Palette-derived membrane shader colours (zero hardcoded hues). */
export interface MembranePaletteTokens {
  lightGround: boolean;
  bodyColor: string;
  rimColor: string;
  specColor: string;
}

/** Read-only diagnostic state exposed via `scene.userData.spatialMembranes.getState()`. */
export interface SpatialMembranesState {
  visible: boolean;
  mode: SpatialLayout;
  groupCount: number;
  vertexCount: number;
  triangleCount: number;
  buildMs: number;
  drawCalls: number;
}

/** Settled scene payload passed to {@link SpatialMembranes.syncGeometry}. */
export interface MembraneSceneInput {
  enabled: boolean;
  mode: SpatialLayout;
  groups: readonly MembraneGroup[];
}

/** Controller returned by {@link createSpatialMembranes} and owned by `SpatialRenderer`. */
export interface SpatialMembranes {
  setPalette(palette: Palette, sky: WorldSky): void;
  /** Marks Structure-mode directory membranes that wear a fine double-rule Fresnel contour (nested repositories). */
  setDoubleRuleDirs(dirs?: ReadonlySet<string>): boolean;
  syncGeometry(input: MembraneSceneInput): void;
  syncAlphas(alphaOf: (nodeId: string) => number, includeHub?: (hubId: string, directoryPath: string) => boolean, camera?: Camera): boolean;
  groupIndexOf(nodeId: string): number;
  /** Flow Tunnels that survived the mesh budget and are visible in the submitted picture. */
  captureTunnels(): readonly MembraneGroup[];
  getState(): SpatialMembranesState;
  dispose(): void;
}

/** Approximate fraction of the viewport area covered by a sphere at `viewDepth` using projection matrix scales `projX` and `projY`. */
export function projectedSphereAreaFraction(radius: number, viewDepth: number, projX: number, projY: number): number {
  if (!(radius > 0) || !(viewDepth > 1e-4) || !(projX > 0) || !(projY > 0)) return 0;
  const ndcRx = (radius * projX) / viewDepth;
  const ndcRy = (radius * projY) / viewDepth;
  return (Math.PI * ndcRx * ndcRy) * 0.25;
}

/** Projected viewport area fraction where outer-skin interior fill attenuation begins. */
export const OUTER_SKIN_AREA_START = 0.08;
/** Projected viewport area fraction where outer-skin interior fill attenuation reaches its cap. */
export const OUTER_SKIN_AREA_END = 0.50;
/** Maximum interior fill attenuation applied to large outer skins while preserving silhouette rims. */
export const OUTER_SKIN_MAX_ATTENUATION = 0.72;

/**
 * Smoothly attenuate redundant outer-skin interior fill as projected viewport coverage grows (keeping silhouette
 * rims and interior file colours intact, with no extra coverage pass or mask).
 */
export function outerSkinFillScale(areaFraction: number): number {
  if (!Number.isFinite(areaFraction) || areaFraction <= OUTER_SKIN_AREA_START) return 1;
  const t = Math.min(1, (areaFraction - OUTER_SKIN_AREA_START) / (OUTER_SKIN_AREA_END - OUTER_SKIN_AREA_START));
  const s = t * t * (3 - 2 * t);
  return 1 - OUTER_SKIN_MAX_ATTENUATION * s;
}

/** Blend two `#rrggbb` palette colours in sRGB space and return `#rrggbb`. */
function blendHex(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const ca = channels(a);
  const cb = channels(b);
  return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * clamped).toString(16).padStart(2, "0")).join("")}`;
}

/** Derive membrane wash, Fresnel silhouette rim, and soft specular highlight strictly from `palette`. */
export function membranePaletteTokens(palette: Palette): MembranePaletteTokens {
  const lightGround = groundKey(palette) === "light";
  const { scene } = palette;
  if (lightGround) {
    // On Paper's light ground, keep the interior wash airy warm vellum and draw the silhouette rim in warm ink/slate
    // so concave waists read crisply without washing out white-on-white.
    return {
      lightGround: true,
      bodyColor: blendHex(scene.skin, scene.cloud, 0.50),
      rimColor: blendHex(scene.skinShine, scene.hoverRim, 0.84),
      specColor: scene.directionalLight
    };
  }
  return {
    lightGround: false,
    bodyColor: blendHex(scene.skinShine, scene.cloud, 0.35),
    rimColor: blendHex(scene.skin, scene.hoverRim, 0.45),
    specColor: scene.directionalLight
  };
}

/**
 * Create the single-draw-call `"Spatial membranes"` mesh attached directly to `scene`,
 * isolated from raycast picking and pixel-exact wire/sphere test oracles.
 */
export function createSpatialMembranes(scene: Scene, sharedLighting?: SpatialLightingUniforms): SpatialMembranes {
  let currentMode: SpatialLayout = "structure";
  let currentRanges: MembraneGroupRange[] = [];
  let groupBounds: Array<{ cx: number; cy: number; cz: number; radius: number }> = [];
  let tunnels: readonly MembraneGroup[] = [];
  let vertexCount = 0;
  let triangleCount = 0;
  let lastBuildMs = 0;

  const groupAlphas = new Float32Array(MAX_MEMBRANE_GROUPS).fill(1);
  const groupFillScales = new Float32Array(MAX_MEMBRANE_GROUPS).fill(1);
  const groupDoubleRules = new Float32Array(MAX_MEMBRANE_GROUPS).fill(0);
  let doubleRuleDirs: ReadonlySet<string> = new Set();
  const applyDoubleRuleFlags = (): boolean => {
    let changed = false;
    for (let g = 0; g < MAX_MEMBRANE_GROUPS; g++) {
      const range = g < currentRanges.length ? currentRanges[g] : undefined;
      const next = currentMode === "structure" && range?.directoryPath !== undefined && doubleRuleDirs.has(range.directoryPath) ? 1 : 0;
      if (groupDoubleRules[g] !== next) {
        groupDoubleRules[g] = next;
        changed = true;
      }
    }
    return changed;
  };
  const tmpCenter = new Vector3();
  const lighting = sharedLighting ?? createSpatialLightingUniforms();
  const uniforms = {
    uGroundLight: { value: 0 },
    uBodyColor: { value: new Color() },
    uRimColor: { value: new Color() },
    uSpecColor: { value: new Color() },
    uKeyLightDir: { value: new Vector3(-0.38, 0.86, 0.48).normalize() },
    uGroupAlpha: { value: groupAlphas },
    uGroupFillScale: { value: groupFillScales },
    uGroupDoubleRule: { value: groupDoubleRules },
    uDoorLightCount: lighting.uDoorLightCount,
    uDoorLightPosRad: lighting.uDoorLightPosRad,
    uDoorLightColInt: lighting.uDoorLightColInt,
    uDoorwayWash: lighting.uDoorwayWash,
    uNeighborBounce: lighting.uNeighborBounce,
    uDefocusMode: lighting.uDefocusMode,
    uDimmingActive: lighting.uDimmingActive,
    uFocusPass: lighting.uFocusPass,
    uFocusCutoff: lighting.uFocusCutoff
  };

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    uniforms,
    vertexShader: `
      attribute float aGroup;
      uniform float uGroupAlpha[${MAX_MEMBRANE_GROUPS}];
      uniform float uGroupFillScale[${MAX_MEMBRANE_GROUPS}];
      uniform float uGroupDoubleRule[${MAX_MEMBRANE_GROUPS}];
      varying vec3 vWorldPos;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vViewDist;
      varying float vGroupAlpha;
      varying float vFillScale;
      varying float vDoubleRule;
      void main() {
        vWorldPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        vViewDist = -mvPos.z;
        int idx = int(clamp(floor(aGroup + 0.5), 0.0, ${MAX_MEMBRANE_GROUPS - 1}.0));
        vGroupAlpha = uGroupAlpha[idx];
        vFillScale = uGroupFillScale[idx];
        vDoubleRule = uGroupDoubleRule[idx];
        gl_Position = projectionMatrix * mvPos;
      }`,
    fragmentShader: `
      uniform float uGroundLight;
      uniform vec3 uBodyColor;
      uniform vec3 uRimColor;
      uniform vec3 uSpecColor;
      uniform vec3 uKeyLightDir;
      ${DOOR_BOUNCE_MEMBRANE_UNIFORMS_PARS}
      varying vec3 vWorldPos;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vViewDist;
      varying float vGroupAlpha;
      varying float vFillScale;
      varying float vDoubleRule;
      void main() {
        if (vGroupAlpha < 0.004) discard;
        if (uFocusPass > 0.5) {
          bool inFocus = vGroupAlpha >= uFocusCutoff;
          if (uFocusPass < 1.5 && inFocus) discard;
          if (uFocusPass > 1.5 && !inFocus) discard;
        }
        vec3 n = normalize(vViewNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vViewDir);
        vec3 keyView = normalize((viewMatrix * vec4(uKeyLightDir, 0.0)).xyz);
        float ndotv = clamp(abs(dot(n, v)), 0.0, 1.0);
        float rim = 1.0 - ndotv;
        bool isOriginal = uDefocusMode > 2.5 && uDefocusMode < 3.5;
        bool isDofPure = uDefocusMode > 3.5;
        bool isFrost = uDefocusMode > 0.5 && uDefocusMode < 1.5 && uDimmingActive > 0.5 && vGroupAlpha < uFocusCutoff;
        float frostAmt = isFrost ? (1.0 - smoothstep(0.10, uFocusCutoff, vGroupAlpha)) : 0.0;
        float edge = pow(rim, mix(mix(2.45, 2.75, uGroundLight), mix(2.05, 2.35, uGroundLight), frostAmt));
        float sheen = pow(max(0.0, dot(n, keyView)), 7.0);
        float glaze = 0.5 + 0.5 * dot(n, normalize(vec3(-0.55, 0.82, 0.35)));
        float sideFactor = gl_FrontFacing ? 1.0 : mix(0.22, 0.14, uGroundLight);
        float nearFade = smoothstep(28.0, 112.0, vViewDist);

        float rimTint = mix(clamp(glaze * 0.32 + edge * 0.68, 0.0, 1.0), smoothstep(0.32, 0.78, rim), uGroundLight);
        vec3 col = mix(uBodyColor, uRimColor, rimTint);
        col += uSpecColor * sheen * mix(0.12, 0.026, uGroundLight);

        float paperEdge = 1.0 - smoothstep(0.0, 2.2 * max(fwidth(ndotv), 0.001), ndotv);
        float darkAlpha = (0.015 + 0.028 * glaze + 0.06 * sheen + 0.045 * frostAmt) * vFillScale + 0.34 * edge;
        float paperAlpha = (0.005 + 0.008 * glaze + 0.018 * frostAmt) * vFillScale + 0.58 * edge + 0.22 * paperEdge;
        float baseAlpha = mix(darkAlpha, paperAlpha, uGroundLight);
        // Fine secondary Fresnel contour on Structure-mode nested-repository membranes (zero cost when 0 or in Flow).
        if (vDoubleRule > 0.5 && gl_FrontFacing) {
          float outerBand = smoothstep(0.76, 0.88, rim);
          float innerBand = smoothstep(0.48, 0.56, rim) * (1.0 - smoothstep(0.60, 0.68, rim));
          float rule = max(outerBand * 0.24, innerBand * 0.40);
          col = mix(col, uRimColor, clamp(rule * 0.75, 0.0, 0.75));
          baseAlpha += rule;
        }

        // Internal fluorescent doorway bounce softly warms enclosing glass rims from within.
        if (!isOriginal && uNeighborBounce > 0.5 && uDoorLightCount > 0) {
          vec3 doorGlow = vec3(0.0);
          for (int di = 0; di < ${MAX_DOOR_LIGHTS}; di++) {
            if (di >= uDoorLightCount) break;
            vec3 dVec = vWorldPos - uDoorLightPosRad[di].xyz;
            float d2 = dot(dVec, dVec);
            float rad = max(uDoorLightPosRad[di].w, 16.0);
            if (d2 > rad * rad * 5.2) continue;
            float dist = sqrt(max(d2, 0.0001));
            float cut = 1.0 - smoothstep(0.55 * rad, 2.2 * rad, dist);
            float prox = ((rad * rad) / (d2 + rad * rad * 0.55)) * cut;
            doorGlow += uDoorLightColInt[di].rgb * (uDoorLightColInt[di].w * prox);
          }
          float glowMag = length(doorGlow);
          if (glowMag > 0.001) {
            if (uGroundLight > 0.5) {
              float paperMix = clamp(glowMag * 0.26 * (0.35 + 0.65 * edge), 0.0, 0.25);
              col = mix(col, mix(uRimColor, uDoorwayWash, 0.55), paperMix);
            } else {
              col += doorGlow * (0.30 + 0.74 * edge);
              baseAlpha += clamp(glowMag * (0.042 + 0.16 * edge), 0.0, 0.16);
            }
          }
        }

        float effectiveAlpha = isDofPure ? max(vGroupAlpha, 0.90 * smoothstep(0.02, 0.08, vGroupAlpha)) : vGroupAlpha;
        float outAlpha = clamp(baseAlpha * effectiveAlpha * sideFactor * nearFade, 0.0, mix(0.54, 0.72, uGroundLight));
        if (outAlpha < 0.004) discard;
        gl_FragColor = vec4(col, outAlpha);
        #include <colorspace_fragment>
      }`
  });

  const geometry = new BufferGeometry();
  const mesh = new Mesh(geometry, material);
  mesh.name = "Spatial membranes";
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  mesh.visible = false;
  mesh.raycast = () => {};
  mesh.userData.spatialBatch = { kind: "membrane", entries: [] };
  scene.add(mesh);

  const setPalette = (palette: Palette, sky: WorldSky): void => {
    const tokens = membranePaletteTokens(palette);
    const rig = spatialLightRig(palette, sky);
    uniforms.uGroundLight.value = tokens.lightGround ? 1 : 0;
    uniforms.uBodyColor.value.set(tokens.bodyColor);
    uniforms.uRimColor.value.set(tokens.rimColor);
    uniforms.uSpecColor.value.set(tokens.specColor);
    uniforms.uKeyLightDir.value.set(rig.directionalPosition[0], rig.directionalPosition[1], rig.directionalPosition[2]).normalize();
  };
  setPalette(activePalette(), "sun");

  const uploadAttribute = (name: string, array: Float32Array, itemSize: number): void => {
    const existing = geometry.getAttribute(name) as BufferAttribute | undefined;
    if (existing && existing.array.length === array.length) {
      (existing.array as Float32Array).set(array);
      existing.needsUpdate = true;
    } else {
      geometry.setAttribute(name, new BufferAttribute(array, itemSize).setUsage(DynamicDrawUsage));
    }
  };

  const memberGroups = new Map<string, number>();

  const syncGeometry = (input: MembraneSceneInput): void => {
    currentMode = input.mode;
    tunnels = [];
    memberGroups.clear();
    if (!input.enabled || input.groups.length === 0) {
      currentRanges = [];
      groupBounds = [];
      vertexCount = 0;
      triangleCount = 0;
      lastBuildMs = 0;
      geometry.setDrawRange(0, 0);
      mesh.visible = false;
      return;
    }

    const built = buildMembraneGeometry(input.groups);
    currentRanges = built.ranges;
    if (currentMode === "flow") {
      const submitted = new Set(currentRanges.map(range => range.id));
      tunnels = input.groups.filter(group => submitted.has(group.id));
    }
    vertexCount = built.positions.length / 3;
    triangleCount = built.indices.length / 3;
    lastBuildMs = built.buildMs;
    for (let g = 0; g < built.ranges.length; g++) {
      const range = built.ranges[g];
      for (let m = 0; m < range.alphaMemberIds.length; m++) {
        memberGroups.set(range.alphaMemberIds[m], range.groupIndex);
      }
      if (range.hubId !== undefined) memberGroups.set(range.hubId, range.groupIndex);
    }

    if (built.ranges.length === 0 || built.indices.length === 0) {
      geometry.setDrawRange(0, 0);
      mesh.visible = false;
      return;
    }

    uploadAttribute("position", built.positions, 3);
    uploadAttribute("normal", built.normals, 3);
    uploadAttribute("aGroup", built.groups, 1);
    const existingIndex = geometry.getIndex();
    if (existingIndex && existingIndex.array.length === built.indices.length) {
      (existingIndex.array as Uint32Array).set(built.indices);
      existingIndex.needsUpdate = true;
    } else {
      geometry.setIndex(new BufferAttribute(built.indices, 1).setUsage(DynamicDrawUsage));
    }
    geometry.setDrawRange(0, built.indices.length);
    groupBounds = built.ranges.map(range => {
      if (range.vertexCount === 0) return { cx: 0, cy: 0, cz: 0, radius: 0 };
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      const end = range.vertexStart + range.vertexCount;
      for (let v = range.vertexStart; v < end; v++) {
        const px = built.positions[v * 3], py = built.positions[v * 3 + 1], pz = built.positions[v * 3 + 2];
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (py < minY) minY = py; if (py > maxY) maxY = py;
        if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
      }
      const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5, cz = (minZ + maxZ) * 0.5;
      return { cx, cy, cz, radius: Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.5 };
    });
    groupAlphas.fill(1);
    groupFillScales.fill(1);
    applyDoubleRuleFlags();
    mesh.visible = true;
  };

  const setDoubleRuleDirs = (dirs?: ReadonlySet<string>): boolean => {
    doubleRuleDirs = dirs ?? new Set();
    return applyDoubleRuleFlags();
  };

  const syncAlphas = (
    alphaOf: (nodeId: string) => number,
    includeHub?: (hubId: string, directoryPath: string) => boolean,
    camera?: Camera
  ): boolean => {
    if (!mesh.visible || currentRanges.length === 0) return false;
    let changed = false;
    const projX = camera ? Math.abs(camera.projectionMatrix.elements[0]) : 0;
    const projY = camera ? Math.abs(camera.projectionMatrix.elements[5]) : 0;
    for (let g = 0; g < currentRanges.length; g++) {
      const range = currentRanges[g];
      const members = range.alphaMemberIds;
      let sum = 0;
      let max = 0;
      let count = 0;
      for (let m = 0; m < members.length; m++) {
        const a = Math.max(0, Math.min(1, alphaOf(members[m])));
        sum += a;
        if (a > max) max = a;
        count++;
      }
      if (range.hubId !== undefined && includeHub?.(range.hubId, range.directoryPath ?? "")) {
        const ha = Math.max(0, Math.min(1, alphaOf(range.hubId)));
        if (ha > max) max = ha;
      }
      const next = count === 0 ? 0 : max <= 0.01 ? 0 : Math.max(0.08, Math.min(1, 0.35 * (sum / count) + 0.65 * max));
      if (Math.abs(groupAlphas[g] - next) > 1e-3) {
        groupAlphas[g] = next;
        changed = true;
      }
      if (camera && g < groupBounds.length) {
        const b = groupBounds[g];
        tmpCenter.set(b.cx, b.cy, b.cz).applyMatrix4(camera.matrixWorldInverse);
        const depth = Math.max(1e-3, -tmpCenter.z);
        const nextFill = outerSkinFillScale(projectedSphereAreaFraction(b.radius, depth, projX, projY));
        if (Math.abs(groupFillScales[g] - nextFill) > 1e-3) {
          groupFillScales[g] = nextFill;
          changed = true;
        }
      }
    }
    return changed;
  };

  const getState = (): SpatialMembranesState => ({
    visible: mesh.visible,
    mode: currentMode,
    groupCount: currentRanges.length,
    vertexCount,
    triangleCount,
    buildMs: lastBuildMs,
    drawCalls: mesh.visible ? 1 : 0
  });

  const groupIndexOf = (nodeId: string): number => (mesh.visible ? (memberGroups.get(nodeId) ?? -1) : -1);
  const captureTunnels = (): readonly MembraneGroup[] => mesh.visible ? tunnels.filter((_, index) => groupAlphas[index] > 0) : [];

  const dispose = (): void => {
    memberGroups.clear();
    mesh.removeFromParent();
    geometry.dispose();
    material.dispose();
  };

  return { setPalette, setDoubleRuleDirs, syncGeometry, syncAlphas, groupIndexOf, captureTunnels, getState, dispose };
}

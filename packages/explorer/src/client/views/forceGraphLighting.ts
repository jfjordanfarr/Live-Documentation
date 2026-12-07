/**
 * Low-cost 3D spatial perspective lighting (2026-12-07):
 *
 * 1. **Architectural 3-light rig (`spatialLightRig`)**: replaces flat overhead-only lighting with an angled overhead
 *    `DirectionalLight`, a `HemisphereLight` (sky + stage bounce), and tuned `AmbientLight` derived exclusively from
 *    `activePalette()` and the active World Map sky (`sun` vs. `moon`). Zero hardcoded hues.
 * 2. **Paper / light-ground stage bounce (`SPATIAL_LIGHTING_FRAGMENT`)**: on light palettes (`groundKey === "light"`),
 *    dark ink spheres absorb multiplicative Lambertian light and would otherwise read as stark phase-contrast cutouts
 *    against the bright backdrop. Soft grazing Fresnel stage reflection, underside stage bounce, and a broad studio
 *    softbox sheen wrap the surrounding paper light onto dark spheres while keeping every kind's hue distinct.
 * 3. **World Map sky doorway illumination**: spheres carrying external World Map openings (`hasExternalDoorway`,
 *    matching 2D's `isSymbolDoorway` rule) receive an apical `+Y` sunlit or moonlit catchlight and zenith rim tinted
 *    from `palette.doorway[sky]`, coupling with apical/basal vertical polarity.
 * 4. **Cluster-emitted bounce illumination (`computeClusterLights`)**: in dark palettes, up to 6 prominent settled
 *    cluster centroids (spatial-grid binned in O(N) once layout settles, never per camera orbit frame) act as soft area
 *    bounce emitters in the sphere fragment shader (`max(0.0, (dot(N, L) + 0.35) / 1.35)` with soft radius-scaled
 *    inverse-square falloff) — zero extra draw calls, zero shadow maps.
 * 5. **Unambiguous dimming guarantee**: both received cluster bounce and doorway catchlight are gated by
 *    `smoothstep(0.35, 0.85, vSpatialOpacity)`, and dimmed bodies (`opacity <= 0.35`) emit nothing, so hover/selection
 *    dimming always wins.
 *
 * Pure module: no DOM.
 */

import { Color, Vector3, Vector4 } from "three";

import { OPENING_KINDS, SQL_OBJECT_KINDS } from "@live-documentation/engine/live-docs/openings";

import { channels, groundKey, type Palette } from "../palette";

/** Whether the World Map sky above the 3D Local Map shines daytime sunlight or nighttime moonlight. */
export type WorldSky = "sun" | "moon";

/** Shape primitive of the World Map piece this 3D Local Map inhabits (matching `board.ts` shapes). */
export type ChamberShape = "cube" | "tile" | "drum";

/** Maximum number of prominent cluster bounce light sources evaluated per fragment. */
export const MAX_CLUSTER_LIGHTS = 6;

/** Minimum sphere opacity required to emit cluster bounce light; dimmed spheres never emit. */
export const CLUSTER_EMIT_OPACITY_FLOOR = 0.35;

/** Canonical non-tooling entry point reasons that expose an exterior doorway into a scanned repository. */
const CANONICAL_ENTRY_REASONS: ReadonlySet<string> = new Set(["command", "declared", "module", "program"]);

/** Translate the document's `data-world-sky` attribute (`"dark"` vs. `"light"`/absent) into a `WorldSky`. */
export function worldSkyFromDataset(value: string | undefined | null): WorldSky {
  return value === "dark" ? "moon" : "sun";
}

/** Minimal symbol shape checked for external World Map doorways. */
export interface DoorwayCandidateSymbol {
  kind?: string;
  openings?: readonly unknown[];
}

/** Minimal canonical entry shape checked for external doorways (CLI commands, declared programs, package entries). */
export interface DoorwayCandidateEntry {
  reason?: string;
  command?: string;
}

/** Minimal node shape checked for external World Map doorways. */
export interface DoorwayCandidateNode {
  publicSymbolsExtended?: readonly DoorwayCandidateSymbol[];
  entries?: readonly DoorwayCandidateEntry[];
}

/** Context options for {@link hasExternalDoorway}. */
export interface ExternalDoorwayOptions {
  /** World Map room shape primitive; inside a database `"drum"`, SQL objects act as the drum's exterior openings. */
  roomShape?: ChamberShape;
}

/**
 * Whether a node carries at least one external World Map doorway:
 * - Non-SQL `openings` (`route`, hosted `service-contract`, hosted `address`, or non-SQL attached openings).
 * - Canonical non-tooling `entries` (`reason` in `"command" | "declared" | "module" | "program"`).
 * - Database objects (`SQL_OBJECT_KINDS`: tables, views, procedures, functions, sequences, SQL types) return `false`
 *   in regular service/library rooms because SQL foundations sit at the basal floor, EXCEPT when `roomShape === "drum"`
 *   (inside a database drum piece, its SQL tables/procedures ARE that drum's exterior openings).
 */
export function hasExternalDoorway(
  node: DoorwayCandidateNode | undefined,
  options?: ExternalDoorwayOptions
): boolean {
  if (!node) return false;
  const includeSql = options?.roomShape === "drum";
  const symbols = node.publicSymbolsExtended;
  if (symbols?.length) {
    for (let i = 0; i < symbols.length; i++) {
      const symbol = symbols[i];
      if (symbol.openings !== undefined && symbol.openings.length > 0) {
        for (let j = 0; j < symbol.openings.length; j++) {
          const opening = symbol.openings[j];
          const openingKind = typeof opening === "object" && opening !== null && "kind" in opening
            ? (opening as { kind?: unknown }).kind
            : undefined;
          if (typeof openingKind === "string" && SQL_OBJECT_KINDS.has(openingKind)) {
            if (includeSql) return true;
            continue;
          }
          return true;
        }
      }
      if (symbol.kind !== undefined && OPENING_KINDS.has(symbol.kind)) {
        if (SQL_OBJECT_KINDS.has(symbol.kind)) {
          if (includeSql) return true;
        } else {
          return true;
        }
      }
    }
  }
  const entries = node.entries;
  if (entries?.length) {
    for (let i = 0; i < entries.length; i++) {
      const reason = entries[i]?.reason;
      if (reason !== undefined && CANONICAL_ENTRY_REASONS.has(reason)) {
        return true;
      }
    }
  }
  return false;
}

/** Blend two `#rrggbb` palette colours in sRGB space and return a `#rrggbb` string. */
function blendHex(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const ca = channels(a), cb = channels(b);
  return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * clamped).toString(16).padStart(2, "0")).join("")}`;
}

/** Scene light rig parameters derived strictly from the active palette and World Map sky. */
export interface SpatialLightRig {
  lightGround: boolean;
  sky: WorldSky;
  clearColor: string;
  ambientColor: string;
  ambientIntensity: number;
  hemisphereSkyColor: string;
  hemisphereGroundColor: string;
  hemisphereIntensity: number;
  directionalColor: string;
  directionalIntensity: number;
  /** World-space position of the overhead key directional light (angled slightly front-left, predominantly `+Y`). */
  directionalPosition: readonly [number, number, number];
  /** Stage bounce colour for light-ground wrap/Fresnel sheen (`scene.ground` lifted gently toward `scene.labelGround`). */
  stageBounceColor: string;
  /** Strength of light-ground stage bounce sheen (0 on dark grounds, positive on light grounds). */
  stageBounceStrength: number;
  /** Doorway apical beam colour for the active World Map sky. */
  doorwayBeamColor: string;
  /** Doorway soft wash colour for the active World Map sky. */
  doorwayWashColor: string;
}

/**
 * Compute the 3D scene's Three.js light rig and shader lighting tokens from the active palette and World Map sky.
 * Every hue is read strictly from `palette` (never hardcoded).
 */
export function spatialLightRig(palette: Palette, sky: WorldSky): SpatialLightRig {
  const lightGround = groundKey(palette) === "light";
  const door = palette.doorway[sky];
  const { scene } = palette;
  if (lightGround) {
    return {
      lightGround: true,
      sky,
      clearColor: scene.ground,
      ambientColor: scene.ambientLight,
      ambientIntensity: 0.48 * Math.PI,
      hemisphereSkyColor: blendHex(scene.directionalLight, door.wash, 0.14),
      hemisphereGroundColor: scene.ground,
      hemisphereIntensity: 0.72 * Math.PI,
      directionalColor: blendHex(scene.directionalLight, door.beam, 0.10),
      directionalIntensity: 0.50 * Math.PI,
      directionalPosition: [-0.38, 0.86, 0.48],
      stageBounceColor: blendHex(scene.ground, scene.labelGround, 0.35),
      stageBounceStrength: 1.0,
      doorwayBeamColor: door.beam,
      doorwayWashColor: door.wash
    };
  }
  return {
    lightGround: false,
    sky,
    clearColor: scene.ground,
    ambientColor: scene.ambientLight,
    ambientIntensity: 0.44 * Math.PI,
    hemisphereSkyColor: blendHex(scene.directionalLight, door.wash, 0.16),
    hemisphereGroundColor: blendHex(scene.ground, scene.skinShine, 0.30),
    hemisphereIntensity: 0.34 * Math.PI,
    directionalColor: blendHex(scene.directionalLight, door.beam, 0.14),
    directionalIntensity: 0.84 * Math.PI,
    directionalPosition: [-0.38, 0.86, 0.48],
    stageBounceColor: scene.ground,
    stageBounceStrength: 0.0,
    doorwayBeamColor: door.beam,
    doorwayWashColor: door.wash
  };
}

/** One luminous body (free sphere or shell file dot) contributing optical power to cluster bounce estimation. */
export interface ClusterLightBody {
  x: number;
  y: number;
  z: number;
  /** Drawn radius in world units. */
  radius: number;
  /** Linear RGB channels (0..1) of the body's appearance colour. */
  r: number;
  g: number;
  b: number;
  /** Drawn opacity (0..1); bodies at or below {@link CLUSTER_EMIT_OPACITY_FLOOR} emit nothing. */
  opacity: number;
  /** Optional relative weight multiplier (defaults to 1). */
  weight?: number;
}

/** One prominent cluster-emitted bounce light source uploaded to sphere shaders. */
export interface ClusterBounceLight {
  x: number;
  y: number;
  z: number;
  /** Effective cluster radius in world units, governing soft inverse-square falloff. */
  radius: number;
  /** Linear RGB emission hue (0..1 per channel). */
  r: number;
  g: number;
  b: number;
  /** Calibrated emission intensity scalar (0..1.35). */
  intensity: number;
}

interface GridBin {
  key: string;
  mass: number;
  count: number;
  sumX: number;
  sumY: number;
  sumZ: number;
  sumR: number;
  sumG: number;
  sumB: number;
  sumRadius: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/**
 * Extract up to `maxLights` (default 6) prominent cluster-emitted bounce light sources from visible bodies in O(N) time.
 *
 * Uses deterministic spatial-grid binning followed by greedy consolidation of nearby heavy bins so each major cluster
 * becomes one clean area-light centroid rather than fragmenting across adjacent grid cells. Dimmed bodies
 * (`opacity <= 0.35`) contribute zero emission. Intended to run ONLY when layout settles or membership/appearance
 * changes — never on camera orbit frames.
 */
export function computeClusterLights(
  bodies: readonly ClusterLightBody[],
  maxLights: number = MAX_CLUSTER_LIGHTS
): ClusterBounceLight[] {
  const cap = Math.max(0, Math.min(MAX_CLUSTER_LIGHTS, Math.floor(maxLights)));
  if (cap === 0 || bodies.length === 0) return [];

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let activeCount = 0;
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (!(body.opacity > CLUSTER_EMIT_OPACITY_FLOOR) || !(body.radius > 0)) continue;
    if (!Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(body.z)) continue;
    activeCount++;
    if (body.x < minX) minX = body.x;
    if (body.x > maxX) maxX = body.x;
    if (body.y < minY) minY = body.y;
    if (body.y > maxY) maxY = body.y;
    if (body.z < minZ) minZ = body.z;
    if (body.z > maxZ) maxZ = body.z;
  }
  if (activeCount === 0) return [];

  const diag = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ);
  const cellSize = Math.max(28, diag / 7);
  const invCell = 1 / cellSize;
  const bins = new Map<string, GridBin>();

  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (!(body.opacity > CLUSTER_EMIT_OPACITY_FLOOR) || !(body.radius > 0)) continue;
    if (!Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(body.z)) continue;
    // Scale emission weight smoothly by opacity above the dimming gate and surface area (`radius^2`).
    const opWeight = Math.min(1, (body.opacity - CLUSTER_EMIT_OPACITY_FLOOR) / (0.85 - CLUSTER_EMIT_OPACITY_FLOOR));
    const weight = opWeight * (body.weight ?? 1) * body.radius * body.radius;
    if (!(weight > 0)) continue;
    const gx = Math.floor((body.x - minX) * invCell);
    const gy = Math.floor((body.y - minY) * invCell);
    const gz = Math.floor((body.z - minZ) * invCell);
    const key = `${gx},${gy},${gz}`;
    let bin = bins.get(key);
    if (!bin) {
      bin = {
        key, mass: 0, count: 0,
        sumX: 0, sumY: 0, sumZ: 0,
        sumR: 0, sumG: 0, sumB: 0, sumRadius: 0,
        minX: body.x, maxX: body.x, minY: body.y, maxY: body.y, minZ: body.z, maxZ: body.z
      };
      bins.set(key, bin);
    }
    bin.mass += weight;
    bin.count += 1;
    bin.sumX += body.x * weight;
    bin.sumY += body.y * weight;
    bin.sumZ += body.z * weight;
    bin.sumR += Math.max(0, body.r) * weight;
    bin.sumG += Math.max(0, body.g) * weight;
    bin.sumB += Math.max(0, body.b) * weight;
    bin.sumRadius += body.radius;
    if (body.x < bin.minX) bin.minX = body.x;
    if (body.x > bin.maxX) bin.maxX = body.x;
    if (body.y < bin.minY) bin.minY = body.y;
    if (body.y > bin.maxY) bin.maxY = body.y;
    if (body.z < bin.minZ) bin.minZ = body.z;
    if (body.z > bin.maxZ) bin.maxZ = body.z;
  }

  if (bins.size === 0) return [];

  const sorted = [...bins.values()].sort((a, b) => b.mass - a.mass || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const mergeDistSq = Math.max(44, diag * 0.17) ** 2;
  const clusters: GridBin[] = [];

  for (const bin of sorted) {
    const bx = bin.sumX / bin.mass;
    const by = bin.sumY / bin.mass;
    const bz = bin.sumZ / bin.mass;
    let target: GridBin | undefined;
    let bestDistSq = mergeDistSq;
    for (const cluster of clusters) {
      const cx = cluster.sumX / cluster.mass;
      const cy = cluster.sumY / cluster.mass;
      const cz = cluster.sumZ / cluster.mass;
      const dSq = (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        target = cluster;
      }
    }
    if (target) {
      target.mass += bin.mass;
      target.count += bin.count;
      target.sumX += bin.sumX;
      target.sumY += bin.sumY;
      target.sumZ += bin.sumZ;
      target.sumR += bin.sumR;
      target.sumG += bin.sumG;
      target.sumB += bin.sumB;
      target.sumRadius += bin.sumRadius;
      if (bin.minX < target.minX) target.minX = bin.minX;
      if (bin.maxX > target.maxX) target.maxX = bin.maxX;
      if (bin.minY < target.minY) target.minY = bin.minY;
      if (bin.maxY > target.maxY) target.maxY = bin.maxY;
      if (bin.minZ < target.minZ) target.minZ = bin.minZ;
      if (bin.maxZ > target.maxZ) target.maxZ = bin.maxZ;
    } else if (clusters.length < cap) {
      clusters.push({ ...bin });
    }
  }

  // Re-sort consolidated clusters by final total mass and drop tiny dust clusters (< 6% of peak cluster mass)
  // when there are multiple clusters so weak strays do not compete with prominent emitting clusters.
  clusters.sort((a, b) => b.mass - a.mass || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const maxMass = clusters[0].mass;
  const kept = clusters.filter((cluster, idx) => idx === 0 || cluster.mass >= maxMass * 0.06);

  return kept.map(cluster => {
    const invMass = 1 / cluster.mass;
    const cx = cluster.sumX * invMass;
    const cy = cluster.sumY * invMass;
    const cz = cluster.sumZ * invMass;
    const meanRadius = cluster.sumRadius / Math.max(1, cluster.count);
    const extent = 0.5 * Math.hypot(cluster.maxX - cluster.minX, cluster.maxY - cluster.minY, cluster.maxZ - cluster.minZ);
    // Cluster bounce reach scales with both cluster span and inter-cluster scale so major clusters cast
    // soft, readable directional bounce onto nearby smaller clusters without flooding the entire graph.
    const radius = Math.max(48, Math.min(Math.max(diag * 0.44, 72), Math.max(extent * 1.45 + meanRadius * 2.5, diag * 0.22)));
    const avgR = cluster.sumR * invMass;
    const avgG = cluster.sumG * invMass;
    const avgB = cluster.sumB * invMass;
    const peak = Math.max(avgR, avgG, avgB);
    // Preserve exact linear hue while lifting dark/mid linear colors toward a clear area-emitter radiance.
    const chromaBoost = peak > 1e-4 ? Math.min(1.65, 0.96 / peak) : 0;
    const r = Math.min(1, avgR * chromaBoost);
    const g = Math.min(1, avgG * chromaBoost);
    const b = Math.min(1, avgB * chromaBoost);
    const massRatio = Math.sqrt(Math.max(0, cluster.mass / maxMass));
    const richness = 0.42 + 0.58 * Math.min(1, Math.log2(1 + cluster.count) / 4.5);
    const intensity = Math.min(1.25, Math.max(0.28, massRatio * richness * 1.15));
    return { x: cx, y: cy, z: cz, radius, r, g, b, intensity };
  });
}

/** Shared shader uniforms consumed identically by `ContainedSphereMaterial` and `MeshLambertMaterial`. */
export interface SpatialLightingUniforms {
  uGroundLight: { value: number };
  uStageBounce: { value: number };
  uStageColor: { value: Color };
  uDoorwayBeam: { value: Color };
  uDoorwayWash: { value: Color };
  uKeyLightDir: { value: Vector3 };
  uClusterCount: { value: number };
  uClusterPosRad: { value: Vector4[] };
  uClusterColInt: { value: Vector4[] };
}

/** Allocate one shared set of lighting uniforms for all sphere materials in a spatial scene. */
export function createSpatialLightingUniforms(): SpatialLightingUniforms {
  return {
    uGroundLight: { value: 0 },
    uStageBounce: { value: 0 },
    uStageColor: { value: new Color() },
    uDoorwayBeam: { value: new Color() },
    uDoorwayWash: { value: new Color() },
    uKeyLightDir: { value: new Vector3(-0.38, 0.86, 0.48).normalize() },
    uClusterCount: { value: 0 },
    uClusterPosRad: { value: Array.from({ length: MAX_CLUSTER_LIGHTS }, () => new Vector4(0, 0, 0, 32)) },
    uClusterColInt: { value: Array.from({ length: MAX_CLUSTER_LIGHTS }, () => new Vector4(0, 0, 0, 0)) }
  };
}

/** Update palette- and sky-dependent lighting uniforms in linear light space. */
export function applySpatialLightingUniforms(uniforms: SpatialLightingUniforms, palette: Palette, sky: WorldSky): SpatialLightRig {
  const rig = spatialLightRig(palette, sky);
  uniforms.uGroundLight.value = rig.lightGround ? 1 : 0;
  uniforms.uStageBounce.value = rig.stageBounceStrength;
  uniforms.uStageColor.value.set(rig.stageBounceColor);
  uniforms.uDoorwayBeam.value.set(rig.doorwayBeamColor);
  uniforms.uDoorwayWash.value.set(rig.doorwayWashColor);
  uniforms.uKeyLightDir.value.set(rig.directionalPosition[0], rig.directionalPosition[1], rig.directionalPosition[2]).normalize();
  if (rig.lightGround) uniforms.uClusterCount.value = 0;
  return rig;
}

/** Upload computed or overridden cluster bounce light sources into the shared shader uniforms. */
export function uploadClusterLights(
  uniforms: SpatialLightingUniforms,
  lights: readonly ClusterBounceLight[],
  lightGround: boolean
): void {
  if (lightGround || lights.length === 0) {
    uniforms.uClusterCount.value = 0;
    return;
  }
  const count = Math.min(MAX_CLUSTER_LIGHTS, lights.length);
  uniforms.uClusterCount.value = count;
  for (let i = 0; i < count; i++) {
    const light = lights[i];
    uniforms.uClusterPosRad.value[i].set(light.x, light.y, light.z, Math.max(12, light.radius));
    uniforms.uClusterColInt.value[i].set(light.r, light.g, light.b, Math.max(0, light.intensity));
  }
  for (let i = count; i < MAX_CLUSTER_LIGHTS; i++) {
    uniforms.uClusterColInt.value[i].set(0, 0, 0, 0);
  }
}

/** Vertex shader declarations for per-instance doorway illumination. */
export const SPATIAL_LIGHTING_VERTEX_PARS = `
attribute float spatialDoorway;
varying float vDoorway;`;

/** Vertex shader hand-off for per-instance doorway illumination. */
export const SPATIAL_LIGHTING_VERTEX = `
vDoorway = spatialDoorway;`;

/** Fragment shader uniform and varying declarations shared by `ContainedSphereMaterial` and `MeshLambertMaterial`. */
export const SPATIAL_LIGHTING_FRAGMENT_PARS = `
uniform float uGroundLight;
uniform float uStageBounce;
uniform vec3 uStageColor;
uniform vec3 uDoorwayBeam;
uniform vec3 uDoorwayWash;
uniform vec3 uKeyLightDir;
uniform int uClusterCount;
uniform vec4 uClusterPosRad[${MAX_CLUSTER_LIGHTS}];
uniform vec4 uClusterColInt[${MAX_CLUSTER_LIGHTS}];
varying float vDoorway;`;

/**
 * Fragment shader spatial perspective lighting, evaluated in linear light right before `MARBLE_SHINE`,
 * `HOLLOW_SPHERE_FRAGMENT`, and `CHANGED_RIM_FRAGMENT` so hollow outlines stay unlit and history/doc rims stay crisp.
 *
 * Uses Three's view-space `normal`, `vViewPosition` (`-fragViewPos`), and `viewMatrix` so analytic per-sample
 * `ContainedSphereMaterial` spheres and native `MeshLambertMaterial` spheres shade identically.
 */
export const SPATIAL_LIGHTING_FRAGMENT = `
if (vHollow <= 0.5) {
  vec3 spNormal = normalize(normal);
  vec3 spViewDir = normalize(vViewPosition);
  float spNdotV = clamp(dot(spNormal, spViewDir), 0.0, 1.0);
  float spDimGate = smoothstep(0.35, 0.85, vSpatialOpacity);
  vec3 spUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 spKeyView = normalize((viewMatrix * vec4(uKeyLightDir, 0.0)).xyz);

  // 1. Light-ground (Paper) stage bounce: wrap the bright surrounding paper light onto dark spheres via
  //    energy-conserving dielectric Fresnel sheen, underside paper bounce, and a broad studio softbox highlight.
  //    Dark ink albedos receive stronger stage wrap while brighter inks (e.g. rose-magenta Document) keep full hue richness.
  if (uGroundLight > 0.5 && uStageBounce > 0.001) {
    float spPaperGate = smoothstep(0.18, 0.85, vSpatialOpacity);
    float spFresnel = pow(1.0 - spNdotV, 2.1);
    float spWorldY = dot(spNormal, spUpView);
    float spUnderBounce = smoothstep(0.38, -0.82, spWorldY);
    vec3 spKeyHalf = normalize(spKeyView + spViewDir);
    float spSoftbox = pow(max(dot(spNormal, spKeyHalf), 0.0), 12.0) * smoothstep(-0.20, 0.75, dot(spNormal, spKeyView));
    float spAlbedoLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    float spDarkLift = 1.0 - smoothstep(0.02, 0.14, spAlbedoLum);
    // Preserve deep ink hue saturation on dark spheres with a gentle linear diffuse boost,
    // while wrapping warm surrounding paper light primarily along the grazing Fresnel silhouette and underside bounce.
    outgoingLight *= (1.0 + 0.45 * spDarkLift * uStageBounce * spPaperGate);
    float spEnvMix = clamp((0.02 + 0.045 * spDarkLift + (0.18 + 0.14 * spDarkLift) * spFresnel + (0.04 + 0.07 * spDarkLift) * spUnderBounce) * uStageBounce * spPaperGate, 0.0, 0.42);
    outgoingLight = mix(outgoingLight, uStageColor, spEnvMix);
    outgoingLight += mix(uStageColor, uDoorwayWash, 0.12) * ((0.055 + 0.085 * spDarkLift) * spSoftbox * uStageBounce * spPaperGate);
  }

  // 2. Dark-ground cluster-emitted bounce light: up to 6 prominent clusters illuminate nearby spheres' facing sides
  //    with soft wrap diffuse and radius-scaled inverse-square falloff (zero extra draw calls, zero shadow maps).
  if (uGroundLight < 0.5 && uClusterCount > 0 && spDimGate > 0.001) {
    vec3 spFragView = -vViewPosition;
    vec3 spBounce = vec3(0.0);
    float spInnerWarmth = 0.0;
    for (int i = 0; i < ${MAX_CLUSTER_LIGHTS}; i++) {
      if (i >= uClusterCount) break;
      vec3 spLightView = (viewMatrix * vec4(uClusterPosRad[i].xyz, 1.0)).xyz;
      vec3 spToLight = spLightView - spFragView;
      float spDistSq = dot(spToLight, spToLight);
      float spRad = max(uClusterPosRad[i].w, 12.0);
      float spDist = sqrt(max(spDistSq, 0.0001));
      vec3 spL = spToLight / spDist;
      float spWrap = max(0.0, (dot(spNormal, spL) + 0.35) / 1.35);
      float spFalloff = (spRad * spRad) / (spDistSq + spRad * spRad * 0.90);
      float spCoreGate = smoothstep(0.14 * spRad, 0.58 * spRad, spDist);
      spBounce += uClusterColInt[i].rgb * (uClusterColInt[i].w * spWrap * spFalloff * spCoreGate);
      spInnerWarmth = max(spInnerWarmth, (1.0 - smoothstep(0.0, 0.78 * spRad, spDist)) * uClusterColInt[i].w);
    }
    vec3 spBounceTint = mix(vec3(0.54), diffuseColor.rgb, 0.46);
    float spBounceRim = 0.82 + 0.58 * pow(1.0 - spNdotV, 1.6);
    outgoingLight += spBounce * spBounceTint * (1.15 * spBounceRim * spDimGate);
    // Subtle luminous core presence for dense emitting clusters so big clusters visually read as light sources.
    outgoingLight += diffuseColor.rgb * (0.12 * spInnerWarmth * spDimGate);
  }

  // 3. World Map sky doorway illumination: spheres serving external openings catch overhead sunlight/moonlight on
  //    their apical (+Y) upper hemisphere and crown rim, gated strictly by visibility/dimming.
  //    Uses hue-faithful blending so golden sunlight never clips with saturated blue spheres into washed-out white.
  if (vDoorway > 0.5 && spDimGate > 0.001) {
    vec3 spSkyDir = normalize(spUpView * 0.86 + spKeyView * 0.14);
    float spNdotSky = dot(spNormal, spSkyDir);
    float spApical = smoothstep(-0.12, 0.86, spNdotSky);
    vec3 spSkyHalf = normalize(spSkyDir + spViewDir);
    float spSkySpec = pow(max(dot(spNormal, spSkyHalf), 0.0), 20.0) * smoothstep(-0.05, 0.55, spNdotSky);
    float spCrownRim = pow(1.0 - spNdotV, 2.0) * smoothstep(0.08, 0.72, spNdotSky);
    if (uGroundLight > 0.5) {
      vec3 spDoorTop = mix(uDoorwayBeam, uDoorwayWash, 0.68);
      outgoingLight = mix(outgoingLight, spDoorTop * 1.12, (0.64 * spApical + 0.24 * spCrownRim) * spDimGate);
      outgoingLight += uDoorwayWash * (0.28 * spSkySpec * spDimGate);
    } else {
      vec3 spDoorCrown = mix(uDoorwayWash, uDoorwayBeam, 0.40);
      float spCapWeight = clamp((0.80 * spApical + 0.30 * spCrownRim) * spDimGate, 0.0, 0.90);
      outgoingLight = mix(min(outgoingLight, vec3(0.95)), spDoorCrown * 1.06, spCapWeight);
      outgoingLight += uDoorwayBeam * (0.30 * spSkySpec * spDimGate);
    }
  }
}`;

/**
 * Low-cost 3D spatial perspective lighting:
 *
 * 1. **Architectural 3-light rig (`spatialLightRig`)**: replaces flat overhead-only lighting with an angled overhead
 *    `DirectionalLight`, a `HemisphereLight` (sky + stage bounce), and tuned `AmbientLight` derived exclusively from
 *    `activePalette()` and the active World Map sky (`sun` vs. `moon`). Zero hardcoded hues.
 * 2. **Paper / light-ground stage bounce (`SPATIAL_LIGHTING_FRAGMENT`)**: on light palettes (`groundKey === "light"`),
 *    dark ink spheres absorb multiplicative Lambertian light and would otherwise read as stark phase-contrast cutouts
 *    against the bright backdrop. Soft grazing Fresnel stage reflection, underside stage bounce, and a broad studio
 *    softbox sheen wrap the surrounding paper light onto dark spheres while keeping every kind's hue distinct.
 * 3. **Continuous World Map sky doorway illumination**: spheres serving external World Map openings (`hasExternalDoorway`,
 *    matching 2D's `isSymbolDoorway` rule) catch direct window light oriented toward their actual wall aperture anchor
 *    (`uWindowPos`), falling back cleanly to the sky vector when the chamber is off. Physical visibility is separated from
 *    resting frontier dimming so doorways inside unhovered resting frontier shells stay visibly sunlit while hover/path
 *    isolation still calms unrelated clutter.
 * 4. **Local fluorescence neighbor bounce (`computeDoorLights`)**: up to 8 local fluorescent doorway emitters cast
 *    short-range wrap-diffuse bounce light onto immediate facing neighbor spheres and softly illuminate enclosing clear
 *    glass rims and frosted veiled shells from within — zero extra draw calls, zero shadow maps, zero orbit CPU cost,
 *    linear-space olive-drab guard on dimmed green spheres, and restrained Paper mixing (`<= 0.28`).
 * 5. **Cluster-emitted bounce illumination (`computeClusterLights`)**: in dark palettes, up to 6 prominent settled
 *    cluster centroids (spatial-grid binned in O(N) once layout settles, never per camera orbit frame) act as soft area
 *    bounce emitters in the sphere fragment shader (`max(0.0, (dot(N, L) + 0.35) / 1.35)`).
 * 6. **Switchable optical defocus treatments (`OpticalDefocusTreatment`)**: instant zero-relayout shader and render-pass
 *    modes (`"clear"`, `"frost"`, `"dof"`, `"dof-pure"` pure-optical blur without dimming, and `"original"` reference).
 *
 * Pure module: no DOM.
 */

import { Color, Vector3, Vector4 } from "three";

import { OPENING_KINDS, SQL_OBJECT_KINDS } from "@live-documentation/engine/live-docs/openings";

import {
  hasExternalRuntimeDoorway,
  isSymbolOpeningDoorway,
  runtimeEntriesOf,
  type DoorwayCandidateEntry,
  type DoorwayCandidateNode,
  type DoorwayCandidateSymbol
} from "../../shared/graph";
import { channels, groundKey, type Palette } from "../palette";

export type { DoorwayCandidateEntry, DoorwayCandidateNode, DoorwayCandidateSymbol };

/** Whether the World Map sky above the 3D Local Map shines daytime sunlight or nighttime moonlight. */
export type WorldSky = "sun" | "moon";

/** Shape primitive of the World Map piece this 3D Local Map inhabits (matching `board.ts` shapes). */
export type ChamberShape = "cube" | "tile" | "drum";

/** Switchable optical defocus treatment for unrelated context in the 3D Local Map. */
export type OpticalDefocusTreatment = "clear" | "frost" | "dof" | "dof-pure" | "original";

/** All supported optical defocus treatments in canonical studio order. */
export const OPTICAL_DEFOCUS_TREATMENTS: readonly OpticalDefocusTreatment[] = ["clear", "frost", "dof", "dof-pure", "original"] as const;

/** Numeric shader code for each {@link OpticalDefocusTreatment}. */
export function defocusTreatmentCode(mode: OpticalDefocusTreatment): number {
  switch (mode) {
    case "frost": return 1;
    case "dof": return 2;
    case "original": return 3;
    case "dof-pure": return 4;
    default: return 0;
  }
}

/** Maximum number of prominent cluster bounce light sources evaluated per fragment. */
export const MAX_CLUSTER_LIGHTS = 6;

/** Maximum number of local fluorescent doorway bounce emitters evaluated per fragment. */
export const MAX_DOOR_LIGHTS = 8;

/** Maximum number of wall-aperture world anchors uploaded for directional doorway catchlights. */
export const MAX_WINDOW_ANCHORS = 12;

/** Minimum sphere opacity required to emit cluster bounce light; dimmed spheres never emit. */
export const CLUSTER_EMIT_OPACITY_FLOOR = 0.35;

/**
 * Minimum sphere opacity required for a fluorescent doorway to cast local neighbor bounce light:
 * decoupled from resting frontier dimming (`~0.31` inside unhovered frontier shells) while still
 * quieting hover- or path-isolated clutter (`<= 0.15`).
 */
export const DOOR_BOUNCE_OPACITY_FLOOR = 0.20;

/** Default opacity split separating out-of-focus context (`< cutoff`) from crisp foreground (`>= cutoff`). */
export const DEFAULT_FOCUS_CUTOFF = 0.45;

/** Translate the document's `data-world-sky` attribute (`"dark"` vs. `"light"`/absent) into a `WorldSky`. */
export function worldSkyFromDataset(value: string | undefined | null): WorldSky {
  return value === "dark" ? "moon" : "sun";
}

/** Context options for {@link hasExternalDoorway}. */
export interface ExternalDoorwayOptions {
  /** World Map room shape primitive; inside a database `"drum"`, SQL objects act as the drum's exterior openings. */
  roomShape?: ChamberShape;
}

/**
 * Whether a node carries at least one exterior runtime World Map doorway (shared single-source predicate):
 * - Non-SQL served `openings` (`route`, hosted `service-contract`, hosted `address`, or non-SQL attached openings).
 * - Runtime execution `entries` (`reason` in `"command" | "program" | "declared"` — never build-time `"module"` exports).
 * - Database objects (`SQL_OBJECT_KINDS`: tables, views, procedures, functions, sequences, SQL types) return `false`
 *   in regular service/library rooms because SQL foundations sit at the basal floor, EXCEPT when `roomShape === "drum"`
 *   (inside a database drum piece, its SQL tables/procedures ARE that drum's exterior openings).
 */
export function hasExternalDoorway(
  node: DoorwayCandidateNode | undefined,
  options?: ExternalDoorwayOptions
): boolean {
  return hasExternalRuntimeDoorway(node, { includeSql: options?.roomShape === "drum" });
}

/** Whether a node serves at least one symbol opening (used when detecting outgoing cross-room calls to remote openings). */
export function hasServedOpening(
  node: DoorwayCandidateNode | undefined,
  includeSql = true
): boolean {
  const symbols = node?.publicSymbolsExtended;
  if (!symbols?.length) return false;
  for (let i = 0; i < symbols.length; i++) {
    if (isSymbolOpeningDoorway(symbols[i], includeSql)) return true;
  }
  return false;
}

/**
 * Count the actual distinct served exterior openings and runtime entries on a node, rather than collapsing
 * multiple served routes on one controller (such as `GET` + `POST` on `PaymentsController.cs`) into `1`.
 * Guaranteed to be `> 0` if and only if {@link hasExternalDoorway} returns `true`.
 */
export function externalDoorwayOpeningCount(
  node: DoorwayCandidateNode | undefined,
  options?: ExternalDoorwayOptions
): number {
  if (!node) return 0;
  const includeSql = options?.roomShape === "drum";
  const symbols = node.publicSymbolsExtended;
  const seenOpenings = new Set<string>();
  let hasSql = false;
  if (symbols?.length) {
    for (let i = 0; i < symbols.length; i++) {
      const sym = symbols[i];
      if (!sym) continue;
      if (sym.openings && sym.openings.length > 0) {
        for (let j = 0; j < sym.openings.length; j++) {
          const opening = sym.openings[j];
          const kind = typeof opening === "object" && opening !== null && "kind" in opening
            ? (opening as { kind?: unknown }).kind
            : undefined;
          const name = typeof opening === "object" && opening !== null && "name" in opening
            ? (opening as { name?: unknown }).name
            : undefined;
          if (typeof kind === "string" && SQL_OBJECT_KINDS.has(kind)) {
            if (!includeSql) {
              hasSql = true;
              continue;
            }
          }
          seenOpenings.add(`${typeof kind === "string" ? kind : "opening"}:${typeof name === "string" && name.length > 0 ? name : `${i}:${j}`}`);
        }
        continue;
      }
      if (sym.kind !== undefined && OPENING_KINDS.has(sym.kind)) {
        if (SQL_OBJECT_KINDS.has(sym.kind) && !includeSql) {
          hasSql = true;
          continue;
        }
        seenOpenings.add(`sym:${sym.kind}:${i}`);
      }
    }
  }
  if (seenOpenings.size > 0) return seenOpenings.size;
  if (hasSql && !includeSql) return 0;
  const entries = runtimeEntriesOf(node.entries);
  if (entries.length === 0) return 0;
  const seenEntries = new Set<string>();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    seenEntries.add(`${e.reason ?? ""}:${e.command ?? ""}:${e.symbol ?? i}`);
  }
  return seenEntries.size;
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
      ambientIntensity: 0.42 * Math.PI,
      hemisphereSkyColor: blendHex(scene.directionalLight, door.wash, 0.14),
      hemisphereGroundColor: scene.ground,
      hemisphereIntensity: 0.70 * Math.PI,
      directionalColor: blendHex(scene.directionalLight, door.beam, 0.10),
      directionalIntensity: 0.58 * Math.PI,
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
    ambientIntensity: 0.34 * Math.PI,
    hemisphereSkyColor: blendHex(scene.directionalLight, door.wash, 0.16),
    hemisphereGroundColor: blendHex(scene.ground, scene.skinShine, 0.30),
    hemisphereIntensity: 0.30 * Math.PI,
    directionalColor: blendHex(scene.directionalLight, door.beam, 0.14),
    directionalIntensity: 0.96 * Math.PI,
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
  maxLights: number = MAX_CLUSTER_LIGHTS,
  options?: { pureOptical?: boolean }
): ClusterBounceLight[] {
  const cap = Math.max(0, Math.min(MAX_CLUSTER_LIGHTS, Math.floor(maxLights)));
  if (cap === 0 || bodies.length === 0) return [];
  const pureOptical = Boolean(options?.pureOptical);
  const opacityFloor = pureOptical ? 0.01 : CLUSTER_EMIT_OPACITY_FLOOR;

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let activeCount = 0;
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (!(body.opacity > opacityFloor) || !(body.radius > 0)) continue;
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
    if (!(body.opacity > opacityFloor) || !(body.radius > 0)) continue;
    if (!Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(body.z)) continue;
    // Scale emission weight smoothly by opacity above the dimming gate (or keep full physical weight in pure-optical DoF).
    const opWeight = pureOptical ? 1 : Math.min(1, (body.opacity - opacityFloor) / (0.85 - opacityFloor));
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

/** One fluorescent doorway sphere contributing local bounce light to its immediate neighbors and enclosing shell. */
export interface DoorwayLightBody {
  x: number;
  y: number;
  z: number;
  /** Drawn radius in world units. */
  radius: number;
  /** Linear RGB channels (0..1) of the doorway sphere's own appearance colour. */
  r: number;
  g: number;
  b: number;
  /** Drawn opacity (0..1); bodies at or below {@link DOOR_BOUNCE_OPACITY_FLOOR} emit nothing. */
  opacity: number;
}

/** One local fluorescent doorway bounce emitter uploaded to spheres, shells, balloons, and membranes. */
export interface DoorwayBounceLight {
  x: number;
  y: number;
  z: number;
  /** Local falloff reach in world units (kept tight to immediate neighbors and enclosing shell). */
  radius: number;
  /** Linear RGB emission hue (0..1 per channel), derived strictly from `palette.doorway[sky]` + subtle emitter tint. */
  r: number;
  g: number;
  b: number;
  /** Calibrated local emission intensity scalar. */
  intensity: number;
}

/** World-space position of a wall-anchored chamber doorway aperture, used to aim doorway catchlights at their real window. */
export interface WindowAnchorPoint {
  x: number;
  y: number;
  z: number;
}

const srgbChannelToLinear = (value: number): number => {
  const c = Math.max(0, Math.min(1, value / 255));
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const smooth01 = (edge0: number, edge1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/**
 * Extract up to `maxLights` (default 8) local fluorescent doorway bounce emitters in O(D) time.
 *
 * Consolidates tightly co-located doorways (`max(18, 2.8 * radius)`) so adjacent doorway files inside a single
 * shell share one smooth local source, while keeping separate shells independent. Decoupled from rest-frontier
 * dimming (`> 0.20`) so unhovered resting frontier doorways still cast soft local bounce onto their neighbors,
 * while hover-isolated clutter (`<= 0.15`) stops emitting cleanly.
 */
export function computeDoorLights(
  bodies: readonly DoorwayLightBody[],
  palette: Palette,
  sky: WorldSky,
  maxLights: number = MAX_DOOR_LIGHTS,
  options?: { pureOptical?: boolean }
): DoorwayBounceLight[] {
  const cap = Math.max(0, Math.min(MAX_DOOR_LIGHTS, Math.floor(maxLights)));
  if (cap === 0 || bodies.length === 0) return [];
  const pureOptical = Boolean(options?.pureOptical);
  const opacityFloor = pureOptical ? 0.01 : DOOR_BOUNCE_OPACITY_FLOOR;

  const valid: DoorwayLightBody[] = [];
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (!(b.opacity > opacityFloor) || !(b.radius > 0)) continue;
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.z)) continue;
    valid.push(b);
  }
  if (valid.length === 0) return [];

  // Deterministic input order independent of map iteration order.
  valid.sort((a, b) => a.x - b.x || a.y - b.y || a.z - b.z || b.radius - a.radius);

  interface LocalAcc {
    sumX: number;
    sumY: number;
    sumZ: number;
    sumR: number;
    sumG: number;
    sumB: number;
    weight: number;
    maxRadius: number;
    maxOpacity: number;
    count: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
  }

  const accs: LocalAcc[] = [];
  for (let i = 0; i < valid.length; i++) {
    const b = valid[i];
    const r = Math.max(3, b.radius);
    // Weight physical placement strictly by sphere size so hover never shifts emitter centres.
    const w = r * r;
    let target: LocalAcc | undefined;
    let bestDistSq = Infinity;
    for (let j = 0; j < accs.length; j++) {
      const c = accs[j];
      const cx = c.sumX / c.weight;
      const cy = c.sumY / c.weight;
      const cz = c.sumZ / c.weight;
      const mergeDist = Math.max(18, 2.8 * Math.max(r, c.maxRadius));
      const dSq = (b.x - cx) ** 2 + (b.y - cy) ** 2 + (b.z - cz) ** 2;
      if (dSq < mergeDist * mergeDist && dSq < bestDistSq) {
        bestDistSq = dSq;
        target = c;
      }
    }
    if (target) {
      target.sumX += b.x * w;
      target.sumY += b.y * w;
      target.sumZ += b.z * w;
      target.sumR += Math.max(0, b.r) * w;
      target.sumG += Math.max(0, b.g) * w;
      target.sumB += Math.max(0, b.b) * w;
      target.weight += w;
      target.maxRadius = Math.max(target.maxRadius, r);
      target.maxOpacity = Math.max(target.maxOpacity, b.opacity);
      target.count += 1;
      if (b.x < target.minX) target.minX = b.x;
      if (b.x > target.maxX) target.maxX = b.x;
      if (b.y < target.minY) target.minY = b.y;
      if (b.y > target.maxY) target.maxY = b.y;
      if (b.z < target.minZ) target.minZ = b.z;
      if (b.z > target.maxZ) target.maxZ = b.z;
    } else {
      accs.push({
        sumX: b.x * w,
        sumY: b.y * w,
        sumZ: b.z * w,
        sumR: Math.max(0, b.r) * w,
        sumG: Math.max(0, b.g) * w,
        sumB: Math.max(0, b.b) * w,
        weight: w,
        maxRadius: r,
        maxOpacity: b.opacity,
        count: 1,
        minX: b.x, maxX: b.x, minY: b.y, maxY: b.y, minZ: b.z, maxZ: b.z
      });
    }
  }

  // Rank by optical prominence (brightest/largest local doorway loci first), keeping deterministic tie-breaks.
  const score = (c: LocalAcc): number =>
    c.weight * (pureOptical ? 1 : (0.45 + 0.55 * smooth01(DOOR_BOUNCE_OPACITY_FLOOR, 0.82, c.maxOpacity))) * (1 + 0.25 * Math.log2(c.count));
  accs.sort((a, b) => score(b) - score(a) || (a.sumX / a.weight) - (b.sumX / b.weight) || (a.sumY / a.weight) - (b.sumY / b.weight));
  const kept = accs.slice(0, cap);

  const lightGround = groundKey(palette) === "light";
  const door = palette.doorway[sky];
  const beamCh = channels(door.beam);
  const washCh = channels(door.wash);
  const baseR = srgbChannelToLinear(beamCh[0]) * 0.56 + srgbChannelToLinear(washCh[0]) * 0.44;
  const baseG = srgbChannelToLinear(beamCh[1]) * 0.56 + srgbChannelToLinear(washCh[1]) * 0.44;
  const baseB = srgbChannelToLinear(beamCh[2]) * 0.56 + srgbChannelToLinear(washCh[2]) * 0.44;
  const basePeak = Math.max(baseR, baseG, baseB, 1e-4);
  const normR = Math.min(1, (baseR / basePeak) * 0.96);
  const normG = Math.min(1, (baseG / basePeak) * 0.96);
  const normB = Math.min(1, (baseB / basePeak) * 0.96);

  return kept.map(c => {
    const invW = 1 / c.weight;
    const cx = c.sumX * invW;
    const cy = c.sumY * invW;
    const cz = c.sumZ * invW;
    const extent = 0.5 * Math.hypot(c.maxX - c.minX, c.maxY - c.minY, c.maxZ - c.minZ);
    const radius = Math.max(16, Math.min(76, c.maxRadius * 3.8 + extent * 0.65));

    // Gently tint doorway bounce by ~15% of the emitting sphere's normalized linear hue while keeping sky radiance dominant.
    const er = c.sumR * invW;
    const eg = c.sumG * invW;
    const eb = c.sumB * invW;
    const ePeak = Math.max(er, eg, eb);
    const tintR = ePeak > 1e-4 ? er / ePeak : normR;
    const tintG = ePeak > 1e-4 ? eg / ePeak : normG;
    const tintB = ePeak > 1e-4 ? eb / ePeak : normB;
    const r = Math.min(1, normR * 0.85 + tintR * 0.15);
    const g = Math.min(1, normG * 0.85 + tintG * 0.15);
    const b = Math.min(1, normB * 0.85 + tintB * 0.15);

    const opScale = pureOptical ? 1 : 0.48 + 0.52 * smooth01(DOOR_BOUNCE_OPACITY_FLOOR, 0.82, c.maxOpacity);
    const groupScale = 0.85 + 0.18 * Math.log2(c.count);
    const intensity = Math.min(1.20, opScale * groupScale * (lightGround ? 0.55 : 1.0));
    return { x: cx, y: cy, z: cz, radius, r, g, b, intensity };
  });
}

/** Shared shader uniforms consumed identically by `ContainedSphereMaterial`, `MeshLambertMaterial`, wrappers, balloons, and membranes. */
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
  uDoorLightCount: { value: number };
  uDoorLightPosRad: { value: Vector4[] };
  uDoorLightColInt: { value: Vector4[] };
  uWindowCount: { value: number };
  uWindowPos: { value: Vector3[] };
  uNeighborBounce: { value: number };
  uDefocusMode: { value: number };
  uDimmingActive: { value: number };
  uFocusPass: { value: number };
  uFocusCutoff: { value: number };
}

/** Allocate one shared set of lighting uniforms for all sphere, shell, balloon, and membrane materials in a spatial scene. */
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
    uClusterColInt: { value: Array.from({ length: MAX_CLUSTER_LIGHTS }, () => new Vector4(0, 0, 0, 0)) },
    uDoorLightCount: { value: 0 },
    uDoorLightPosRad: { value: Array.from({ length: MAX_DOOR_LIGHTS }, () => new Vector4(0, 0, 0, 24)) },
    uDoorLightColInt: { value: Array.from({ length: MAX_DOOR_LIGHTS }, () => new Vector4(0, 0, 0, 0)) },
    uWindowCount: { value: 0 },
    uWindowPos: { value: Array.from({ length: MAX_WINDOW_ANCHORS }, () => new Vector3(0, 1, 0)) },
    uNeighborBounce: { value: 1 },
    uDefocusMode: { value: 0 },
    uDimmingActive: { value: 0 },
    uFocusPass: { value: 0 },
    uFocusCutoff: { value: DEFAULT_FOCUS_CUTOFF }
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

/** Upload computed local fluorescent doorway bounce lights into the shared shader uniform bank. */
export function uploadDoorLights(
  uniforms: SpatialLightingUniforms,
  lights: readonly DoorwayBounceLight[],
  enabled = true
): void {
  if (!enabled || lights.length === 0) {
    uniforms.uDoorLightCount.value = 0;
    for (let i = 0; i < MAX_DOOR_LIGHTS; i++) {
      uniforms.uDoorLightColInt.value[i].set(0, 0, 0, 0);
    }
    return;
  }
  const count = Math.min(MAX_DOOR_LIGHTS, lights.length);
  uniforms.uDoorLightCount.value = count;
  for (let i = 0; i < count; i++) {
    const light = lights[i];
    uniforms.uDoorLightPosRad.value[i].set(light.x, light.y, light.z, Math.max(16, light.radius));
    uniforms.uDoorLightColInt.value[i].set(light.r, light.g, light.b, Math.max(0, light.intensity));
  }
  for (let i = count; i < MAX_DOOR_LIGHTS; i++) {
    uniforms.uDoorLightColInt.value[i].set(0, 0, 0, 0);
  }
}

/** Upload live chamber wall-aperture world anchors so doorway catchlights face their actual wall window. */
export function uploadWindowAnchors(
  uniforms: SpatialLightingUniforms,
  anchors: readonly WindowAnchorPoint[]
): void {
  const count = Math.min(MAX_WINDOW_ANCHORS, anchors.length);
  uniforms.uWindowCount.value = count;
  for (let i = 0; i < count; i++) {
    const a = anchors[i];
    uniforms.uWindowPos.value[i].set(a.x, a.y, a.z);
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
uniform int uDoorLightCount;
uniform vec4 uDoorLightPosRad[${MAX_DOOR_LIGHTS}];
uniform vec4 uDoorLightColInt[${MAX_DOOR_LIGHTS}];
uniform int uWindowCount;
uniform vec3 uWindowPos[${MAX_WINDOW_ANCHORS}];
uniform float uNeighborBounce;
uniform float uDefocusMode;
uniform float uDimmingActive;
uniform float uFocusPass;
uniform float uFocusCutoff;
varying float vDoorway;`;

/**
 * Shared GLSL fragment helper for translucent membranes, wrappers, and inner chambers: accumulates local
 * fluorescent doorway bounce light from `uDoorLightPosRad` / `uDoorLightColInt` at world point `vWorldPos`.
 */
export const DOOR_BOUNCE_MEMBRANE_UNIFORMS_PARS = `
uniform int uDoorLightCount;
uniform vec4 uDoorLightPosRad[${MAX_DOOR_LIGHTS}];
uniform vec4 uDoorLightColInt[${MAX_DOOR_LIGHTS}];
uniform vec3 uDoorwayWash;
uniform float uNeighborBounce;
uniform float uDefocusMode;
uniform float uDimmingActive;
uniform float uFocusPass;
uniform float uFocusCutoff;`;

/**
 * Fragment shader spatial perspective lighting, evaluated in linear light right before `MARBLE_SHINE`,
 * `HOLLOW_SPHERE_FRAGMENT`, and `CHANGED_RIM_FRAGMENT` so hollow outlines stay unlit and history/doc rims stay crisp.
 *
 * Uses Three's view-space `normal`, `vViewPosition` (`-fragViewPos`), and `viewMatrix` so analytic per-sample
 * `ContainedSphereMaterial` spheres and native `MeshLambertMaterial` spheres shade identically.
 */
export const SPATIAL_LIGHTING_FRAGMENT = `
if (uFocusPass > 0.5) {
  bool spInFocus = vSpatialOpacity >= uFocusCutoff;
  if (uFocusPass < 1.5 && spInFocus) discard;
  if (uFocusPass > 1.5 && !spInFocus) discard;
}
if (vHollow <= 0.5) {
  vec3 spNormal = normalize(normal);
  vec3 spViewDir = normalize(vViewPosition);
  vec3 spFragView = -vViewPosition;
  float spNdotV = clamp(dot(spNormal, spViewDir), 0.0, 1.0);
  bool spOriginal = uDefocusMode > 2.5 && uDefocusMode < 3.5;
  bool spDofPure = uDefocusMode > 3.5;
  bool spFrost = uDefocusMode > 0.5 && uDefocusMode < 1.5;
  bool spClear = uDefocusMode < 0.5;
  // In pure-optical DoF, unfocused bodies keep full physical illumination and opacity while optical blur alone
  // separates attention from background; near-lens grazing fade stays active so close context spheres dissolve cleanly.
  if (spDofPure) {
    float spVisGate = smoothstep(0.02, 0.08, vSpatialOpacity);
    float spLensCalm = smoothstep(22.0, 88.0, length(vViewPosition));
    diffuseColor.a = max(diffuseColor.a, 0.92 * spVisGate * spLensCalm);
  }
  float spDimGate = spDofPure ? 1.0 : smoothstep(0.35, 0.85, vSpatialOpacity);
  vec3 spUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 spKeyView = normalize((viewMatrix * vec4(uKeyLightDir, 0.0)).xyz);

  // 1. Light-ground (Paper) stage bounce: wrap the bright surrounding paper light onto dark spheres via
  //    energy-conserving dielectric Fresnel sheen, underside paper bounce, and a broad studio softbox highlight.
  if (uGroundLight > 0.5 && uStageBounce > 0.001) {
    float spPaperGate = spDofPure ? 1.0 : smoothstep(0.18, 0.85, vSpatialOpacity);
    float spFresnel = pow(1.0 - spNdotV, 2.1);
    float spWorldY = dot(spNormal, spUpView);
    float spUnderBounce = smoothstep(0.38, -0.82, spWorldY);
    vec3 spKeyHalf = normalize(spKeyView + spViewDir);
    float spSoftbox = pow(max(dot(spNormal, spKeyHalf), 0.0), 12.0) * smoothstep(-0.20, 0.75, dot(spNormal, spKeyView));
    float spAlbedoLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    float spDarkLift = 1.0 - smoothstep(0.02, 0.14, spAlbedoLum);
    outgoingLight *= (1.0 + 0.45 * spDarkLift * uStageBounce * spPaperGate);
    float spEnvMix = clamp((0.02 + 0.045 * spDarkLift + (0.18 + 0.14 * spDarkLift) * spFresnel + (0.04 + 0.07 * spDarkLift) * spUnderBounce) * uStageBounce * spPaperGate, 0.0, 0.42);
    outgoingLight = mix(outgoingLight, uStageColor, spEnvMix);
    outgoingLight += mix(uStageColor, uDoorwayWash, 0.12) * ((0.055 + 0.085 * spDarkLift) * spSoftbox * uStageBounce * spPaperGate);
  } else if (spDimGate > 0.001) {
    // Broad restrained directional highlight on dark-ground spheres to pair with a readable shadow hemisphere.
    vec3 spDarkHalf = normalize(spKeyView + spViewDir);
    float spBroadSpec = pow(max(dot(spNormal, spDarkHalf), 0.0), 10.0) * smoothstep(-0.20, 0.72, dot(spNormal, spKeyView));
    outgoingLight += mix(vec3(1.0), diffuseColor.rgb, 0.35) * (0.11 * spBroadSpec * spDimGate);
  }

  // 2. Dark-ground cluster-emitted bounce light: up to 6 prominent clusters illuminate nearby spheres' facing sides
  //    with soft wrap diffuse and radius-scaled inverse-square falloff (zero extra draw calls, zero shadow maps).
  if (uGroundLight < 0.5 && uClusterCount > 0 && spDimGate > 0.001) {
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
    outgoingLight += diffuseColor.rgb * (0.12 * spInnerWarmth * spDimGate);
  }

  // 3. World Map sky doorway illumination: spheres serving external openings catch direct window light pointed
  //    toward their actual wall aperture anchor (falling back to overhead sky when chamber is off or in original mode).
  //    Physical visibility is separated from resting frontier dimming so unhovered resting doorways inside frontier
  //    shells remain visibly sunlit while hover-isolated clutter still quiets down cleanly.
  if (vDoorway > 0.5) {
    float spDimReceiver = spDofPure ? 0.0 : (1.0 - smoothstep(0.34, 0.45, vSpatialOpacity));
    float spDoorFloor = mix(0.84, 1.00, spDimReceiver);
    float spDoorGate = spOriginal
      ? spDimGate
      : spDofPure
        ? smoothstep(0.02, 0.08, vSpatialOpacity)
        : smoothstep(0.14, 0.28, vSpatialOpacity) * mix(spDoorFloor, 1.0, smoothstep(0.30, 0.82, vSpatialOpacity));
    if (spDoorGate > 0.001) {
      vec3 spSkyDir = normalize(spUpView * 0.86 + spKeyView * 0.14);
      if (!spOriginal && uWindowCount > 0) {
        float spBestWinDistSq = 1e18;
        vec3 spBestToWin = vec3(0.0);
        for (int wi = 0; wi < ${MAX_WINDOW_ANCHORS}; wi++) {
          if (wi >= uWindowCount) break;
          vec3 spWinView = (viewMatrix * vec4(uWindowPos[wi], 1.0)).xyz;
          vec3 spToWin = spWinView - spFragView;
          float spWD2 = dot(spToWin, spToWin);
          if (spWD2 < spBestWinDistSq) {
            spBestWinDistSq = spWD2;
            spBestToWin = spToWin;
          }
        }
        if (spBestWinDistSq > 0.01 && spBestWinDistSq < 1e17) {
          spSkyDir = normalize(normalize(spBestToWin) * 0.85 + spSkyDir * 0.15);
        }
      }
      float spNdotSky = dot(spNormal, spSkyDir);
      float spApical = smoothstep(-0.15, 0.84, spNdotSky);
      vec3 spSkyHalf = normalize(spSkyDir + spViewDir);
      float spSkySpec = pow(max(dot(spNormal, spSkyHalf), 0.0), 20.0) * smoothstep(-0.05, 0.55, spNdotSky);
      float spCrownRim = pow(1.0 - spNdotV, 2.0) * smoothstep(0.06, 0.72, spNdotSky);
      if (uGroundLight > 0.5) {
        // On Paper, keep ink hue unmistakable: crisp window-facing crown crescent + tight catchlight,
        // lifting the crescent subtly on dim rest receivers (< 0.45) while keeping full-opacity hover untouched.
        vec3 spPaperSun = mix(uStageColor, uDoorwayWash, 0.44);
        vec3 spPaperRim = mix(uDoorwayBeam, uDoorwayWash, 0.52);
        float spGentleApical = pow(spApical, 1.85) * 0.19;
        float spCrownCrescent = pow(1.0 - spNdotV, 2.05) * smoothstep(0.12, 0.84, spNdotSky);
        float spPaperCrescentMax = (!spOriginal && uStageBounce > 0.5)
          ? mix(0.62, 0.74, spDimReceiver)
          : 0.62;
        float spCrispSpec = pow(max(dot(spNormal, spSkyHalf), 0.0), 28.0) * smoothstep(0.06, 0.65, spNdotSky);
        outgoingLight = mix(outgoingLight, spPaperSun, spGentleApical * spDoorGate);
        outgoingLight = mix(outgoingLight, spPaperRim, clamp(spCrownCrescent * spPaperCrescentMax, 0.0, spPaperCrescentMax) * spDoorGate);
        outgoingLight += mix(uStageColor, uDoorwayWash, 0.55) * (0.44 * spCrispSpec * spDoorGate);
      } else {
        vec3 spDoorCrown = mix(uDoorwayWash, uDoorwayBeam, 0.40);
        float spCapWeight = clamp((0.82 * spApical + 0.32 * spCrownRim) * spDoorGate, 0.0, 0.92);
        outgoingLight = mix(min(outgoingLight, vec3(0.95)), spDoorCrown * 1.08, spCapWeight);
        outgoingLight += uDoorwayBeam * (0.34 * spSkySpec * spDoorGate);
      }
    }
  }

  // 4. Local fluorescence neighbor bounce: up to 8 sunlit/moonlit doorways illuminate immediate facing neighbors
  //    (zero extra draw calls, zero shadow maps, decoupled from spDimGate, olive-drab guard on dimmed green spheres,
  //    and restrained Paper mix <= 0.28).
  if (!spOriginal && uNeighborBounce > 0.5 && uDoorLightCount > 0) {
    float spBounceRecv = spDofPure ? smoothstep(0.02, 0.08, vSpatialOpacity) : smoothstep(0.08, 0.32, vSpatialOpacity);
    if (spBounceRecv > 0.001) {
      vec3 spDoorBounce = vec3(0.0);
      vec3 spDoorSpecCol = vec3(0.0);
      for (int di = 0; di < ${MAX_DOOR_LIGHTS}; di++) {
        if (di >= uDoorLightCount) break;
        vec3 spDLView = (viewMatrix * vec4(uDoorLightPosRad[di].xyz, 1.0)).xyz;
        vec3 spToDL = spDLView - spFragView;
        float spD2 = dot(spToDL, spToDL);
        float spRad = max(uDoorLightPosRad[di].w, 16.0);
        if (spD2 > spRad * spRad * 6.25) continue;
        float spDist = sqrt(max(spD2, 0.0001));
        vec3 spDL = spToDL / spDist;
        float spSelfGate = smoothstep(0.18 * spRad, 0.36 * spRad, spDist);
        float spWrap = max(0.0, (dot(spNormal, spDL) + 0.28) / 1.28);
        float spSmoothCut = 1.0 - smoothstep(0.65 * spRad, 2.35 * spRad, spDist);
        float spFalloff = ((spRad * spRad) / (spD2 + spRad * spRad * 0.45)) * spSmoothCut;
        float spEnergy = uDoorLightColInt[di].w * spWrap * spFalloff * spSelfGate;
        spDoorBounce += uDoorLightColInt[di].rgb * spEnergy;
        vec3 spDHalf = normalize(spDL + spViewDir);
        float spDSpec = pow(max(dot(spNormal, spDHalf), 0.0), 14.0) * spFalloff * spSelfGate * uDoorLightColInt[di].w;
        spDoorSpecCol += uDoorLightColInt[di].rgb * spDSpec;
      }
      float spEmitterDamp = mix(1.0, 0.25, step(0.5, vDoorway));
      // Guard linear-space hue on green-dominant spheres (e.g. dimmed test files) against olive-drab warm shift.
      float spGreenDom = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) / max(diffuseColor.g, 0.02), 0.0, 1.0);
      float spBounceLum = dot(spDoorBounce, vec3(0.2126, 0.7152, 0.0722));
      vec3 spCleanLight = mix(spDoorBounce, mix(spDoorBounce, vec3(spBounceLum), 0.58), spGreenDom * 0.78);
      float spRimLift = 0.74 + 0.54 * pow(1.0 - spNdotV, 1.7);
      if (uGroundLight > 0.5) {
        float spPaperMix = clamp(length(spCleanLight) * 0.30 * spRimLift * spBounceRecv * spEmitterDamp, 0.0, 0.28);
        vec3 spPaperWarm = mix(uStageColor, uDoorwayWash, 0.62);
        outgoingLight = mix(outgoingLight, max(outgoingLight, spPaperWarm), spPaperMix);
        outgoingLight += spDoorSpecCol * (0.18 * spBounceRecv * spEmitterDamp);
      } else {
        vec3 spRecvTint = mix(vec3(0.58), diffuseColor.rgb, 0.42);
        outgoingLight += spCleanLight * spRecvTint * (1.22 * spRimLift * spBounceRecv * spEmitterDamp);
        outgoingLight += spDoorSpecCol * (0.35 * spBounceRecv * spEmitterDamp);
      }
    }
  }

  // 5. Switchable optical defocus treatments on unrelated context bodies (zero FBO passes for clear & frost;
  //    skipped in dof-pure so optical Depth-of-Field sharpness alone separates focus from context).
  if (!spOriginal && !spDofPure && uDimmingActive > 0.5 && vSpatialOpacity < uFocusCutoff) {
    float spUnrelated = 1.0 - smoothstep(0.34, uFocusCutoff + 0.05, vSpatialOpacity);
    float spCompress = spUnrelated * mix(1.0, 0.30, step(0.5, vDoorway));
    float spLum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
    if (spClear) {
      // Clear glass: crisp silhouettes with gentle contrast and saturation compression on unrelated bodies.
      outgoingLight = mix(outgoingLight, vec3(spLum), 0.26 * spCompress);
      outgoingLight = mix(outgoingLight, mix(vec3(spLum), uStageColor, uGroundLight * 0.20), 0.10 * spCompress);
    } else if (spFrost) {
      // Frost: half saturation + softer Fresnel wrap + gentle ~1.5 px silhouette feathering while preserving gaps & glint.
      outgoingLight = mix(outgoingLight, vec3(spLum), 0.50 * spCompress);
      float spFrostRim = pow(1.0 - spNdotV, 1.55);
      vec3 spFrostVeil = mix(vec3(spLum * 1.12), uStageColor, uGroundLight * 0.55);
      outgoingLight = mix(outgoingLight, spFrostVeil, 0.22 * spFrostRim * spUnrelated);
      diffuseColor.a *= mix(1.0, 0.76 + 0.24 * smoothstep(0.0, 0.42, spNdotV), spUnrelated);
    } else {
      // Depth of Field context pass: light saturation restraint so half-res bokeh keeps clean colour.
      outgoingLight = mix(outgoingLight, vec3(spLum), 0.14 * spCompress);
    }
  }
}`;

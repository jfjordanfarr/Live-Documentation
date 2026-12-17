/**
 * Terrarium architectural chamber for the 3D Local Map (2026-12-07).
 *
 * Grounds the 3D Local Map inside the same shape primitive chosen in the World Map (`"cube"`, `"tile"`, or `"drum"`),
 * with calm Plinth-matte surfaces and interactive wall-anchored exterior doorways:
 * 1. **Back-face-culled walls + matte floor (1 draw call):** `THREE.BackSide` open-top cuboid or 48-segment drum whose
 *    front walls automatically vanish as the camera orbits — and whose floor slab automatically culls away when looking
 *    up from beneath `floorY` while the two back walls and floor base seam remain legible.
 * 2. **Analytical height-aware contact shadows (1 draw call):** instanced Gaussian floor shadows under visible spheres
 *    and shells, shifted opposite the World Map sky vector with a soft minimum penumbra so small elevated spheres read
 *    as cohesive shadows rather than freckles, clipped to the floor footprint and rendered `FrontSide` so they vanish
 *    cleanly when looking up from underneath. Zero shadow maps.
 * 3. **Interactive wall-anchored exterior doorway apertures (1 draw call, 0 when no doorways):** clustered exterior
 *    doorway openings anchored flush on the interior walls (with open-ceiling sky rays anchored as upper-wall
 *    clerestory openings so zero floating ceiling ovals ever appear), automatically back-face culled on vanished front
 *    walls, with hover highlighting and exact quad picking to step back out to the World Map.
 * 4. **Volumetric doorway light shafts (1 draw call, 0 when no doorways):** soft Fresnel-feathered volumetric beams
 *    linking each wall aperture to its sunlit/moonlit doorway cluster, brightening gently when its door is hovered.
 *
 * Strictly `<= 4` draw calls, zero hardcoded hues (every colour derived from `activePalette()`), every renderable a
 * non-pickable `THREE.Mesh` tagged `userData.spatialBatch = { kind: "chamber", entries: [] }` so pixel-exact sphere
 * and wire test oracles isolate cleanly, and zero per-orbit CPU work once layout settles.
 */

import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  FrontSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  Vector4,
  type Camera,
  type Raycaster,
  type Scene
} from "three";

import { activePalette, channels, groundKey, type Palette } from "../palette";
import { spatialLightRig, type ChamberShape, type WorldSky } from "./forceGraphLighting";

export type { ChamberShape } from "./forceGraphLighting";

/** Visual state for the 3D Local Map's Terrarium architectural chamber. */
export type ChamberStyle = "terrarium" | "off";

/** All supported chamber visual states. */
export const CHAMBER_STYLES: readonly ChamberStyle[] = ["terrarium", "off"];

/** All supported World Map room shape primitives. */
export const CHAMBER_SHAPES: readonly ChamberShape[] = ["cube", "tile", "drum"];

/** Default chamber style (Terrarium with calm matte floor and wall-anchored exterior doorways). */
export const DEFAULT_CHAMBER_STYLE: ChamberStyle = "terrarium";

/** Default World Map room primitive when no board shape is active. */
export const DEFAULT_CHAMBER_SHAPE: ChamberShape = "cube";

/** The stationary surfaces alone, for a picture before files and their light and shadows arrive. */
export const CHAMBER_WALLS_LAYER = 1;

/** Maximum instanced analytical contact shadows drawn on the floor. */
export const MAX_CHAMBER_SHADOWS = 256;

/** Maximum grouped doorway apertures and light shafts drawn per scene. */
export const MAX_CHAMBER_APERTURES = 12;

/** Maximum floor-projected cluster footprints evaluated in the floor fragment shader (zero extra draw calls). */
export const MAX_CHAMBER_FOOTPRINTS = 16;

/** Normalize any persisted or legacy chamber style string cleanly to `"terrarium"` or `"off"`. */
export function normalizeChamberStyle(style: string | undefined | null): ChamberStyle {
  return style === "off" ? "off" : "terrarium";
}

/** Minimum sphere/body opacity considered active (un-dimmed) when gauging hover dimming. */
const ACTIVE_OPACITY_FLOOR = 0.35;

/** Small inward inset placing each wall aperture quad flush in front of its interior wall to avoid coplanar z-fighting. */
const APERTURE_WALL_INSET = 0.35;

/** One settled visible sphere or shell body contributing to chamber bounds and floor shadows. */
export interface ChamberBody {
  x: number;
  y: number;
  z: number;
  /** Effective drawn radius (sphere radius or wrapper hull radius). */
  radius: number;
  /** Drawn opacity in `[0, 1]`. */
  opacity: number;
  /** Whether this body itself carries an external World Map doorway. */
  doorway?: boolean;
  /** Whether this body represents a top-level cluster or collapsed shell (anchors a floor-projected cluster footprint). */
  isCluster?: boolean;
}

/** One visible doorway point (free sphere or interior shell file) sourcing an exterior wall aperture & shaft. */
export interface ChamberDoorwayPoint {
  x: number;
  y: number;
  z: number;
  radius: number;
  opacity: number;
  /** Graph file identifier backing this doorway locus (used to map wall doors back to World Map doors). */
  fileId?: string;
  /** Number of distinct exterior openings carried by this doorway file (defaults to 1). */
  openingCount?: number;
}

/** Settled scene geometry summary fed from `forceGraphBatches` when positions or membership change. */
export interface ChamberSceneInput {
  bodies: readonly ChamberBody[];
  doorways: readonly ChamberDoorwayPoint[];
  /** True when hover/selection dimming is active in the scene. */
  dimmingActive: boolean;
  /** True only under explicit hover or path isolation (distinct from resting frontier dimming). */
  attentionIsolated?: boolean;
}

/** Computed architectural room dimensions in world coordinates. */
export interface ChamberBounds {
  shape: ChamberShape;
  cx: number;
  cz: number;
  /** Half-width along `X` (equals `radius` for `"drum"`). */
  halfW: number;
  /** Half-depth along `Z` (equals `radius` for `"drum"`). */
  halfD: number;
  /** Horizontal radius for `"drum"` (equals `Math.max(halfW, halfD)` for cuboids). */
  radius: number;
  floorY: number;
  ceilingY: number;
  height: number;
}

/** One spatially clustered doorway locus producing a wall-anchored aperture and light shaft. */
export interface ChamberDoorwayCluster {
  x: number;
  y: number;
  z: number;
  radius: number;
  count: number;
  opacity: number;
  /** Unique sorted graph file ids contributing to this clustered doorway locus. */
  fileIds: string[];
}

/** One computed wall-anchored architectural doorway aperture and its light-shaft target. */
export interface ChamberAperture {
  /** World-space point flush on an interior wall. */
  anchor: readonly [number, number, number];
  /** Horizontal unit normal pointing inward into the room from the wall. */
  normal: readonly [number, number, number];
  /** World-space target endpoint of the volumetric light shaft. */
  target: readonly [number, number, number];
  /** Aperture opening width in world units. */
  width: number;
  /** Aperture opening height in world units. */
  height: number;
  /** Shaft base radius at the aperture mouth. */
  shaftStartRadius: number;
  /** Shaft end radius near the target cluster. */
  shaftEndRadius: number;
  /** Number of grouped doorway nodes served by this aperture. */
  count: number;
  /** Effective opacity scalar in `[0, 1]`. */
  opacity: number;
  /** Unique sorted graph file ids served by this wall aperture. */
  fileIds: string[];
  /** True when the collimated sky ray exited the open ceiling and was anchored as an upper-wall clerestory. */
  isClerestory: boolean;
}

/** Closest visible wall aperture hit by a pointer raycast. */
export interface ChamberPickedAperture {
  index: number;
  anchor: readonly [number, number, number];
  normal: readonly [number, number, number];
  fileIds: readonly string[];
  count: number;
  distance: number;
}

/** One floor-projected cluster footprint drawn directly on the chamber floor slab (zero z-fighting, zero extra draw calls). */
export interface ChamberFootprint {
  x: number;
  z: number;
  radius: number;
  /** Subtle normalized prominence weight in `[0, 1]`. */
  alpha: number;
}

/** One analytical contact shadow instance on the chamber floor. */
export interface ChamberShadow {
  x: number;
  z: number;
  radius: number;
  opacity: number;
  /** Normalized elevation above the floor in `[0, 1]` controlling penumbra softness (tight near floor, diffuse high up). */
  softness: number;
}

/** Palette-derived chamber colour tokens (zero hardcoded hues). */
export interface ChamberPaletteTokens {
  lightGround: boolean;
  floorColor: string;
  wallColor: string;
  wallLitColor: string;
  seamColor: string;
  shadowColor: string;
  apertureCoreColor: string;
  apertureWashColor: string;
  shaftColor: string;
}

/** Read-only diagnostic state exposed via `scene.userData.spatialChamber.getState()`. */
export interface SpatialChamberState {
  style: ChamberStyle;
  shape: ChamberShape;
  sky: WorldSky;
  visible: boolean;
  interactive: boolean;
  hoveredAperture: number;
  bounds: ChamberBounds | null;
  shadowCount: number;
  /** Floor-projected cluster footprints drawn inside the chamber floor shader (0 extra draw calls). */
  footprintCount: number;
  /** Distinct visible exterior doorways counted before `clusterDoorwayLoci` caps apertures at 12. */
  openingCount: number;
  /** Monotonic opening-scaled interior ambient lift `openingCount / (openingCount + 3)` in `[0, 1)`. */
  openingLight: number;
  apertureCount: number;
  shaftCount: number;
  drawCalls: number;
}

/** Controller returned by {@link createSpatialChamber} and owned by `SpatialRenderer`. */
export interface SpatialChamber {
  style(): ChamberStyle;
  setStyle(style: string): boolean;
  shape(): ChamberShape;
  setShape(shape: ChamberShape): boolean;
  setPalette(palette: Palette, sky: WorldSky): void;
  sync(input: ChamberSceneInput): void;
  setInteractive(interactive: boolean): void;
  setHoveredAperture(index: number): boolean;
  /** Toggle pre-fix legacy shaft dimming for direct side-by-side comparison. */
  setOriginalMode(original: boolean): void;
  /** Toggle pure-optical DoF mode so apertures and light shafts keep full physical continuity while splitting focus passes. */
  setPureOpticalMode(pure: boolean): void;
  /** Gate chamber meshes across single-pass (`0`), DoF context (`1`), and DoF foreground (`2`) passes. */
  setFocusPass(pass: 0 | 1 | 2): void;
  pickAperture(raycaster: Raycaster, camera: Camera): ChamberPickedAperture | null;
  getApertures(): readonly ChamberAperture[];
  getState(): SpatialChamberState;
  dispose(): void;
}

/** Blend two `#rrggbb` palette colours in sRGB space and return `#rrggbb`. */
function blendHex(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const ca = channels(a);
  const cb = channels(b);
  return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * clamped).toString(16).padStart(2, "0")).join("")}`;
}

/** Derive every chamber surface, hairline, shadow, aperture, and light-shaft colour strictly from `palette` and `sky`. */
export function chamberPaletteTokens(palette: Palette, sky: WorldSky): ChamberPaletteTokens {
  const lightGround = groundKey(palette) === "light";
  const door = palette.doorway[sky];
  const { scene, ground } = palette;
  if (lightGround) {
    return {
      lightGround: true,
      floorColor: blendHex(scene.ground, scene.skin, 0.44),
      wallColor: blendHex(scene.ground, scene.skin, 0.19),
      wallLitColor: blendHex(scene.ground, scene.labelGround, 0.60),
      seamColor: blendHex(scene.skinShine, scene.wire, 0.30),
      shadowColor: ground.shade,
      apertureCoreColor: door.beam,
      apertureWashColor: door.wash,
      shaftColor: blendHex(door.wash, door.beam, 0.34)
    };
  }
  return {
    lightGround: false,
    floorColor: blendHex(scene.ground, scene.skin, 0.115),
    wallColor: blendHex(scene.ground, scene.skin, 0.052),
    wallLitColor: blendHex(scene.ground, scene.skin, 0.095),
    seamColor: blendHex(scene.skin, scene.wire, 0.22),
    shadowColor: ground.shade,
    apertureCoreColor: door.beam,
    apertureWashColor: door.wash,
    shaftColor: blendHex(door.wash, door.beam, 0.56)
  };
}

/**
 * Compute calm, generously margined architectural room bounds enclosing all visible bodies, shaped to match the active
 * World Map piece primitive (`"cube"`, `"tile"`, or `"drum"`).
 */
export function computeChamberBounds(bodies: readonly ChamberBody[], shape: ChamberShape): ChamberBounds | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let valid = 0;

  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.z)) continue;
    const r = Number.isFinite(b.radius) && b.radius > 0 ? b.radius : 4;
    valid++;
    if (b.x - r < minX) minX = b.x - r;
    if (b.x + r > maxX) maxX = b.x + r;
    if (b.y - r < minY) minY = b.y - r;
    if (b.y + r > maxY) maxY = b.y + r;
    if (b.z - r < minZ) minZ = b.z - r;
    if (b.z + r > maxZ) maxZ = b.z + r;
  }
  if (valid === 0) return null;

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const spanX = Math.max(0, maxX - minX);
  const spanY = Math.max(0, maxY - minY);
  const spanZ = Math.max(0, maxZ - minZ);
  const maxHoriz = Math.max(spanX, spanZ, 120);
  const padH = Math.max(44, maxHoriz * 0.22);
  const vertRef = Math.max(spanY, maxHoriz * 0.36);
  const floorPad = Math.max(24, vertRef * 0.14);
  const topPad = Math.max(36, vertRef * 0.20);
  const floorY = minY - floorPad;
  const rawHeight = Math.max(80, maxY + topPad - floorY);

  if (shape === "drum") {
    let maxRadial = 0;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!Number.isFinite(b.x) || !Number.isFinite(b.z)) continue;
      const r = Number.isFinite(b.radius) && b.radius > 0 ? b.radius : 4;
      const reach = Math.hypot(b.x - cx, b.z - cz) + r;
      if (reach > maxRadial) maxRadial = reach;
    }
    const radius = Math.max(115, maxRadial + padH * 0.92);
    const height = Math.max(rawHeight, radius * 1.05);
    return {
      shape,
      cx,
      cz,
      halfW: radius,
      halfD: radius,
      radius,
      floorY,
      ceilingY: floorY + height,
      height
    };
  }

  if (shape === "tile") {
    const baseHalfX = spanX * 0.5 + padH * 1.28;
    const baseHalfZ = spanZ * 0.5 + padH * 1.08;
    const halfW = Math.max(145, baseHalfX, baseHalfZ * 1.28);
    const halfD = Math.max(105, baseHalfZ, halfW * 0.72);
    const height = Math.max(rawHeight, Math.min(halfW, halfD) * 0.58);
    return {
      shape,
      cx,
      cz,
      halfW,
      halfD,
      radius: Math.max(halfW, halfD),
      floorY,
      ceilingY: floorY + height,
      height
    };
  }

  // Default World Map "cube": square-plan cuboid matching web/service/program blocks.
  const half = Math.max(115, maxHoriz * 0.5 + padH);
  const height = Math.max(rawHeight, half * 1.14);
  return {
    shape: "cube",
    cx,
    cz,
    halfW: half,
    halfD: half,
    radius: half,
    floorY,
    ceilingY: floorY + height,
    height
  };
}

/**
 * Count distinct visible exterior openings (`opacity > 0.01`, finite coordinates) deduplicated by `fileId` (or
 * rounded world coordinates when `fileId` is absent) before `clusterDoorwayLoci` caps rendered wall apertures at 12.
 * Each file contributes its `openingCount` (default 1) so controllers serving multiple routes (e.g. `GET` + `POST`)
 * are counted accurately rather than collapsed into a single opening.
 */
export function countDistinctDoorways(doorways: readonly ChamberDoorwayPoint[]): number {
  if (doorways.length === 0) return 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < doorways.length; i++) {
    const d = doorways[i];
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y) || !Number.isFinite(d.z)) continue;
    if (!(d.opacity > 0.01)) continue;
    const key = d.fileId ? `f:${d.fileId}` : `p:${Math.round(d.x)},${Math.round(d.y)},${Math.round(d.z)}`;
    const openings = d.openingCount !== undefined && Number.isFinite(d.openingCount)
      ? Math.max(1, Math.floor(d.openingCount))
      : 1;
    const prev = counts.get(key) ?? 0;
    if (openings > prev) counts.set(key, openings);
  }
  let total = 0;
  for (const n of counts.values()) total += n;
  return total;
}

/**
 * Monotonic opening-scaled ambient light cue `n / (n + 3)`: 0 for a sealed room with no exterior openings (e.g.
 * `Contracts`), 0.25 for 1 opening, 0.50 for 3 openings (e.g. `Gateway`), approaching 1 with diminishing returns.
 */
export function chamberOpeningLight(openingCount: number): number {
  const n = Number.isFinite(openingCount) ? Math.max(0, Math.floor(openingCount)) : 0;
  return n === 0 ? 0 : n / (n + 3);
}

/**
 * Deterministically coalesce visible doorway nodes into at most `maxClusters` grouped architectural window loci so
 * repositories with dozens of CLI scripts or routes produce clean, legible wall openings rather than beam clutter.
 */
export function clusterDoorwayLoci(
  doorways: readonly ChamberDoorwayPoint[],
  bounds: ChamberBounds,
  maxClusters: number = MAX_CHAMBER_APERTURES
): ChamberDoorwayCluster[] {
  const cap = Math.max(0, Math.min(MAX_CHAMBER_APERTURES, Math.floor(maxClusters)));
  if (cap === 0 || doorways.length === 0) return [];

  const valid: ChamberDoorwayPoint[] = [];
  for (let i = 0; i < doorways.length; i++) {
    const d = doorways[i];
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y) || !Number.isFinite(d.z)) continue;
    if (!(d.opacity > 0.01)) continue;
    valid.push(d);
  }
  if (valid.length === 0) return [];

  // Deterministic input ordering independent of map iteration order.
  valid.sort((a, b) => a.x - b.x || a.y - b.y || a.z - b.z || b.radius - a.radius || (a.fileId ?? "").localeCompare(b.fileId ?? ""));

  const horizSpan = Math.max(bounds.halfW, bounds.halfD) * 2;
  const mergeDist = Math.max(42, horizSpan * 0.145);
  const mergeDistSq = mergeDist * mergeDist;

  interface Acc {
    sumX: number;
    sumY: number;
    sumZ: number;
    weight: number;
    maxRadius: number;
    maxOpacity: number;
    count: number;
    fileIds: Set<string>;
  }

  const accs: Acc[] = [];
  for (let i = 0; i < valid.length; i++) {
    const d = valid[i];
    const r = Math.max(3, Number.isFinite(d.radius) ? d.radius : 4);
    // Weight cluster centroids strictly by physical radius so hover/attention opacity never shifts a wall window.
    const w = r;
    let best: Acc | undefined;
    let bestDistSq = mergeDistSq;
    for (let j = 0; j < accs.length; j++) {
      const c = accs[j];
      const cx = c.sumX / c.weight;
      const cy = c.sumY / c.weight;
      const cz = c.sumZ / c.weight;
      const distSq = (d.x - cx) ** 2 + (d.y - cy) ** 2 + (d.z - cz) ** 2;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = c;
      }
    }
    if (best) {
      best.sumX += d.x * w;
      best.sumY += d.y * w;
      best.sumZ += d.z * w;
      best.weight += w;
      best.maxRadius = Math.max(best.maxRadius, r);
      best.maxOpacity = Math.max(best.maxOpacity, d.opacity);
      best.count += 1;
      if (d.fileId) best.fileIds.add(d.fileId);
    } else {
      const fileIds = new Set<string>();
      if (d.fileId) fileIds.add(d.fileId);
      accs.push({
        sumX: d.x * w,
        sumY: d.y * w,
        sumZ: d.z * w,
        weight: w,
        maxRadius: r,
        maxOpacity: d.opacity,
        count: 1,
        fileIds
      });
    }
  }

  // If more than `cap` clusters remain, greedily merge the closest pair so distinct architectural windows stay crisp.
  while (accs.length > cap) {
    let pairA = 0;
    let pairB = 1;
    let nearestSq = Infinity;
    for (let i = 0; i < accs.length; i++) {
      const ax = accs[i].sumX / accs[i].weight;
      const ay = accs[i].sumY / accs[i].weight;
      const az = accs[i].sumZ / accs[i].weight;
      for (let j = i + 1; j < accs.length; j++) {
        const bx = accs[j].sumX / accs[j].weight;
        const by = accs[j].sumY / accs[j].weight;
        const bz = accs[j].sumZ / accs[j].weight;
        const distSq = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2;
        if (distSq < nearestSq) {
          nearestSq = distSq;
          pairA = i;
          pairB = j;
        }
      }
    }
    const target = accs[pairA];
    const source = accs[pairB];
    target.sumX += source.sumX;
    target.sumY += source.sumY;
    target.sumZ += source.sumZ;
    target.weight += source.weight;
    target.maxRadius = Math.max(target.maxRadius, source.maxRadius);
    target.maxOpacity = Math.max(target.maxOpacity, source.maxOpacity);
    target.count += source.count;
    for (const fileId of source.fileIds) target.fileIds.add(fileId);
    accs.splice(pairB, 1);
  }

  return accs
    .map(c => ({
      x: c.sumX / c.weight,
      y: c.sumY / c.weight,
      z: c.sumZ / c.weight,
      radius: c.maxRadius * (1 + 0.14 * Math.min(4, Math.log2(c.count))),
      count: c.count,
      opacity: c.maxOpacity,
      fileIds: [...c.fileIds].sort()
    }))
    .sort((a, b) => b.count - a.count || a.x - b.x || a.z - b.z);
}

/** Normalize a 3D direction tuple safely. */
function normalizeTuple(dir: readonly [number, number, number]): [number, number, number] {
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (!(len > 1e-6)) return [0, 1, 0];
  return [dir[0] / len, dir[1] / len, dir[2] / len];
}

/** Intersect a horizontal ray `(px, pz) + t*(dx, dz)` (`t >= 0`) with the chamber's interior wall perimeter. */
function intersectChamberWall(
  px: number,
  pz: number,
  dx: number,
  dz: number,
  bounds: ChamberBounds
): { ax: number; az: number; nx: number; nz: number; t: number } | null {
  if (bounds.shape === "drum") {
    const rx = px - bounds.cx;
    const rz = pz - bounds.cz;
    const a = dx * dx + dz * dz;
    if (!(a > 1e-8)) return null;
    const b = 2 * (rx * dx + rz * dz);
    const c = rx * rx + rz * rz - bounds.radius * bounds.radius;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const t = Math.max(0, (-b + Math.sqrt(disc)) / (2 * a));
    const outX = px + dx * t - bounds.cx;
    const outZ = pz + dz * t - bounds.cz;
    const outLen = Math.hypot(outX, outZ) || 1;
    const ux = outX / outLen;
    const uz = outZ / outLen;
    return { ax: bounds.cx + ux * bounds.radius, az: bounds.cz + uz * bounds.radius, nx: -ux, nz: -uz, t };
  }

  const minX = bounds.cx - bounds.halfW;
  const maxX = bounds.cx + bounds.halfW;
  const minZ = bounds.cz - bounds.halfD;
  const maxZ = bounds.cz + bounds.halfD;
  let tx = Infinity;
  let nx = 0;
  if (dx < -1e-6) { tx = Math.max(0, (minX - px) / dx); nx = 1; }
  else if (dx > 1e-6) { tx = Math.max(0, (maxX - px) / dx); nx = -1; }

  let tz = Infinity;
  let nz = 0;
  if (dz < -1e-6) { tz = Math.max(0, (minZ - pz) / dz); nz = 1; }
  else if (dz > 1e-6) { tz = Math.max(0, (maxZ - pz) / dz); nz = -1; }

  const t = Math.min(tx, tz);
  if (!Number.isFinite(t)) return null;
  if (t === tx) return { ax: nx > 0 ? minX : maxX, az: pz + dz * tx, nx, nz: 0, t };
  return { ax: px + dx * tz, az: nz > 0 ? minZ : maxZ, nx: 0, nz, t };
}

/**
 * Compute wall-anchored Terrarium doorway apertures and their volumetric shaft geometry for every grouped doorway
 * cluster. Rays that exit through the open ceiling are anchored flush on the nearest upper interior wall as crisp
 * interactive clerestory apertures (zero floating ceiling ovals). Returns empty when `clusters` is empty or `"off"`.
 */
export function computeChamberApertures(
  clusters: readonly ChamberDoorwayCluster[],
  bounds: ChamberBounds,
  style: ChamberStyle,
  skyDir: readonly [number, number, number]
): ChamberAperture[] {
  if (normalizeChamberStyle(style) === "off" || clusters.length === 0) return [];
  const [lx, ly, lz] = normalizeTuple(skyDir);
  const roomScale = Math.max(bounds.halfW, bounds.halfD) * 2;
  const baseWidth = Math.max(15, Math.min(48, roomScale * 0.054));
  const baseHeight = Math.max(24, Math.min(80, bounds.height * 0.155));
  const minX = bounds.cx - bounds.halfW;
  const maxX = bounds.cx + bounds.halfW;
  const minZ = bounds.cz - bounds.halfD;
  const maxZ = bounds.cz + bounds.halfD;
  const centerThreshold = Math.max(8, Math.min(bounds.halfW, bounds.halfD) * 0.08);
  const skyHorizLen = Math.hypot(lx, lz);
  const skyHorizX = skyHorizLen > 1e-6 ? lx / skyHorizLen : -1;
  const skyHorizZ = skyHorizLen > 1e-6 ? lz / skyHorizLen : 0;

  const clampY = (y: number, halfH: number): number => {
    const lo = bounds.floorY + Math.max(bounds.height * 0.12, halfH * 1.1);
    const hi = bounds.ceilingY - Math.max(bounds.height * 0.08, halfH * 1.1);
    return lo <= hi ? Math.max(lo, Math.min(hi, y)) : (bounds.floorY + bounds.ceilingY) * 0.5;
  };
  const clampX = (x: number, halfW: number): number => {
    const margin = Math.min(bounds.halfW * 0.85, Math.max(12, halfW * 1.15));
    return Math.max(minX + margin, Math.min(maxX - margin, x));
  };
  const clampZ = (z: number, halfW: number): number => {
    const margin = Math.min(bounds.halfD * 0.85, Math.max(12, halfW * 1.15));
    return Math.max(minZ + margin, Math.min(maxZ - margin, z));
  };

  const apertures: ChamberAperture[] = [];
  for (let i = 0; i < clusters.length; i++) {
    const cluster = clusters[i];
    const countBoost = 1 + 0.16 * Math.min(3.5, Math.log2(cluster.count));
    const width = baseWidth * countBoost;
    const height = baseHeight * (0.92 + 0.08 * countBoost);
    const halfW = width * 0.5;
    const halfH = Math.min(height * 0.5, bounds.height * 0.42);

    const ty = ly > 1e-6 ? Math.max(0, (bounds.ceilingY - cluster.y) / ly) : Infinity;
    const skyWall = intersectChamberWall(cluster.x, cluster.z, lx, lz, bounds);
    const isClerestory = !skyWall || skyWall.t > ty;
    let wall = skyWall;
    let rawY: number;

    if (!isClerestory && wall) {
      rawY = cluster.y + ly * wall.t;
    } else {
      // Anchor an upper-wall clerestory flush on the nearest wall along the cluster's outward horizontal bearing
      // (or along `skyDir.xz` when near center).
      const outX = cluster.x - bounds.cx;
      const outZ = cluster.z - bounds.cz;
      const outLen = Math.hypot(outX, outZ);
      const dx = outLen >= centerThreshold ? outX / outLen : skyHorizX;
      const dz = outLen >= centerThreshold ? outZ / outLen : skyHorizZ;
      wall = intersectChamberWall(cluster.x, cluster.z, dx, dz, bounds)
        ?? { ax: minX, az: bounds.cz, nx: 1, nz: 0, t: 0 };
      // Seat clerestory openings cleanly in the upper wall quarter (76%–86% of room height) and strictly above their
      // doorway cluster so light shafts always pour downward without clipping the door into the top cornice at arrival.
      rawY = Math.max(
        bounds.ceilingY - bounds.height * 0.24,
        Math.min(bounds.ceilingY - bounds.height * 0.14, cluster.y + bounds.height * 0.10)
      );
    }

    const ay = clampY(rawY, halfH);
    const anchor: [number, number, number] = bounds.shape === "drum"
      ? [wall.ax, ay, wall.az]
      : Math.abs(wall.nx) > 0.5
        ? [wall.ax, ay, clampZ(wall.az, halfW)]
        : [clampX(wall.ax, halfW), ay, wall.az];
    const normal: [number, number, number] = [wall.nx, 0, wall.nz];

    const shaftStartRadius = Math.max(10, width * 0.48);
    const shaftEndRadius = Math.max(cluster.radius * 1.45, shaftStartRadius * 1.24);
    apertures.push({
      anchor,
      normal,
      target: [cluster.x, cluster.y, cluster.z],
      width,
      height,
      shaftStartRadius,
      shaftEndRadius,
      count: cluster.count,
      opacity: cluster.opacity,
      fileIds: cluster.fileIds.slice(),
      isClerestory
    });
  }
  return apertures;
}

/**
 * Compute up to `maxShadows` height-aware analytical contact shadows on the chamber floor (`y = bounds.floorY`),
 * projected opposite the World Map sky vector with a soft minimum penumbra so small elevated spheres read smoothly.
 */
export function computeContactShadows(
  bodies: readonly ChamberBody[],
  bounds: ChamberBounds,
  style: ChamberStyle,
  skyDir: readonly [number, number, number],
  maxShadows: number = MAX_CHAMBER_SHADOWS
): ChamberShadow[] {
  const cap = Math.max(0, Math.min(MAX_CHAMBER_SHADOWS, Math.floor(maxShadows)));
  if (normalizeChamberStyle(style) === "off" || cap === 0 || bodies.length === 0) return [];

  const [lx, ly, lz] = normalizeTuple(skyDir);
  const safeLy = Math.max(0.35, ly);
  const shiftScale = 0.85;
  const roomScale = Math.max(bounds.halfW, bounds.halfD);

  interface Ranked {
    x: number;
    z: number;
    radius: number;
    opacity: number;
    softness: number;
    score: number;
  }

  const ranked: Ranked[] = [];
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (!Number.isFinite(body.x) || !Number.isFinite(body.y) || !Number.isFinite(body.z)) continue;
    if (!(body.opacity > 0.05) || !(body.radius > 0)) continue;
    const h = Math.max(0, body.y - bounds.floorY);
    const normH = Math.min(1, h / Math.max(1, bounds.height));
    const heightFade = 1 / (1 + Math.pow(normH * 2.15, 1.45));
    // Soft minimum penumbra scales smoothly with elevation and room span so small floating spheres never speckle.
    const minPenumbra = 10 + 24 * normH + roomScale * (0.025 + 0.055 * normH);
    const bodyPenumbra = body.radius * (2.0 + 2.6 * normH) + (8.0 + 20.0 * normH) * Math.sqrt(Math.max(4, body.radius) / 8);
    const shadowRadius = Math.min(roomScale * 0.48, Math.max(minPenumbra, bodyPenumbra));
    const opacity = Math.min(0.92, body.opacity * heightFade);
    if (opacity < 0.03) continue;

    let sx = body.x - (lx / safeLy) * h * shiftScale;
    let sz = body.z - (lz / safeLy) * h * shiftScale;

    // Keep solar-shifted shadows cleanly inside the primitive's floor footprint.
    if (bounds.shape === "drum") {
      const dx = sx - bounds.cx;
      const dz = sz - bounds.cz;
      const dist = Math.hypot(dx, dz);
      const limit = Math.max(0, bounds.radius * 0.96);
      if (dist > limit && dist > 1e-6) {
        sx = bounds.cx + (dx / dist) * limit;
        sz = bounds.cz + (dz / dist) * limit;
      }
    } else {
      sx = Math.max(bounds.cx - bounds.halfW * 0.96, Math.min(bounds.cx + bounds.halfW * 0.96, sx));
      sz = Math.max(bounds.cz - bounds.halfD * 0.96, Math.min(bounds.cz + bounds.halfD * 0.96, sz));
    }

    ranked.push({
      x: sx,
      z: sz,
      radius: shadowRadius,
      opacity,
      softness: normH,
      score: body.radius * body.radius * opacity
    });
  }

  if (ranked.length > cap) {
    ranked.sort((a, b) => b.score - a.score || a.x - b.x || a.z - b.z);
    ranked.length = cap;
  }

  return ranked.map(({ x, z, radius, opacity, softness }) => ({ x, z, radius, opacity, softness }));
}

/**
 * Compute up to `maxFootprints` (default 16) subtle floor-projected cluster footprints on `Y = floorY` beneath
 * top-level clusters (wrapped shells/communities plus XZ-grouped loose sphere clusters) so 360° orbiting preserves
 * immediate planar spatial orientation with zero extra draw calls and zero z-fighting.
 */
export function computeClusterFootprints(
  bodies: readonly ChamberBody[],
  bounds: ChamberBounds,
  maxFootprints: number = MAX_CHAMBER_FOOTPRINTS
): ChamberFootprint[] {
  const cap = Math.max(0, Math.min(MAX_CHAMBER_FOOTPRINTS, Math.floor(maxFootprints)));
  if (cap === 0 || bodies.length === 0) return [];

  const maxRadius = Math.max(18, bounds.radius * 0.52);
  const candidates: Array<ChamberFootprint & { score: number }> = [];
  const loose: ChamberBody[] = [];

  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (!Number.isFinite(body.x) || !Number.isFinite(body.z) || !(body.radius > 0) || !(body.opacity > 0.04)) continue;
    if (body.isCluster) {
      const r = Math.min(maxRadius, Math.max(12, body.radius * 1.08));
      const alpha = Math.min(0.92, Math.max(0.36, 0.34 + 0.56 * body.opacity));
      candidates.push({ x: body.x, z: body.z, radius: r, alpha, score: r * r * (0.45 + 0.55 * body.opacity) });
    } else {
      loose.push(body);
    }
  }

  // Group unwrapped/popped loose spheres into XZ floor clusters when at least 2 spheres stand near one another.
  if (loose.length >= 2) {
    const sortedLoose = loose.slice().sort((a, b) => b.radius - a.radius || a.x - b.x || a.z - b.z);
    const mergeRadius = Math.max(42, Math.min(bounds.radius * 0.32, 160));
    const mergeSq = mergeRadius * mergeRadius;
    interface Acc {
      sumX: number;
      sumZ: number;
      weight: number;
      maxOpacity: number;
      count: number;
      members: ChamberBody[];
    }
    const groups: Acc[] = [];
    for (let i = 0; i < sortedLoose.length; i++) {
      const b = sortedLoose[i];
      const w = Math.max(1, b.radius * b.radius);
      let target: Acc | undefined;
      let bestD2 = mergeSq;
      for (let g = 0; g < groups.length; g++) {
        const grp = groups[g];
        const gx = grp.sumX / grp.weight;
        const gz = grp.sumZ / grp.weight;
        const d2 = (b.x - gx) * (b.x - gx) + (b.z - gz) * (b.z - gz);
        if (d2 < bestD2) {
          bestD2 = d2;
          target = grp;
        }
      }
      if (target) {
        target.sumX += b.x * w;
        target.sumZ += b.z * w;
        target.weight += w;
        target.maxOpacity = Math.max(target.maxOpacity, b.opacity);
        target.count++;
        target.members.push(b);
      } else {
        groups.push({ sumX: b.x * w, sumZ: b.z * w, weight: w, maxOpacity: b.opacity, count: 1, members: [b] });
      }
    }
    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      if (grp.count < 2) continue;
      const cx = grp.sumX / grp.weight;
      const cz = grp.sumZ / grp.weight;
      let span = 0;
      for (let m = 0; m < grp.members.length; m++) {
        const mb = grp.members[m];
        const reach = Math.hypot(mb.x - cx, mb.z - cz) + mb.radius;
        if (reach > span) span = reach;
      }
      const r = Math.min(maxRadius, Math.max(16, span * 1.06));
      const alpha = Math.min(0.84, Math.max(0.30, 0.28 + 0.50 * grp.maxOpacity));
      candidates.push({ x: cx, z: cz, radius: r, alpha, score: r * r * grp.count * 0.35 });
    }
  }

  candidates.sort((a, b) => b.score - a.score || a.x - b.x || a.z - b.z);
  if (candidates.length > cap) candidates.length = cap;
  return candidates.map(({ x, z, radius, alpha }) => ({ x, z, radius, alpha }));
}

/** Build a unit open-top cuboid (`x,z in [-1,1]`, `y in [0,1]`) with exact outward CCW normals for `THREE.BackSide`. */
function createOpenCuboidGeometry(): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const parts: number[] = [];
  const indices: number[] = [];

  const addQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    normal: [number, number, number],
    part: number
  ): void => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...normal, ...normal, ...normal, ...normal);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    parts.push(part, part, part, part);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // Floor (`y = 0`, outward normal `-Y` so BackSide automatically culls out of the way when looking up from underneath).
  addQuad([-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [0, -1, 0], 0);
  // Four vertical exterior walls (outward normals `-Z`, `+Z`, `-X`, `+X`).
  addQuad([1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1], [0, 0, -1], 1);
  addQuad([-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1], [0, 0, 1], 1);
  addQuad([-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1], [-1, 0, 0], 1);
  addQuad([1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1], [1, 0, 0], 1);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute("aPart", new BufferAttribute(new Float32Array(parts), 1));
  geometry.setIndex(indices);
  return geometry;
}

/** Build a unit open-top 48-segment cylinder (`radius = 1`, `y in [0,1]`) with exact outward CCW normals for `THREE.BackSide`. */
function createOpenDrumGeometry(segments = 48): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const parts: number[] = [];
  const indices: number[] = [];

  // Bottom disc (`y = 0`, outward normal `-Y`).
  const centerIdx = 0;
  positions.push(0, 0, 0);
  normals.push(0, -1, 0);
  uvs.push(0.5, 0.5);
  parts.push(0);
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    positions.push(c, 0, s);
    normals.push(0, -1, 0);
    uvs.push(0.5 + 0.5 * c, 0.5 + 0.5 * s);
    parts.push(0);
  }
  for (let i = 0; i < segments; i++) {
    indices.push(centerIdx, centerIdx + 1 + i, centerIdx + 2 + i);
  }

  // Curved vertical wall (`r = 1`, `y in [0,1]`, outward radial normals).
  const wallStart = positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const a = u * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    positions.push(c, 0, s, c, 1, s);
    normals.push(c, 0, s, c, 0, s);
    uvs.push(u, 0, u, 1);
    parts.push(1, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = wallStart + i * 2;
    const d = a + 1;
    const b = a + 2;
    const c = a + 3;
    indices.push(a, d, c, a, c, b);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute("aPart", new BufferAttribute(new Float32Array(parts), 1));
  geometry.setIndex(indices);
  return geometry;
}

/** Tag a chamber mesh so Three's scene raycast skips it and pixel-exact wire/sphere test oracles isolate it cleanly. */
function configureChamberMesh<T extends Mesh>(mesh: T, name: string, renderOrder: number): T {
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  mesh.visible = false;
  mesh.raycast = () => {};
  mesh.userData.spatialBatch = { kind: "chamber", entries: [] };
  return mesh;
}

/**
 * Create the 4-draw-call Terrarium architectural chamber (`shell`, `shadows`, `apertures`, `shafts`) attached directly
 * to `scene`.
 */
export function createSpatialChamber(
  scene: Scene,
  initialStyle: string = DEFAULT_CHAMBER_STYLE,
  initialShape: ChamberShape = DEFAULT_CHAMBER_SHAPE
): SpatialChamber {
  let currentStyle: ChamberStyle = normalizeChamberStyle(initialStyle);
  let currentShape: ChamberShape = initialShape;
  let currentSky: WorldSky = "sun";
  let currentPalette: Palette = activePalette();
  let currentBounds: ChamberBounds | null = null;
  let currentApertures: ChamberAperture[] = [];
  let lastInput: ChamberSceneInput = { bodies: [], doorways: [], dimmingActive: false };
  let isInteractive = false;
  let hoveredIndex = -1;
  let shadowCount = 0;
  let footprintCount = 0;
  let openingCount = 0;
  let openingLight = 0;
  let apertureCount = 0;
  let shaftCount = 0;

  const cuboidGeometry = createOpenCuboidGeometry();
  const drumGeometry = createOpenDrumGeometry(48);

  // 1. Shell material: calm Plinth-matte floor + BackSide Terrarium cutaway walls + antialiased architectural seams
  //    + subtle opening-scaled interior ambient light (`uOpeningLight = n / (n + 3)`).
  const shellUniforms = {
    uIsDrum: { value: currentShape === "drum" ? 1 : 0 },
    uGroundLight: { value: 0 },
    uIsDay: { value: 1 },
    uOpeningLight: { value: 0 },
    uFloorColor: { value: new Color() },
    uWallColor: { value: new Color() },
    uWallLitColor: { value: new Color() },
    uSeamColor: { value: new Color() },
    uApertureWashColor: { value: new Color() },
    uKeyLightDir: { value: new Vector3(-0.38, 0.86, 0.48).normalize() },
    uFootprintCount: { value: 0 },
    uFootprints: { value: Array.from({ length: MAX_CHAMBER_FOOTPRINTS }, () => new Vector4(0, 0, 1, 0)) }
  };
  const shellMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: BackSide,
    uniforms: shellUniforms,
    vertexShader: `
      attribute float aPart;
      varying vec2 vUv;
      varying float vPart;
      varying vec3 vOutwardNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vPart = aPart;
        vOutwardNormal = normalize(normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorldPos = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uIsDrum;
      uniform float uGroundLight;
      uniform float uIsDay;
      uniform float uOpeningLight;
      uniform vec3 uFloorColor;
      uniform vec3 uWallColor;
      uniform vec3 uWallLitColor;
      uniform vec3 uSeamColor;
      uniform vec3 uApertureWashColor;
      uniform vec3 uKeyLightDir;
      uniform int uFootprintCount;
      uniform vec4 uFootprints[${MAX_CHAMBER_FOOTPRINTS}];
      varying vec2 vUv;
      varying float vPart;
      varying vec3 vOutwardNormal;
      varying vec3 vWorldPos;

      float hairline(float dist, float widthPx) {
        float fw = max(fwidth(dist), 0.0005);
        return 1.0 - smoothstep(fw * (widthPx * 0.35), fw * (widthPx * 1.15), dist);
      }

      void main() {
        // Because the mesh uses BackSide, inward-facing surface normal is the negation of outward geometry normal.
        vec3 inwardN = -normalize(vOutwardNormal);
        // Opening-scaled sky-tinted ambient target: crisp luminous daylight on Paper (never yellow/muddy),
        // and cool architectural luminance + subtle sky whisper on dark grounds (never brown over linear charcoal).
        vec3 darkAmbient = uWallLitColor * 1.55 + uApertureWashColor * 0.018;
        vec3 paperAmbient = mix(uWallLitColor, uApertureWashColor, 0.14);
        vec3 skyAmbient = mix(darkAmbient, paperAmbient, uGroundLight);

        if (vPart < 0.5) {
          // Calm Plinth-matte floor slab (automatically culled via BackSide when looking up from beneath floorY).
          float edgeDist;
          if (uIsDrum > 0.5) {
            float radialNorm = length((vUv - 0.5) * 2.0);
            if (radialNorm > 1.0) discard;
            edgeDist = 1.0 - radialNorm;
          } else {
            vec2 centered = abs(vUv - 0.5) * 2.0;
            edgeDist = 1.0 - max(centered.x, centered.y);
          }

          float border = hairline(edgeDist, 1.25);
          vec2 floorDir = (vUv - 0.5) * 2.0;
          float lightGrad = clamp(0.5 + 0.5 * dot(floorDir, normalize(uKeyLightDir.xz + vec2(0.0001))), 0.0, 1.0);
          vec3 floorCol = mix(uFloorColor, uWallLitColor, mix(0.16, 0.26, uGroundLight) * lightGrad);
          float floorOpenLift = uOpeningLight * mix(0.14 + 0.16 * lightGrad, 0.08 + 0.09 * lightGrad, uGroundLight);
          floorCol = mix(floorCol, skyAmbient, clamp(floorOpenLift, 0.0, 0.34));
          // Legible floor-projected cluster footprints (0 extra draw calls, 0 z-fighting, palette-tokenized):
          // calibrated per sky/ground (Night 0.27/0.34, Day 0.21/0.27, Paper 0.15/0.21) and gently softened
          // when > 8 footprints pack dense overviews so rings orient without competing with spheres or shadows.
          if (uFootprintCount > 0) {
            float fpFill = 0.0;
            float fpRing = 0.0;
            for (int fi = 0; fi < ${MAX_CHAMBER_FOOTPRINTS}; fi++) {
              if (fi >= uFootprintCount) break;
              vec4 fp = uFootprints[fi];
              float rad = max(fp.z, 1.0);
              float normD = length(vWorldPos.xz - fp.xy) / rad;
              if (normD > 1.08) continue;
              float fw = max(fwidth(normD), 0.010);
              float inside = 1.0 - smoothstep(1.0 - fw * 1.4, 1.0 + fw * 0.5, normD);
              float ring = 1.0 - smoothstep(fw * 0.55, fw * 2.1, abs(normD - 1.0));
              fpFill = max(fpFill, inside * fp.w);
              fpRing = max(fpRing, ring * fp.w);
            }
            float densityScale = uFootprintCount > 8
              ? mix(1.0, 0.52, clamp((float(uFootprintCount) - 8.0) / 8.0, 0.0, 1.0))
              : 1.0;
            float darkFillWeight = mix(0.27, 0.21, uIsDay) * densityScale;
            float darkRingWeight = mix(0.34, 0.27, uIsDay) * densityScale;
            float fillWeight = mix(darkFillWeight, 0.15 * densityScale, uGroundLight);
            float ringWeight = mix(darkRingWeight, 0.21 * densityScale, uGroundLight);
            vec3 fpFillCol = mix(
              mix(uWallLitColor, uSeamColor, mix(0.45, 0.36, uIsDay)),
              mix(uWallLitColor, uSeamColor, 0.30),
              uGroundLight
            );
            vec3 fpRingCol = mix(
              mix(uSeamColor, uApertureWashColor, mix(0.22, 0.14, uIsDay)),
              uSeamColor,
              uGroundLight
            );
            floorCol = mix(floorCol, fpFillCol, clamp(fpFill * fillWeight, 0.0, mix(mix(0.30, 0.24, uIsDay), 0.18, uGroundLight) * densityScale));
            floorCol = mix(floorCol, fpRingCol, clamp(fpRing * ringWeight, 0.0, mix(mix(0.38, 0.30, uIsDay), 0.24, uGroundLight) * densityScale));
          }
          float floorAlpha = mix(0.90, 0.92, uGroundLight);
          float borderAlpha = border * mix(0.15, 0.26, uGroundLight);
          vec3 outCol = mix(floorCol, uSeamColor, clamp(borderAlpha / max(floorAlpha, 0.25), 0.0, 0.72));
          float outAlpha = clamp(max(floorAlpha, borderAlpha), 0.0, 0.96);
          gl_FragColor = vec4(outCol, outAlpha);
          #include <colorspace_fragment>
          return;
        }

        // Vertical interior walls (rendered via BackSide so front walls vanish cleanly during 360° orbit).
        float h = clamp(vUv.y, 0.0, 1.0);
        float wallLight = clamp(0.5 + 0.5 * dot(inwardN, uKeyLightDir), 0.0, 1.0);
        vec3 wallCol = mix(uWallColor, uWallLitColor, wallLight * mix(0.90, 0.95, uGroundLight));
        float wallOpenLift = uOpeningLight * mix(0.16 + 0.22 * h, 0.07 + 0.09 * h, uGroundLight) * (0.55 + 0.45 * wallLight);
        wallCol = mix(wallCol, skyAmbient, clamp(wallOpenLift, 0.0, 0.34));
        float cornerSeam = uIsDrum > 0.5 ? 0.0 : hairline(min(vUv.x, 1.0 - vUv.x), 1.15);
        float baseSeam = hairline(h, 1.25);
        float topFade = 1.0 - smoothstep(0.80, 1.0, h);
        float baseFill = mix(0.70, 0.72, uGroundLight) * topFade;
        float seamStrength = mix(0.16, 0.25, uGroundLight) * (1.0 - smoothstep(0.82, 1.0, h));
        float seam = max(cornerSeam, baseSeam) * seamStrength;
        float outAlpha = clamp(max(baseFill, seam), 0.0, 0.90);
        if (outAlpha < 0.004) discard;
        vec3 outCol = mix(wallCol, uSeamColor, clamp(seam / max(outAlpha, 0.15), 0.0, 0.72));
        gl_FragColor = vec4(outCol, outAlpha);
        #include <colorspace_fragment>
      }`
  });

  const shellMesh = configureChamberMesh(new Mesh(cuboidGeometry, shellMaterial), "Spatial chamber shell", 1);
  shellMesh.layers.enable(CHAMBER_WALLS_LAYER);
  scene.add(shellMesh);

  // 2. Contact shadows mesh: instanced soft analytical Gaussian shadows clipped cleanly to floor footprint.
  // FrontSide normal `+Y` means shadows automatically vanish cleanly when looking up from beneath `floorY`.
  const shadowGeometry = new PlaneGeometry(2, 2);
  shadowGeometry.rotateX(-Math.PI / 2);
  shadowGeometry.setAttribute("aShadowInfo", new InstancedBufferAttribute(new Float32Array(MAX_CHAMBER_SHADOWS * 2), 2).setUsage(DynamicDrawUsage));
  const shadowUniforms = {
    uShadowColor: { value: new Color() },
    uGroundLight: { value: 0 },
    uIsDrum: { value: 0 },
    uCenter: { value: new Vector3() },
    uHalf: { value: new Vector3(120, 120, 120) }
  };
  const shadowMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: FrontSide,
    uniforms: shadowUniforms,
    vertexShader: `
      attribute vec2 aShadowInfo;
      varying vec2 vLocal;
      varying vec3 vWorldPos;
      varying float vAlpha;
      varying float vSoftness;
      void main() {
        vLocal = position.xz;
        vAlpha = aShadowInfo.x;
        vSoftness = aShadowInfo.y;
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 uShadowColor;
      uniform float uGroundLight;
      uniform float uIsDrum;
      uniform vec3 uCenter;
      uniform vec3 uHalf;
      varying vec2 vLocal;
      varying vec3 vWorldPos;
      varying float vAlpha;
      varying float vSoftness;
      void main() {
        // Clip penumbra cleanly inside the chamber's floor footprint.
        vec2 rel = vWorldPos.xz - uCenter.xz;
        if (uIsDrum > 0.5) {
          if (length(rel) > uHalf.x * 0.995) discard;
        } else {
          if (abs(rel.x) > uHalf.x * 0.995 || abs(rel.y) > uHalf.z * 0.995) discard;
        }
        float r2 = dot(vLocal, vLocal);
        if (r2 >= 1.0) discard;
        // Firm grounded contact core near the floor; silky broad diffuse penumbra once elevated (zero freckles).
        float coreWeight = mix(0.52, 0.08, smoothstep(0.03, 0.38, vSoftness));
        float core = exp(-3.2 * r2);
        float penumbra = exp(-1.35 * r2) * (1.0 - smoothstep(0.45, 1.0, sqrt(r2)));
        float strength = mix(0.66, 0.31, uGroundLight);
        float a = (coreWeight * core + (1.0 - coreWeight) * penumbra) * vAlpha * strength;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uShadowColor, clamp(a, 0.0, 0.72));
        #include <colorspace_fragment>
      }`
  });
  const shadowMesh = configureChamberMesh(new InstancedMesh(shadowGeometry, shadowMaterial, MAX_CHAMBER_SHADOWS), "Spatial chamber shadows", 2);
  shadowMesh.count = 0;
  shadowMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(shadowMesh);

  // 3. Exterior wall doorway apertures mesh: crisp recessed openings on visible interior walls with interactive hover glow.
  const apertureGeometry = new PlaneGeometry(1, 1);
  apertureGeometry.setAttribute("aApertureInfo", new InstancedBufferAttribute(new Float32Array(MAX_CHAMBER_APERTURES * 3), 3).setUsage(DynamicDrawUsage));
  const apertureUniforms = {
    uCoreColor: { value: new Color() },
    uWashColor: { value: new Color() },
    uSeamColor: { value: new Color() },
    uGroundLight: { value: 0 },
    uBeamDim: { value: 1 },
    uInteractive: { value: 0 },
    uHoveredIndex: { value: -1 },
    uFocusPass: { value: 0 }
  };
  const apertureMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    uniforms: apertureUniforms,
    vertexShader: `
      attribute vec3 aApertureInfo;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vIndex;
      varying float vFocus;
      void main() {
        vUv = uv;
        vAlpha = aApertureInfo.x;
        vIndex = aApertureInfo.y;
        vFocus = aApertureInfo.z;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uWashColor;
      uniform vec3 uSeamColor;
      uniform float uGroundLight;
      uniform float uBeamDim;
      uniform float uInteractive;
      uniform float uHoveredIndex;
      uniform float uFocusPass;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vIndex;
      varying float vFocus;

      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      void main() {
        // Wall apertures cull automatically on vanished front walls during 360° orbit.
        if (!gl_FrontFacing) discard;
        float hovered = (uHoveredIndex >= -0.5 && abs(vIndex - uHoveredIndex) < 0.5) ? 1.0 : 0.0;
        if (uFocusPass > 0.5) {
          bool isFocused = hovered > 0.5 || vFocus > 0.5;
          if (uFocusPass < 1.5 && isFocused) discard;
          if (uFocusPass > 1.5 && !isFocused) discard;
        }
        vec2 p = vUv * 2.0 - 1.0;
        float d = sdRoundedBox(p, vec2(0.46, 0.66), 0.10);
        float fw = max(fwidth(d), 0.015);
        float inside = 1.0 - smoothstep(-fw, fw, d);
        float frameWidth = mix(2.0, 2.6, max(uInteractive * 0.45, hovered));
        float frame = 1.0 - smoothstep(0.0, fw * frameWidth, abs(d));
        float glow = (1.0 - smoothstep(0.0, mix(0.44, 0.58, hovered), max(d, 0.0))) * mix(0.24, 0.42, hovered);
        float verticalGrad = smoothstep(-0.70, 0.72, p.y);
        vec3 openCol = mix(uWashColor, uCoreColor, clamp(mix(0.35, 0.22, uGroundLight) + 0.55 * verticalGrad + 0.18 * hovered, 0.0, 1.0));
        float fillStrength = mix(0.28, 0.34, uInteractive) + mix(0.0, 0.14, uGroundLight) + 0.18 * hovered;
        float frameStrength = mix(mix(0.36, 0.64, uGroundLight), mix(0.50, 0.76, uGroundLight), uInteractive) + 0.26 * hovered;
        vec3 darkFrameCol = mix(uCoreColor, uSeamColor, mix(0.45, 0.18, max(uInteractive * 0.4, hovered)));
        vec3 paperFrameCol = mix(uSeamColor, uCoreColor, mix(0.55, 0.78, max(uInteractive * 0.4, hovered)));
        vec3 frameCol = mix(darkFrameCol, paperFrameCol, uGroundLight);
        vec3 col = mix(uWashColor, openCol, inside);
        col = mix(col, frameCol, frame * mix(mix(0.65, 0.86, uGroundLight), 0.94, hovered));
        float dim = mix(uBeamDim, 1.0, hovered);
        float a = (inside * fillStrength * (0.65 + 0.35 * verticalGrad) + glow * mix(0.42, 0.30, uGroundLight) + frame * frameStrength) * vAlpha * dim;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, mix(mix(0.58, 0.72, uGroundLight), 0.88, hovered)));
        #include <colorspace_fragment>
      }`
  });
  const apertureMesh = configureChamberMesh(new InstancedMesh(apertureGeometry, apertureMaterial, MAX_CHAMBER_APERTURES), "Spatial chamber apertures", 3);
  apertureMesh.layers.enable(CHAMBER_WALLS_LAYER);
  apertureMesh.count = 0;
  apertureMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(apertureMesh);

  // 4. Volumetric light shafts mesh: open-ended FrontSide cones with smooth Fresnel silhouette feathering.
  const shaftGeometry = new CylinderGeometry(1, 1, 1, 18, 1, true);
  // Shift unit cylinder from y in [-0.5, +0.5] to y in [0, 1] (0 = aperture mouth, 1 = doorway target).
  shaftGeometry.translate(0, 0.5, 0);
  shaftGeometry.setAttribute("aShaftParams", new InstancedBufferAttribute(new Float32Array(MAX_CHAMBER_APERTURES * 4), 4).setUsage(DynamicDrawUsage));
  shaftGeometry.setAttribute("aShaftFocus", new InstancedBufferAttribute(new Float32Array(MAX_CHAMBER_APERTURES), 1).setUsage(DynamicDrawUsage));
  const shaftUniforms = {
    uShaftColor: { value: new Color() },
    uCoreColor: { value: new Color() },
    uGroundLight: { value: 0 },
    uBeamDim: { value: 1 },
    uHoveredIndex: { value: -1 },
    uOriginalMode: { value: 0 },
    uFocusPass: { value: 0 }
  };
  const shaftMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: FrontSide,
    uniforms: shaftUniforms,
    vertexShader: `
      attribute vec4 aShaftParams;
      attribute float aShaftFocus;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vAlong;
      varying float vOpacity;
      varying float vViewDist;
      varying float vIndex;
      varying float vFocus;
      void main() {
        float along = clamp(position.y, 0.0, 1.0);
        float rad = mix(aShaftParams.x, aShaftParams.y, along);
        vec3 localPos = vec3(position.x * rad, along, position.z * rad);
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(localPos, 1.0);
        vec3 localN = normalize(vec3(normal.x, 0.0, normal.z));
        vViewNormal = normalize(normalMatrix * mat3(instanceMatrix) * localN);
        vViewDir = normalize(-mvPos.xyz);
        vViewDist = -mvPos.z;
        vAlong = along;
        vOpacity = aShaftParams.z;
        vIndex = aShaftParams.w;
        vFocus = aShaftFocus;
        gl_Position = projectionMatrix * mvPos;
      }`,
    fragmentShader: `
      uniform vec3 uShaftColor;
      uniform vec3 uCoreColor;
      uniform float uGroundLight;
      uniform float uBeamDim;
      uniform float uHoveredIndex;
      uniform float uOriginalMode;
      uniform float uFocusPass;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vAlong;
      varying float vOpacity;
      varying float vViewDist;
      varying float vIndex;
      varying float vFocus;
      void main() {
        float hovered = (uHoveredIndex >= -0.5 && abs(vIndex - uHoveredIndex) < 0.5) ? 1.0 : 0.0;
        if (uFocusPass > 0.5) {
          bool isFocused = hovered > 0.5 || vFocus > 0.5;
          if (uFocusPass < 1.5 && isFocused) discard;
          if (uFocusPass > 1.5 && !isFocused) discard;
        }
        vec3 n = normalize(vViewNormal);
        vec3 v = normalize(vViewDir);
        float edge = pow(clamp(abs(dot(n, v)), 0.0, 1.0), 1.85);
        float startFade = smoothstep(0.0, 0.12, vAlong);
        float endFade = pow(clamp(1.0 - vAlong, 0.0, 1.0), 1.40);
        float nearCam = smoothstep(18.0, 95.0, vViewDist);
        float restBase = mix(mix(0.145, 0.175, uGroundLight), mix(0.115, 0.165, uGroundLight), uOriginalMode);
        float baseAlpha = restBase * mix(1.0, 1.50, hovered);
        float dim = mix(uBeamDim, 1.0, hovered);
        float a = edge * startFade * endFade * nearCam * vOpacity * dim * baseAlpha;
        if (a < 0.002) discard;
        vec3 darkShaft = mix(uShaftColor, uCoreColor, (1.0 - vAlong) * mix(0.52, 0.72, hovered));
        vec3 paperShaft = mix(uShaftColor, uCoreColor, 0.45 + (1.0 - vAlong) * mix(0.32, 0.48, hovered));
        vec3 col = mix(darkShaft, paperShaft, uGroundLight);
        gl_FragColor = vec4(col, clamp(a, 0.0, mix(0.36, 0.50, hovered)));
        #include <colorspace_fragment>
      }`
  });
  const shaftMesh = configureChamberMesh(new InstancedMesh(shaftGeometry, shaftMaterial, MAX_CHAMBER_APERTURES), "Spatial chamber shafts", 10);
  shaftMesh.count = 0;
  shaftMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(shaftMesh);

  // Working scratch objects reused across syncs and picking (zero per-sync GC churn).
  const tmpMatrix = new Matrix4();
  const tmpPos = new Vector3();
  const tmpScale = new Vector3();
  const tmpQuat = new Quaternion();
  const tmpDir = new Vector3();
  const tmpUp = new Vector3(0, 1, 0);
  const tmpAltUp = new Vector3(0, 0, 1);
  const tmpAxisX = new Vector3();
  const tmpAxisY = new Vector3();
  const tmpBasis = new Matrix4();
  let skyDir: readonly [number, number, number] = [-0.38, 0.86, 0.48];
  let originalMode = false;
  let pureOpticalMode = false;
  let currentFocusPass: 0 | 1 | 2 = 0;

  /** Right-handed orthonormal basis `(axisX, axisY, dir)` matching `PlaneGeometry(1, 1)` facing inward along `normal`. */
  const apertureBasis = (normal: readonly [number, number, number]): void => {
    tmpDir.set(normal[0], normal[1], normal[2]).normalize();
    const refUp = Math.abs(tmpDir.y) > 0.92 ? tmpAltUp : tmpUp;
    tmpAxisX.crossVectors(refUp, tmpDir).normalize();
    tmpAxisY.crossVectors(tmpDir, tmpAxisX).normalize();
  };

  const applyPalette = (): void => {
    const rig = spatialLightRig(currentPalette, currentSky);
    const tokens = chamberPaletteTokens(currentPalette, currentSky);
    skyDir = rig.directionalPosition;
    const lightFlag = tokens.lightGround ? 1 : 0;

    shellUniforms.uGroundLight.value = lightFlag;
    shellUniforms.uIsDay.value = currentSky === "sun" ? 1 : 0;
    shellUniforms.uFloorColor.value.set(tokens.floorColor);
    shellUniforms.uWallColor.value.set(tokens.wallColor);
    shellUniforms.uWallLitColor.value.set(tokens.wallLitColor);
    shellUniforms.uSeamColor.value.set(tokens.seamColor);
    shellUniforms.uApertureWashColor.value.set(tokens.apertureWashColor);
    shellUniforms.uKeyLightDir.value.set(skyDir[0], skyDir[1], skyDir[2]).normalize();

    shadowUniforms.uShadowColor.value.set(tokens.shadowColor);
    shadowUniforms.uGroundLight.value = lightFlag;

    apertureUniforms.uCoreColor.value.set(tokens.apertureCoreColor);
    apertureUniforms.uWashColor.value.set(tokens.apertureWashColor);
    apertureUniforms.uSeamColor.value.set(tokens.seamColor);
    apertureUniforms.uGroundLight.value = lightFlag;

    shaftUniforms.uShaftColor.value.set(tokens.shaftColor);
    shaftUniforms.uCoreColor.value.set(tokens.apertureCoreColor);
    shaftUniforms.uGroundLight.value = lightFlag;
  };

  const clearHover = (): void => {
    hoveredIndex = -1;
    apertureUniforms.uHoveredIndex.value = -1;
    shaftUniforms.uHoveredIndex.value = -1;
  };

  const rebuild = (): void => {
    shellUniforms.uIsDrum.value = currentShape === "drum" ? 1 : 0;
    shadowUniforms.uIsDrum.value = currentShape === "drum" ? 1 : 0;

    const wantGeom = currentShape === "drum" ? drumGeometry : cuboidGeometry;
    if (shellMesh.geometry !== wantGeom) shellMesh.geometry = wantGeom;

    const bounds = currentStyle === "off" ? null : computeChamberBounds(lastInput.bodies, currentShape);
    currentBounds = bounds;
    if (!bounds) {
      currentApertures = [];
      clearHover();
      shadowCount = footprintCount = openingCount = apertureCount = shaftCount = 0;
      openingLight = 0;
      shellUniforms.uOpeningLight.value = 0;
      shellUniforms.uFootprintCount.value = 0;
      shellMesh.visible = shadowMesh.visible = apertureMesh.visible = shaftMesh.visible = false;
      shadowMesh.count = apertureMesh.count = shaftMesh.count = 0;
      return;
    }

    // 1. Place the BackSide cutaway shell and scale interior ambient light by distinct visible openings (`n / (n + 3)`).
    openingCount = countDistinctDoorways(lastInput.doorways);
    openingLight = chamberOpeningLight(openingCount);
    shellUniforms.uOpeningLight.value = openingLight;
    const footprints = computeClusterFootprints(lastInput.bodies, bounds, MAX_CHAMBER_FOOTPRINTS);
    footprintCount = footprints.length;
    shellUniforms.uFootprintCount.value = footprintCount;
    for (let i = 0; i < footprintCount; i++) {
      const fp = footprints[i];
      shellUniforms.uFootprints.value[i].set(fp.x, fp.z, fp.radius, fp.alpha);
    }
    for (let i = footprintCount; i < MAX_CHAMBER_FOOTPRINTS; i++) {
      shellUniforms.uFootprints.value[i].set(0, 0, 1, 0);
    }
    shellMesh.position.set(bounds.cx, bounds.floorY, bounds.cz);
    shellMesh.scale.set(bounds.halfW, bounds.height, bounds.halfD);
    shellMesh.updateMatrixWorld();
    shellMesh.visible = currentFocusPass !== 2;

    // 2. Upload analytical contact shadows.
    const shadows = computeContactShadows(lastInput.bodies, bounds, currentStyle, skyDir, MAX_CHAMBER_SHADOWS);
    shadowCount = shadows.length;
    shadowUniforms.uCenter.value.set(bounds.cx, bounds.floorY, bounds.cz);
    shadowUniforms.uHalf.value.set(bounds.halfW, bounds.height, bounds.halfD);
    const shadowInfoAttr = shadowMesh.geometry.getAttribute("aShadowInfo") as InstancedBufferAttribute;
    const shadowY = bounds.floorY + 0.15;
    for (let i = 0; i < shadows.length; i++) {
      const s = shadows[i];
      tmpPos.set(s.x, shadowY, s.z);
      tmpQuat.identity();
      tmpScale.set(s.radius, 1, s.radius);
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      shadowMesh.setMatrixAt(i, tmpMatrix);
      shadowInfoAttr.setXY(i, s.opacity, s.softness);
    }
    shadowMesh.count = shadowCount;
    shadowMesh.visible = shadowCount > 0 && currentFocusPass !== 2;
    if (shadowCount > 0) {
      shadowMesh.instanceMatrix.needsUpdate = true;
      shadowInfoAttr.needsUpdate = true;
    }

    // 3. Upload grouped wall-anchored doorway apertures and volumetric light shafts.
    const clusters = clusterDoorwayLoci(lastInput.doorways, bounds, MAX_CHAMBER_APERTURES);
    const apertures = computeChamberApertures(clusters, bounds, currentStyle, skyDir);
    currentApertures = apertures;
    if (hoveredIndex >= apertures.length) clearHover();
    apertureCount = apertures.length;
    shaftCount = apertures.length;

    // Separate physical resting visibility from explicit hover/path isolation:
    // Resting frontier shells keep legible shafts without requiring hover, while active hover/path isolation
    // calms unrelated shafts cleanly. Original mode reproduces the pre-fix dimming behavior for A/B study.
    let beamDim: number;
    if (originalMode) {
      const anyActiveDoorway = clusters.some(c => c.opacity > ACTIVE_OPACITY_FLOOR);
      beamDim = lastInput.dimmingActive && !anyActiveDoorway ? 0.24 : 1.0;
    } else if (pureOpticalMode) {
      beamDim = 1.0;
    } else if (lastInput.attentionIsolated) {
      const anyAttendedDoorway = clusters.some(c => c.opacity > 0.22);
      beamDim = anyAttendedDoorway ? 1.0 : 0.42;
    } else {
      beamDim = 1.0;
    }
    apertureUniforms.uBeamDim.value = beamDim;
    shaftUniforms.uBeamDim.value = beamDim;

    const apertureInfoAttr = apertureMesh.geometry.getAttribute("aApertureInfo") as InstancedBufferAttribute;
    const shaftParamsAttr = shaftMesh.geometry.getAttribute("aShaftParams") as InstancedBufferAttribute;
    const shaftFocusAttr = shaftMesh.geometry.getAttribute("aShaftFocus") as InstancedBufferAttribute;

    for (let i = 0; i < apertures.length; i++) {
      const ap = apertures[i];
      const alpha = originalMode
        ? Math.max(0.25, ap.opacity)
        : pureOpticalMode
          ? Math.max(0.88, ap.opacity)
          : lastInput.attentionIsolated
            ? (ap.opacity > 0.22 ? Math.max(0.76, ap.opacity) : 0.24)
            : Math.max(0.76, ap.opacity);
      const inFocus = ap.opacity >= 0.45 ? 1 : 0;

      tmpPos.set(
        ap.anchor[0] + ap.normal[0] * APERTURE_WALL_INSET,
        ap.anchor[1] + ap.normal[1] * APERTURE_WALL_INSET,
        ap.anchor[2] + ap.normal[2] * APERTURE_WALL_INSET
      );
      apertureBasis(ap.normal);
      tmpBasis.makeBasis(tmpAxisX, tmpAxisY, tmpDir);
      tmpQuat.setFromRotationMatrix(tmpBasis);
      tmpScale.set(ap.width, ap.height, 1);
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      apertureMesh.setMatrixAt(i, tmpMatrix);
      apertureInfoAttr.setXYZ(i, alpha, i, inFocus);

      // Orient tapered light shaft along `+Y` from wall aperture anchor to target doorway cluster.
      tmpPos.set(ap.anchor[0], ap.anchor[1], ap.anchor[2]);
      tmpDir.set(ap.target[0] - ap.anchor[0], ap.target[1] - ap.anchor[1], ap.target[2] - ap.anchor[2]);
      const length = tmpDir.length();
      if (length > 1e-4) {
        tmpDir.divideScalar(length);
        tmpQuat.setFromUnitVectors(tmpUp, tmpDir);
        tmpScale.set(1, length, 1);
      } else {
        tmpQuat.identity();
        tmpScale.set(1, 0.001, 1);
      }
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      shaftMesh.setMatrixAt(i, tmpMatrix);
      shaftParamsAttr.setXYZW(i, ap.shaftStartRadius, ap.shaftEndRadius, alpha, i);
      shaftFocusAttr.setX(i, inFocus);
    }

    apertureMesh.count = apertureCount;
    apertureMesh.visible = apertureCount > 0;
    shaftMesh.count = shaftCount;
    shaftMesh.visible = shaftCount > 0;
    if (apertureCount > 0) {
      apertureMesh.instanceMatrix.needsUpdate = true;
      apertureInfoAttr.needsUpdate = true;
    }
    if (shaftCount > 0) {
      shaftMesh.instanceMatrix.needsUpdate = true;
      shaftParamsAttr.needsUpdate = true;
      shaftFocusAttr.needsUpdate = true;
    }
  };

  applyPalette();

  return {
    style: () => currentStyle,
    setStyle(style: string): boolean {
      const normalized = normalizeChamberStyle(style);
      if (normalized === currentStyle) return false;
      currentStyle = normalized;
      rebuild();
      return true;
    },
    shape: () => currentShape,
    setShape(shape: ChamberShape): boolean {
      if (shape === currentShape) return false;
      currentShape = shape;
      rebuild();
      return true;
    },
    setPalette(palette: Palette, sky: WorldSky): void {
      currentPalette = palette;
      currentSky = sky;
      applyPalette();
      if (currentStyle !== "off" && lastInput.bodies.length > 0) rebuild();
    },
    sync(input: ChamberSceneInput): void {
      lastInput = input;
      rebuild();
    },
    setInteractive(interactive: boolean): void {
      isInteractive = Boolean(interactive);
      apertureUniforms.uInteractive.value = isInteractive ? 1 : 0;
      if (!isInteractive) clearHover();
    },
    setHoveredAperture(index: number): boolean {
      const next = Number.isInteger(index) && index >= 0 && index < currentApertures.length ? index : -1;
      if (next === hoveredIndex) return false;
      hoveredIndex = next;
      apertureUniforms.uHoveredIndex.value = next;
      shaftUniforms.uHoveredIndex.value = next;
      return true;
    },
    setOriginalMode(original: boolean): void {
      const next = Boolean(original);
      if (next === originalMode) return;
      originalMode = next;
      shaftUniforms.uOriginalMode.value = next ? 1 : 0;
      if (currentStyle !== "off" && lastInput.bodies.length > 0) rebuild();
    },
    setPureOpticalMode(pure: boolean): void {
      const next = Boolean(pure);
      if (next === pureOpticalMode) return;
      pureOpticalMode = next;
      if (currentStyle !== "off" && lastInput.bodies.length > 0) rebuild();
    },
    setFocusPass(pass: 0 | 1 | 2): void {
      if (pass === currentFocusPass) return;
      currentFocusPass = pass;
      apertureUniforms.uFocusPass.value = pass;
      shaftUniforms.uFocusPass.value = pass;
      shellMesh.visible = currentBounds !== null && pass !== 2;
      shadowMesh.visible = currentBounds !== null && shadowCount > 0 && pass !== 2;
    },
    pickAperture(raycaster: Raycaster, camera: Camera): ChamberPickedAperture | null {
      if (!isInteractive || currentStyle === "off" || currentApertures.length === 0) return null;
      const origin = raycaster.ray.origin;
      const rayDir = raycaster.ray.direction;
      const camPos = camera.position;
      let best: ChamberPickedAperture | null = null;
      let bestDist = Infinity;

      for (let i = 0; i < currentApertures.length; i++) {
        const ap = currentApertures[i];
        const nx = ap.normal[0];
        const ny = ap.normal[1];
        const nz = ap.normal[2];
        // Match fragment back-face culling (`if (!gl_FrontFacing) discard;`): vanished front-wall doors are never pickable.
        const camDot = (camPos.x - ap.anchor[0]) * nx + (camPos.y - ap.anchor[1]) * ny + (camPos.z - ap.anchor[2]) * nz;
        if (!(camDot > 0)) continue;

        const denom = rayDir.x * nx + rayDir.y * ny + rayDir.z * nz;
        if (!(denom < -1e-6)) continue;

        const px = ap.anchor[0] + nx * APERTURE_WALL_INSET;
        const py = ap.anchor[1] + ny * APERTURE_WALL_INSET;
        const pz = ap.anchor[2] + nz * APERTURE_WALL_INSET;
        const t = ((px - origin.x) * nx + (py - origin.y) * ny + (pz - origin.z) * nz) / denom;
        if (!(t > 0) || t < raycaster.near || t > raycaster.far || t >= bestDist) continue;

        const hx = origin.x + rayDir.x * t - px;
        const hy = origin.y + rayDir.y * t - py;
        const hz = origin.z + rayDir.z * t - pz;

        apertureBasis(ap.normal);
        const localX = hx * tmpAxisX.x + hy * tmpAxisX.y + hz * tmpAxisX.z;
        const localY = hx * tmpAxisY.x + hy * tmpAxisY.y + hz * tmpAxisY.z;
        const halfW = ap.width * 0.5;
        const halfH = ap.height * 0.5;
        if (!(halfW > 0) || !(halfH > 0)) continue;
        if (Math.abs(localX) / halfW <= 0.85 && Math.abs(localY) / halfH <= 0.92) {
          bestDist = t;
          best = {
            index: i,
            anchor: ap.anchor,
            normal: ap.normal,
            fileIds: ap.fileIds,
            count: ap.count,
            distance: t
          };
        }
      }
      return best;
    },
    getApertures: () => currentApertures,
    getState(): SpatialChamberState {
      const drawCalls =
        (shellMesh.visible ? 1 : 0) +
        (shadowMesh.visible ? 1 : 0) +
        (apertureMesh.visible ? 1 : 0) +
        (shaftMesh.visible ? 1 : 0);
      return {
        style: currentStyle,
        shape: currentShape,
        sky: currentSky,
        visible: shellMesh.visible,
        interactive: isInteractive,
        hoveredAperture: hoveredIndex,
        bounds: currentBounds ? { ...currentBounds } : null,
        shadowCount,
        footprintCount,
        openingCount,
        openingLight,
        apertureCount,
        shaftCount,
        drawCalls
      };
    },
    dispose(): void {
      for (const mesh of [shellMesh, shadowMesh, apertureMesh, shaftMesh]) {
        mesh.removeFromParent();
      }
      shadowMesh.dispose();
      apertureMesh.dispose();
      shaftMesh.dispose();
      cuboidGeometry.dispose();
      drumGeometry.dispose();
      shadowGeometry.dispose();
      apertureGeometry.dispose();
      shaftGeometry.dispose();
      shellMaterial.dispose();
      shadowMaterial.dispose();
      apertureMaterial.dispose();
      shaftMaterial.dispose();
    }
  };
}

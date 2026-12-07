/**
 * World-primitive architectural chamber for the 3D Local Map (2026-12-07).
 *
 * Grounds the 3D Local Map inside the same shape primitive chosen in the World Map (`"cube"`, `"tile"`, or `"drum"`),
 * with:
 * 1. **Back-face-culled walls + grounded floor (1 draw call):** `THREE.BackSide` open-top cuboid or 48-segment drum
 *    whose front walls automatically vanish as the camera orbits, with `fwidth`-antialiased architectural seams and
 *    optional subtle drafting grid.
 * 2. **Analytical height-aware contact shadows (1 draw call):** instanced Gaussian floor shadows under major spheres
 *    and shells, expanding and softening with elevation above `floorY` (and shifting along the World Map sky vector in
 *    `"terrarium"`), clipped cleanly to the primitive footprint. Zero shadow maps.
 * 3. **Motivated exterior doorway apertures (1 draw call, 0 when no doorways):** clustered exterior doorway openings
 *    punched on the primitive's walls (or upper skylight rim in `"terrarium"`), automatically hidden on vanished front
 *    walls so they never obstruct the foreground graph.
 * 4. **Volumetric doorway light shafts (1 draw call, 0 when no doorways):** soft Fresnel-feathered volumetric beams
 *    linking wall apertures to sunlit/moonlit doorway clusters (short grazing spill in `"plinth"`, physically
 *    collimated parallel beams along the World Map sky vector in `"terrarium"`).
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
  type Scene
} from "three";

import { activePalette, channels, groundKey, type Palette } from "../palette";
import { spatialLightRig, type ChamberShape, type WorldSky } from "./forceGraphLighting";

export type { ChamberShape } from "./forceGraphLighting";

/** Visual variation for the 3D Local Map's architectural chamber. */
export type ChamberStyle = "drafting" | "plinth" | "open-horizon" | "terrarium" | "off";

/** All supported chamber visual variations in comparison order. */
export const CHAMBER_STYLES: readonly ChamberStyle[] = ["drafting", "plinth", "open-horizon", "terrarium", "off"];

/** All supported World Map room shape primitives. */
export const CHAMBER_SHAPES: readonly ChamberShape[] = ["cube", "tile", "drum"];

/** Default chamber style (calm, physically collimated World Map optics; evaluated across Graphite Vivid & Paper). */
export const DEFAULT_CHAMBER_STYLE: ChamberStyle = "terrarium";

/** Default World Map room primitive when no board shape is active. */
export const DEFAULT_CHAMBER_SHAPE: ChamberShape = "cube";

/** Maximum instanced analytical contact shadows drawn on the floor. */
export const MAX_CHAMBER_SHADOWS = 256;

/** Maximum grouped doorway apertures and light shafts drawn per scene. */
export const MAX_CHAMBER_APERTURES = 12;

/** Minimum sphere/body opacity considered active (un-dimmed) when gauging hover dimming. */
const ACTIVE_OPACITY_FLOOR = 0.35;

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
}

/** One visible doorway point (free sphere or interior shell file) sourcing an exterior aperture & shaft. */
export interface ChamberDoorwayPoint {
  x: number;
  y: number;
  z: number;
  radius: number;
  opacity: number;
}

/** Settled scene geometry summary fed from `forceGraphBatches` when positions or membership change. */
export interface ChamberSceneInput {
  bodies: readonly ChamberBody[];
  doorways: readonly ChamberDoorwayPoint[];
  /** True when hover/selection dimming is active in the scene. */
  dimmingActive: boolean;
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

/** One spatially clustered doorway locus producing an exterior aperture and shaft. */
export interface ChamberDoorwayCluster {
  x: number;
  y: number;
  z: number;
  radius: number;
  count: number;
  opacity: number;
}

/** One computed architectural doorway aperture and its light-shaft target. */
export interface ChamberAperture {
  /** World-space point flush on the exterior wall or skylight rim. */
  anchor: readonly [number, number, number];
  /** Unit normal pointing inward into the room (or `+Y` for open-top skylights). */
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
  /** True when a collimated sky ray exits through the open top ceiling plane. */
  isSkylight: boolean;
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
  bounds: ChamberBounds | null;
  shadowCount: number;
  apertureCount: number;
  shaftCount: number;
  drawCalls: number;
}

/** Controller returned by {@link createSpatialChamber} and owned by `SpatialRenderer`. */
export interface SpatialChamber {
  style(): ChamberStyle;
  setStyle(style: ChamberStyle): boolean;
  shape(): ChamberShape;
  setShape(shape: ChamberShape): boolean;
  setPalette(palette: Palette, sky: WorldSky): void;
  sync(input: ChamberSceneInput): void;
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
 * Deterministically coalesce visible doorway nodes into at most `maxClusters` grouped architectural window loci so
 * repositories with dozens of CLI scripts or routes produce clean, legible architectural openings rather than beam clutter.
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
  valid.sort((a, b) => a.x - b.x || a.y - b.y || a.z - b.z || b.radius - a.radius);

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
  }

  const accs: Acc[] = [];
  for (let i = 0; i < valid.length; i++) {
    const d = valid[i];
    const r = Math.max(3, Number.isFinite(d.radius) ? d.radius : 4);
    const w = Math.max(0.2, d.opacity) * r;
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
    } else {
      accs.push({
        sumX: d.x * w,
        sumY: d.y * w,
        sumZ: d.z * w,
        weight: w,
        maxRadius: r,
        maxOpacity: d.opacity,
        count: 1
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
    accs.splice(pairB, 1);
  }

  return accs
    .map(c => ({
      x: c.sumX / c.weight,
      y: c.sumY / c.weight,
      z: c.sumZ / c.weight,
      radius: c.maxRadius * (1 + 0.14 * Math.min(4, Math.log2(c.count))),
      count: c.count,
      opacity: c.maxOpacity
    }))
    .sort((a, b) => b.count - a.count || a.x - b.x || a.z - b.z);
}

/** Normalize a 3D direction tuple safely. */
function normalizeTuple(dir: readonly [number, number, number]): [number, number, number] {
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (!(len > 1e-6)) return [0, 1, 0];
  return [dir[0] / len, dir[1] / len, dir[2] / len];
}

/**
 * Intersect a ray starting at `(px, py, pz)` along normalized direction `(dx, dy, dz)` (`dy > 0`) with the interior of
 * the cuboid or drum chamber, returning the exact wall or ceiling-rim anchor point and inward normal.
 */
function intersectChamberRay(
  px: number,
  py: number,
  pz: number,
  dx: number,
  dy: number,
  dz: number,
  bounds: ChamberBounds
): { anchor: [number, number, number]; normal: [number, number, number]; isSkylight: boolean } {
  const ty = dy > 1e-6 ? Math.max(0, (bounds.ceilingY - py) / dy) : Infinity;

  if (bounds.shape === "drum") {
    const rx = px - bounds.cx;
    const rz = pz - bounds.cz;
    const a = dx * dx + dz * dz;
    let tWall = Infinity;
    if (a > 1e-8) {
      const b = 2 * (rx * dx + rz * dz);
      const c = rx * rx + rz * rz - bounds.radius * bounds.radius;
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const tPos = (-b + Math.sqrt(disc)) / (2 * a);
        if (tPos > 0) tWall = tPos;
      }
    }
    if (tWall <= ty && Number.isFinite(tWall)) {
      const ax = px + dx * tWall;
      const ay = Math.max(bounds.floorY + bounds.height * 0.12, Math.min(bounds.ceilingY - bounds.height * 0.08, py + dy * tWall));
      const az = pz + dz * tWall;
      const outX = ax - bounds.cx;
      const outZ = az - bounds.cz;
      const outLen = Math.hypot(outX, outZ) || 1;
      return {
        anchor: [ax, ay, az],
        normal: [-outX / outLen, 0, -outZ / outLen],
        isSkylight: false
      };
    }
    const tUse = Number.isFinite(ty) ? ty : 0;
    let ax = px + dx * tUse;
    let az = pz + dz * tUse;
    const radial = Math.hypot(ax - bounds.cx, az - bounds.cz);
    const maxR = bounds.radius * 0.92;
    if (radial > maxR && radial > 1e-6) {
      ax = bounds.cx + ((ax - bounds.cx) / radial) * maxR;
      az = bounds.cz + ((az - bounds.cz) / radial) * maxR;
    }
    return {
      anchor: [ax, bounds.ceilingY, az],
      normal: [0, 1, 0],
      isSkylight: true
    };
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

  const tMin = Math.min(tx, tz, ty);
  if (!Number.isFinite(tMin)) {
    return { anchor: [px, bounds.ceilingY, pz], normal: [0, 1, 0], isSkylight: true };
  }

  if (tMin === tx) {
    const ax = nx > 0 ? minX : maxX;
    const ay = Math.max(bounds.floorY + bounds.height * 0.14, Math.min(bounds.ceilingY - bounds.height * 0.08, py + dy * tx));
    const az = Math.max(minZ + 12, Math.min(maxZ - 12, pz + dz * tx));
    return { anchor: [ax, ay, az], normal: [nx, 0, 0], isSkylight: false };
  }
  if (tMin === tz) {
    const ax = Math.max(minX + 12, Math.min(maxX - 12, px + dx * tz));
    const ay = Math.max(bounds.floorY + bounds.height * 0.14, Math.min(bounds.ceilingY - bounds.height * 0.08, py + dy * tz));
    const az = nz > 0 ? minZ : maxZ;
    return { anchor: [ax, ay, az], normal: [0, 0, nz], isSkylight: false };
  }

  const ax = Math.max(minX + 14, Math.min(maxX - 14, px + dx * ty));
  const az = Math.max(minZ + 14, Math.min(maxZ - 14, pz + dz * ty));
  return { anchor: [ax, bounds.ceilingY, az], normal: [0, 1, 0], isSkylight: true };
}

/**
 * Compute exterior wall or skylight apertures and their volumetric shaft geometry for every grouped doorway cluster.
 * Returns an empty list when `clusters` is empty or `style === "off"`.
 */
export function computeChamberApertures(
  clusters: readonly ChamberDoorwayCluster[],
  bounds: ChamberBounds,
  style: ChamberStyle,
  skyDir: readonly [number, number, number]
): ChamberAperture[] {
  if (style === "off" || clusters.length === 0) return [];
  const [lx, ly, lz] = normalizeTuple(skyDir);
  const roomScale = Math.max(bounds.halfW, bounds.halfD) * 2;
  const baseWidth = Math.max(15, Math.min(48, roomScale * 0.054));
  const baseHeight = Math.max(24, Math.min(80, bounds.height * 0.155));
  const minX = bounds.cx - bounds.halfW;
  const maxX = bounds.cx + bounds.halfW;
  const minZ = bounds.cz - bounds.halfD;
  const maxZ = bounds.cz + bounds.halfD;

  const apertures: ChamberAperture[] = [];
  for (let i = 0; i < clusters.length; i++) {
    const cluster = clusters[i];
    const countBoost = 1 + 0.16 * Math.min(3.5, Math.log2(cluster.count));
    const width = baseWidth * countBoost;
    const height = baseHeight * (0.92 + 0.08 * countBoost);

    if (style === "terrarium") {
      // Physically collimated parallel rays along the single World Map sky vector `skyDir`.
      const hit = intersectChamberRay(cluster.x, cluster.y, cluster.z, lx, ly, lz, bounds);
      const shaftStartRadius = Math.max(10, width * (hit.isSkylight ? 0.56 : 0.48));
      const shaftEndRadius = Math.max(cluster.radius * 1.45, shaftStartRadius * 1.24);
      apertures.push({
        anchor: hit.anchor,
        normal: hit.normal,
        target: [cluster.x, cluster.y, cluster.z],
        width: hit.isSkylight ? width * 1.15 : width,
        height: hit.isSkylight ? width * 1.15 : height,
        shaftStartRadius,
        shaftEndRadius,
        count: cluster.count,
        opacity: cluster.opacity,
        isSkylight: hit.isSkylight
      });
      continue;
    }

    // Nearest exterior wall point on the cuboid or cylinder perimeter.
    let anchor: [number, number, number];
    let normal: [number, number, number];
    const wallY = Math.max(
      bounds.floorY + bounds.height * 0.18,
      Math.min(bounds.ceilingY - bounds.height * 0.15, cluster.y + bounds.height * 0.10)
    );

    if (bounds.shape === "drum") {
      const rx = cluster.x - bounds.cx;
      const rz = cluster.z - bounds.cz;
      const radial = Math.hypot(rx, rz);
      const ux = radial > 1e-5 ? rx / radial : lx;
      const uz = radial > 1e-5 ? rz / radial : lz;
      const uLen = Math.hypot(ux, uz) || 1;
      const ox = ux / uLen;
      const oz = uz / uLen;
      anchor = [bounds.cx + ox * bounds.radius, wallY, bounds.cz + oz * bounds.radius];
      normal = [-ox, 0, -oz];
    } else {
      const dLeft = Math.abs(cluster.x - minX);
      const dRight = Math.abs(maxX - cluster.x);
      const dBack = Math.abs(cluster.z - minZ);
      const dFront = Math.abs(maxZ - cluster.z);
      const nearest = Math.min(dLeft, dRight, dBack, dFront);
      const clampedX = Math.max(minX + width * 0.7, Math.min(maxX - width * 0.7, cluster.x));
      const clampedZ = Math.max(minZ + width * 0.7, Math.min(maxZ - width * 0.7, cluster.z));
      if (nearest === dLeft) {
        anchor = [minX, wallY, clampedZ];
        normal = [1, 0, 0];
      } else if (nearest === dRight) {
        anchor = [maxX, wallY, clampedZ];
        normal = [-1, 0, 0];
      } else if (nearest === dBack) {
        anchor = [clampedX, wallY, minZ];
        normal = [0, 0, 1];
      } else {
        anchor = [clampedX, wallY, maxZ];
        normal = [0, 0, -1];
      }
    }

    let target: [number, number, number] = [cluster.x, cluster.y, cluster.z];
    let shaftStartRadius = Math.max(9, width * 0.44);
    let shaftEndRadius = Math.max(cluster.radius * 1.45, shaftStartRadius * 1.48);

    if (style === "plinth") {
      // Short grazing doorway light spill right at the aperture — zero long fog cones across the room.
      const dx = cluster.x - anchor[0];
      const dy = cluster.y - anchor[1];
      const dz = cluster.z - anchor[2];
      const dist = Math.hypot(dx, dy, dz);
      const spillLength = Math.min(dist * 0.34, Math.max(48, roomScale * 0.14));
      const t = dist > 1e-4 ? spillLength / dist : 0;
      target = [anchor[0] + dx * t, anchor[1] + dy * t, anchor[2] + dz * t];
      shaftStartRadius = Math.max(10, width * 0.46);
      shaftEndRadius = shaftStartRadius * 1.55;
    }

    apertures.push({
      anchor,
      normal,
      target,
      width,
      height,
      shaftStartRadius,
      shaftEndRadius,
      count: cluster.count,
      opacity: cluster.opacity,
      isSkylight: false
    });
  }
  return apertures;
}

/**
 * Compute up to `maxShadows` height-aware analytical contact shadows on the chamber floor (`y = bounds.floorY`).
 * In `"terrarium"`, shadows project strictly opposite the World Map sky vector; other styles use a gentle contact bias.
 */
export function computeContactShadows(
  bodies: readonly ChamberBody[],
  bounds: ChamberBounds,
  style: ChamberStyle,
  skyDir: readonly [number, number, number],
  maxShadows: number = MAX_CHAMBER_SHADOWS
): ChamberShadow[] {
  const cap = Math.max(0, Math.min(MAX_CHAMBER_SHADOWS, Math.floor(maxShadows)));
  if (style === "off" || cap === 0 || bodies.length === 0) return [];

  const [lx, ly, lz] = normalizeTuple(skyDir);
  const safeLy = Math.max(0.35, ly);
  const shiftScale = style === "terrarium" ? 0.85 : style === "open-horizon" ? 0.10 : 0.18;
  const styleOpacityBoost = style === "plinth" ? 1.18 : style === "terrarium" ? 1.05 : 0.96;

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
    const heightFade = 1 / (1 + Math.pow(normH * 2.05, 1.45));
    const shadowRadius = Math.min(
      Math.max(bounds.halfW, bounds.halfD) * 0.45,
      body.radius * (1.85 + 2.35 * normH) + (6.0 + 16.0 * normH) * Math.sqrt(Math.max(4, body.radius) / 8)
    );
    const opacity = Math.min(0.95, body.opacity * heightFade * styleOpacityBoost);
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

  // Floor (`y = 0`, outward normal `-Y`).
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

/** Encode `ChamberStyle` into a numeric shader mode uniform. */
function styleCode(style: ChamberStyle): number {
  switch (style) {
    case "drafting": return 0;
    case "plinth": return 1;
    case "open-horizon": return 2;
    case "terrarium": return 3;
    default: return -1;
  }
}

/** Tag a chamber mesh so picking skips it and pixel-exact wire/sphere test oracles isolate it cleanly. */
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
 * Create the 4-draw-call World-Primitive architectural chamber (`shell`, `shadows`, `apertures`, `shafts`) attached
 * directly to `scene`.
 */
export function createSpatialChamber(
  scene: Scene,
  initialStyle: ChamberStyle = DEFAULT_CHAMBER_STYLE,
  initialShape: ChamberShape = DEFAULT_CHAMBER_SHAPE
): SpatialChamber {
  let currentStyle: ChamberStyle = initialStyle;
  let currentShape: ChamberShape = initialShape;
  let currentSky: WorldSky = "sun";
  let currentPalette: Palette = activePalette();
  let currentBounds: ChamberBounds | null = null;
  let lastInput: ChamberSceneInput = { bodies: [], doorways: [], dimmingActive: false };
  let shadowCount = 0;
  let apertureCount = 0;
  let shaftCount = 0;

  const cuboidGeometry = createOpenCuboidGeometry();
  const drumGeometry = createOpenDrumGeometry(48);

  // 1. Shell material: floor + BackSide primitive walls + anti-aliased seams + optional drafting grid.
  const shellUniforms = {
    uStyle: { value: styleCode(currentStyle) },
    uIsDrum: { value: currentShape === "drum" ? 1 : 0 },
    uGroundLight: { value: 0 },
    uFloorColor: { value: new Color() },
    uWallColor: { value: new Color() },
    uWallLitColor: { value: new Color() },
    uSeamColor: { value: new Color() },
    uKeyLightDir: { value: new Vector3(-0.38, 0.86, 0.48).normalize() },
    uHalfSize: { value: new Vector3(120, 140, 120) }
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
      void main() {
        vUv = uv;
        vPart = aPart;
        vOutwardNormal = normalize(normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uStyle;
      uniform float uIsDrum;
      uniform float uGroundLight;
      uniform vec3 uFloorColor;
      uniform vec3 uWallColor;
      uniform vec3 uWallLitColor;
      uniform vec3 uSeamColor;
      uniform vec3 uKeyLightDir;
      uniform vec3 uHalfSize;
      varying vec2 vUv;
      varying float vPart;
      varying vec3 vOutwardNormal;

      float hairline(float dist, float widthPx) {
        float fw = max(fwidth(dist), 0.0005);
        return 1.0 - smoothstep(fw * (widthPx * 0.35), fw * (widthPx * 1.15), dist);
      }

      void main() {
        if (uStyle < -0.5) discard;
        // Because the mesh uses BackSide, inward-facing surface normal is the negation of outward geometry normal.
        vec3 inwardN = -normalize(vOutwardNormal);

        if (vPart < 0.5) {
          // Floor slab.
          float edgeDist;
          float gridLine = 0.0;
          float radialNorm;
          if (uIsDrum > 0.5) {
            vec2 centered = (vUv - 0.5) * 2.0;
            radialNorm = length(centered);
            if (radialNorm > 1.0) discard;
            edgeDist = 1.0 - radialNorm;
            if (uStyle < 0.5) {
              // Drafting style: delicate concentric rings + 4 cardinal axes on drum floor.
              float ringVal = fract(radialNorm * 4.0);
              float ringDist = min(ringVal, 1.0 - ringVal);
              float rings = hairline(ringDist, 1.05) * smoothstep(0.06, 0.20, radialNorm) * (1.0 - smoothstep(0.88, 0.99, radialNorm));
              float axisX = hairline(abs(centered.x), 1.0);
              float axisZ = hairline(abs(centered.y), 1.0);
              float diag1 = hairline(abs(centered.x - centered.y) * 0.7071, 0.9);
              float diag2 = hairline(abs(centered.x + centered.y) * 0.7071, 0.9);
              float axes = max(max(axisX, axisZ), 0.55 * max(diag1, diag2)) * (1.0 - smoothstep(0.86, 0.99, radialNorm));
              gridLine = max(rings, axes * 0.85);
            }
          } else {
            vec2 centered = abs(vUv - 0.5) * 2.0;
            radialNorm = max(centered.x, centered.y);
            edgeDist = 1.0 - radialNorm;
            if (uStyle < 0.5) {
              // Drafting style: quiet architectural measurement grid fading smoothly toward the border.
              vec2 g = vUv * 8.0;
              vec2 d = min(fract(g), 1.0 - fract(g));
              float gx = hairline(d.x, 1.0);
              float gy = hairline(d.y, 1.0);
              float innerMask = smoothstep(0.0, 0.08, edgeDist);
              float centerWeight = 1.0 - 0.35 * smoothstep(0.55, 0.98, radialNorm);
              gridLine = max(gx, gy) * innerMask * centerWeight;
            }
          }

          float border = hairline(edgeDist, uStyle > 0.5 && uStyle < 1.5 ? 1.5 : 1.25);
          // Subtle directional warmth across the floor from the World Map sky key light.
          vec2 floorDir = (vUv - 0.5) * 2.0;
          float lightGrad = clamp(0.5 + 0.5 * dot(floorDir, normalize(uKeyLightDir.xz + vec2(0.0001))), 0.0, 1.0);
          vec3 floorCol = mix(uFloorColor, uWallLitColor, mix(0.18, 0.28, uGroundLight) * lightGrad);

          float floorAlpha;
          if (uStyle < 0.5) {
            // drafting: quiet tonal measurement ground
            floorAlpha = mix(0.72, 0.78, uGroundLight);
          } else if (uStyle < 1.5) {
            // plinth: firmer matte architectural slab
            floorAlpha = mix(0.94, 0.94, uGroundLight);
          } else if (uStyle < 2.5) {
            // open-horizon: clean grounded footprint plate
            floorAlpha = mix(0.80, 0.84, uGroundLight);
          } else {
            // terrarium: calm matte shadow-receiving floor
            floorAlpha = mix(0.86, 0.88, uGroundLight);
          }

          float gridAlpha = gridLine * mix(0.14, 0.18, uGroundLight);
          float borderAlpha = border * (uStyle > 1.5 && uStyle < 2.5 ? mix(0.36, 0.42, uGroundLight) : mix(0.24, 0.30, uGroundLight));
          float inkAlpha = max(gridAlpha, borderAlpha);
          vec3 outCol = mix(floorCol, uSeamColor, clamp(inkAlpha / max(floorAlpha, 0.25), 0.0, 0.72));
          float outAlpha = clamp(max(floorAlpha, inkAlpha), 0.0, 0.96);
          gl_FragColor = vec4(outCol, outAlpha);
          #include <colorspace_fragment>
          return;
        }

        // Vertical interior walls (rendered via BackSide so front walls vanish cleanly during orbit).
        float h = clamp(vUv.y, 0.0, 1.0);
        float wallLight = clamp(0.5 + 0.5 * dot(inwardN, uKeyLightDir), 0.0, 1.0);
        vec3 wallCol = mix(uWallColor, uWallLitColor, wallLight * mix(0.90, 0.95, uGroundLight));

        float cornerDist;
        if (uIsDrum > 0.5) {
          float q = fract(vUv.x * 4.0);
          cornerDist = min(q, 1.0 - q);
        } else {
          cornerDist = min(vUv.x, 1.0 - vUv.x);
        }
        float cornerSeam = hairline(cornerDist, 1.15);
        float baseSeam = hairline(h, 1.25);

        if (uStyle > 1.5 && uStyle < 2.5) {
          // open-horizon: ZERO filled wall panels — only whisper vertical corner/cardinal ticks rising near the floor.
          float tickFade = 1.0 - smoothstep(0.06, 0.16, h);
          float tick = cornerSeam * tickFade * mix(0.34, 0.40, uGroundLight);
          if (tick < 0.005) discard;
          gl_FragColor = vec4(uSeamColor, tick);
          #include <colorspace_fragment>
          return;
        }

        float topFade;
        float baseFill;
        float seamStrength;
        if (uStyle < 0.5) {
          // drafting: whisper cutaway walls fading gently toward open sky, crisp drafting seams.
          topFade = 1.0 - smoothstep(0.68, 1.0, h);
          baseFill = mix(0.58, 0.62, uGroundLight) * topFade;
          seamStrength = mix(0.22, 0.26, uGroundLight) * (1.0 - smoothstep(0.74, 1.0, h));
        } else if (uStyle < 1.5) {
          // plinth: frosted architectural vitrine walls strongest near the plinth base, dissolving upward.
          topFade = pow(1.0 - smoothstep(0.14, 0.90, h), 1.30);
          baseFill = mix(0.76, 0.78, uGroundLight) * topFade;
          seamStrength = mix(0.20, 0.26, uGroundLight) * (1.0 - smoothstep(0.45, 0.90, h));
        } else {
          // terrarium: quiet World-Map cutaway walls shaded cleanly by the single sky light, soft open upper rim.
          topFade = 1.0 - smoothstep(0.74, 1.0, h);
          baseFill = mix(0.68, 0.70, uGroundLight) * topFade;
          seamStrength = mix(0.20, 0.26, uGroundLight) * (1.0 - smoothstep(0.76, 1.0, h));
        }

        // Smooth cylindrical drum has no corner creases on its curved wall, only its floor-wall base seam.
        float seam = max(uIsDrum > 0.5 ? 0.0 : cornerSeam, baseSeam) * seamStrength;
        float outAlpha = clamp(max(baseFill, seam), 0.0, 0.90);
        if (outAlpha < 0.004) discard;
        vec3 outCol = mix(wallCol, uSeamColor, clamp(seam / max(outAlpha, 0.15), 0.0, 0.72));
        gl_FragColor = vec4(outCol, outAlpha);
        #include <colorspace_fragment>
      }`
  });

  const shellMesh = configureChamberMesh(new Mesh(cuboidGeometry, shellMaterial), "Spatial chamber shell", 1);
  scene.add(shellMesh);

  // 2. Contact shadows mesh: instanced soft analytical Gaussian shadows clipped cleanly to floor footprint.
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
        // Tight grounded contact core near the floor; silky broad diffuse penumbra for higher bodies (zero freckles).
        float coreWeight = mix(0.60, 0.16, smoothstep(0.05, 0.55, vSoftness));
        float core = exp(-3.6 * r2);
        float penumbra = exp(-1.55 * r2) * (1.0 - smoothstep(0.55, 1.0, sqrt(r2)));
        float strength = mix(0.74, 0.34, uGroundLight);
        float a = (coreWeight * core + (1.0 - coreWeight) * penumbra) * vAlpha * strength;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uShadowColor, clamp(a, 0.0, 0.76));
        #include <colorspace_fragment>
      }`
  });
  const shadowMesh = configureChamberMesh(new InstancedMesh(shadowGeometry, shadowMaterial, MAX_CHAMBER_SHADOWS), "Spatial chamber shadows", 2);
  shadowMesh.count = 0;
  shadowMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(shadowMesh);

  // 3. Exterior doorway apertures mesh: crisp recessed openings on visible interior walls (and open-top skylights).
  const apertureGeometry = new PlaneGeometry(1, 1);
  apertureGeometry.setAttribute("aApertureInfo", new InstancedBufferAttribute(new Float32Array(MAX_CHAMBER_APERTURES * 2), 2).setUsage(DynamicDrawUsage));
  const apertureUniforms = {
    uCoreColor: { value: new Color() },
    uWashColor: { value: new Color() },
    uSeamColor: { value: new Color() },
    uGroundLight: { value: 0 },
    uBeamDim: { value: 1 },
    uStyle: { value: styleCode(currentStyle) }
  };
  const apertureMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    uniforms: apertureUniforms,
    vertexShader: `
      attribute vec2 aApertureInfo;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSkylight;
      void main() {
        vUv = uv;
        vAlpha = aApertureInfo.x;
        vSkylight = aApertureInfo.y;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uWashColor;
      uniform vec3 uSeamColor;
      uniform float uGroundLight;
      uniform float uBeamDim;
      uniform float uStyle;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSkylight;

      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      void main() {
        // Wall apertures cull automatically on vanished front walls; open-top skylights stay visible from above.
        if (vSkylight < 0.5 && !gl_FrontFacing) discard;
        vec2 p = vUv * 2.0 - 1.0;
        if (vSkylight > 0.5) {
          float r = length(p);
          if (r > 1.0) discard;
          float ring = 1.0 - smoothstep(0.02, 0.08, abs(r - 0.58));
          float inner = (1.0 - smoothstep(0.0, 0.62, r)) * 0.26;
          float halo = (1.0 - smoothstep(0.42, 1.0, r)) * 0.14;
          float a = (inner + halo + ring * 0.26) * vAlpha * uBeamDim * mix(0.55, 0.50, uGroundLight);
          if (a < 0.004) discard;
          vec3 col = mix(uWashColor, uCoreColor, clamp(inner * 2.2 + ring * 0.5, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.52));
          #include <colorspace_fragment>
          return;
        }
        float d = sdRoundedBox(p, vec2(0.46, 0.66), 0.10);
        float fw = max(fwidth(d), 0.015);
        float inside = 1.0 - smoothstep(-fw, fw, d);
        float frame = 1.0 - smoothstep(0.0, fw * 2.0, abs(d));
        float glow = (1.0 - smoothstep(0.0, 0.44, max(d, 0.0))) * 0.24;
        float verticalGrad = smoothstep(-0.70, 0.72, p.y);
        vec3 openCol = mix(uWashColor, uCoreColor, 0.35 + 0.55 * verticalGrad);
        bool openHorizon = (uStyle > 1.5 && uStyle < 2.5);
        // Subtle architectural light reveal on solid walls; delicate hollow threshold frame in open-horizon.
        float fillStrength = openHorizon ? mix(0.11, 0.13, uGroundLight) : mix(0.28, 0.28, uGroundLight);
        float frameStrength = openHorizon ? mix(0.46, 0.52, uGroundLight) : mix(0.36, 0.44, uGroundLight);
        vec3 col = mix(uWashColor, openCol, inside);
        col = mix(col, mix(uCoreColor, uSeamColor, 0.45), frame * 0.65);
        float a = (inside * fillStrength * (0.65 + 0.35 * verticalGrad) + glow * mix(0.42, 0.34, uGroundLight) + frame * frameStrength) * vAlpha * uBeamDim;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.56));
        #include <colorspace_fragment>
      }`
  });
  const apertureMesh = configureChamberMesh(new InstancedMesh(apertureGeometry, apertureMaterial, MAX_CHAMBER_APERTURES), "Spatial chamber apertures", 3);
  apertureMesh.count = 0;
  apertureMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(apertureMesh);

  // 4. Volumetric light shafts mesh: open-ended FrontSide cones with smooth Fresnel silhouette feathering.
  const shaftGeometry = new CylinderGeometry(1, 1, 1, 18, 1, true);
  // Shift unit cylinder from y in [-0.5, +0.5] to y in [0, 1] (0 = aperture mouth, 1 = doorway target).
  shaftGeometry.translate(0, 0.5, 0);
  shaftGeometry.setAttribute("aShaftParams", new InstancedBufferAttribute(new Float32Array(MAX_CHAMBER_APERTURES * 4), 4).setUsage(DynamicDrawUsage));
  const shaftUniforms = {
    uShaftColor: { value: new Color() },
    uCoreColor: { value: new Color() },
    uGroundLight: { value: 0 },
    uBeamDim: { value: 1 },
    uStyle: { value: styleCode(currentStyle) }
  };
  const shaftMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: FrontSide,
    uniforms: shaftUniforms,
    vertexShader: `
      attribute vec4 aShaftParams;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vAlong;
      varying float vOpacity;
      varying float vViewDist;
      void main() {
        float along = clamp(position.y, 0.0, 1.0);
        float rad = mix(aShaftParams.x, aShaftParams.y, along);
        vec3 localPos = vec3(position.x * rad, along, position.z * rad);
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(localPos, 1.0);
        // Compute cone normal accounting for radial taper.
        vec3 localN = normalize(vec3(normal.x, 0.0, normal.z));
        vViewNormal = normalize(normalMatrix * mat3(instanceMatrix) * localN);
        vViewDir = normalize(-mvPos.xyz);
        vViewDist = -mvPos.z;
        vAlong = along;
        vOpacity = aShaftParams.z;
        gl_Position = projectionMatrix * mvPos;
      }`,
    fragmentShader: `
      uniform vec3 uShaftColor;
      uniform vec3 uCoreColor;
      uniform float uGroundLight;
      uniform float uBeamDim;
      uniform float uStyle;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vAlong;
      varying float vOpacity;
      varying float vViewDist;
      void main() {
        vec3 n = normalize(vViewNormal);
        vec3 v = normalize(vViewDir);
        float edge = pow(clamp(abs(dot(n, v)), 0.0, 1.0), 1.85);
        float startFade = smoothstep(0.0, 0.12, vAlong);
        float endPower = (uStyle > 0.5 && uStyle < 1.5) ? 2.15 : 1.40;
        float endFade = pow(clamp(1.0 - vAlong, 0.0, 1.0), endPower);
        float nearCam = smoothstep(18.0, 95.0, vViewDist);
        float baseAlpha;
        if (uStyle < 0.5) {
          // drafting: ultra-subtle architectural ray
          baseAlpha = mix(0.095, 0.12, uGroundLight);
        } else if (uStyle < 1.5) {
          // plinth: crisp short grazing light spill
          baseAlpha = mix(0.14, 0.16, uGroundLight);
        } else if (uStyle < 2.5) {
          // open-horizon: delicate perimeter shaft
          baseAlpha = mix(0.095, 0.12, uGroundLight);
        } else {
          // terrarium: clear collimated parallel sky shaft
          baseAlpha = mix(0.115, 0.135, uGroundLight);
        }
        float a = edge * startFade * endFade * nearCam * vOpacity * uBeamDim * baseAlpha;
        if (a < 0.002) discard;
        vec3 col = mix(uShaftColor, uCoreColor, (1.0 - vAlong) * 0.52);
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.34));
        #include <colorspace_fragment>
      }`
  });
  const shaftMesh = configureChamberMesh(new InstancedMesh(shaftGeometry, shaftMaterial, MAX_CHAMBER_APERTURES), "Spatial chamber shafts", 10);
  shaftMesh.count = 0;
  shaftMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(shaftMesh);

  // Working scratch objects reused across syncs (zero per-sync GC churn).
  const tmpMatrix = new Matrix4();
  const tmpPos = new Vector3();
  const tmpScale = new Vector3();
  const tmpQuat = new Quaternion();
  const tmpDir = new Vector3();
  const tmpUp = new Vector3(0, 1, 0);
  const tmpAltUp = new Vector3(0, 0, 1);
  const tmpAxisX = new Vector3();
  const tmpAxisZ = new Vector3();
  const tmpBasis = new Matrix4();
  let skyDir: readonly [number, number, number] = [-0.38, 0.86, 0.48];

  const applyPalette = (): void => {
    const rig = spatialLightRig(currentPalette, currentSky);
    const tokens = chamberPaletteTokens(currentPalette, currentSky);
    skyDir = rig.directionalPosition;
    const lightFlag = tokens.lightGround ? 1 : 0;

    shellUniforms.uGroundLight.value = lightFlag;
    shellUniforms.uFloorColor.value.set(tokens.floorColor);
    shellUniforms.uWallColor.value.set(tokens.wallColor);
    shellUniforms.uWallLitColor.value.set(tokens.wallLitColor);
    shellUniforms.uSeamColor.value.set(tokens.seamColor);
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

  const rebuild = (): void => {
    const code = styleCode(currentStyle);
    shellUniforms.uStyle.value = code;
    shellUniforms.uIsDrum.value = currentShape === "drum" ? 1 : 0;
    shadowUniforms.uIsDrum.value = currentShape === "drum" ? 1 : 0;
    apertureUniforms.uStyle.value = code;
    shaftUniforms.uStyle.value = code;

    const wantGeom = currentShape === "drum" ? drumGeometry : cuboidGeometry;
    if (shellMesh.geometry !== wantGeom) shellMesh.geometry = wantGeom;

    if (currentStyle === "off") {
      currentBounds = null;
      shadowCount = apertureCount = shaftCount = 0;
      shellMesh.visible = shadowMesh.visible = apertureMesh.visible = shaftMesh.visible = false;
      shadowMesh.count = apertureMesh.count = shaftMesh.count = 0;
      return;
    }

    const bounds = computeChamberBounds(lastInput.bodies, currentShape);
    currentBounds = bounds;
    if (!bounds) {
      shadowCount = apertureCount = shaftCount = 0;
      shellMesh.visible = shadowMesh.visible = apertureMesh.visible = shaftMesh.visible = false;
      shadowMesh.count = apertureMesh.count = shaftMesh.count = 0;
      return;
    }

    // 1. Place the BackSide cutaway shell.
    shellMesh.position.set(bounds.cx, bounds.floorY, bounds.cz);
    shellMesh.scale.set(bounds.halfW, bounds.height, bounds.halfD);
    shellMesh.updateMatrixWorld();
    shellMesh.visible = true;
    shellUniforms.uHalfSize.value.set(bounds.halfW, bounds.height, bounds.halfD);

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
    shadowMesh.visible = shadowCount > 0;
    if (shadowCount > 0) {
      shadowMesh.instanceMatrix.needsUpdate = true;
      shadowInfoAttr.needsUpdate = true;
    }

    // 3. Upload grouped doorway apertures and volumetric light shafts.
    const clusters = clusterDoorwayLoci(lastInput.doorways, bounds, MAX_CHAMBER_APERTURES);
    const apertures = computeChamberApertures(clusters, bounds, currentStyle, skyDir);
    shaftCount = apertures.length;

    // Gently calm light shafts when hover/selection dims the graph and no doorway is active.
    const anyActiveDoorway = clusters.some(c => c.opacity > ACTIVE_OPACITY_FLOOR);
    const beamDim = lastInput.dimmingActive && !anyActiveDoorway ? 0.24 : 1.0;
    apertureUniforms.uBeamDim.value = beamDim;
    shaftUniforms.uBeamDim.value = beamDim;

    const apertureInfoAttr = apertureMesh.geometry.getAttribute("aApertureInfo") as InstancedBufferAttribute;
    const shaftParamsAttr = shaftMesh.geometry.getAttribute("aShaftParams") as InstancedBufferAttribute;

    let drawnApertures = 0;
    for (let i = 0; i < apertures.length; i++) {
      const ap = apertures[i];
      // Draw aperture frames strictly where a beam pierces an actual wall; open-top skylight shafts fade
      // smoothly into the sky without hovering a detached oval quad in empty space.
      if (!ap.isSkylight) {
        const inset = 0.35;
        tmpPos.set(
          ap.anchor[0] + ap.normal[0] * inset,
          ap.anchor[1] + ap.normal[1] * inset,
          ap.anchor[2] + ap.normal[2] * inset
        );
        tmpDir.set(ap.normal[0], ap.normal[1], ap.normal[2]).normalize();
        const refUp = Math.abs(tmpDir.y) > 0.92 ? tmpAltUp : tmpUp;
        tmpAxisX.crossVectors(refUp, tmpDir).normalize();
        tmpAxisZ.crossVectors(tmpDir, tmpAxisX).normalize();
        tmpBasis.makeBasis(tmpAxisX, tmpAxisZ, tmpDir);
        tmpQuat.setFromRotationMatrix(tmpBasis);
        tmpScale.set(ap.width, ap.height, 1);
        tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
        apertureMesh.setMatrixAt(drawnApertures, tmpMatrix);
        apertureInfoAttr.setXY(drawnApertures, Math.max(0.25, ap.opacity), 0);
        drawnApertures++;
      }

      // Orient tapered light shaft along `+Y` from aperture anchor to target cluster.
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
      shaftParamsAttr.setXYZW(i, ap.shaftStartRadius, ap.shaftEndRadius, Math.max(0.25, ap.opacity), ap.isSkylight ? 1 : 0);
    }

    apertureCount = drawnApertures;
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
    }
  };

  applyPalette();

  return {
    style: () => currentStyle,
    setStyle(style: ChamberStyle): boolean {
      if (style === currentStyle) return false;
      currentStyle = style;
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
        bounds: currentBounds ? { ...currentBounds } : null,
        shadowCount,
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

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
import { createSpatialLightingUniforms, MAX_WINDOW_ANCHORS, ROOM_LIGHT_PARS, ROOM_LIGHT_VERTEX_PARS, roomLightUniforms, spatialLightRig, type SpatialLightingUniforms, type WorldSky } from "./forceGraphLighting";
import { strikes, sunWay, type ChamberBounds, type ChamberShape } from "./roomLight";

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

/** Normalize any persisted or legacy chamber style string cleanly to `"terrarium"` or `"off"`. */
export function normalizeChamberStyle(style: string | undefined | null): ChamberStyle {
  return style === "off" ? "off" : "terrarium";
}

/** Small inward inset placing each wall aperture quad flush in front of its interior wall to avoid coplanar z-fighting. */
const APERTURE_WALL_INSET = 0.35;
/** Minimum inward wall-normal · view-direction cosine below which grazing apertures fade out and stop picking. */
export const APERTURE_GRAZE_MIN_DOT = 0.08;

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
  /** True only under explicit hover or path isolation (distinct from resting frontier dimming). */
  attentionIsolated?: boolean;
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
  /** What a wall or the floor gives back of the light that falls on it. */
  plasterColor: string;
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
  /** Distinct visible exterior doorways counted before `clusterDoorwayLoci` caps apertures at 12. */
  openingCount: number;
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
  sync(input: ChamberSceneInput, options?: ChamberSyncOptions): void;
  /**
   * Advance only the cheap displayed-bounds easing state (shell transform, shadow floor plane, and wall-anchored
   * aperture placement over cached doorway clusters — skipping `clusterDoorwayLoci`). Returns `true` when displayed
   * bounds or aperture positions changed so callers can refresh window lighting anchors without idle rebuilds.
   */
  stepBounds(nowMs: number, bodies?: readonly ChamberBody[], reducedMotion?: boolean): boolean;
  /** True when displayed bounds have converged to the requested target (or the chamber is hidden/off). */
  isBoundsSettled(): boolean;
  /** Clear displayed-bounds history and cached clusters (call on scan change). */
  reset(): void;
  setInteractive(interactive: boolean): void;
  setHoveredAperture(index: number): boolean;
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

function srgbChannelToLinear(value: number): number {
  const n = value / 255;
  return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
}

/** Find the sRGB blend factor from `base` toward `target` whose composited luminance contrast over `base` reaches `goal`. */
function blendTowardContrast(base: string, target: string, goal: number, alpha: number): string {
  const cb = channels(base).map(srgbChannelToLinear);
  const baseLum = 0.2126 * cb[0] + 0.7152 * cb[1] + 0.0722 * cb[2];
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 18; i += 1) {
    const mid = (lo + hi) / 2;
    const cf = channels(blendHex(base, target, mid)).map(srgbChannelToLinear);
    const outR = cf[0] * alpha + cb[0] * (1 - alpha);
    const outG = cf[1] * alpha + cb[1] * (1 - alpha);
    const outB = cf[2] * alpha + cb[2] * (1 - alpha);
    const lum = 0.2126 * outR + 0.7152 * outG + 0.0722 * outB;
    const ratio = (Math.max(lum, baseLum) + 0.05) / (Math.min(lum, baseLum) + 0.05);
    if (ratio < goal) lo = mid;
    else hi = mid;
  }
  return blendHex(base, target, hi);
}

/** Derive every chamber surface, hairline, shadow, aperture, and light-shaft colour strictly from `palette` and `sky`. */
export function chamberPaletteTokens(palette: Palette, sky: WorldSky): ChamberPaletteTokens {
  const lightGround = groundKey(palette) === "light";
  const door = palette.doorway[sky];
  const { scene, ground } = palette;
  if (lightGround) {
    const wallColor = blendTowardContrast(scene.ground, ground.shade, 1.18, 0.72);
    const floorColor = blendTowardContrast(scene.ground, ground.shade, 1.42, 0.92);
    return {
      lightGround: true,
      floorColor,
      wallColor,
      wallLitColor: blendHex(scene.ground, scene.labelGround, 0.65),
      plasterColor: scene.ground,
      seamColor: blendHex(floorColor, ground.shade, 0.14),
      shadowColor: ground.shade,
      apertureCoreColor: door.beam,
      apertureWashColor: door.wash,
      shaftColor: blendHex(door.wash, door.beam, 0.34)
    };
  }
  const wallColor = blendTowardContrast(scene.ground, scene.skin, 1.18, 0.70);
  const wallLitColor = blendTowardContrast(scene.ground, scene.skin, 1.24, 0.70);
  const floorColor = blendTowardContrast(scene.ground, scene.skin, 1.42, 0.90);
  return {
    lightGround: false,
    floorColor,
    wallColor,
    wallLitColor,
    plasterColor: blendHex(scene.ground, scene.skin, 0.46),
    seamColor: blendHex(floorColor, scene.skin, 0.14),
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

/** Duration (ms) for smoothstep (`t^2(3 - 2t)`) chamber bounds expansion (2026-12-17). */
export const CHAMBER_EXPAND_DURATION_MS = 240;

/** Exponential decay time constant (ms) for reclaiming spare room post-settle (`1 - exp(-dt / 140)`). */
export const CHAMBER_SHRINK_TAU_MS = 140;

/** World-unit tolerance below which displayed bounds snap cleanly to requested bounds and mark settled. */
const CHAMBER_BOUNDS_EPS = 0.05;

/**
 * Cap on cumulative optical depth (pre-`strength` units, normalized to the dark-ground `0.33` reference) inside
 * {@link computeContactShadows} so dense overlapping stacks plateau gently (~23% max darkening on dark grounds,
 * ~12% on light grounds — halved from ~47% / ~26% so clusters stay grounded without crushing the floor) while leaving
 * isolated shadows' relative height dependence untouched.
 */
export const MAX_SHADOW_STACK_DEPTH = 0.80;

/** Reference dark-ground shadow strength used to convert `NormalBlending` alpha to additive optical depth. */
const SHADOW_DEPTH_REF_STRENGTH = 0.33;

/** Resolution of the lightweight floor optical-depth grid used to bound stacked contact shadows (`32 * 32 = 1024`). */
const SHADOW_STACK_GRID = 32;

/** Minimum post-attenuation shadow opacity emitted so 8-bit blending and the `0.004` fragment discard never drop discs. */
const MIN_SHADOW_OPACITY = 0.03;

/** Optional timing and accessibility controls passed to {@link SpatialChamber.sync}. */
export interface ChamberSyncOptions {
  /** Monotonic timestamp in ms (e.g. `performance.now()`). Omit to snap bounds immediately (synchronous callers). */
  nowMs?: number;
  /** True when `prefers-reduced-motion: reduce` is active (snaps straight to requested bounds). */
  reducedMotion?: boolean;
}

/** Pure state machine snapshot tracking displayed chamber bounds across expansion, reversal, shrink, and empty frames. */
export interface ChamberBoundsMotion {
  displayed: ChamberBounds | null;
  /** Smoothstep expansion anchor latched from the last painted bounds when expansion starts or changes destination. */
  from: ChamberBounds | null;
  /** Latched smoothstep expansion destination (union of `from` and requested bounds on expansion). */
  target: ChamberBounds | null;
  /** Elapsed milliseconds along the active smoothstep expansion in `[0, expandDurationMs]`. */
  elapsedMs: number;
  /** True when `displayed` matches the latest requested target (no further easing frames needed). */
  settled: boolean;
}

/** Options for advancing {@link ChamberBoundsMotion} by one frame via {@link stepChamberBounds}. */
export interface StepChamberBoundsOptions {
  /** Elapsed milliseconds since the previous painted frame (`>= 0`). */
  dtMs: number;
  /** Active displayed spheres for this frame; displayed bounds are expanded immediately as needed to clear every one. */
  bodies?: readonly ChamberBody[];
  /** True when `prefers-reduced-motion: reduce` is active; jumps straight to `requested`. */
  reducedMotion?: boolean;
  /** Override for smoothstep expansion duration in ms (defaults to {@link CHAMBER_EXPAND_DURATION_MS}). */
  expandDurationMs?: number;
  /** Override for post-settle exponential shrink time constant in ms (defaults to {@link CHAMBER_SHRINK_TAU_MS}). */
  shrinkTauMs?: number;
}

/** Create an empty initial {@link ChamberBoundsMotion} (first non-null bounds snap immediately with zero cold-start drift). */
export function createChamberBoundsMotion(): ChamberBoundsMotion {
  return { displayed: null, from: null, target: null, elapsedMs: 0, settled: true };
}

interface BoxFaces {
  minX: number;
  maxX: number;
  floorY: number;
  ceilingY: number;
  minZ: number;
  maxZ: number;
  radius: number;
}

function toFaces(b: ChamberBounds): BoxFaces {
  return {
    minX: b.cx - b.halfW,
    maxX: b.cx + b.halfW,
    floorY: b.floorY,
    ceilingY: b.ceilingY,
    minZ: b.cz - b.halfD,
    maxZ: b.cz + b.halfD,
    radius: b.radius
  };
}

function fromFaces(shape: ChamberShape, f: BoxFaces): ChamberBounds {
  const cx = (f.minX + f.maxX) * 0.5;
  const cz = (f.minZ + f.maxZ) * 0.5;
  const halfW = Math.max(0, (f.maxX - f.minX) * 0.5);
  const halfD = Math.max(0, (f.maxZ - f.minZ) * 0.5);
  const height = Math.max(0, f.ceilingY - f.floorY);
  if (shape === "drum") {
    const radius = Math.max(halfW, halfD, f.radius);
    return { shape, cx, cz, halfW: radius, halfD: radius, radius, floorY: f.floorY, ceilingY: f.floorY + height, height };
  }
  return { shape, cx, cz, halfW, halfD, radius: Math.max(halfW, halfD), floorY: f.floorY, ceilingY: f.floorY + height, height };
}

function maxFaceDiff(a: BoxFaces, b: BoxFaces): number {
  return Math.max(
    Math.abs(a.minX - b.minX),
    Math.abs(a.maxX - b.maxX),
    Math.abs(a.floorY - b.floorY),
    Math.abs(a.ceilingY - b.ceilingY),
    Math.abs(a.minZ - b.minZ),
    Math.abs(a.maxZ - b.maxZ),
    Math.abs(a.radius - b.radius)
  );
}

function unionFaces(a: BoxFaces, b: BoxFaces): BoxFaces {
  const minX = Math.min(a.minX, b.minX);
  const maxX = Math.max(a.maxX, b.maxX);
  const minZ = Math.min(a.minZ, b.minZ);
  const maxZ = Math.max(a.maxZ, b.maxZ);
  return {
    minX,
    maxX,
    floorY: Math.min(a.floorY, b.floorY),
    ceilingY: Math.max(a.ceilingY, b.ceilingY),
    minZ,
    maxZ,
    radius: Math.max(a.radius, b.radius, (maxX - minX) * 0.5, (maxZ - minZ) * 0.5)
  };
}

function lerpFaces(a: BoxFaces, b: BoxFaces, t: number): BoxFaces {
  return {
    minX: a.minX + (b.minX - a.minX) * t,
    maxX: a.maxX + (b.maxX - a.maxX) * t,
    floorY: a.floorY + (b.floorY - a.floorY) * t,
    ceilingY: a.ceilingY + (b.ceilingY - a.ceilingY) * t,
    minZ: a.minZ + (b.minZ - a.minZ) * t,
    maxZ: a.maxZ + (b.maxZ - a.maxZ) * t,
    radius: a.radius + (b.radius - a.radius) * t
  };
}

function extendsOutside(candidate: BoxFaces, container: BoxFaces, eps: number): boolean {
  return candidate.minX < container.minX - eps
    || candidate.maxX > container.maxX + eps
    || candidate.floorY < container.floorY - eps
    || candidate.ceilingY > container.ceilingY + eps
    || candidate.minZ < container.minZ - eps
    || candidate.maxZ > container.maxZ + eps
    || candidate.radius > container.radius + eps;
}

/** Expand `faces` as little as needed so no active finite body sphere ever pokes outside the displayed chamber. */
function enforceBodyClearance(
  shape: ChamberShape,
  faces: BoxFaces,
  req: BoxFaces,
  bodies: readonly ChamberBody[] | undefined
): BoxFaces {
  if (!bodies || bodies.length === 0) return faces;
  let { minX, maxX, floorY, ceilingY, minZ, maxZ, radius } = faces;
  let changed = false;
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.z)) continue;
    const r = Number.isFinite(b.radius) && b.radius > 0 ? b.radius : 4;
    const needMinX = Math.max(req.minX, b.x - r - 1);
    const needMaxX = Math.min(req.maxX, b.x + r + 1);
    const needFloor = Math.max(req.floorY, b.y - r - 1);
    const needCeil = Math.min(req.ceilingY, b.y + r + 1);
    const needMinZ = Math.max(req.minZ, b.z - r - 1);
    const needMaxZ = Math.min(req.maxZ, b.z + r + 1);
    const hardMinX = b.x - r < needMinX ? b.x - r : needMinX;
    const hardMaxX = b.x + r > needMaxX ? b.x + r : needMaxX;
    const hardFloor = b.y - r < needFloor ? b.y - r : needFloor;
    const hardCeil = b.y + r > needCeil ? b.y + r : needCeil;
    const hardMinZ = b.z - r < needMinZ ? b.z - r : needMinZ;
    const hardMaxZ = b.z + r > needMaxZ ? b.z + r : needMaxZ;
    if (hardMinX < minX) { minX = hardMinX; changed = true; }
    if (hardMaxX > maxX) { maxX = hardMaxX; changed = true; }
    if (hardFloor < floorY) { floorY = hardFloor; changed = true; }
    if (hardCeil > ceilingY) { ceilingY = hardCeil; changed = true; }
    if (hardMinZ < minZ) { minZ = hardMinZ; changed = true; }
    if (hardMaxZ > maxZ) { maxZ = hardMaxZ; changed = true; }
  }
  if (shape === "drum") {
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    let needR = Math.max(radius, (maxX - minX) * 0.5, (maxZ - minZ) * 0.5);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!Number.isFinite(b.x) || !Number.isFinite(b.z)) continue;
      const r = Number.isFinite(b.radius) && b.radius > 0 ? b.radius : 4;
      const reach = Math.hypot(b.x - cx, b.z - cz) + r;
      const padded = Math.min(req.radius, reach + 1);
      const hardR = reach > padded ? reach : padded;
      if (hardR > needR) { needR = hardR; changed = true; }
    }
    if (needR !== radius) {
      radius = needR;
      minX = cx - needR;
      maxX = cx + needR;
      minZ = cz - needR;
      maxZ = cz + needR;
    }
  } else {
    radius = Math.max((maxX - minX) * 0.5, (maxZ - minZ) * 0.5);
  }
  return changed ? { minX, maxX, floorY, ceilingY, minZ, maxZ, radius } : faces;
}

/**
 * Pure displayed-bounds easing step (`design-spec.md` §37–38, 2026-12-17):
 * - First non-null bounds (or `reducedMotion` / primitive shape switch) snap immediately.
 * - `requested === null` (empty rebuild) keeps the last good displayed bounds and marks settled.
 * - Expansion reserves the union of `displayed` and `requested` and eases via smoothstep `s = t^2(3 - 2t)`,
 *   re-latching from the last painted bounds on any mid-flight target change or reversal.
 * - Once `displayed` encloses `requested`, spare room is reclaimed via exponential decay `1 - exp(-dt / 140 ms)`.
 * - Active `bodies` are never clipped: `displayed` expands immediately as far as needed to clear every sphere.
 */
export function stepChamberBounds(
  state: ChamberBoundsMotion,
  requested: ChamberBounds | null,
  options: StepChamberBoundsOptions
): ChamberBoundsMotion {
  if (!requested) {
    return state.displayed
      ? { displayed: state.displayed, from: null, target: null, elapsedMs: 0, settled: true }
      : { displayed: null, from: null, target: null, elapsedMs: 0, settled: true };
  }
  const dt = Number.isFinite(options.dtMs) && options.dtMs > 0 ? options.dtMs : 0;
  const expandDuration = Math.max(1, options.expandDurationMs ?? CHAMBER_EXPAND_DURATION_MS);
  const shrinkTau = Math.max(1, options.shrinkTauMs ?? CHAMBER_SHRINK_TAU_MS);

  if (!state.displayed || options.reducedMotion || state.displayed.shape !== requested.shape) {
    const reqFaces = toFaces(requested);
    const safe = fromFaces(requested.shape, enforceBodyClearance(requested.shape, reqFaces, reqFaces, options.bodies));
    return { displayed: safe, from: null, target: null, elapsedMs: 0, settled: true };
  }

  const shape = requested.shape;
  const dispFaces = toFaces(state.displayed);
  const reqFaces = toFaces(requested);
  const needsExpand = extendsOutside(reqFaces, dispFaces, CHAMBER_BOUNDS_EPS);

  let from = state.from;
  let target = state.target;
  let elapsedMs = state.elapsedMs;
  let nextFaces: BoxFaces;

  if (needsExpand) {
    const desiredTarget = fromFaces(shape, unionFaces(dispFaces, reqFaces));
    const latchedMatches = from !== null && target !== null
      && maxFaceDiff(toFaces(target), toFaces(desiredTarget)) <= CHAMBER_BOUNDS_EPS;
    if (!latchedMatches) {
      from = state.displayed;
      target = desiredTarget;
      elapsedMs = 0;
    }
    elapsedMs = Math.min(expandDuration, elapsedMs + dt);
    const t = Math.max(0, Math.min(1, elapsedMs / expandDuration));
    const s = t * t * (3 - 2 * t);
    nextFaces = lerpFaces(toFaces(from!), toFaces(target!), s);
    if (t >= 1) {
      from = null;
      target = null;
      elapsedMs = 0;
    }
  } else {
    from = null;
    target = null;
    elapsedMs = 0;
    const alpha = dt > 0 ? 1 - Math.exp(-dt / shrinkTau) : 0;
    nextFaces = lerpFaces(dispFaces, reqFaces, alpha);
  }

  const guardedRaw = enforceBodyClearance(shape, nextFaces, reqFaces, options.bodies);
  const guardedBounds = fromFaces(shape, guardedRaw);
  if (from !== null && target !== null && extendsOutside(toFaces(guardedBounds), toFaces(fromFaces(shape, nextFaces)), CHAMBER_BOUNDS_EPS)) {
    // Clearance pushed a wall ahead of the smoothstep curve: re-latch from the painted cleared wall so the remaining
    // padding continues gliding smoothly without stalling until the earlier curve overtakes it.
    from = guardedBounds;
    elapsedMs = 0;
  }
  const safeReqBounds = fromFaces(shape, enforceBodyClearance(shape, reqFaces, reqFaces, options.bodies));
  if (maxFaceDiff(toFaces(guardedBounds), toFaces(safeReqBounds)) <= CHAMBER_BOUNDS_EPS) {
    return { displayed: safeReqBounds, from: null, target: null, elapsedMs: 0, settled: true };
  }
  return {
    displayed: guardedBounds,
    from,
    target,
    elapsedMs,
    settled: false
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
 * Evaluate the analytical contact-shadow radial kernel matching `shadowMaterial`'s fragment shader (`r2 in [0, 1]`).
 */
export function contactShadowKernel(r2: number, softness: number): number {
  if (!(r2 >= 0) || r2 >= 1) return 0;
  const s = Math.max(0, Math.min(1, (softness - 0.03) / (0.38 - 0.03)));
  const coreWeight = 0.52 + (0.08 - 0.52) * (s * s * (3 - 2 * s));
  const core = Math.exp(-3.2 * r2);
  const r = Math.sqrt(r2);
  const e = Math.max(0, Math.min(1, (r - 0.45) / (1.0 - 0.45)));
  const penumbra = Math.exp(-2.05 * r2) * (1 - e * e * (3 - 2 * e));
  return coreWeight * core + (1 - coreWeight) * penumbra;
}

/**
 * Compute up to `maxShadows` height-aware analytical contact shadows on the chamber floor (`y = bounds.floorY`),
 * projected opposite the World Map sky vector with a soft minimum penumbra so small elevated spheres read smoothly.
 * Bounds combined optical depth against {@link MAX_SHADOW_STACK_DEPTH} over a lightweight `32 × 32` floor grid so
 * dense overlapping stacks plateau gracefully instead of crushing to pitch black, leaving isolated shadows unchanged.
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
    order: number;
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
    if (opacity < MIN_SHADOW_OPACITY) continue;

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
      order: ranked.length,
      x: sx,
      z: sz,
      radius: shadowRadius,
      opacity,
      softness: normH,
      score: body.radius * body.radius * opacity
    });
  }

  if (ranked.length <= 1) {
    return ranked.map(({ x, z, radius, opacity, softness }) => ({ x, z, radius, opacity, softness }));
  }

  // Strongest (largest/lowest) shadows claim darkness first; deterministic tie-break on coordinates.
  ranked.sort((a, b) => b.score - a.score || a.x - b.x || a.z - b.z);
  const grid = SHADOW_STACK_GRID;
  const depth = new Float32Array(grid * grid);
  const halfW = Math.max(1, bounds.halfW);
  const halfD = Math.max(1, bounds.halfD);
  const minX = bounds.cx - halfW;
  const minZ = bounds.cz - halfD;
  const cellW = (halfW * 2) / grid;
  const cellD = (halfD * 2) / grid;
  const toOpticalDepth = (op: number): number => {
    const a = Math.min(0.999, Math.max(0, op * SHADOW_DEPTH_REF_STRENGTH));
    return a > 0 ? -Math.log(1 - a) / SHADOW_DEPTH_REF_STRENGTH : 0;
  };
  const clampCell = (v: number): number => Math.max(0, Math.min(grid - 1, Math.floor(v)));

  const kept: Ranked[] = [];
  for (let i = 0; i < ranked.length && kept.length < cap; i++) {
    const s = ranked[i];
    const r = Math.max(1e-3, s.radius);
    const invR2 = 1 / (r * r);
    const coreR = r * 0.6; // r2 <= 0.36 covers the disc's inner core without penalizing faint outer-penumbra neighbors.
    const cx0 = clampCell((s.x - coreR - minX) / cellW);
    const cx1 = clampCell((s.x + coreR - minX) / cellW);
    const cz0 = clampCell((s.z - coreR - minZ) / cellD);
    const cz1 = clampCell((s.z + coreR - minZ) / cellD);
    const centerIdx = clampCell((s.z - minZ) / cellD) * grid + clampCell((s.x - minX) / cellW);
    let peak = depth[centerIdx];
    for (let gz = cz0; gz <= cz1; gz++) {
      const wz = minZ + (gz + 0.5) * cellD;
      const dz = wz - s.z;
      const row = gz * grid;
      for (let gx = cx0; gx <= cx1; gx++) {
        const wx = minX + (gx + 0.5) * cellW;
        const dx = wx - s.x;
        if ((dx * dx + dz * dz) * invR2 <= 0.36) {
          const d = depth[row + gx];
          if (d > peak) peak = d;
        }
      }
    }
    const scale = peak <= 1e-4 ? 1 : Math.max(0, (MAX_SHADOW_STACK_DEPTH - peak) / MAX_SHADOW_STACK_DEPTH);
    const effective = s.opacity * scale;
    if (effective < MIN_SHADOW_OPACITY) continue;
    kept.push({ ...s, opacity: effective });

    const fx0 = clampCell((s.x - r - minX) / cellW);
    const fx1 = clampCell((s.x + r - minX) / cellW);
    const fz0 = clampCell((s.z - r - minZ) / cellD);
    const fz1 = clampCell((s.z + r - minZ) / cellD);
    const subCell = r < Math.max(cellW, cellD);
    let wroteExactCenter = false;
    for (let gz = fz0; gz <= fz1; gz++) {
      const wz = minZ + (gz + 0.5) * cellD;
      const dz = wz - s.z;
      const row = gz * grid;
      for (let gx = fx0; gx <= fx1; gx++) {
        const wx = minX + (gx + 0.5) * cellW;
        const dx = wx - s.x;
        const r2 = (dx * dx + dz * dz) * invR2;
        if (r2 >= 1) continue;
        const k = contactShadowKernel(r2, s.softness);
        if (k > 0) {
          const idx = row + gx;
          const addK = subCell && idx === centerIdx ? 1 : k;
          depth[idx] += toOpticalDepth(effective * addK);
          if (idx === centerIdx) wroteExactCenter = true;
        }
      }
    }
    if (!wroteExactCenter) {
      depth[centerIdx] += toOpticalDepth(effective);
    }
  }

  // Restore original input order for callers indexing kept shadows against input bodies.
  kept.sort((a, b) => a.order - b.order);
  return kept.map(({ x, z, radius, opacity, softness }) => ({ x, z, radius, opacity, softness }));
}

/** Into how many pieces a wall or the floor is cut each way: the room's light is looked up at their corners. */
const CUTS = 12;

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
    for (let j = 0; j <= CUTS; j++) for (let i = 0; i <= CUTS; i++) {
      const u = i / CUTS, v = j / CUTS;
      for (let axis = 0; axis < 3; axis++) positions.push((1 - v) * ((1 - u) * p0[axis] + u * p1[axis]) + v * ((1 - u) * p3[axis] + u * p2[axis]));
      normals.push(...normal); uvs.push(u, v); parts.push(part);
    }
    for (let j = 0; j < CUTS; j++) for (let i = 0; i < CUTS; i++) {
      const a = base + j * (CUTS + 1) + i, d = a + CUTS + 1;
      indices.push(a, a + 1, d + 1, a, d + 1, d);
    }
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

  // Bottom disc (`y = 0`, outward normal `-Y`), ring within ring.
  const rings = CUTS / 2;
  positions.push(0, 0, 0);
  normals.push(0, -1, 0);
  uvs.push(0.5, 0.5);
  parts.push(0);
  for (let ring = 1; ring <= rings; ring++) for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2, r = ring / rings, c = r * Math.cos(a), s = r * Math.sin(a);
    positions.push(c, 0, s);
    normals.push(0, -1, 0);
    uvs.push(0.5 + 0.5 * c, 0.5 + 0.5 * s);
    parts.push(0);
  }
  for (let i = 0; i < segments; i++) {
    indices.push(0, 1 + i, 2 + i);
    for (let ring = 0; ring < rings - 1; ring++) {
      const inner = 1 + ring * (segments + 1) + i, outer = inner + segments + 1;
      indices.push(inner, outer, outer + 1, inner, outer + 1, inner + 1);
    }
  }

  // Curved vertical wall (`r = 1`, `y in [0,1]`, outward radial normals).
  const wallStart = positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const u = i / segments, a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    for (let j = 0; j <= CUTS; j++) {
      positions.push(c, j / CUTS, s);
      normals.push(c, 0, s);
      uvs.push(u, j / CUTS);
      parts.push(1);
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < CUTS; j++) {
    const a = wallStart + i * (CUTS + 1) + j, b = a + CUTS + 1;
    indices.push(a, a + 1, b + 1, a, b + 1, b);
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
  initialShape: ChamberShape = DEFAULT_CHAMBER_SHAPE,
  lighting: SpatialLightingUniforms = createSpatialLightingUniforms()
): SpatialChamber {
  let currentStyle: ChamberStyle = normalizeChamberStyle(initialStyle);
  let currentShape: ChamberShape = initialShape;
  let currentSky: WorldSky = "sun";
  let currentPalette: Palette = activePalette();
  let currentBounds: ChamberBounds | null = null;
  let boundsMotion: ChamberBoundsMotion = createChamberBoundsMotion();
  let lastBoundsStepAt = -Infinity;
  let cachedClusters: ChamberDoorwayCluster[] = [];
  let currentApertures: ChamberAperture[] = [];
  let lastInput: ChamberSceneInput = { bodies: [], doorways: [] };
  let isInteractive = false;
  let hoveredIndex = -1;
  let shadowCount = 0;
  let openingCount = 0;
  let apertureCount = 0;
  let shaftCount = 0;

  const cuboidGeometry = createOpenCuboidGeometry();
  const drumGeometry = createOpenDrumGeometry(48);

  // 1. Shell material: calm matte floor and back walls with antialiased seams, lit by the room's own light and by the
  //    sun that falls through its windows.
  const shellUniforms = {
    uIsDrum: { value: currentShape === "drum" ? 1 : 0 },
    uGroundLight: { value: 0 },
    uFloorColor: { value: new Color() },
    uWallColor: { value: new Color() },
    uWallLitColor: { value: new Color() },
    uSeamColor: { value: new Color() },
    uPlaster: { value: new Color() },
    uSun: { value: new Color() },
    uRoomSpan: { value: 1 },
    uSunLands: { value: Array.from({ length: MAX_WINDOW_ANCHORS }, () => new Vector4()) },
    uKeyLightDir: { value: new Vector3(-0.38, 0.86, 0.48).normalize() },
    ...roomLightUniforms(lighting),
    uWindowCount: lighting.uWindowCount, uWindowPos: lighting.uWindowPos, uWindowIn: lighting.uWindowIn,
    uWindowSun: lighting.uWindowSun, uWindowHalf: lighting.uWindowHalf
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
      varying float vSunny;
      uniform int uWindowCount;
      uniform float uRoomSpan;
      uniform vec4 uSunLands[${MAX_WINDOW_ANCHORS}];
      ${ROOM_LIGHT_VERTEX_PARS}
      void main() {
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        roomAt(vWorldPos);
        // Whether sun may land by this corner; only there does a pixel ask the windows.
        vSunny = 0.0;
        for (int i = 0; i < ${MAX_WINDOW_ANCHORS}; i++) {
          if (i < uWindowCount && uRoomLit > 0.5 && distance(vWorldPos, uSunLands[i].xyz) < uSunLands[i].w + 0.13 * uRoomSpan) vSunny = 1.0;
        }
        vUv = uv;
        vPart = aPart;
        vOutwardNormal = normalize(normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uIsDrum;
      uniform float uGroundLight;
      uniform vec3 uFloorColor;
      uniform vec3 uWallColor;
      uniform vec3 uWallLitColor;
      uniform vec3 uSeamColor;
      uniform vec3 uPlaster;
      uniform vec3 uSun;
      uniform vec3 uKeyLightDir;
      uniform int uWindowCount;
      uniform float uRoomSpan;
      uniform vec3 uWindowPos[${MAX_WINDOW_ANCHORS}];
      uniform vec3 uWindowIn[${MAX_WINDOW_ANCHORS}];
      uniform vec3 uWindowSun[${MAX_WINDOW_ANCHORS}];
      uniform vec3 uWindowHalf[${MAX_WINDOW_ANCHORS}];
      ${ROOM_LIGHT_PARS}
      varying vec2 vUv;
      varying float vPart;
      varying vec3 vOutwardNormal;
      varying vec3 vWorldPos;
      varying float vSunny;

      /** Sun on this spot: follow its way back and see whether it came in through a window. The farther, the softer. */
      float sunAt(vec3 facing) {
        float sun = 0.0;
        for (int i = 0; i < ${MAX_WINDOW_ANCHORS}; i++) {
          if (i >= uWindowCount) break;
          vec3 way = uWindowSun[i], into = uWindowIn[i], back = vWorldPos - uWindowPos[i];
          float face = -dot(way, facing), slant = dot(way, into);
          if (face <= 0.0 || slant < 0.02) continue;
          float along = dot(back, into) / slant;
          if (along <= 0.0) continue;
          vec3 at = back - way * along;
          vec2 pane = abs(vec2(dot(at, vec3(into.z, 0.0, -into.x)), at.y)) / uWindowHalf[i].xy;
          float soft = clamp(0.10 + 0.55 * along / uRoomSpan, 0.10, 0.70);
          vec2 inside = 1.0 - smoothstep(vec2(0.62 - 0.5 * soft), vec2(0.62 + soft), pane * vec2(0.8, 0.9));
          sun += inside.x * inside.y * (0.35 + 0.65 * face) * (1.0 - 0.45 * soft);
        }
        return min(sun, 1.0);
      }

      float hairline(float dist, float widthPx) {
        float fw = max(fwidth(dist), 0.0005);
        return 1.0 - smoothstep(fw * (widthPx * 0.35), fw * (widthPx * 1.15), dist);
      }

      void main() {
        // Because the mesh uses BackSide, inward-facing surface normal is the negation of outward geometry normal.
        vec3 inwardN = -normalize(vOutwardNormal);
        vec3 room = roomLight(inwardN, 0.25) * uPlaster;
        if (vSunny > 0.0) room += sunAt(inwardN) * uSun;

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

          float border = hairline(edgeDist, 0.9);
          vec2 floorDir = (vUv - 0.5) * 2.0;
          float lightGrad = clamp(0.5 + 0.5 * dot(floorDir, normalize(uKeyLightDir.xz + vec2(0.0001))), 0.0, 1.0);
          vec3 floorCol = mix(uFloorColor, uWallLitColor, mix(0.14, 0.20, uGroundLight) * lightGrad);
          floorCol = floorCol * mix(1.0, 0.72, uRoomLit) + room * 1.2;
          float floorAlpha = max(uRoomLit, mix(0.90, 0.92, uGroundLight));
          float borderAlpha = border * mix(0.045, 0.08, uGroundLight);
          vec3 outCol = mix(floorCol, uSeamColor, clamp(borderAlpha / max(floorAlpha, 0.25), 0.0, 0.35));
          float outAlpha = clamp(max(floorAlpha, borderAlpha), 0.0, mix(0.96, 1.0, uRoomLit));
          gl_FragColor = vec4(outCol, outAlpha);
          #include <colorspace_fragment>
          return;
        }

        // Vertical interior walls (rendered via BackSide so front walls vanish cleanly during 360° orbit).
        float h = clamp(vUv.y, 0.0, 1.0);
        float wallLight = clamp(0.5 + 0.5 * dot(inwardN, uKeyLightDir), 0.0, 1.0);
        vec3 wallCol = mix(uWallColor, uWallLitColor, wallLight * mix(0.90, 0.95, uGroundLight));
        wallCol = wallCol * mix(1.0, 0.72, uRoomLit) + room * mix(0.72, 1.08, wallLight);
        float cornerSeam = uIsDrum > 0.5 ? 0.0 : hairline(min(vUv.x, 1.0 - vUv.x), 0.85) * 0.55;
        float baseSeam = hairline(h, 0.95) * 0.75;
        // Against the bright of day a wall ends in an edge; against the dark it goes out.
        float topFade = 1.0 - smoothstep(mix(0.80, 0.985, uRoomLit), 1.0, h);
        // Solid where the room has its own light: what comes in comes through the windows.
        float baseFill = max(uRoomLit, mix(0.70, 0.72, uGroundLight)) * topFade;
        float seamStrength = mix(0.045, 0.085, uGroundLight) * (1.0 - smoothstep(0.75, 1.0, h));
        float seam = max(cornerSeam, baseSeam) * seamStrength;
        float outAlpha = clamp(max(baseFill, seam), 0.0, mix(0.90, 1.0, uRoomLit));
        if (outAlpha < 0.004) discard;
        vec3 outCol = mix(wallCol, uSeamColor, clamp(seam / max(outAlpha, 0.15), 0.0, 0.35));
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
        float penumbra = exp(-2.05 * r2) * (1.0 - smoothstep(0.45, 1.0, sqrt(r2)));
        float strength = mix(0.24, 0.155, uGroundLight);
        float a = (coreWeight * core + (1.0 - coreWeight) * penumbra) * vAlpha * strength;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uShadowColor, clamp(a, 0.0, 0.36));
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
    uOutside: { value: new Color() },
    uGroundLight: { value: 0 },
    uBeamDim: { value: 1 },
    uInteractive: { value: 0 },
    uHoveredIndex: { value: -1 },
    uAttentionIsolated: { value: 0 }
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
      varying vec4 vClipPos;
      varying vec3 vWorldPos;
      varying vec3 vWallNormal;
      varying float vAlpha;
      varying float vIndex;
      varying float vFocus;
      void main() {
        vUv = uv;
        vAlpha = aApertureInfo.x;
        vIndex = aApertureInfo.y;
        vFocus = aApertureInfo.z;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec4 clipPos = projectionMatrix * viewMatrix * worldPos;
        vClipPos = clipPos;
        vWorldPos = worldPos.xyz;
        vWallNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = clipPos;
      }`,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uWashColor;
      uniform vec3 uSeamColor;
      uniform vec3 uOutside;
      uniform float uGroundLight;
      uniform float uBeamDim;
      uniform float uInteractive;
      uniform float uHoveredIndex;
      uniform float uAttentionIsolated;
      varying vec2 vUv;
      varying vec4 vClipPos;
      varying vec3 vWorldPos;
      varying vec3 vWallNormal;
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
        vec2 p = vUv * 2.0 - 1.0;
        float d = sdRoundedBox(p, vec2(0.46, 0.66), 0.10);
        float fw = max(fwidth(d), 0.015);
        float inside = 1.0 - smoothstep(-fw, fw, d);
        float frameWidth = mix(2.0, 2.6, max(uInteractive * 0.45, hovered));
        float frame = 1.0 - smoothstep(0.0, fw * frameWidth, abs(d));
        float engaged = max(hovered, uAttentionIsolated * vFocus * 0.32);
        float glow = (1.0 - smoothstep(0.0, mix(0.36, 0.58, engaged), max(d, 0.0))) * mix(0.04, mix(0.24, 0.42, hovered), engaged);
        float verticalGrad = smoothstep(-0.70, 0.72, p.y);
        vec3 openCol = mix(uWashColor, uCoreColor, clamp(mix(0.35, 0.22, uGroundLight) + 0.55 * verticalGrad + 0.18 * hovered, 0.0, 1.0));
        // Keep resting wall apertures as quiet recessed architectural frames; restore full treatment on hover or focused attention.
        float restFill = mix(0.08, 0.11, uInteractive) + mix(0.0, 0.02, uGroundLight);
        float activeFill = mix(0.28, 0.34, uInteractive) + mix(0.0, 0.14, uGroundLight) + 0.18 * hovered;
        float fillStrength = mix(restFill, activeFill, engaged);
        float restFrame = mix(mix(0.14, 0.22, uGroundLight), mix(0.18, 0.26, uGroundLight), uInteractive);
        float activeFrame = mix(mix(0.36, 0.64, uGroundLight), mix(0.50, 0.76, uGroundLight), uInteractive) + 0.26 * hovered;
        float frameStrength = mix(restFrame, activeFrame, engaged);
        vec3 darkFrameCol = mix(uCoreColor, uSeamColor, mix(0.45, 0.18, max(uInteractive * 0.4, hovered)));
        vec3 paperFrameCol = mix(uSeamColor, uCoreColor, mix(0.55, 0.78, max(uInteractive * 0.4, hovered)));
        vec3 frameCol = mix(darkFrameCol, paperFrameCol, uGroundLight);
        vec3 col = mix(uWashColor, openCol, inside);
        col = mix(col, frameCol, frame * mix(mix(0.65, 0.86, uGroundLight), 0.94, hovered));
        float dim = mix(uBeamDim, 1.0, hovered);
        // Fade smoothly near viewport edges (no header/toolbar slicing, including compact mobile viewports) and at grazing wall angles.
        vec2 ndc = vClipPos.xy / max(abs(vClipPos.w), 1e-4);
        float edgeY = smoothstep(0.96, 0.84, ndc.y) * smoothstep(-0.96, -0.76, ndc.y);
        float edgeX = smoothstep(0.97, 0.90, abs(ndc.x));
        float hardClipEdge = smoothstep(0.995, 0.965, abs(ndc.y)) * smoothstep(0.995, 0.97, abs(ndc.x));
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        float facing = camDist > 1e-4 ? abs(dot(toCam / camDist, normalize(vWallNormal))) : 1.0;
        float graze = smoothstep(0.08, 0.34, facing);
        float edgeVis = edgeY * edgeX * graze;
        float visibility = mix(edgeVis, max(edgeVis, 0.6) * hardClipEdge, hovered);
        float a = (inside * fillStrength * (0.65 + 0.35 * verticalGrad) + glow * mix(0.42, 0.30, uGroundLight) + frame * frameStrength) * vAlpha * dim * visibility;
        // By day one looks out of a window into the light of the board; it dims only while something else is asked about.
        if (uGroundLight < 0.5) {
          float pane = inside * vAlpha * dim * visibility;
          vec3 sky = mix(uOutside * (0.86 + 0.14 * verticalGrad), uCoreColor, 0.35 * hovered);
          gl_FragColor = vec4(mix(col, sky, clamp(pane * 1.2, 0.0, 1.0)), max(clamp(a, 0.0, 0.9), 0.96 * pane));
          if (gl_FragColor.a < 0.004) discard;
          #include <colorspace_fragment>
          return;
        }
        if (a < 0.004) discard;
        float restCap = mix(0.22, 0.30, uGroundLight);
        float activeCap = mix(mix(0.58, 0.72, uGroundLight), 0.88, hovered);
        gl_FragColor = vec4(col, clamp(a, 0.0, mix(restCap, activeCap, engaged)));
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
  shaftGeometry.setAttribute("aShaftWallNormal", new InstancedBufferAttribute(new Float32Array(MAX_CHAMBER_APERTURES * 3), 3).setUsage(DynamicDrawUsage));
  const shaftUniforms = {
    uShaftColor: { value: new Color() },
    uCoreColor: { value: new Color() },
    uGroundLight: { value: 0 },
    uBeamDim: { value: 1 },
    uHoveredIndex: { value: -1 },
    uAttentionIsolated: { value: 0 },
    uIsDrum: { value: 0 },
    uCenter: { value: new Vector3() },
    uHalf: { value: new Vector3(120, 120, 120) }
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
      attribute vec3 aShaftWallNormal;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying vec3 vAnchorWorld;
      varying vec3 vWallNormal;
      varying float vAlong;
      varying float vOpacity;
      varying float vViewDist;
      varying float vIndex;
      varying float vFocus;
      void main() {
        float along = clamp(position.y, 0.0, 1.0);
        float rad = mix(aShaftParams.x, aShaftParams.y, along);
        vec3 localPos = vec3(position.x * rad, along, position.z * rad);
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(localPos, 1.0);
        vec4 mvPos = viewMatrix * worldPos;
        vec3 localN = normalize(vec3(normal.x, 0.0, normal.z));
        vViewNormal = normalize(normalMatrix * mat3(instanceMatrix) * localN);
        vViewDir = normalize(-mvPos.xyz);
        vWorldPos = worldPos.xyz;
        vAnchorWorld = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vWallNormal = normalize(aShaftWallNormal);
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
      uniform float uIsDrum;
      uniform vec3 uCenter;
      uniform vec3 uHalf;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying vec3 vAnchorWorld;
      varying vec3 vWallNormal;
      varying float vAlong;
      varying float vOpacity;
      varying float vViewDist;
      varying float vIndex;
      varying float vFocus;
      void main() {
        // Match aperture back-face culling (gl_FrontFacing): smoothly fade & discard shafts on vanished front walls.
        vec3 toCam = cameraPosition - vAnchorWorld;
        float camDist = length(toCam);
        float camDot = camDist > 1e-4 ? dot(toCam / camDist, normalize(vWallNormal)) : 1.0;
        if (camDot <= 0.0) discard;
        float wallFacing = smoothstep(0.0, 0.14, camDot);

        // Clip & feather shaft volume cleanly against the displayed chamber bounds (design-spec §39).
        vec2 relXZ = vWorldPos.xz - uCenter.xz;
        float horizEdge = uIsDrum > 0.5
          ? (uHalf.x - length(relXZ))
          : min(uHalf.x - abs(relXZ.x), uHalf.z - abs(relXZ.y));
        float vertEdge = min(vWorldPos.y - uCenter.y, (uCenter.y + uHalf.y) - vWorldPos.y);
        float roomEdge = min(horizEdge, vertEdge);
        if (roomEdge <= 0.0) discard;
        float roomFeather = smoothstep(0.0, max(6.0, min(uHalf.x, uHalf.z) * 0.06), roomEdge);

        float hovered = (uHoveredIndex >= -0.5 && abs(vIndex - uHoveredIndex) < 0.5) ? 1.0 : 0.0;
        vec3 n = normalize(vViewNormal);
        vec3 v = normalize(vViewDir);
        float edge = pow(clamp(abs(dot(n, v)), 0.0, 1.0), 1.85);
        float startFade = smoothstep(0.0, 0.12, vAlong);
        float endFade = mix(1.0, 0.45, vAlong);
        float nearCam = smoothstep(18.0, 95.0, vViewDist);
        // By day a faint beam goes from the window to the file that carries the opening and on to the floor; its own
        // window hovered, it brightens. On a light ground it shows only then.
        float baseAlpha = mix(mix(0.085, 0.0, uGroundLight), mix(0.24, 0.28, uGroundLight), hovered);
        float dim = mix(uBeamDim, 1.0, hovered);
        float a = edge * startFade * endFade * nearCam * wallFacing * roomFeather * vOpacity * dim * baseAlpha;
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
    shellUniforms.uFloorColor.value.set(tokens.floorColor);
    shellUniforms.uWallColor.value.set(tokens.wallColor);
    shellUniforms.uWallLitColor.value.set(tokens.wallLitColor);
    shellUniforms.uSeamColor.value.set(tokens.seamColor);
    shellUniforms.uPlaster.value.set(tokens.plasterColor);
    shellUniforms.uSun.value.set(tokens.apertureCoreColor).multiplyScalar(0.5 * rig.outsideStrength);
    apertureUniforms.uOutside.value.set(rig.outsideColor).multiplyScalar(0.35 + 0.6 * rig.outsideStrength);
    shellUniforms.uKeyLightDir.value.set(skyDir[0], skyDir[1], skyDir[2]).normalize();

    shadowUniforms.uShadowColor.value.set(tokens.shadowColor);
    shadowUniforms.uGroundLight.value = lightFlag;

    apertureUniforms.uCoreColor.value.set(tokens.apertureCoreColor);
    apertureUniforms.uWashColor.value.set(tokens.apertureWashColor);
    apertureUniforms.uSeamColor.value.set(tokens.seamColor);
    apertureUniforms.uGroundLight.value = lightFlag;

    // Sunlit air is nearly white. A beam in the sun's own colour goes olive over a grey wall.
    shaftUniforms.uShaftColor.value.set(tokens.lightGround ? tokens.shaftColor : blendHex(tokens.apertureCoreColor, currentPalette.world.light.board, 0.6));
    shaftUniforms.uCoreColor.value.set(tokens.lightGround ? tokens.apertureCoreColor : blendHex(tokens.apertureCoreColor, currentPalette.world.light.board, 0.45));
    shaftUniforms.uGroundLight.value = lightFlag;
  };

  const clearHover = (): void => {
    hoveredIndex = -1;
    apertureUniforms.uHoveredIndex.value = -1;
    shaftUniforms.uHoveredIndex.value = -1;
  };

  const hideAll = (): void => {
    currentBounds = null;
    currentApertures = [];
    clearHover();
    shadowCount = openingCount = apertureCount = shaftCount = 0;
    shellMesh.visible = shadowMesh.visible = apertureMesh.visible = shaftMesh.visible = false;
    shadowMesh.count = apertureMesh.count = shaftMesh.count = 0;
  };

  /** Upload shell transform, contact shadows, and wall apertures/shafts for `bounds`, optionally re-clustering doorways. */
  const applyDisplayedBounds = (bounds: ChamberBounds, recluster: boolean, bodies: readonly ChamberBody[]): void => {
    currentBounds = bounds;
    shellUniforms.uIsDrum.value = currentShape === "drum" ? 1 : 0;
    shadowUniforms.uIsDrum.value = currentShape === "drum" ? 1 : 0;
    shaftUniforms.uIsDrum.value = currentShape === "drum" ? 1 : 0;
    const wantGeom = currentShape === "drum" ? drumGeometry : cuboidGeometry;
    if (shellMesh.geometry !== wantGeom) shellMesh.geometry = wantGeom;

    // 1. Place the BackSide cutaway shell and scale interior ambient light by distinct visible openings (`n / (n + 3)`).
    if (recluster) {
      openingCount = countDistinctDoorways(lastInput.doorways);
    }
    shellMesh.position.set(bounds.cx, bounds.floorY, bounds.cz);
    shellMesh.scale.set(bounds.halfW, bounds.height, bounds.halfD);
    shellUniforms.uRoomSpan.value = 2 * bounds.halfW;
    shellMesh.updateMatrixWorld();
    shellMesh.visible = true;

    // 2. Upload analytical contact shadows glued to the displayed floor plane.
    const shadows = computeContactShadows(bodies, bounds, currentStyle, skyDir, MAX_CHAMBER_SHADOWS);
    shadowCount = shadows.length;
    shadowUniforms.uCenter.value.set(bounds.cx, bounds.floorY, bounds.cz);
    shadowUniforms.uHalf.value.set(bounds.halfW, bounds.height, bounds.halfD);
    shaftUniforms.uCenter.value.set(bounds.cx, bounds.floorY, bounds.cz);
    shaftUniforms.uHalf.value.set(bounds.halfW, bounds.height, bounds.halfD);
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

    // 3. Re-anchor grouped wall doorway apertures and volumetric light shafts against the displayed walls.
    //    Expensive doorway clustering (`clusterDoorwayLoci`) runs only when `recluster` is true (existing 90 ms cadence).
    if (recluster) {
      cachedClusters = clusterDoorwayLoci(lastInput.doorways, bounds, MAX_CHAMBER_APERTURES);
    }
    const clusters = cachedClusters;
    const apertures = computeChamberApertures(clusters, bounds, currentStyle, skyDir);
    currentApertures = apertures;
    if (hoveredIndex >= apertures.length) clearHover();
    apertureCount = apertures.length;
    shaftCount = apertures.length;

    // Windows quiet down only while something else is asked about, and never because files merely rest dim.
    const beamDim = lastInput.attentionIsolated && !clusters.some(c => c.opacity > 0.22) ? 0.42 : 1.0;
    apertureUniforms.uBeamDim.value = beamDim;
    apertureUniforms.uAttentionIsolated.value = lastInput.attentionIsolated ? 1 : 0;
    shaftUniforms.uBeamDim.value = beamDim;
    shaftUniforms.uAttentionIsolated.value = lastInput.attentionIsolated ? 1 : 0;

    const apertureInfoAttr = apertureMesh.geometry.getAttribute("aApertureInfo") as InstancedBufferAttribute;
    const shaftParamsAttr = shaftMesh.geometry.getAttribute("aShaftParams") as InstancedBufferAttribute;
    const shaftFocusAttr = shaftMesh.geometry.getAttribute("aShaftFocus") as InstancedBufferAttribute;
    const shaftWallNormalAttr = shaftMesh.geometry.getAttribute("aShaftWallNormal") as InstancedBufferAttribute;

    for (let i = 0; i < apertures.length; i++) {
      const ap = apertures[i];
      const alpha = lastInput.attentionIsolated && !(ap.opacity > 0.22) ? 0.24 : Math.max(0.76, ap.opacity);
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
      const way = sunWay(ap), lands = strikes(ap.anchor, way, bounds);
      // A slanting beam draws its patch out, by as much as it leans to what it strikes.
      shellUniforms.uSunLands.value[i].set(...lands, Math.min(0.5 * bounds.halfW, Math.max(ap.width, ap.height)));
      tmpDir.set(lands[0] - ap.anchor[0], lands[1] - ap.anchor[1], lands[2] - ap.anchor[2]);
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
      shaftWallNormalAttr.setXYZ(i, ap.normal[0], ap.normal[1], ap.normal[2]);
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
      shaftWallNormalAttr.needsUpdate = true;
    }
  };

  const advanceBounds = (nowMs: number | undefined, bodies: readonly ChamberBody[], reducedMotion: boolean): ChamberBounds | null => {
    const req = computeChamberBounds(bodies, currentShape);
    if (nowMs === undefined || !Number.isFinite(nowMs)) {
      boundsMotion = stepChamberBounds(boundsMotion, req, { dtMs: 0, bodies, reducedMotion: true });
      lastBoundsStepAt = -Infinity;
      return boundsMotion.displayed;
    }
    const dtMs = !boundsMotion.settled && Number.isFinite(lastBoundsStepAt)
      ? Math.max(0, Math.min(100, nowMs - lastBoundsStepAt))
      : 0;
    lastBoundsStepAt = nowMs;
    boundsMotion = stepChamberBounds(boundsMotion, req, { dtMs, bodies, reducedMotion });
    return boundsMotion.displayed;
  };

  const rebuild = (options?: ChamberSyncOptions): void => {
    if (currentStyle === "off") {
      hideAll();
      return;
    }
    const displayed = advanceBounds(options?.nowMs, lastInput.bodies, Boolean(options?.reducedMotion));
    if (!displayed) {
      hideAll();
      return;
    }
    applyDisplayedBounds(displayed, true, lastInput.bodies);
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
    sync(input: ChamberSceneInput, options?: ChamberSyncOptions): void {
      lastInput = input;
      rebuild(options);
    },
    stepBounds(nowMs: number, bodies?: readonly ChamberBody[], reducedMotion = false): boolean {
      if (currentStyle === "off") return false;
      const activeBodies = bodies ?? lastInput.bodies;
      const prev = currentBounds;
      const displayed = advanceBounds(nowMs, activeBodies, reducedMotion);
      if (!displayed) {
        if (prev !== null) hideAll();
        return prev !== null;
      }
      const moved = !prev || prev.shape !== displayed.shape || maxFaceDiff(toFaces(prev), toFaces(displayed)) > 1e-6;
      if (moved || bodies !== undefined) {
        applyDisplayedBounds(displayed, false, activeBodies);
      }
      return moved;
    },
    isBoundsSettled: () => currentStyle === "off" || boundsMotion.settled,
    reset(): void {
      boundsMotion = createChamberBoundsMotion();
      lastBoundsStepAt = -Infinity;
      cachedClusters = [];
      lastInput = { bodies: [], doorways: [] };
      hideAll();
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
        // Match fragment back-face culling and grazing fade: vanished front-wall or edge-on sliver doors are never pickable.
        const cdx = camPos.x - ap.anchor[0];
        const cdy = camPos.y - ap.anchor[1];
        const cdz = camPos.z - ap.anchor[2];
        const camDist = Math.hypot(cdx, cdy, cdz);
        const camDot = cdx * nx + cdy * ny + cdz * nz;
        if (!(camDot > 0) || (camDist > 1e-4 && camDot / camDist < APERTURE_GRAZE_MIN_DOT)) continue;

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
        openingCount,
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

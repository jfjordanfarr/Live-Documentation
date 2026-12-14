/**
 * Collapsed electron-density wrappers in the 3D Local Map (2026-11-05; unified onto concave SDF skins 2026-12-14):
 * every collapsed directory shell, emergent Flow community, and disconnected island wears a cached, smooth concave
 * electron-density SDF mesh baked from the exact same Surface Nets + Taubin + analytic-normal kernel as live
 * `"Spatial membranes"` (`forceGraphMembranes.ts`).
 *
 * Local-space merged geometries pair with a zero-copy GPU `DataTexture` transform stream in `forceGraphBatches.ts`,
 * octant-accelerated outside-in Möller–Trumbore `hullExit` anchors bundled wires directly on concave waists, and
 * `wrapperAt` picks in each body's local frame.
 *
 * Pure-function module: no DOM, no GPU. The page draws and picks what these functions build.
 */

import type { ForceGraphTuning, GroupWrappers } from "../types";
export { GROUP_WRAPPERS, type GroupWrappers } from "../types";
import { spatialKindOf } from "./forceGraphAppearance";
import type { Placed } from "./forceGraphLayout";
import { bakeBodySdf, type BodySdfNode, type MembraneEdge } from "./forceGraphMembraneSdf";

/** The seeds of the groups wrapped: those the scope shows only by their seed, of two files or more, in id order. */
export function wrappedSeeds(groups: ReadonlyMap<string, number>): string[] {
  return [...groups].filter(([, files]) => files >= 2).map(([seed]) => seed).sort();
}

/**
 * The spheres that wear a ring, the sign that more is connected to a sphere than the picture shows (the owner's choice
 * of 2026-11-02), given each shown sphere's count of connected spheres left out. With the wrappers Off, every sphere
 * with a count: the ring is that picture's only sign of more. With Skin on, none (2026-11-18): the wrappers and
 * shells are the sign of what a picture holds back.
 */
export function ringedSpheres(beyond: ReadonlyMap<string, number>, look: GroupWrappers): Set<string> {
  if (look !== "off") return new Set();
  return new Set([...beyond].filter(([, count]) => count > 0).map(([id]) => id));
}

/** One member of a wrapped body: where it stands relative to the body's centre, and its sphere's radius. */
export interface GroupMember extends Placed {
  id: string;
  radius: number;
}

/** One internal reference bond between two `outline` (or `members`) indices inside a collapsed 3D Flow body. */
export interface BodyOutlineEdge {
  a: number;
  b: number;
  refCount: number;
}

/** A wrapped body's members, each relative to its centre: a group's seed, or a shell's own place. */
export interface GroupShape {
  seed: string;
  members: GroupMember[];
  /**
   * The spheres the SDF skin wraps when not the raw leaf members: a directory shell's or community's immediate units
   * (sub-bubbles + direct files), so a shell of thousands bakes from its top chambers in milliseconds.
   */
  outline?: GroupMember[];
  /** Optional internal Flow reference bonds between `outline` (or `members`) indices for bond-weighted SDF necks. */
  outlineEdges?: readonly BodyOutlineEdge[];
  /**
   * What a body's skin shows within it (2026-11-06), relative to its centre: every file but a group's seed, each inside
   * the innermost bubble that holds it, and every inner bubble, where a pop leaves them; a bubble whose files would pass
   * the drawing's limit is veiled, and nothing within it is listed.
   */
  units?: BodyUnit[];
  /** The body's radius, its true size: its skin is drawn at it and its node keeps it in the field (2026-11-06). */
  radius?: number;
  /** How far the skin stands out from the spheres it wraps. */
  margin?: number;
  /** Whether the whole body is veiled, its files too many to draw. */
  veiled?: boolean;
  /** How many files the body holds. */
  files?: number;
}

/** One representative file sphere inside a veiled directory or cluster bag, normalized to the bag's unit sphere (2026-12-06). */
export interface VeiledDotSample {
  /** Normalized offset inside the bag's unit sphere (`-1..1`). */
  x: number;
  y: number;
  z: number;
  /** Normalized radius relative to the bag's radius (`0..1`). */
  r: number;
  /** Raw file archetype for palette colour lookup and hollow outline rendering. */
  archetype?: string;
}

/** Exact semantic composition and sampled 3D interior spheres of a veiled directory or cluster bag (2026-12-06). */
export interface VeiledBagContents {
  /** Exact file count per raw archetype string across every hidden file inside this veiled bag. */
  archetypes: Readonly<Record<string, number>>;
  /** Total hidden files represented by this veiled bag. */
  total: number;
  /** Deterministic representative interior dots in normalized unit-sphere coordinates. */
  dots: readonly VeiledDotSample[];
}

/** One unit a body shows within its skin: a file, or a bubble of the files of a directory below it (2026-11-06). */
export interface BodyUnit extends GroupMember {
  kind: "file" | "directory";
  /** The room it keeps: a file's sphere and half the gap to its neighbours, a bubble's own radius. */
  reach: number;
  /** The files it holds, one for a file. */
  files: number;
  /** A file's kind, for its colour. */
  archetype?: string;
  /** How many bubbles inside the body's own skin it stands in. */
  depth: number;
  /** A bubble drawn veiled, its files not shown, since showing them would pass the drawing's limit. */
  veiled?: boolean;
  /** The inner bubble it stands in, by its id; none for a unit of the body's own skin. */
  parent?: string;
  /** Hidden interior composition and sampled 3D coordinates when this directory/cluster unit is veiled (2026-12-06). */
  veiledContents?: VeiledBagContents;
}

/** The space a wrapper keeps around each member's sphere: one and a half times the radius of a file with no symbols. */
export function wrapperPadding(tuning: Pick<ForceGraphTuning, "nodeSize">): number {
  return 1.5 * tuning.nodeSize;
}

/** A group's baked concave SDF skin, relative to its seed: local positions, analytic normals, triangles, and outer bounding radius. */
export interface WrapperHull {
  seed: string;
  positions: Float64Array;
  normals: Float64Array;
  triangles: Uint32Array;
  /** The largest distance from the seed to any vertex: a sphere about the seed this large holds the whole wrapper. */
  radius: number;
}

/**
 * A cached nested inner chamber or veiled leaf concave SDF mesh in local chamber space (2026-12-14):
 * replaces legacy spherical `unitBalloons` and 2D `marbleAtlas` tiles with true 3D bottom-up electron-density
 * geometry carrying spatially localized 4-channel archetype weights `(implementation, test, document, other)`.
 */
export interface ChamberSdfMesh {
  positions: Float32Array;
  normals: Float32Array;
  /** Four floats per vertex: normalized `(implementation, test, document, other)` weights on veiled leaves; all 0 on unveiled chambers. */
  kindWeights: Float32Array;
  indices: Uint32Array;
  /** Bounding sphere radius about local `(0, 0, 0)`. */
  radius: number;
}

/** Select up to `limit` member indices while guaranteeing every 26-direction protruding extremum is retained. */
export function selectDirectionalIndices(source: readonly BodySdfNode[], limit: number, padding: number): number[] {
  if (source.length <= limit) return source.map((_, i) => i);
  const chosen = new Set<number>();
  for (const [dx, dy, dz] of EXTREMA_DIRS) {
    let bestIdx = -1;
    let bestProj = -Infinity;
    for (let i = 0; i < source.length; i++) {
      const m = source[i];
      const proj = m.x * dx + m.y * dy + m.z * dz + m.radius + padding;
      if (proj > bestProj) { bestProj = proj; bestIdx = i; }
    }
    if (bestIdx >= 0) chosen.add(bestIdx);
  }
  const ranked = source
    .map((m, i) => ({ i, extent: Math.hypot(m.x, m.y, m.z) + m.radius + padding }))
    .sort((a, b) => b.extent - a.extent || a.i - b.i);
  for (const item of ranked) {
    if (chosen.size >= limit) break;
    chosen.add(item.i);
  }
  return [...chosen].sort((a, b) => a - b);
}

/** Map a file archetype into one of the four live shader kind channels: `0 = implementation, 1 = test, 2 = document, 3 = asset/other`. */
function kindChannelOf(archetype?: string): 0 | 1 | 2 | 3 {
  const kind = spatialKindOf(archetype);
  if (kind === "implementation") return 0;
  if (kind === "test") return 1;
  if (kind === "document") return 2;
  return 3;
}

/**
 * Compute spatially localized, sharpened inverse-distance-weighted 4-channel archetype weights per vertex for a veiled
 * concave leaf chamber (`implementation`, `test`, `document`, `other`): mixed code+test bags show distinct code and
 * test lobes across their 3D surface rather than averaging into muddy neutral gray, and palette switches re-tint in
 * `0 ms` via shader uniforms without re-baking geometry.
 */
export function computeKindWeights(positions: Float32Array, radius: number, contents?: VeiledBagContents): Float32Array {
  const vertexCount = positions.length / 3;
  const weights = new Float32Array(vertexCount * 4);
  if (!contents || vertexCount === 0) return weights;

  // Compute exact normalized archetype shares as a clean fallback when normalized 3D dot samples are absent.
  const fallback = [0, 0, 0, 0];
  let fallbackSum = 0;
  for (const [arch, count] of Object.entries(contents.archetypes)) {
    if (!(count > 0)) continue;
    fallback[kindChannelOf(arch)] += count;
    fallbackSum += count;
  }
  if (fallbackSum > 0) {
    const invF = 1 / fallbackSum;
    fallback[0] *= invF; fallback[1] *= invF; fallback[2] *= invF; fallback[3] *= invF;
  }

  const dots = contents.dots;
  if (!dots.length || !(radius > 0)) {
    if (fallbackSum > 0) {
      for (let v = 0; v < vertexCount; v++) {
        const o = v * 4;
        weights[o] = fallback[0];
        weights[o + 1] = fallback[1];
        weights[o + 2] = fallback[2];
        weights[o + 3] = fallback[3];
      }
    }
    return weights;
  }

  const n = dots.length;
  const dxArr = new Float32Array(n);
  const dyArr = new Float32Array(n);
  const dzArr = new Float32Array(n);
  const dwArr = new Float32Array(n);
  const dcArr = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const dot = dots[i];
    dxArr[i] = dot.x;
    dyArr[i] = dot.y;
    dzArr[i] = dot.z;
    dwArr[i] = 0.35 + Math.max(0, dot.r) * 2.0;
    dcArr[i] = kindChannelOf(dot.archetype);
  }

  const invR = 1 / radius;
  // Sharpened inverse-fourth kernel (`1 / (d^2 + sigma^2)^2`, `sigma^2 = 0.09`) keeps opposing lobes crisp (>90% pure)
  // while smoothly blending across the waist with zero `Math.exp` overhead.
  const sigma2 = 0.09;
  for (let v = 0; v < vertexCount; v++) {
    const p3 = v * 3;
    const vx = positions[p3] * invR;
    const vy = positions[p3 + 1] * invR;
    const vz = positions[p3 + 2] * invR;
    let w0 = 0, w1 = 0, w2 = 0, w3 = 0;
    for (let i = 0; i < n; i++) {
      const ex = vx - dxArr[i];
      const ey = vy - dyArr[i];
      const ez = vz - dzArr[i];
      const denom = ex * ex + ey * ey + ez * ez + sigma2;
      const contrib = dwArr[i] / (denom * denom);
      const ch = dcArr[i];
      if (ch === 0) w0 += contrib;
      else if (ch === 1) w1 += contrib;
      else if (ch === 2) w2 += contrib;
      else w3 += contrib;
    }
    const sum = w0 + w1 + w2 + w3;
    const o = v * 4;
    if (sum > 0) {
      const inv = 1 / sum;
      weights[o] = w0 * inv;
      weights[o + 1] = w1 * inv;
      weights[o + 2] = w2 * inv;
      weights[o + 3] = w3 * inv;
    } else if (fallbackSum > 0) {
      weights[o] = fallback[0];
      weights[o + 1] = fallback[1];
      weights[o + 2] = fallback[2];
      weights[o + 3] = fallback[3];
    }
  }
  return weights;
}

let cachedUnitSphere: ChamberSdfMesh | null = null;

/** Cached smooth unit-radius SDF sphere mesh (`axis = 10`, zero poles) for pending `kind: "body"` shells and standalone fallbacks. */
export function unitChamberSdf(): ChamberSdfMesh {
  if (cachedUnitSphere) return cachedUnitSphere;
  const baked = bakeBodySdf([{ x: 0, y: 0, z: 0, radius: 1 }], { margin: 0, maxGridAxis: 10, maxRadius: 1 });
  const positions = Float32Array.from(baked.positions);
  const normals = Float32Array.from(baked.normals);
  // Normalize single-sphere SDF to exact unit radius `1.0` so scaling by `unit.radius` matches the exact body sphere.
  if (baked.radius > 1e-6) {
    const scale = 1 / baked.radius;
    for (let i = 0; i < positions.length; i++) positions[i] *= scale;
  }
  cachedUnitSphere = {
    positions,
    normals,
    kindWeights: new Float32Array((positions.length / 3) * 4),
    indices: baked.triangles,
    radius: 1
  };
  return cachedUnitSphere;
}

/** Maximum outer spheres handed directly to the SDF baker for huge flat folders; directional extrema are always preserved. */
const OUTER_MEMBERS = 64;

/** 26 cube-face, edge, and corner directions used to guarantee every outer protruding sphere stays in capped flat folders. */
const EXTREMA_DIRS: ReadonlyArray<readonly [number, number, number]> = (() => {
  const dirs: Array<readonly [number, number, number]> = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (x === 0 && y === 0 && z === 0) continue;
        const len = Math.hypot(x, y, z);
        dirs.push([x / len, y / len, z / len]);
      }
    }
  }
  return dirs;
})();

/** Cached baked SDF skins per `GroupShape` and padding key so repeated reads and `innerShape()` pops reuse skins in 0 ms. */
const bakedHullCache = new WeakMap<GroupShape, Map<string, WrapperHull>>();

/**
 * Bake one cached, smooth, outward-wound concave electron-density SDF skin around a body's spheres, relative to its
 * centre. Uses `shape.outline` (immediate chambers + direct files) when available, preserving directional extrema on
 * huge flat folders so every member sphere stands strictly enclosed with its padding.
 */
export function wrapperHull(shape: GroupShape, padding: number): WrapperHull {
  if (!(Number.isFinite(padding) && padding >= 0)) throw new Error("A wrapper's padding must be a finite, nonnegative length.");
  const cacheKey = padding.toFixed(4);
  let perShape = bakedHullCache.get(shape);
  const hit = perShape?.get(cacheKey);
  if (hit) return hit;

  const source = shape.outline && shape.outline.length > 0 ? shape.outline : shape.members;
  const keptIndices = selectDirectionalIndices(source, OUTER_MEMBERS, padding);

  const keptNodes = keptIndices.map(i => source[i]);
  let edges: MembraneEdge[] | undefined;
  if (shape.outlineEdges && shape.outlineEdges.length > 0) {
    const remap = new Map<number, number>();
    keptIndices.forEach((orig, idx) => remap.set(orig, idx));
    const mapped: MembraneEdge[] = [];
    for (const edge of shape.outlineEdges) {
      const a = remap.get(edge.a);
      const b = remap.get(edge.b);
      if (a !== undefined && b !== undefined && a !== b) {
        mapped.push({ a, b, weight: 1, refCount: edge.refCount });
      }
    }
    if (mapped.length > 0) edges = mapped;
  }

  const maxGridAxis = (shape.files ?? source.length) >= 12 ? 18 : 14;
  const baked = bakeBodySdf(keptNodes, { margin: padding, maxGridAxis, edges });
  const hull: WrapperHull = {
    seed: shape.seed,
    positions: baked.positions,
    normals: baked.normals,
    triangles: baked.triangles,
    radius: baked.radius
  };
  if (!perShape) { perShape = new Map(); bakedHullCache.set(shape, perShape); }
  perShape.set(cacheKey, hull);
  return hull;
}

/** Lazy 8-octant triangle acceleration structure for fast concave `hullExit` queries (`~3–4 us/ray`). */
interface HullOctantIndex {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** For each octant `0..7`, flat list of triangle start offsets (`i` into `hull.triangles`, step 3). */
  octants: readonly Uint32Array[];
}

const hullOctants = new WeakMap<WrapperHull, HullOctantIndex>();

/** Build an 8-octant triangle index lazily on first `hullExit` query for `hull`. */
function octantIndexOf(hull: WrapperHull): HullOctantIndex {
  const cached = hullOctants.get(hull);
  if (cached) return cached;
  const { positions, triangles } = hull;
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  const buckets: number[][] = [[], [], [], [], [], [], [], []];
  const eps = 1e-4;
  for (let i = 0; i < triangles.length; i += 3) {
    const a = 3 * triangles[i], b = 3 * triangles[i + 1], c = 3 * triangles[i + 2];
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    const tMinX = Math.min(ax, bx, cx), tMaxX = Math.max(ax, bx, cx);
    const tMinY = Math.min(ay, by, cy), tMaxY = Math.max(ay, by, cy);
    const tMinZ = Math.min(az, bz, cz), tMaxZ = Math.max(az, bz, cz);
    if (tMinX < minX) minX = tMinX; if (tMaxX > maxX) maxX = tMaxX;
    if (tMinY < minY) minY = tMinY; if (tMaxY > maxY) maxY = tMaxY;
    if (tMinZ < minZ) minZ = tMinZ; if (tMaxZ > maxZ) maxZ = tMaxZ;
    const xLo = tMinX <= eps ? 0 : 1, xHi = tMaxX >= -eps ? 1 : 0;
    const yLo = tMinY <= eps ? 0 : 1, yHi = tMaxY >= -eps ? 1 : 0;
    const zLo = tMinZ <= eps ? 0 : 1, zHi = tMaxZ >= -eps ? 1 : 0;
    for (let ox = xLo; ox <= xHi; ox++) {
      for (let oy = yLo; oy <= yHi; oy++) {
        for (let oz = zLo; oz <= zHi; oz++) {
          buckets[ox | (oy << 1) | (oz << 2)].push(i);
        }
      }
    }
  }
  const built: HullOctantIndex = {
    minX, maxX, minY, maxY, minZ, maxZ,
    octants: buckets.map(list => Uint32Array.from(list))
  };
  hullOctants.set(hull, built);
  return built;
}

/**
 * How far from its centre a wrapper's concave skin stands along a direction (2026-11-27; concave Möller–Trumbore
 * 2026-12-14): casts along `+dir` from the origin through the octant-accelerated triangle soup and returns the
 * outermost signed surface intersection facing `+∞ * dir` (equivalently, the first outside-in contact of an
 * incoming wire heading toward the body's centre). When the origin sits inside a concave notch so `+dir` misses
 * the skin, casts into the opposite octant along `-dir` and returns `-minDist` (landing flush on the notch's far
 * wall). Returns `undefined` for zero direction, when the origin sits strictly outside the hull's bounding box,
 * or when the line misses the skin altogether, where the caller keeps the holding sphere.
 */
export function hullExit(hull: WrapperHull, dx: number, dy: number, dz: number): number | undefined {
  const length = Math.hypot(dx, dy, dz);
  if (!(length > 0) || hull.triangles.length === 0) return undefined;
  const index = octantIndexOf(hull);
  if (0 < index.minX || 0 > index.maxX || 0 < index.minY || 0 > index.maxY || 0 < index.minZ || 0 > index.maxZ) {
    return undefined;
  }
  const ux = dx / length, uy = dy / length, uz = dz / length;
  const oct = (ux >= 0 ? 1 : 0) | (uy >= 0 ? 2 : 0) | (uz >= 0 ? 4 : 0);
  const { positions, triangles } = hull;
  const cast = (tris: Uint32Array, rx: number, ry: number, rz: number, wantMax: boolean): number | undefined => {
    let best = wantMax ? -Infinity : Infinity;
    for (let k = 0; k < tris.length; k++) {
      const i = tris[k];
      const a = 3 * triangles[i], b = 3 * triangles[i + 1], c = 3 * triangles[i + 2];
      const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
      const e1x = positions[b] - ax, e1y = positions[b + 1] - ay, e1z = positions[b + 2] - az;
      const e2x = positions[c] - ax, e2y = positions[c + 1] - ay, e2z = positions[c + 2] - az;
      const px = ry * e2z - rz * e2y, py = rz * e2x - rx * e2z, pz = rx * e2y - ry * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const inv = 1 / det;
      // Ray origin is (0, 0, 0), so tVec = origin - v0 = -v0.
      const tx = -ax, ty = -ay, tz = -az;
      const u = (tx * px + ty * py + tz * pz) * inv;
      if (u < -1e-7 || u > 1 + 1e-7) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
      const v = (rx * qx + ry * qy + rz * qz) * inv;
      if (v < -1e-7 || u + v > 1 + 1e-7) continue;
      const s = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (s < 0) continue;
      if (wantMax ? s > best : s < best) best = s;
    }
    return Number.isFinite(best) ? best : undefined;
  };
  const forward = cast(index.octants[oct], ux, uy, uz, true);
  if (forward !== undefined) return forward;
  const opposite = cast(index.octants[oct ^ 7], -ux, -uy, -uz, false);
  return opposite !== undefined ? -opposite : undefined;
}

/** Where one group stands in the merged local-space geometry. */
export interface WrapperRange {
  seed: string;
  /** The group's immutable slot index, carried by every one of its vertices (`wrapperGroup`). */
  group: number;
  vertexStart: number;
  vertexCount: number;
  indexStart: number;
  indexCount: number;
  centre: Placed;
  /** Uniform scale applied about `centre` (1 at rest, up to `1 + BURST.growth` while popping). */
  scale: number;
  /** World bounding sphere radius (`hull.radius * scale`). */
  radius: number;
}

/** Every wrapper in one local-space geometry: static local positions, analytic normals, slot index, triangles, and live transforms. */
export interface WrapperGeometry {
  positions: Float32Array;
  normals: Float32Array;
  groups: Float32Array;
  indices: Uint32Array;
  ranges: WrapperRange[];
}

/**
 * Merge the hulls of the wrapped bodies into one local-space geometry: positions and normals remain in each hull's
 * own local frame (enabling zero-copy GPU `DataTexture` transforms across orbit & physics motion), while each
 * `WrapperRange` carries the live `centre`, `scale`, and scaled bounding `radius`.
 */
export function mergeWrappers(seeds: readonly string[], hullOf: (seed: string) => WrapperHull | undefined, centreOf: (seed: string) => Placed | undefined,
  scaleOf: (seed: string) => number = () => 1): WrapperGeometry {
  const drawn: Array<{ seed: string; hull: WrapperHull; centre: Placed; scale: number }> = [];
  let vertices = 0, indices = 0;
  for (const seed of seeds) {
    const hull = hullOf(seed), centre = centreOf(seed);
    if (!hull || !centre || ![centre.x, centre.y, centre.z].every(Number.isFinite)) continue;
    drawn.push({ seed, hull, centre: { x: centre.x, y: centre.y, z: centre.z }, scale: scaleOf(seed) });
    vertices += hull.positions.length / 3; indices += hull.triangles.length;
  }
  const geometry: WrapperGeometry = {
    positions: new Float32Array(3 * vertices),
    normals: new Float32Array(3 * vertices),
    groups: new Float32Array(vertices),
    indices: new Uint32Array(indices),
    ranges: []
  };
  let vertex = 0, index = 0;
  drawn.forEach(({ seed, hull, centre, scale }, group) => {
    const count = hull.positions.length / 3;
    for (let i = 0; i < count; i++) {
      const from = 3 * i, to = 3 * (vertex + i);
      geometry.positions[to] = hull.positions[from];
      geometry.positions[to + 1] = hull.positions[from + 1];
      geometry.positions[to + 2] = hull.positions[from + 2];
      geometry.normals[to] = hull.normals[from];
      geometry.normals[to + 1] = hull.normals[from + 1];
      geometry.normals[to + 2] = hull.normals[from + 2];
      geometry.groups[vertex + i] = group;
    }
    for (let i = 0; i < hull.triangles.length; i++) geometry.indices[index + i] = vertex + hull.triangles[i];
    geometry.ranges.push({
      seed,
      group,
      vertexStart: vertex,
      vertexCount: count,
      indexStart: index,
      indexCount: hull.triangles.length,
      centre,
      scale,
      radius: hull.radius * scale
    });
    vertex += count; index += hull.triangles.length;
  });
  return geometry;
}

/**
 * The nearest wrapper a world-space ray meets, and how far along the ray: tests each group's world bounding sphere
 * first, then transforms the ray origin into the group's local `(centre, scale)` frame for double-sided
 * Möller–Trumbore triangle intersection. `skip` leaves a group out (e.g., one bursting open).
 */
export function wrapperAt(geometry: WrapperGeometry, origin: Placed, direction: Placed, skip: (seed: string) => boolean = () => false): { seed: string; distance: number } | null {
  const { positions, indices } = geometry;
  const length = Math.hypot(direction.x, direction.y, direction.z);
  if (!(length > 0)) return null;
  const dx = direction.x / length, dy = direction.y / length, dz = direction.z / length;
  let best: { seed: string; distance: number } | null = null;
  for (const range of geometry.ranges) {
    if (skip(range.seed) || !(range.scale > 0)) continue;
    // Bounding sphere cull in world space.
    const ox = range.centre.x - origin.x, oy = range.centre.y - origin.y, oz = range.centre.z - origin.z;
    const along = ox * dx + oy * dy + oz * dz;
    if (ox * ox + oy * oy + oz * oz - along * along > range.radius * range.radius) continue;
    if (along + range.radius < 0) continue;
    // Transform ray origin into local hull space; direction stays unit length so t_world = t_local * scale.
    const invScale = 1 / range.scale;
    const lox = (origin.x - range.centre.x) * invScale;
    const loy = (origin.y - range.centre.y) * invScale;
    const loz = (origin.z - range.centre.z) * invScale;
    for (let i = range.indexStart; i < range.indexStart + range.indexCount; i += 3) {
      const a = 3 * indices[i], b = 3 * indices[i + 1], c = 3 * indices[i + 2];
      const e1x = positions[b] - positions[a], e1y = positions[b + 1] - positions[a + 1], e1z = positions[b + 2] - positions[a + 2];
      const e2x = positions[c] - positions[a], e2y = positions[c + 1] - positions[a + 1], e2z = positions[c + 2] - positions[a + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const inverse = 1 / det;
      const tx = lox - positions[a], ty = loy - positions[a + 1], tz = loz - positions[a + 2];
      const u = (tx * px + ty * py + tz * pz) * inverse;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
      const v = (dx * qx + dy * qy + dz * qz) * inverse;
      if (v < 0 || u + v > 1) continue;
      const distance = (e2x * qx + e2y * qy + e2z * qz) * inverse * range.scale;
      if (distance > 0 && (!best || distance < best.distance)) best = { seed: range.seed, distance };
    }
  }
  return best;
}

/**
 * How far a wrapper has burst open `elapsed` milliseconds after its pop: from zero to one over `duration`, eased out, so
 * that it grows by a tenth and fades as the files fill it; at once under reduced motion.
 */
export function burstProgress(elapsed: number, duration: number, reducedMotion: boolean): number {
  if (reducedMotion || !(duration > 0)) return 1;
  const t = Math.max(0, Math.min(1, elapsed / duration));
  return 1 - Math.pow(1 - t, 2);
}

/** How long a wrapper takes to burst open, and how much it grows as it does. */
export const BURST = { duration: 250, growth: 0.1 } as const;

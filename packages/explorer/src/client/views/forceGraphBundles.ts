/**
 * Hierarchical edge bundling and quadratic Bézier ribbon math for the 3D Local Map (2026-11-25).
 *
 * Cross-directory reference wires route through the live 3D centroids of intermediate directories along the shortest
 * path in the directory hierarchy from one endpoint's directory up to their lowest common ancestor and down to the
 * other's. Same-directory wires, containment spokes, hovered 1-star traces and active paths stay straight.
 *
 * Pure module: no DOM, no Three.js scene state; shared by `forceGraphBatches.ts` (GPU upload, frustum culling, picking)
 * and `forceGraphView.ts`.
 */

/** Number of quadratic Bézier segments per 3D wire ribbon (shared by GPU geometry, frustum culling and CPU picking). */
export const CURVE_SEGMENTS = 16;

/** Default bundling strength β ∈ [0, 1] for cross-directory background reference wires in Bundled routing. */
export const BUNDLE_STRENGTH = 0.6;

/**
 * Maximum ratio of pull-target offset |M - chordMid| to chord length |P1 - P0|.
 * Long cross-folder highways bundle freely through their directory skeleton, while short wires between adjacent
 * spheres whose ancestor centroid lies far away cannot blow up into wide hairpin loops.
 */
export const MAX_BUNDLE_OFFSET_RATIO = 0.65;

/** Minimal node fields read to place a node in the directory hierarchy. */
export interface BundleableNode {
  id: string;
  codeRelativePath?: string;
  directoryPath?: string;
  shellFiles?: number;
}

/** A 3D point in layout world coordinates. */
export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Resolve a 3D node's directory path: a directory hub or shell stands for its own directory; a source file or related
 * document belongs to its parent directory (empty string `""` for scan root).
 */
export function nodeDirectoryOf(node: BundleableNode): string {
  if (node.directoryPath !== undefined) return node.directoryPath;
  if (node.shellFiles !== undefined) return node.codeRelativePath ?? "";
  const path = node.codeRelativePath ?? node.id;
  const slash = path.lastIndexOf("/");
  return slash === -1 ? "" : path.slice(0, slash);
}

/** The parent directory of a normalized POSIX path (`""` for top-level entries and root itself). */
function parentOf(directory: string): string {
  if (!directory) return "";
  const slash = directory.lastIndexOf("/");
  return slash === -1 ? "" : directory.slice(0, slash);
}

/** Every ancestor of `directory`, from `directory` itself up to the scan root `""`. */
export function directoryAncestors(directory: string): string[] {
  const chain: string[] = [directory];
  let current = directory;
  while (current !== "") {
    current = parentOf(current);
    chain.push(current);
  }
  return chain;
}

/**
 * Shortest path through the directory tree from `dirA` up to `LCA(dirA, dirB)` and down to `dirB`.
 * Same directory returns `[dirA]`.
 */
export function directorySkeletonPath(dirA: string, dirB: string): string[] {
  if (dirA === dirB) return [dirA];
  const ancestorsA = directoryAncestors(dirA);
  const indexInA = new Map<string, number>();
  for (let i = 0; i < ancestorsA.length; i++) indexInA.set(ancestorsA[i], i);
  const downFromLca: string[] = [];
  let current = dirB;
  let meetAt = -1;
  for (;;) {
    const found = indexInA.get(current);
    if (found !== undefined) {
      meetAt = found;
      break;
    }
    downFromLca.push(current);
    if (current === "") break;
    current = parentOf(current);
  }
  const upToLca = ancestorsA.slice(0, meetAt + 1);
  downFromLca.reverse();
  return [...upToLca, ...downFromLca];
}

/**
 * The directory centroids averaged to form the bundle pull target `M` for a cross-directory wire `(dirA, dirB)`:
 * - Same directory: empty array (no bundling).
 * - Separated by one or more ancestor hops (e.g. sibling folders `a/x -> a -> a/y`, or deeper cross-branch paths):
 *   every strictly intermediate directory along the skeleton path (for siblings, their LCA).
 * - Direct parent-child (`a -> a/x`, path length 2): both endpoint directories, pulling wires into a shared corridor
 *   midpoint between parent and child clusters.
 */
export function intermediateDirectories(dirA: string, dirB: string): string[] {
  if (dirA === dirB) return [];
  const path = directorySkeletonPath(dirA, dirB);
  return path.length > 2 ? path.slice(1, -1) : path;
}

/**
 * Precomputed integer-indexed directory skeleton for zero-allocation per-frame centroid updates and bundle control
 * point evaluation in `forceGraphBatches.ts`.
 */
export interface DirectorySkeleton {
  /** Directory path strings indexed by directory id (index 0 is always scan root `""`). */
  readonly directories: readonly string[];
  /** Parent directory index for each directory (`-1` for scan root `""`). */
  readonly parent: Int32Array;
  /** Depth from scan root (`0` for `""`). */
  readonly depth: Int32Array;
  /** Directory index for each node in membership order. */
  readonly nodeDir: Int32Array;
  /** Live 3D centroid `(x, y, z)` for each directory, updated every frame by {@link updateDirectoryCentroids}. */
  readonly centroids: Float64Array;
  /** Visible node count contributing to each directory's centroid this frame. */
  readonly counts: Uint32Array;
  /** CSR offsets into {@link pathDirs} per link (`pathOffsets[i] === pathOffsets[i + 1]` for same-directory links). */
  readonly pathOffsets: Int32Array;
  /** Flattened directory indices whose centroids are averaged to form each cross-directory link's pull target `M`. */
  readonly pathDirs: Int32Array;
}

/**
 * Build a {@link DirectorySkeleton} once per graph membership change (`setData`), indexing every node's directory and
 * ancestor chain and precomputing each link's intermediate skeleton directory indices.
 */
export function buildDirectorySkeleton(
  nodeDirectories: readonly string[],
  linkEnds: ArrayLike<number>,
  linkCount: number
): DirectorySkeleton {
  const dirToIndex = new Map<string, number>([["", 0]]);
  const directories: string[] = [""];
  const parentList: number[] = [-1];
  const depthList: number[] = [0];

  const intern = (dir: string): number => {
    const existing = dirToIndex.get(dir);
    if (existing !== undefined) return existing;
    const pIdx = intern(parentOf(dir));
    const idx = directories.length;
    dirToIndex.set(dir, idx);
    directories.push(dir);
    parentList.push(pIdx);
    depthList.push(depthList[pIdx] + 1);
    return idx;
  };

  const nodeDir = new Int32Array(nodeDirectories.length);
  for (let i = 0; i < nodeDirectories.length; i++) {
    nodeDir[i] = intern(nodeDirectories[i]);
  }

  const parent = Int32Array.from(parentList);
  const depth = Int32Array.from(depthList);
  const pathOffsets = new Int32Array(linkCount + 1);
  const pathDirsList: number[] = [];

  // Cache intermediate skeleton directory lists by directed/undirected directory pair `(min(da, db), max(da, db))`.
  const pairCache = new Map<string, readonly number[]>();
  const upA: number[] = [];
  const upB: number[] = [];

  for (let i = 0; i < linkCount; i++) {
    pathOffsets[i] = pathDirsList.length;
    const da = nodeDir[linkEnds[2 * i]];
    const db = nodeDir[linkEnds[2 * i + 1]];
    if (da === db) continue;
    const key = da < db ? `${da}:${db}` : `${db}:${da}`;
    let dirs = pairCache.get(key);
    if (!dirs) {
      upA.length = 0;
      upB.length = 0;
      let a = da;
      let b = db;
      while (depth[a] > depth[b]) { upA.push(a); a = parent[a]; }
      while (depth[b] > depth[a]) { upB.push(b); b = parent[b]; }
      while (a !== b) { upA.push(a); upB.push(b); a = parent[a]; b = parent[b]; }
      const lca = a;
      // Full path is [...upA, lca, ...upB.reverse()]; strictly intermediate drops first (da) and last (db).
      const full: number[] = [...upA, lca];
      for (let k = upB.length - 1; k >= 0; k--) full.push(upB[k]);
      dirs = full.length > 2 ? full.slice(1, -1) : full;
      pairCache.set(key, dirs);
    }
    for (let k = 0; k < dirs.length; k++) pathDirsList.push(dirs[k]);
  }
  pathOffsets[linkCount] = pathDirsList.length;

  const dirCount = directories.length;
  return {
    directories,
    parent,
    depth,
    nodeDir,
    centroids: new Float64Array(dirCount * 3),
    counts: new Uint32Array(dirCount),
    pathOffsets,
    pathDirs: Int32Array.from(pathDirsList)
  };
}

/**
 * Recompute every directory's live 3D centroid from current node `positions` (flat `[x0, y0, z0, ...]`).
 * Each placed node contributes to its own directory and every ancestor directory up to the scan root.
 */
export function updateDirectoryCentroids(
  skeleton: DirectorySkeleton,
  positions: ArrayLike<number>,
  nodeCount: number
): void {
  const { parent, nodeDir, centroids, counts } = skeleton;
  centroids.fill(0);
  counts.fill(0);
  for (let i = 0; i < nodeCount; i++) {
    const p = i * 3;
    const x = positions[p];
    const y = positions[p + 1];
    const z = positions[p + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    for (let d = nodeDir[i]; d !== -1; d = parent[d]) {
      const c = d * 3;
      centroids[c] += x;
      centroids[c + 1] += y;
      centroids[c + 2] += z;
      counts[d] += 1;
    }
  }
  for (let d = 0; d < counts.length; d++) {
    const n = counts[d];
    if (n > 1) {
      const c = d * 3;
      centroids[c] /= n;
      centroids[c + 1] /= n;
      centroids[c + 2] /= n;
    }
  }
}

/**
 * Compute and write the clamped midpoint pull target `M` for `linkIndex` into `out[outOffset..outOffset+2]`.
 * Returns `true` when the link spans distinct directories with populated centroids, `false` otherwise.
 */
export function writeBundleControlPoint(
  skeleton: DirectorySkeleton,
  linkIndex: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  out: Float64Array,
  outOffset: number
): boolean {
  const start = skeleton.pathOffsets[linkIndex];
  const end = skeleton.pathOffsets[linkIndex + 1];
  if (start === end) return false;
  const { centroids, counts, pathDirs } = skeleton;
  let mx = 0;
  let my = 0;
  let mz = 0;
  let used = 0;
  for (let k = start; k < end; k++) {
    const d = pathDirs[k];
    if (!counts[d]) continue;
    const c = d * 3;
    mx += centroids[c];
    my += centroids[c + 1];
    mz += centroids[c + 2];
    used++;
  }
  if (!used) return false;
  mx /= used;
  my /= used;
  mz /= used;

  // Guard short adjacent cross-directory wires from wild hairpin loops if an ancestor centroid sits far away.
  const chord = Math.hypot(bx - ax, by - ay, bz - az);
  const midX = 0.5 * (ax + bx);
  const midY = 0.5 * (ay + by);
  const midZ = 0.5 * (az + bz);
  const ox = mx - midX;
  const oy = my - midY;
  const oz = mz - midZ;
  const offsetDist = Math.hypot(ox, oy, oz);
  const maxOffset = MAX_BUNDLE_OFFSET_RATIO * chord;
  if (chord > 0 && offsetDist > maxOffset) {
    const scale = maxOffset / offsetDist;
    mx = midX + ox * scale;
    my = midY + oy * scale;
    mz = midZ + oz * scale;
  }

  out[outOffset] = mx;
  out[outOffset + 1] = my;
  out[outOffset + 2] = mz;
  return true;
}

/**
 * Compute the effective quadratic Bézier control point `Q` matching the GPU ribbon shader:
 * `Q = mid + 2 * strength * (curveMid - mid)`, so the curve midpoint at `t = 0.5` is `mix(mid, curveMid, strength)`
 * and the entire quadratic Bézier curve lies strictly inside the convex hull `{P0, Q, P1}`.
 */
export function bezierControlPoint(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  mx: number,
  my: number,
  mz: number,
  strength: number
): Point3 {
  const midX = 0.5 * (ax + bx);
  const midY = 0.5 * (ay + by);
  const midZ = 0.5 * (az + bz);
  const factor = 2 * strength;
  return {
    x: midX + factor * (mx - midX),
    y: midY + factor * (my - midY),
    z: midZ + factor * (mz - midZ)
  };
}

/**
 * Evaluate the 3D wire curve at parameter `t ∈ [0, 1]`, matching the GPU ribbon shader exactly:
 * straight chord when `strength <= 0`, quadratic Bézier pulled toward `curveMid` by `strength` otherwise.
 */
export function evalSpatialCurve(
  p0: Point3,
  p1: Point3,
  curveMid: Point3,
  strength: number,
  t: number
): Point3 {
  if (!(strength > 0)) {
    return {
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
      z: p0.z + (p1.z - p0.z) * t
    };
  }
  const q = bezierControlPoint(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, curveMid.x, curveMid.y, curveMid.z, strength);
  const u = 1 - t;
  const w0 = u * u;
  const w1 = 2 * u * t;
  const w2 = t * t;
  return {
    x: w0 * p0.x + w1 * q.x + w2 * p1.x,
    y: w0 * p0.y + w1 * q.y + w2 * p1.y,
    z: w0 * p0.z + w1 * q.z + w2 * p1.z
  };
}

/**
 * Width multiplier along a directional 3D wire at parameter `t ∈ [0, 1]`:
 * - `taper = +1`: `t = 0` (`Offers`) is `1.60×`, tapering smoothly to `0.40×` at `t = 1` (`Uses`).
 * - `taper = -1`: `t = 0` (`Uses`) is `0.40×`, widening smoothly to `1.60×` at `t = 1` (`Offers`).
 * - `taper =  0`: uniform `1.0×`.
 */
export function wireTaperMultiplier(taper: number, t: number): number {
  return 1 + taper * (0.6 - 1.2 * t);
}

/** High-level pure helper returning a map of live 3D centroids for every directory represented in `nodes`. */
export function computeDirectoryCentroids(
  nodes: readonly (BundleableNode & { x?: number; y?: number; z?: number })[]
): Map<string, Point3> {
  const dirs = nodes.map(nodeDirectoryOf);
  const skeleton = buildDirectorySkeleton(dirs, [], 0);
  const positions = new Float64Array(nodes.length * 3);
  for (let i = 0; i < nodes.length; i++) {
    positions[i * 3] = nodes[i].x ?? Number.NaN;
    positions[i * 3 + 1] = nodes[i].y ?? Number.NaN;
    positions[i * 3 + 2] = nodes[i].z ?? Number.NaN;
  }
  updateDirectoryCentroids(skeleton, positions, nodes.length);
  const result = new Map<string, Point3>();
  for (let d = 0; d < skeleton.directories.length; d++) {
    if (!skeleton.counts[d]) continue;
    const c = d * 3;
    result.set(skeleton.directories[d], {
      x: skeleton.centroids[c],
      y: skeleton.centroids[c + 1],
      z: skeleton.centroids[c + 2]
    });
  }
  return result;
}

/** High-level pure helper returning the unclamped directory-skeleton pull target `M` for `(dirA, dirB)`. */
export function bundleMidpointFor(
  dirA: string,
  dirB: string,
  centroids: ReadonlyMap<string, Point3>
): Point3 | null {
  const dirs = intermediateDirectories(dirA, dirB);
  if (!dirs.length) return null;
  let x = 0;
  let y = 0;
  let z = 0;
  let count = 0;
  for (const dir of dirs) {
    const centroid = centroids.get(dir);
    if (!centroid) continue;
    x += centroid.x;
    y += centroid.y;
    z += centroid.z;
    count++;
  }
  return count ? { x: x / count, y: y / count, z: z / count } : null;
}

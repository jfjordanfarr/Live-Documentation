/**
 * Pure, DOM-free, Three-free concave electron-density SDF engine for the 3D Local Map (2026-12-14).
 *
 * Shared by live `"Spatial membranes"` (`forceGraphMembranes.ts`), collapsed outer SDF skins (`forceGraphWrappers.ts`),
 * and nested inner/veiled SDF chambers (`forceGraphShells.ts`), keeping Node CLI scripts and pure unit tests completely
 * free of runtime `three` imports.
 *
 * Implements sparse AABB-pruned smooth-max sphere/capsule voxel rasterization, outward-wound indexed Surface Nets,
 * three non-shrinking Taubin smooth passes, exact analytic SDF gradient normals, mode-symmetric Structure/Flow
 * grouping (`collectMembraneGroups`), multi-group scene assembly (`buildMembraneGeometry`), and bounded single-body
 * baking (`bakeBodySdf`).
 */

import type { SpatialLayout } from "../types";
import { parentDirectory } from "./localView/directory-bands";

/** TRIAL of December 28, 2026, `?skins=folder` or `?skins=closed`. */
export const TRIAL = typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("skins") ?? "";

/**
 * The skins of the folders that these things stand in, as the plan draws its outlines: one round each folder that holds
 * two of them or more, and one skin where folders hold the same things. A folder inside another has its own inside that
 * one's. A closed folder is a part of the one it stands in, as a file is.
 */
export function folderSkins(things: readonly { id: string; folder: string; node: MembraneNode }[]): MembraneGroup[] {
  const holds = new Map<string, number[]>();
  things.forEach(({ folder }, i) => { for (let at = folder; at; at = parentDirectory(at)) (holds.get(at) ?? holds.set(at, []).get(at)!).push(i); });
  const all = things.length, groups = new Map<string, { folder: string; members: number[] }>();
  // What holds everything here is the room, or as good as it.
  for (const [folder, members] of [...holds].sort((a, b) => b[0].length - a[0].length || (a[0] < b[0] ? -1 : 1))) {
    if (members.length < MIN_MEMBRANE_GROUP_SIZE || members.length === all) continue;
    const key = members.join();
    if (!groups.has(key)) groups.set(key, { folder, members });
  }
  const inside = (outer: number[], inner: number[]): boolean => inner.length < outer.length && inner.every(i => outer.includes(i));
  const list = [...groups.values()];
  return list.map(({ folder, members }) => {
    /** How many skins lie one in another inside this one: it leaves them room. */
    const depth = (of: number[]): number => Math.max(0, ...list.filter(each => inside(of, each.members)).map(each => 1 + depth(each.members)));
    const nodes = members.map(i => ({ ...things[i].node, haloScale: 1 + 0.9 * depth(members) }));
    return { id: `folder:${folder}`, nodes, edges: minimumSpanningEdges(nodes), alphaMemberIds: members.map(i => things[i].id), directoryPath: folder };
  });
}

/** Maximum independent membrane groups merged into the single-draw-call mesh. */
export const MAX_MEMBRANE_GROUPS = 24;

/** Hard vertex ceiling across the merged scene so 500-node popped trees stay responsive. */
export const MAX_MEMBRANE_VERTICES = 60_000;

/** Minimum visible free spheres required before a group earns an enclosing membrane (no 1-cell embryos). */
export const MIN_MEMBRANE_GROUP_SIZE = 2;

/** Maximum capsule chords rasterized inside one mega-group (all nodes keep full spheres; keeps 1,400-node Whole graphs fast). */
export const MAX_GROUP_CAPSULE_EDGES = 250;

/** Max group node count for tight sub-AABB splitting along strong covalent bonds (keeps detached 1-ref blebs glass-smooth). */
const SUB_AABB_SPLIT_LIMIT = 120;

/** One weighted node inside a membrane group (ready for continuous `weight in [0, 1]` History/morph transitions). */
export interface MembraneNode {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  /** Optional smooth contribution weight in `[0, 1]` (defaults to `1`). */
  weight?: number;
  /** Optional semantic halo multiplier derived from inbound fan-in in 3D Flow (`1` in 3D Structure). */
  haloScale?: number;
}

/** One weighted internal capsule edge connecting two node indices within a membrane group. */
export interface MembraneEdge {
  a: number;
  b: number;
  /** Optional smooth contribution weight in `[0, 1]` (defaults to `1`). */
  weight?: number;
  /** Summed reference count along this pair (`>= 2` forms covalent tunnels; `1` forms directional reaching blebs in 3D Flow). */
  refCount?: number;
}

/** One independent cluster or open directory whose SDF is rasterized in its own local AABB grid. */
export interface MembraneGroup {
  id: string;
  nodes: readonly MembraneNode[];
  edges: readonly MembraneEdge[];
  /** Node IDs governing this group's `uGroupAlpha` dimming (strictly direct files in Structure so ancestor hubs don't leak). */
  alphaMemberIds: readonly string[];
  /** Optional directory hub ID for Structure groups (included in dimming only when explicitly asked/hovered or direct deletion home). */
  hubId?: string;
  /** Optional directory path for Structure groups. */
  directoryPath?: string;
}

/** Input snapshot handed to {@link collectMembraneGroups} from settled scene buffers. */
export interface MembraneCollectNode {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  codeRelativePath: string;
  directoryPath?: string;
  shellFiles?: number;
  enabled: boolean;
}

/** One visible link considered when grouping visible spheres into membranes. */
export interface MembraneCollectLink {
  sourceId: string;
  targetId: string;
  kind?: string;
  count?: number;
  forward?: number;
  backward?: number;
  enabled: boolean;
}

/** Context for mode-symmetric membrane group extraction. */
export interface MembraneCollectInput {
  mode: SpatialLayout;
  nodes: readonly MembraneCollectNode[];
  links: readonly MembraneCollectLink[];
  /** Collapsed `Spatial wrappers` seeds excluded from free-sphere membranes to avoid double-wrapping. */
  wrappedSeeds: ReadonlySet<string>;
  /** Single-file collapsed subdirectories (`loneNames`) excluded from parent directory membranes in Structure. */
  loneNames?: ReadonlySet<string>;
  /** Directory hub IDs explicitly asked about or hovered (allowed to keep their own directory membrane un-dimmed). */
  askedHubIds?: ReadonlySet<string>;
  /** Direct parent directories of files deleted in the current History step (allowed to keep their membrane un-dimmed). */
  directDeletedDirs?: ReadonlySet<string>;
  /** What an open skin goes round in Flow. */
  skins?: string;
}

/** One group's slice inside the merged single-draw-call {@link MembraneGeometry}. */
export interface MembraneGroupRange {
  id: string;
  groupIndex: number;
  vertexStart: number;
  vertexCount: number;
  indexStart: number;
  indexCount: number;
  alphaMemberIds: readonly string[];
  hubId?: string;
  directoryPath?: string;
}

/** Merged, indexed, outward-wound surface mesh for all active groups in one scene. */
export interface MembraneGeometry {
  positions: Float32Array;
  normals: Float32Array;
  groups: Float32Array;
  indices: Uint32Array;
  ranges: MembraneGroupRange[];
  buildMs: number;
}

/**
 * Shortest tree joining a group's positions, by Prim's algorithm. Holds the members of a
 * directory or collapsed body together, including siblings unfolding onto the flat map.
 * A bridge in this tree describes the shape of the group, never a file reference.
 */
export function minimumSpanningEdges(nodes: readonly Pick<MembraneNode, "x" | "y" | "z">[]): MembraneEdge[] {
  const n = nodes.length;
  if (n < 2) return [];
  const inTree = new Uint8Array(n);
  const bestDist = new Float64Array(n).fill(Infinity);
  const bestFrom = new Int32Array(n).fill(0);
  inTree[0] = 1;
  for (let j = 1; j < n; j++) {
    const dx = nodes[j].x - nodes[0].x;
    const dy = nodes[j].y - nodes[0].y;
    const dz = nodes[j].z - nodes[0].z;
    bestDist[j] = dx * dx + dy * dy + dz * dz;
  }
  const edges: MembraneEdge[] = [];
  for (let step = 1; step < n; step++) {
    let pick = -1;
    let minD = Infinity;
    for (let j = 1; j < n; j++) {
      if (!inTree[j] && bestDist[j] < minD) {
        minD = bestDist[j];
        pick = j;
      }
    }
    if (pick < 0) break;
    inTree[pick] = 1;
    edges.push({ a: bestFrom[pick], b: pick, weight: 1 });
    for (let j = 1; j < n; j++) {
      if (inTree[j]) continue;
      const dx = nodes[j].x - nodes[pick].x;
      const dy = nodes[j].y - nodes[pick].y;
      const dz = nodes[j].z - nodes[pick].z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestDist[j]) {
        bestDist[j] = d;
        bestFrom[j] = pick;
      }
    }
  }
  return edges;
}

/**
 * Extract independent membrane groups cleanly for either 3D layout mode:
 * - **Flow:** connected components of `>= 2` eligible visible free spheres using visible non-containment links.
 * - **Structure (S1):** each open directory holding `>= 2` direct visible free file spheres (`parentDirectory === dir`,
 *   strictly excluding collapsed `loneNames` single-file subdirectories), wrapped with its hub along real containment
 *   spokes while deriving dimming alpha strictly from direct files (plus explicitly asked/hovered/direct-deletion hubs)
 *   so ancestor hub propagation under History Dim never keeps untouched root directories lit.
 *
 * Groups are sorted deterministically by descending node count (tie-broken by `id`) and capped at {@link MAX_MEMBRANE_GROUPS}.
 */
export function collectMembraneGroups(input: MembraneCollectInput): MembraneGroup[] {
  const { mode, nodes, links, wrappedSeeds, loneNames, askedHubIds, directDeletedDirs } = input;
  const groups: MembraneGroup[] = [];

  if (mode === "flow") {
    const eligible = new Map<string, MembraneNode>();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.enabled || n.shellFiles !== undefined || wrappedSeeds.has(n.id)) continue;
      if (!Number.isFinite(n.x) || !Number.isFinite(n.y) || !Number.isFinite(n.z) || !(n.radius > 0)) continue;
      eligible.set(n.id, { id: n.id, x: n.x, y: n.y, z: n.z, radius: n.radius, weight: 1 });
    }
    const form = input.skins ?? TRIAL;
    if (form === "closed") return [];
    if (form === "folder") {
      const things = nodes.filter(n => n.enabled && Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z) && n.radius > 0).sort((a, b) => a.id < b.id ? -1 : 1)
        .map(n => ({ id: n.id, folder: n.shellFiles !== undefined ? n.codeRelativePath : parentDirectory(n.codeRelativePath), node: { id: n.id, x: n.x, y: n.y, z: n.z, radius: n.radius, weight: 1 } }));
      return folderSkins(things).sort((a, b) => b.nodes.length - a.nodes.length || (a.id < b.id ? -1 : 1)).slice(0, MAX_MEMBRANE_GROUPS);
    }
    if (eligible.size < MIN_MEMBRANE_GROUP_SIZE) return [];

    const adj = new Map<string, Set<string>>();
    const pairRefCounts = new Map<string, { a: string; b: string; refCount: number }>();
    const inboundCallers = new Map<string, Set<string>>();
    const inboundRefTotals = new Map<string, number>();
    const recordInbound = (target: string, caller: string, refs: number): void => {
      if (!(refs > 0) || !eligible.has(target)) return;
      let callers = inboundCallers.get(target);
      if (!callers) { callers = new Set(); inboundCallers.set(target, callers); }
      callers.add(caller);
      inboundRefTotals.set(target, (inboundRefTotals.get(target) ?? 0) + refs);
    };

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      if (!link.enabled || link.kind === "containment") continue;
      const a = link.sourceId;
      const b = link.targetId;
      if (a === b) continue;
      const refCount = Math.max(1, link.count ?? 1);
      // Count inbound calls from ANY visible caller (including collapsed bubbles) for honest provider fan-in.
      if (link.forward !== undefined || link.backward !== undefined) {
        if ((link.forward ?? 0) > 0) recordInbound(b, a, link.forward ?? 0);
        if ((link.backward ?? 0) > 0) recordInbound(a, b, link.backward ?? 0);
      } else {
        recordInbound(b, a, refCount);
      }
      if (!eligible.has(a) || !eligible.has(b)) continue;
      const key = a < b ? `${a}\0${b}` : `${b}\0${a}`;
      const existing = pairRefCounts.get(key);
      if (existing) {
        existing.refCount += refCount;
      } else {
        pairRefCounts.set(key, { a, b, refCount });
        let setA = adj.get(a);
        if (!setA) { setA = new Set(); adj.set(a, setA); }
        setA.add(b);
        let setB = adj.get(b);
        if (!setB) { setB = new Set(); adj.set(b, setB); }
        setB.add(a);
      }
    }

    // Restrained inbound fan-in node padding: lean around leaf consumers, plumper around high fan-in providers.
    for (const [id, node] of eligible) {
      const inDegree = inboundCallers.get(id)?.size ?? 0;
      const inboundRefs = inboundRefTotals.get(id) ?? 0;
      node.haloScale = inDegree === 0
        ? 0.72
        : Math.min(1.85, 0.88 + 0.30 * Math.log1p(inDegree) + 0.12 * Math.log1p(inboundRefs));
    }

    const rawPairs = [...pairRefCounts.values()];
    const visited = new Set<string>();
    const sortedIds = [...eligible.keys()].sort();
    for (const startId of sortedIds) {
      if (visited.has(startId)) continue;
      const neighbors = adj.get(startId);
      if (!neighbors || neighbors.size === 0) {
        visited.add(startId);
        continue;
      }
      const compIds: string[] = [startId];
      visited.add(startId);
      for (let q = 0; q < compIds.length; q++) {
        const cur = compIds[q];
        const nextSet = adj.get(cur);
        if (!nextSet) continue;
        for (const nb of nextSet) {
          if (!visited.has(nb)) {
            visited.add(nb);
            compIds.push(nb);
          }
        }
      }
      if (compIds.length < MIN_MEMBRANE_GROUP_SIZE) continue;
      compIds.sort();
      const indexOf = new Map<string, number>();
      const compNodes: MembraneNode[] = compIds.map((id, idx) => {
        indexOf.set(id, idx);
        return eligible.get(id)!;
      });
      const compEdges: MembraneEdge[] = [];
      for (let i = 0; i < rawPairs.length; i++) {
        const ia = indexOf.get(rawPairs[i].a);
        const ib = indexOf.get(rawPairs[i].b);
        if (ia !== undefined && ib !== undefined) {
          compEdges.push({ a: ia, b: ib, weight: 1, refCount: rawPairs[i].refCount });
        }
      }
      groups.push({
        id: `flow:${compIds[0]}`,
        nodes: compNodes,
        edges: compEdges,
        alphaMemberIds: compIds
      });
    }
  } else {
    // 3D Structure (S1): direct open-directory ownership, zero concentric double-skins, zero loneNames leakage.
    const hubsByDir = new Map<string, MembraneCollectNode>();
    const directFilesByDir = new Map<string, MembraneCollectNode[]>();

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.enabled || n.shellFiles !== undefined || wrappedSeeds.has(n.id)) continue;
      if (!Number.isFinite(n.x) || !Number.isFinite(n.y) || !Number.isFinite(n.z) || !(n.radius > 0)) continue;
      if (n.directoryPath !== undefined) {
        hubsByDir.set(n.directoryPath, n);
        continue;
      }
      if (loneNames?.has(n.id)) continue;
      const dir = parentDirectory(n.codeRelativePath);
      let bucket = directFilesByDir.get(dir);
      if (!bucket) { bucket = []; directFilesByDir.set(dir, bucket); }
      bucket.push(n);
    }

    for (const [dir, directFiles] of directFilesByDir) {
      if (directFiles.length < MIN_MEMBRANE_GROUP_SIZE) continue;
      directFiles.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const hub = hubsByDir.get(dir);
      const alphaMemberIds = directFiles.map(f => f.id);
      if (hub && (askedHubIds?.has(hub.id) || directDeletedDirs?.has(dir))) {
        alphaMemberIds.push(hub.id);
      }

      if (hub) {
        // The scan root is already enclosed by the chamber and linked to its direct files by containment spokes;
        // omit its hub-and-direct-files capsule skin while keeping spheres, spokes, picking, shadows, closed
        // directory skins, and every non-root open directory skin intact.
        if (dir === "") continue;
        const groupNodes: MembraneNode[] = [
          { id: hub.id, x: hub.x, y: hub.y, z: hub.z, radius: hub.radius, weight: 1 },
          ...directFiles.map(f => ({ id: f.id, x: f.x, y: f.y, z: f.z, radius: f.radius, weight: 1 }))
        ];
        const groupEdges: MembraneEdge[] = directFiles.map((_, idx) => ({ a: 0, b: idx + 1, weight: 1 }));
        groups.push({
          id: `structure:${dir}`,
          nodes: groupNodes,
          edges: groupEdges,
          alphaMemberIds,
          hubId: hub.id,
          directoryPath: dir
        });
      } else {
        const groupNodes: MembraneNode[] = directFiles.map(f => ({
          id: f.id, x: f.x, y: f.y, z: f.z, radius: f.radius, weight: 1
        }));
        groups.push({
          id: `structure:${dir}`,
          nodes: groupNodes,
          edges: minimumSpanningEdges(groupNodes),
          alphaMemberIds,
          directoryPath: dir
        });
      }
    }
  }

  groups.sort((a, b) => b.nodes.length - a.nodes.length || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (groups.length > MAX_MEMBRANE_GROUPS) groups.length = MAX_MEMBRANE_GROUPS;
  return groups;
}

/** One SDF sphere or capsule primitive compiled for fast rasterization & analytic gradient evaluation. */
interface SdfPrimitive {
  ax: number;
  ay: number;
  az: number;
  ux: number;
  uy: number;
  uz: number;
  lenSq: number;
  invLenSq: number;
  r: number;
  /** Linear radius delta `rEnd - r` along `t in [0, 1]` (`0` for spheres and uniform capsules). */
  dr: number;
  /** Maximum radius `max(r, rEnd)` along the primitive for exact AABB and early-reject bounds. */
  rMax: number;
  loX: number;
  hiX: number;
  loY: number;
  hiY: number;
  loZ: number;
  hiZ: number;
}

/** Median of a non-empty numeric array (sorts in place). */
function medianInPlace(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)];
}

/** Compute local spacing (`pitch`), sphere padding, capsule neck radius, and smooth-max blend `k` for one group. */
export function groupFieldParams(nodes: readonly MembraneNode[]): {
  medianRadius: number;
  pitch: number;
  neck: number;
  k: number;
  padFor: (radius: number) => number;
} {
  const radii = nodes.map(n => Math.max(0.5, n.radius));
  const medianRadius = medianInPlace(radii.slice());

  let pitch: number;
  if (nodes.length <= 1) {
    pitch = medianRadius * 3.0;
  } else {
    const stride = nodes.length > 256 ? Math.max(1, Math.floor(nodes.length / 256)) : 1;
    const nearest: number[] = [];
    for (let i = 0; i < nodes.length; i += stride) {
      const a = nodes[i];
      let minSq = Infinity;
      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < minSq) minSq = dSq;
      }
      nearest.push(Number.isFinite(minSq) ? Math.sqrt(minSq) : medianRadius * 3.0);
    }
    const rawPitch = medianInPlace(nearest);
    pitch = Math.max(medianRadius * 2.2, Math.min(medianRadius * 7.5, rawPitch));
  }

  const basePad = Math.max(medianRadius * 0.65, Math.min(pitch * 0.24, medianRadius * 3.0));
  const neck = Math.max(medianRadius * 0.72, Math.min(pitch * 0.21, medianRadius * 2.3));
  const k = Math.max(medianRadius * 1.0, Math.min(pitch * 0.40, medianRadius * 3.6));
  const padFor = (radius: number): number => Math.max(radius * 0.55, basePad);
  return { medianRadius, pitch, neck, k, padFor };
}

/**
 * Extra radial framing allowance (world units) for each node in a `>= 2`-member open membrane group.
 * Matches `buildGroupMesh`'s `padFor(rn)` plus the smooth-max `smax` blend overshoot (`0.25 * k`) when a sibling in
 * the same group sits within `rA + rB + k`. `uGroupDoubleRule` is fragment-only and adds zero geometric radius.
 */
export function openMembranePads(groups: readonly MembraneGroup[]): Map<string, number> {
  const pads = new Map<string, number>();
  for (const group of groups) {
    const { nodes } = group;
    if (nodes.length < MIN_MEMBRANE_GROUP_SIZE) continue;
    const semanticBonds = group.id.startsWith("flow:");
    const { k, padFor } = groupFieldParams(nodes);
    const radii = new Float64Array(nodes.length);
    const basePads = new Float64Array(nodes.length);
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const w = n.weight === undefined ? 1 : Math.max(0, Math.min(1, n.weight));
      const rn = Math.max(0.5, n.radius);
      const haloScale = semanticBonds && n.haloScale !== undefined ? n.haloScale : 1;
      basePads[i] = w > 0.001 ? padFor(rn) * haloScale * w : 0;
      radii[i] = rn * w + basePads[i];
    }
    const denseGroup = nodes.length > 128;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      if (!a.id || !(basePads[i] > 0)) continue;
      let extra = basePads[i];
      if (denseGroup) {
        if (group.edges.length > 0) extra += 0.25 * k;
      } else {
        for (let j = 0; j < nodes.length; j++) {
          if (i === j || !(radii[j] > 0)) continue;
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const reach = radii[i] + radii[j] + k;
          if (dx * dx + dy * dy + dz * dz < reach * reach) {
            extra += 0.25 * k;
            break;
          }
        }
      }
      const prev = pads.get(a.id) ?? 0;
      if (extra > prev) pads.set(a.id, extra);
    }
  }
  return pads;
}

/** 12 cube edge pairs over corner bit indices `b = dx | (dy << 1) | (dz << 2)`. */
const CUBE_EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7]
];

/** Exact analytic smooth-max field gradient `∇f(px, py, pz)` (points inward; negate for outward unit normal). */
function evaluateAnalyticNormal(
  px: number,
  py: number,
  pz: number,
  primitives: readonly SdfPrimitive[],
  k: number,
  out: Float32Array,
  offset: number
): void {
  const inv2k = 0.5 / k;
  const inv4k = 0.25 / k;
  let val = -1e9;
  let gx = 0;
  let gy = 0;
  let gz = 0;

  for (let i = 0; i < primitives.length; i++) {
    const p = primitives[i];
    // Since smax(val, s) is monotonic non-decreasing and ignores any primitive with s <= val - k
    // (i.e. dist >= p.rMax + k - val), any primitive whose segment AABB lies strictly outside `reach`
    // contributes strictly zero to both value and gradient.
    let reach = 0;
    if (i > 0) {
      reach = p.rMax + k - val;
      if (
        reach <= 0 ||
        px < p.loX - reach || px > p.hiX + reach ||
        py < p.loY - reach || py > p.hiY + reach ||
        pz < p.loZ - reach || pz > p.hiZ + reach
      ) continue;
    }
    const rx = px - p.ax;
    const ry = py - p.ay;
    const rz = pz - p.az;
    let dx: number;
    let dy: number;
    let dz: number;
    let rAtT = p.r;
    let tgx = 0;
    let tgy = 0;
    let tgz = 0;
    if (p.lenSq > 1e-10) {
      const rawT = (rx * p.ux + ry * p.uy + rz * p.uz) * p.invLenSq;
      const t = rawT < 0 ? 0 : rawT > 1 ? 1 : rawT;
      dx = rx - t * p.ux;
      dy = ry - t * p.uy;
      dz = rz - t * p.uz;
      rAtT = p.r + t * p.dr;
      if (p.dr !== 0 && rawT > 0 && rawT < 1) {
        const taper = p.dr * p.invLenSq;
        tgx = p.ux * taper;
        tgy = p.uy * taper;
        tgz = p.uz * taper;
      }
    } else {
      dx = rx;
      dy = ry;
      dz = rz;
    }
    const distSq = dx * dx + dy * dy + dz * dz;
    if (i > 0 && distSq >= reach * reach) continue;
    const dist = Math.sqrt(distSq);
    const s = rAtT - dist;
    const invD = dist > 1e-7 ? -1 / dist : 0;
    const sgx = tgx + dx * invD;
    const sgy = tgy + dy * invD;
    const sgz = tgz + dz * invD;

    if (i === 0) {
      val = s;
      gx = sgx;
      gy = sgy;
      gz = sgz;
      continue;
    }
    const diff = s - val;
    const h = k - Math.abs(diff);
    if (h > 0) {
      const u = Math.max(0, Math.min(1, 0.5 + diff * inv2k));
      const oneMinusU = 1 - u;
      gx = gx * oneMinusU + sgx * u;
      gy = gy * oneMinusU + sgy * u;
      gz = gz * oneMinusU + sgz * u;
      val = (val > s ? val : s) + h * h * inv4k;
    } else if (s > val) {
      val = s;
      gx = sgx;
      gy = sgy;
      gz = sgz;
    }
  }

  // `val` is positive inside and negative outside, so outward normal is `-grad(val)`.
  const len = Math.sqrt(gx * gx + gy * gy + gz * gz);
  if (len > 1e-7) {
    const inv = -1 / len;
    out[offset] = gx * inv;
    out[offset + 1] = gy * inv;
    out[offset + 2] = gz * inv;
  } else {
    out[offset] = 0;
    out[offset + 1] = 1;
    out[offset + 2] = 0;
  }
}

/** Trilinearly interpolated voxel-field gradient fallback for huge groups (`> 96` primitives). */
function evaluateFieldNormal(
  px: number,
  py: number,
  pz: number,
  field: Float32Array,
  nx: number,
  ny: number,
  nz: number,
  originX: number,
  originY: number,
  originZ: number,
  invStep: number,
  out: Float32Array,
  offset: number
): void {
  const sample = (fx: number, fy: number, fz: number): number => {
    const x = Math.max(0, Math.min(nx - 1.001, fx));
    const y = Math.max(0, Math.min(ny - 1.001, fy));
    const z = Math.max(0, Math.min(nz - 1.001, fz));
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const tx = x - ix;
    const ty = y - iy;
    const tz = z - iz;
    const slice = nx * ny;
    const i000 = ix + nx * iy + slice * iz;
    const i100 = i000 + 1;
    const i010 = i000 + nx;
    const i110 = i010 + 1;
    const i001 = i000 + slice;
    const i101 = i001 + 1;
    const i011 = i001 + nx;
    const i111 = i011 + 1;
    const c00 = field[i000] * (1 - tx) + field[i100] * tx;
    const c10 = field[i010] * (1 - tx) + field[i110] * tx;
    const c01 = field[i001] * (1 - tx) + field[i101] * tx;
    const c11 = field[i011] * (1 - tx) + field[i111] * tx;
    const c0 = c00 * (1 - ty) + c10 * ty;
    const c1 = c01 * (1 - ty) + c11 * ty;
    return c0 * (1 - tz) + c1 * tz;
  };

  const gx = (px - originX) * invStep;
  const gy = (py - originY) * invStep;
  const gz = (pz - originZ) * invStep;
  const eps = 0.5;
  const dfx = sample(gx + eps, gy, gz) - sample(gx - eps, gy, gz);
  const dfy = sample(gx, gy + eps, gz) - sample(gx, gy - eps, gz);
  const dfz = sample(gx, gy, gz + eps) - sample(gx, gy, gz - eps);
  const len = Math.sqrt(dfx * dfx + dfy * dfy + dfz * dfz);
  if (len > 1e-7) {
    const inv = -1 / len;
    out[offset] = dfx * inv;
    out[offset + 1] = dfy * inv;
    out[offset + 2] = dfz * inv;
  } else {
    out[offset] = 0;
    out[offset + 1] = 1;
    out[offset + 2] = 0;
  }
}

/** Built mesh for one independent group before merging into the single-draw-call scene buffer. */
interface BuiltGroupMesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

/** Create one compiled SDF sphere, uniform capsule, or linearly tapered capsule with precomputed AABB bounds. */
function makePrimitive(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r: number,
  rEnd = r
): SdfPrimitive {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const lenSq = ux * ux + uy * uy + uz * uz;
  return {
    ax, ay, az, ux, uy, uz, lenSq, invLenSq: lenSq > 1e-10 ? 1 / lenSq : 0, r, dr: rEnd - r, rMax: r > rEnd ? r : rEnd,
    loX: ax < bx ? ax : bx, hiX: ax > bx ? ax : bx,
    loY: ay < by ? ay : by, hiY: ay > by ? ay : by,
    loZ: az < bz ? az : bz, hiZ: az > bz ? az : bz
  };
}

/** Merge one or more tight sub-AABB meshes belonging to the same logical group into one buffer. */
function mergeSubMeshes(parts: readonly BuiltGroupMesh[]): BuiltGroupMesh | null {
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0];
  let totalVerts = 0;
  let totalIndices = 0;
  for (let i = 0; i < parts.length; i++) {
    totalVerts += parts[i].positions.length / 3;
    totalIndices += parts[i].indices.length;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);
  let vOff = 0;
  let iOff = 0;
  for (let p = 0; p < parts.length; p++) {
    const part = parts[p];
    const vCount = part.positions.length / 3;
    positions.set(part.positions, vOff * 3);
    normals.set(part.normals, vOff * 3);
    for (let j = 0; j < part.indices.length; j++) {
      indices[iOff + j] = part.indices[j] + vOff;
    }
    vOff += vCount;
    iOff += part.indices.length;
  }
  return { positions, normals, indices };
}

/**
 * Rasterize one compiled primitive list inside its tight non-cubic local AABB with Surface Nets,
 * 3 non-shrinking Taubin smooth passes, and exact analytic smooth-max gradient normals.
 */
function rasterizePrimitives(primitives: readonly SdfPrimitive[], k: number, cellsMax: number): BuiltGroupMesh | null {
  if (primitives.length === 0) return null;

  // Tight world AABB across all active Nyquist-safe primitives.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < primitives.length; i++) {
    const p = primitives[i];
    const reach = p.rMax + k;
    const loX = p.loX - reach;
    const hiX = p.hiX + reach;
    const loY = p.loY - reach;
    const hiY = p.hiY + reach;
    const loZ = p.loZ - reach;
    const hiZ = p.hiZ + reach;
    if (loX < minX) minX = loX;
    if (hiX > maxX) maxX = hiX;
    if (loY < minY) minY = loY;
    if (hiY > maxY) maxY = hiY;
    if (loZ < minZ) minZ = loZ;
    if (hiZ > maxZ) maxZ = hiZ;
  }

  const rawSpanX = Math.max(1e-3, maxX - minX);
  const rawSpanY = Math.max(1e-3, maxY - minY);
  const rawSpanZ = Math.max(1e-3, maxZ - minZ);
  const maxSpan = Math.max(rawSpanX, rawSpanY, rawSpanZ);
  // Reserve 2 empty boundary cells on each side so every outer corner is strictly negative (guaranteed watertight).
  const step = maxSpan / Math.max(6, cellsMax - 4);
  const padMargin = step * 2.25;
  const originX = minX - padMargin;
  const originY = minY - padMargin;
  const originZ = minZ - padMargin;
  const nx = Math.max(7, Math.min(cellsMax + 2, Math.ceil((maxX - minX + 2 * padMargin) / step) + 1));
  const ny = Math.max(7, Math.min(cellsMax + 2, Math.ceil((maxY - minY + 2 * padMargin) / step) + 1));
  const nz = Math.max(7, Math.min(cellsMax + 2, Math.ceil((maxZ - minZ + 2 * padMargin) / step) + 1));

  const slice = nx * ny;
  const field = new Float32Array(slice * nz);
  field.fill(-1e6);
  const invStep = 1 / step;
  const inv4k = 0.25 / k;

  // Sparse per-primitive AABB rasterization: touch ONLY voxels inside each primitive's padded box.
  for (let i = 0; i < primitives.length; i++) {
    const p = primitives[i];
    const boxPad = p.rMax + k + step * 1.5;
    const x0 = Math.max(1, Math.floor((p.loX - boxPad - originX) * invStep));
    const x1 = Math.min(nx - 2, Math.ceil((p.hiX + boxPad - originX) * invStep));
    const y0 = Math.max(1, Math.floor((p.loY - boxPad - originY) * invStep));
    const y1 = Math.min(ny - 2, Math.ceil((p.hiY + boxPad - originY) * invStep));
    const z0 = Math.max(1, Math.floor((p.loZ - boxPad - originZ) * invStep));
    const z1 = Math.min(nz - 2, Math.ceil((p.hiZ + boxPad - originZ) * invStep));

    if (p.lenSq > 1e-10) {
      const invLenSq = p.invLenSq;
      for (let iz = z0; iz <= z1; iz++) {
        const dz0 = originZ + iz * step - p.az;
        const zOff = iz * slice;
        for (let iy = y0; iy <= y1; iy++) {
          const dy0 = originY + iy * step - p.ay;
          const row = zOff + iy * nx;
          const dotYZ = dy0 * p.uy + dz0 * p.uz;
          for (let ix = x0; ix <= x1; ix++) {
            const dx0 = originX + ix * step - p.ax;
            const rawT = (dx0 * p.ux + dotYZ) * invLenSq;
            const t = rawT < 0 ? 0 : rawT > 1 ? 1 : rawT;
            const ex = dx0 - t * p.ux;
            const ey = dy0 - t * p.uy;
            const ez = dz0 - t * p.uz;
            const s = p.r + t * p.dr - Math.sqrt(ex * ex + ey * ey + ez * ez);
            const idx = row + ix;
            const old = field[idx];
            const h = k - Math.abs(old - s);
            field[idx] = h > 0 ? (old > s ? old : s) + h * h * inv4k : (old > s ? old : s);
          }
        }
      }
    } else {
      for (let iz = z0; iz <= z1; iz++) {
        const dz0 = originZ + iz * step - p.az;
        const dz2 = dz0 * dz0;
        const zOff = iz * slice;
        for (let iy = y0; iy <= y1; iy++) {
          const dy0 = originY + iy * step - p.ay;
          const dyz2 = dy0 * dy0 + dz2;
          const row = zOff + iy * nx;
          for (let ix = x0; ix <= x1; ix++) {
            const dx0 = originX + ix * step - p.ax;
            const s = p.r - Math.sqrt(dx0 * dx0 + dyz2);
            const idx = row + ix;
            const old = field[idx];
            const h = k - Math.abs(old - s);
            field[idx] = h > 0 ? (old > s ? old : s) + h * h * inv4k : (old > s ? old : s);
          }
        }
      }
    }
  }

  // Pass 1: Surface Nets cell vertex placement (1 indexed vertex per sign-changing cell).
  const cnx = nx - 1;
  const cny = ny - 1;
  const cnz = nz - 1;
  const cSlice = cnx * cny;
  const cellVertex = new Int32Array(cSlice * cnz);
  cellVertex.fill(-1);
  const posList: number[] = [];
  const cornerVals = new Float32Array(8);

  for (let cz = 0; cz < cnz; cz++) {
    const z0Off = cz * slice;
    const z1Off = z0Off + slice;
    const cZOff = cz * cSlice;
    for (let cy = 0; cy < cny; cy++) {
      const y0Off = cy * nx;
      const y1Off = y0Off + nx;
      const cRow = cZOff + cy * cnx;
      for (let cx = 0; cx < cnx; cx++) {
        const v0 = field[z0Off + y0Off + cx];
        const v1 = field[z0Off + y0Off + cx + 1];
        const v2 = field[z0Off + y1Off + cx];
        const v3 = field[z0Off + y1Off + cx + 1];
        const v4 = field[z1Off + y0Off + cx];
        const v5 = field[z1Off + y0Off + cx + 1];
        const v6 = field[z1Off + y1Off + cx];
        const v7 = field[z1Off + y1Off + cx + 1];
        const mask =
          (v0 >= 0 ? 1 : 0) |
          (v1 >= 0 ? 2 : 0) |
          (v2 >= 0 ? 4 : 0) |
          (v3 >= 0 ? 8 : 0) |
          (v4 >= 0 ? 16 : 0) |
          (v5 >= 0 ? 32 : 0) |
          (v6 >= 0 ? 64 : 0) |
          (v7 >= 0 ? 128 : 0);
        if (mask === 0 || mask === 255) continue;

        cornerVals[0] = v0;
        cornerVals[1] = v1;
        cornerVals[2] = v2;
        cornerVals[3] = v3;
        cornerVals[4] = v4;
        cornerVals[5] = v5;
        cornerVals[6] = v6;
        cornerVals[7] = v7;

        let sx = 0;
        let sy = 0;
        let sz = 0;
        let crossings = 0;
        for (let e = 0; e < 12; e++) {
          const [ca, cb] = CUBE_EDGES[e];
          const fa = cornerVals[ca];
          const fb = cornerVals[cb];
          if ((fa >= 0) === (fb >= 0)) continue;
          const denom = fa - fb;
          const t = denom !== 0 ? Math.max(0, Math.min(1, fa / denom)) : 0.5;
          const ax = ca & 1;
          const ay = (ca >> 1) & 1;
          const az = (ca >> 2) & 1;
          sx += ax + t * ((cb & 1) - ax);
          sy += ay + t * (((cb >> 1) & 1) - ay);
          sz += az + t * (((cb >> 2) & 1) - az);
          crossings++;
        }
        if (crossings === 0) continue;
        const invC = 1 / crossings;
        const vid = posList.length / 3;
        cellVertex[cRow + cx] = vid;
        posList.push(
          originX + (cx + sx * invC) * step,
          originY + (cy + sy * invC) * step,
          originZ + (cz + sz * invC) * step
        );
      }
    }
  }

  const vertexCount = posList.length / 3;
  if (vertexCount === 0) return null;

  // Pass 2: Emit outward-wound quads across every sign-changing interior grid edge (right-hand rule verified on +X, +Y, +Z).
  const quads: number[] = [];
  const emitQuad = (q0: number, q1: number, q2: number, q3: number, positiveAxisOutward: boolean): void => {
    if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) return;
    if (positiveAxisOutward) {
      quads.push(q0, q1, q2, q3);
    } else {
      quads.push(q0, q3, q2, q1);
    }
  };

  for (let z = 1; z < nz - 1; z++) {
    const zOff = z * slice;
    const cZ0 = (z - 1) * cSlice;
    const cZ1 = z * cSlice;
    for (let y = 1; y < ny - 1; y++) {
      const yOff = zOff + y * nx;
      const cY0 = (y - 1) * cnx;
      const cY1 = y * cnx;
      for (let x = 1; x < nx - 1; x++) {
        const f0 = field[yOff + x];
        const inside0 = f0 >= 0;

        if (x < nx - 1) {
          const inside1 = field[yOff + x + 1] >= 0;
          if (inside0 !== inside1) {
            emitQuad(
              cellVertex[cZ0 + cY0 + x],
              cellVertex[cZ0 + cY1 + x],
              cellVertex[cZ1 + cY1 + x],
              cellVertex[cZ1 + cY0 + x],
              inside0
            );
          }
        }
        if (y < ny - 1) {
          const inside1 = field[yOff + nx + x] >= 0;
          if (inside0 !== inside1) {
            emitQuad(
              cellVertex[cZ0 + cY1 + x - 1],
              cellVertex[cZ1 + cY1 + x - 1],
              cellVertex[cZ1 + cY1 + x],
              cellVertex[cZ0 + cY1 + x],
              inside0
            );
          }
        }
        if (z < nz - 1) {
          const inside1 = field[yOff + slice + x] >= 0;
          if (inside0 !== inside1) {
            emitQuad(
              cellVertex[cZ1 + cY0 + x - 1],
              cellVertex[cZ1 + cY0 + x],
              cellVertex[cZ1 + cY1 + x],
              cellVertex[cZ1 + cY1 + x - 1],
              inside0
            );
          }
        }
      }
    }
  }

  if (quads.length === 0) return null;

  // Pass 3: Three non-shrinking Taubin smooth passes (`lambda = 0.50`, `mu = -0.53`) over quad perimeter edges.
  const positions = Float32Array.from(posList);
  const accum = new Float32Array(vertexCount * 3);
  const counts = new Uint16Array(vertexCount);
  const taubinStep = (factor: number): void => {
    accum.fill(0);
    counts.fill(0);
    for (let i = 0; i < quads.length; i += 4) {
      const a = quads[i];
      const b = quads[i + 1];
      const c = quads[i + 2];
      const d = quads[i + 3];
      const addEdge = (u: number, v: number): void => {
        const u3 = u * 3;
        const v3 = v * 3;
        accum[u3] += positions[v3];
        accum[u3 + 1] += positions[v3 + 1];
        accum[u3 + 2] += positions[v3 + 2];
        counts[u]++;
        accum[v3] += positions[u3];
        accum[v3 + 1] += positions[u3 + 1];
        accum[v3 + 2] += positions[u3 + 2];
        counts[v]++;
      };
      addEdge(a, b);
      addEdge(b, c);
      addEdge(c, d);
      addEdge(d, a);
    }
    for (let v = 0; v < vertexCount; v++) {
      const deg = counts[v];
      if (deg === 0) continue;
      const inv = 1 / deg;
      const v3 = v * 3;
      positions[v3] += factor * (accum[v3] * inv - positions[v3]);
      positions[v3 + 1] += factor * (accum[v3 + 1] * inv - positions[v3 + 1]);
      positions[v3 + 2] += factor * (accum[v3 + 2] * inv - positions[v3 + 2]);
    }
  };
  for (let pass = 0; pass < 3; pass++) {
    taubinStep(0.50);
    taubinStep(-0.53);
  }

  // Pass 4: Exact analytic SDF gradient normals (computed before quad triangulation so non-convex
  // saddle quads created by Taubin smoothing always split along their outward-wound interior diagonal).
  const normals = new Float32Array(vertexCount * 3);
  const useAnalytic = primitives.length <= 96;
  for (let v = 0; v < vertexCount; v++) {
    const v3 = v * 3;
    if (useAnalytic) {
      evaluateAnalyticNormal(positions[v3], positions[v3 + 1], positions[v3 + 2], primitives, k, normals, v3);
    } else {
      evaluateFieldNormal(
        positions[v3], positions[v3 + 1], positions[v3 + 2],
        field, nx, ny, nz, originX, originY, originZ, invStep, normals, v3
      );
    }
  }

  // Outward orientation score `(v1 - v0) x (v2 - v0) · avgNormal` for one candidate triangle.
  const triOutward = (u: number, v: number, w: number): number => {
    const u3 = u * 3, v3 = v * 3, w3 = w * 3;
    const e1x = positions[v3] - positions[u3];
    const e1y = positions[v3 + 1] - positions[u3 + 1];
    const e1z = positions[v3 + 2] - positions[u3 + 2];
    const e2x = positions[w3] - positions[u3];
    const e2y = positions[w3 + 1] - positions[u3 + 1];
    const e2z = positions[w3 + 2] - positions[u3 + 2];
    const fx = e1y * e2z - e1z * e2y;
    const fy = e1z * e2x - e1x * e2z;
    const fz = e1x * e2y - e1y * e2x;
    return fx * (normals[u3] + normals[v3] + normals[w3])
      + fy * (normals[u3 + 1] + normals[v3 + 1] + normals[w3 + 1])
      + fz * (normals[u3 + 2] + normals[v3 + 2] + normals[w3 + 2]);
  };

  // Triangulate each smoothed quad while guaranteeing outward CCW winding (prevents front-face-only
  // veiled leaf shaders from discarding inverted reflex-diagonal triangles as V-shaped holes, 2026-12-15).
  const quadCount = quads.length / 4;
  const indices = new Uint32Array(quadCount * 6);
  const writeTri = (offset: number, u: number, v: number, w: number, outward: number): void => {
    indices[offset] = u;
    if (outward < 0) {
      indices[offset + 1] = w;
      indices[offset + 2] = v;
    } else {
      indices[offset + 1] = v;
      indices[offset + 2] = w;
    }
  };
  for (let q = 0, t = 0; q < quads.length; q += 4, t += 6) {
    const a = quads[q];
    const b = quads[q + 1];
    const c = quads[q + 2];
    const d = quads[q + 3];
    const ac1 = triOutward(a, b, c);
    const ac2 = triOutward(a, c, d);
    const bd1 = triOutward(b, c, d);
    const bd2 = triOutward(b, d, a);
    const acOk = ac1 > 0 && ac2 > 0;
    const bdOk = bd1 > 0 && bd2 > 0;
    let useAC: boolean;
    if (acOk !== bdOk) {
      useAC = acOk;
    } else if (!acOk && !bdOk) {
      useAC = Math.min(ac1, ac2) >= Math.min(bd1, bd2);
    } else {
      const dAC =
        (positions[a * 3] - positions[c * 3]) ** 2 +
        (positions[a * 3 + 1] - positions[c * 3 + 1]) ** 2 +
        (positions[a * 3 + 2] - positions[c * 3 + 2]) ** 2;
      const dBD =
        (positions[b * 3] - positions[d * 3]) ** 2 +
        (positions[b * 3 + 1] - positions[d * 3 + 1]) ** 2 +
        (positions[b * 3 + 2] - positions[d * 3 + 2]) ** 2;
      useAC = dAC <= dBD;
    }
    if (useAC) {
      writeTri(t, a, b, c, ac1);
      writeTri(t + 3, a, c, d, ac2);
    } else {
      writeTri(t, b, c, d, bd1);
      writeTri(t + 3, b, d, a, bd2);
    }
  }

  return { positions, normals, indices };
}

/**
 * Extract one closed, indexed, Taubin-smoothed Surface Nets mesh with outward winding and analytic SDF gradient
 * normals for a single independent group. In 3D Flow (`<= 120` nodes), partitions strong (`refCount >= 2`) / touching
 * sub-islands onto their own tight local AABBs so detached 1-symbol reaching teardrops render glass-smooth instead of
 * aliasing on a wide parent grid, while merging cleanly under the parent group's single `uGroupAlpha` slot.
 */
function buildGroupMesh(group: MembraneGroup, maxGridAxis: number): BuiltGroupMesh | null {
  const { nodes, edges } = group;
  if (nodes.length < MIN_MEMBRANE_GROUP_SIZE) return null;

  const semanticBonds = group.id.startsWith("flow:");
  const { neck, k: rawK, padFor } = groupFieldParams(nodes);
  const cellsMax = Math.max(10, Math.floor(maxGridAxis));

  const rawNodeRadii = new Float32Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const w = n.weight === undefined ? 1 : Math.max(0, Math.min(1, n.weight));
    if (w <= 0.001) continue;
    const rn = Math.max(0.5, n.radius);
    const haloScale = semanticBonds && n.haloScale !== undefined ? n.haloScale : 1;
    rawNodeRadii[i] = (rn + padFor(rn) * haloScale) * w;
  }

  // In small/medium 3D Flow groups, split strong-bond (`refCount >= 2`) or touching sub-islands onto tight local AABBs
  // so detached 1-ref reaching blebs stay glass-smooth without wasting empty air voxels.
  if (semanticBonds && nodes.length <= SUB_AABB_SPLIT_LIMIT) {
    const parent = new Int32Array(nodes.length);
    for (let i = 0; i < nodes.length; i++) parent[i] = i;
    const find = (x: number): number => {
      let cur = x;
      while (parent[cur] !== cur) {
        parent[cur] = parent[parent[cur]];
        cur = parent[cur];
      }
      return cur;
    };
    const unite = (a: number, b: number): void => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[ra] = rb;
    };

    // Merge endpoints connected by covalent bonds (`refCount >= 2`) or 1-ref pairs whose reaching blebs + smooth-max
    // halo could approach each other, so separate sub-AABBs can NEVER intersect with a double-wall glass seam.
    const edgeMergeGap = Math.max(neck * 2.8, rawK * 2.2);
    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i];
      const w = edge.weight === undefined ? 1 : Math.max(0, Math.min(1, edge.weight));
      if (w <= 0.001) continue;
      const a = nodes[edge.a];
      const b = nodes[edge.b];
      if (!a || !b) continue;
      const refCount = Math.max(1, edge.refCount ?? 1);
      if (refCount >= 2) {
        unite(edge.a, edge.b);
        continue;
      }
      const dist = Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2 + (b.z - a.z) ** 2);
      if (dist - rawNodeRadii[edge.a] - rawNodeRadii[edge.b] <= edgeMergeGap) {
        unite(edge.a, edge.b);
      }
    }
    // Also merge any two nodes whose padded envelopes + bleb/smooth-max reach could overlap, even without a direct edge,
    // guaranteeing every emitted sub-AABB shell is strictly disjoint in 3D space.
    const pairClearance = Math.max(rawK * 1.6, neck * 2.0);
    for (let i = 0; i < nodes.length; i++) {
      if (rawNodeRadii[i] <= 0) continue;
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        if (rawNodeRadii[j] <= 0 || find(i) === find(j)) continue;
        const b = nodes[j];
        const touch = rawNodeRadii[i] + rawNodeRadii[j] + pairClearance;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        if (dx * dx + dy * dy + dz * dz <= touch * touch) unite(i, j);
      }
    }

    const buckets = new Map<number, number[]>();
    for (let i = 0; i < nodes.length; i++) {
      if (rawNodeRadii[i] <= 0) continue;
      const root = find(i);
      let list = buckets.get(root);
      if (!list) { list = []; buckets.set(root, list); }
      list.push(i);
    }

    if (buckets.size > 1) {
      interface BlebSpec { from: number; to: number; weight: number; }
      const subEdges = new Map<number, MembraneEdge[]>();
      const subBlebs = new Map<number, BlebSpec[]>();
      for (const root of buckets.keys()) {
        subEdges.set(root, []);
        subBlebs.set(root, []);
      }

      for (let i = 0; i < edges.length; i++) {
        const edge = edges[i];
        const w = edge.weight === undefined ? 1 : Math.max(0, Math.min(1, edge.weight));
        if (w <= 0.001 || rawNodeRadii[edge.a] <= 0 || rawNodeRadii[edge.b] <= 0) continue;
        const ra = find(edge.a);
        const rb = find(edge.b);
        if (ra === rb) {
          subEdges.get(ra)!.push(edge);
        } else {
          // Cross-sub-island 1-ref tie: emit opposing reaching blebs into each endpoint's tight local AABB.
          subBlebs.get(ra)!.push({ from: edge.a, to: edge.b, weight: w });
          subBlebs.get(rb)!.push({ from: edge.b, to: edge.a, weight: w });
        }
      }

      const subMeshes: BuiltGroupMesh[] = [];
      for (const [root, memberIndices] of buckets) {
        const localEdges = subEdges.get(root)!;
        const localBlebs = subBlebs.get(root)!;
        const subAxis = memberIndices.length === 1
          ? Math.min(cellsMax, 20)
          : memberIndices.length <= 4
            ? Math.min(cellsMax, 28)
            : cellsMax;

        // Estimate tight local grid step for this sub-island.
        let sMinX = Infinity;
        let sMaxX = -Infinity;
        let sMinY = Infinity;
        let sMaxY = -Infinity;
        let sMinZ = Infinity;
        let sMaxZ = -Infinity;
        for (let m = 0; m < memberIndices.length; m++) {
          const idx = memberIndices[m];
          const n = nodes[idx];
          const reach = rawNodeRadii[idx] + rawK;
          if (n.x - reach < sMinX) sMinX = n.x - reach;
          if (n.x + reach > sMaxX) sMaxX = n.x + reach;
          if (n.y - reach < sMinY) sMinY = n.y - reach;
          if (n.y + reach > sMaxY) sMaxY = n.y + reach;
          if (n.z - reach < sMinZ) sMinZ = n.z - reach;
          if (n.z + reach > sMaxZ) sMaxZ = n.z + reach;
        }
        const subSpan = Math.max(1e-3, sMaxX - sMinX, sMaxY - sMinY, sMaxZ - sMinZ);
        const subStep = subSpan / Math.max(6, subAxis - 4);
        const subNeck = Math.max(neck, subStep * 1.32);
        const subK = Math.max(rawK, subStep * 1.55);

        const primitives: SdfPrimitive[] = [];
        for (let e = 0; e < localEdges.length; e++) {
          const edge = localEdges[e];
          const w = edge.weight === undefined ? 1 : Math.max(0, Math.min(1, edge.weight));
          const a = nodes[edge.a];
          const b = nodes[edge.b];
          const refCount = Math.max(1, edge.refCount ?? 1);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (refCount === 1) {
            const gap = dist - rawNodeRadii[edge.a] - rawNodeRadii[edge.b];
            if (dist > 1e-4 && gap > subStep * 1.4) {
              const blebR = Math.max(subNeck * 0.56, subStep * 1.12) * w;
              const protrude = Math.min(gap * 0.28, subNeck * 1.65);
              const invD = 1 / dist;
              const dirX = dx * invD;
              const dirY = dy * invD;
              const dirZ = dz * invD;
              const reachA = Math.max(subStep * 0.5, rawNodeRadii[edge.a] + protrude - blebR);
              const reachB = Math.max(subStep * 0.5, rawNodeRadii[edge.b] + protrude - blebR);
              primitives.push(makePrimitive(a.x, a.y, a.z, a.x + dirX * reachA, a.y + dirY * reachA, a.z + dirZ * reachA, blebR));
              primitives.push(makePrimitive(b.x, b.y, b.z, b.x - dirX * reachB, b.y - dirY * reachB, b.z - dirZ * reachB, blebR));
            } else if (gap > 0) {
              primitives.push(makePrimitive(a.x, a.y, a.z, b.x, b.y, b.z, Math.max(subNeck * 0.55, subStep * 1.12) * w));
            }
            continue;
          }
          const bondFactor = Math.min(1.65, 0.72 + 0.28 * Math.log2(refCount));
          const r = Math.max(subNeck * bondFactor, subStep * 1.22) * w;
          primitives.push(makePrimitive(a.x, a.y, a.z, b.x, b.y, b.z, r));
        }

        for (let bIdx = 0; bIdx < localBlebs.length; bIdx++) {
          const bleb = localBlebs[bIdx];
          const a = nodes[bleb.from];
          const b = nodes[bleb.to];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist <= 1e-4) continue;
          const rA = Math.max(rawNodeRadii[bleb.from], subStep * 1.25);
          const gap = Math.max(0, dist - rA - rawNodeRadii[bleb.to]);
          const blebR = Math.max(subNeck * 0.52, subStep * 1.15) * bleb.weight;
          const protrude = Math.min(gap * 0.28, subNeck * 1.55);
          if (protrude <= 0.1) continue;
          const invD = 1 / dist;
          const reachA = Math.max(subStep * 0.4, rA + protrude - blebR);
          primitives.push(makePrimitive(
            a.x, a.y, a.z,
            a.x + dx * invD * reachA, a.y + dy * invD * reachA, a.z + dz * invD * reachA,
            blebR
          ));
        }

        for (let m = 0; m < memberIndices.length; m++) {
          const idx = memberIndices[m];
          const n = nodes[idx];
          const floorR = subStep * ((n.haloScale ?? 1) < 1 ? 1.25 : 1.45);
          const r = Math.max(rawNodeRadii[idx], floorR);
          primitives.push(makePrimitive(n.x, n.y, n.z, n.x, n.y, n.z, r));
        }

        const builtSub = rasterizePrimitives(primitives, subK, subAxis);
        if (builtSub) subMeshes.push(builtSub);
      }

      return mergeSubMeshes(subMeshes);
    }
  }

  // Single-AABB pass (3D Structure, single-backbone Flow groups, and large >120-node mega-components).
  let estMinX = Infinity;
  let estMaxX = -Infinity;
  let estMinY = Infinity;
  let estMaxY = -Infinity;
  let estMinZ = Infinity;
  let estMaxZ = -Infinity;
  for (let i = 0; i < nodes.length; i++) {
    if (rawNodeRadii[i] <= 0) continue;
    const n = nodes[i];
    const reach = rawNodeRadii[i] + rawK;
    if (n.x - reach < estMinX) estMinX = n.x - reach;
    if (n.x + reach > estMaxX) estMaxX = n.x + reach;
    if (n.y - reach < estMinY) estMinY = n.y - reach;
    if (n.y + reach > estMaxY) estMaxY = n.y + reach;
    if (n.z - reach < estMinZ) estMinZ = n.z - reach;
    if (n.z + reach > estMaxZ) estMaxZ = n.z + reach;
  }
  if (!Number.isFinite(estMinX)) return null;
  const estSpan = Math.max(1e-3, estMaxX - estMinX, estMaxY - estMinY, estMaxZ - estMinZ);
  const estStep = estSpan / Math.max(6, cellsMax - 4);
  const effectiveNeck = Math.max(neck, estStep * 1.32);
  const k = Math.max(rawK, estStep * 1.55);
  const minNodeRadius = estStep * 1.45;

  const nodeRadii = new Float32Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) {
    if (rawNodeRadii[i] <= 0) continue;
    const floorR = semanticBonds && (nodes[i].haloScale ?? 1) < 1 ? estStep * 1.25 : minNodeRadius;
    nodeRadii[i] = Math.max(rawNodeRadii[i], floorR);
  }

  // Select capsule edges: keep every edge on normal groups (`<= MAX_GROUP_CAPSULE_EDGES`); on huge mega-groups
  // (e.g. a 1,400-node / 4,800-edge Whole component) drop edges already engulfed by overlapping endpoint spheres
  // and deterministically keep a shortest-bridge spanning backbone plus shortest remaining bridges up to the cap.
  let chosenEdges: readonly MembraneEdge[] = edges;
  if (edges.length > MAX_GROUP_CAPSULE_EDGES) {
    interface BridgeCandidate { edge: MembraneEdge; lenSq: number; }
    const candidates: BridgeCandidate[] = [];
    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i];
      const w = edge.weight === undefined ? 1 : Math.max(0, Math.min(1, edge.weight));
      if (w <= 0.001) continue;
      const a = nodes[edge.a];
      const b = nodes[edge.b];
      if (!a || !b) continue;
      const ux = b.x - a.x;
      const uy = b.y - a.y;
      const uz = b.z - a.z;
      const lenSq = ux * ux + uy * uy + uz * uz;
      const overlap = 0.72 * (nodeRadii[edge.a] + nodeRadii[edge.b]);
      if (lenSq <= overlap * overlap) continue;
      candidates.push({ edge, lenSq });
    }
    if (candidates.length <= MAX_GROUP_CAPSULE_EDGES) {
      chosenEdges = candidates.map(c => c.edge);
    } else {
      candidates.sort((x, y) => x.lenSq - y.lenSq || x.edge.a - y.edge.a || x.edge.b - y.edge.b);
      const parent = new Int32Array(nodes.length);
      for (let i = 0; i < nodes.length; i++) parent[i] = i;
      const find = (x: number): number => {
        let cur = x;
        while (parent[cur] !== cur) {
          parent[cur] = parent[parent[cur]];
          cur = parent[cur];
        }
        return cur;
      };
      const picked: MembraneEdge[] = [];
      const leftovers: MembraneEdge[] = [];
      for (let i = 0; i < candidates.length && picked.length < MAX_GROUP_CAPSULE_EDGES; i++) {
        const edge = candidates[i].edge;
        const ra = find(edge.a);
        const rb = find(edge.b);
        if (ra !== rb) {
          parent[ra] = rb;
          picked.push(edge);
        } else if (leftovers.length < MAX_GROUP_CAPSULE_EDGES) {
          leftovers.push(edge);
        }
      }
      for (let i = 0; i < leftovers.length && picked.length < MAX_GROUP_CAPSULE_EDGES; i++) {
        picked.push(leftovers[i]);
      }
      chosenEdges = picked;
    }
  }

  const primitives: SdfPrimitive[] = [];
  for (let i = 0; i < chosenEdges.length; i++) {
    const edge = chosenEdges[i];
    const w = edge.weight === undefined ? 1 : Math.max(0, Math.min(1, edge.weight));
    if (w <= 0.001) continue;
    const a = nodes[edge.a];
    const b = nodes[edge.b];
    if (!a || !b) continue;
    if (!semanticBonds) {
      primitives.push(makePrimitive(a.x, a.y, a.z, b.x, b.y, b.z, effectiveNeck * w));
      continue;
    }
    const refCount = Math.max(1, edge.refCount ?? 1);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (refCount === 1) {
      const rA = nodeRadii[edge.a];
      const rB = nodeRadii[edge.b];
      const gap = dist - rA - rB;
      if (dist > 1e-4 && gap > estStep * 1.4) {
        const blebR = Math.max(effectiveNeck * 0.56, estStep * 1.10) * w;
        const protrude = Math.min(gap * 0.28, effectiveNeck * 1.65);
        const invD = 1 / dist;
        const dirX = dx * invD;
        const dirY = dy * invD;
        const dirZ = dz * invD;
        const reachA = Math.max(estStep * 0.5, rA + protrude - blebR);
        const reachB = Math.max(estStep * 0.5, rB + protrude - blebR);
        primitives.push(makePrimitive(a.x, a.y, a.z, a.x + dirX * reachA, a.y + dirY * reachA, a.z + dirZ * reachA, blebR));
        primitives.push(makePrimitive(b.x, b.y, b.z, b.x - dirX * reachB, b.y - dirY * reachB, b.z - dirZ * reachB, blebR));
      } else if (gap > 0) {
        primitives.push(makePrimitive(a.x, a.y, a.z, b.x, b.y, b.z, Math.max(effectiveNeck * 0.55, estStep * 1.12) * w));
      }
      continue;
    }
    const bondFactor = Math.min(1.65, 0.72 + 0.28 * Math.log2(refCount));
    const r = Math.max(effectiveNeck * bondFactor, estStep * 1.22) * w;
    primitives.push(makePrimitive(a.x, a.y, a.z, b.x, b.y, b.z, r));
  }
  for (let i = 0; i < nodes.length; i++) {
    const r = nodeRadii[i];
    if (r <= 0) continue;
    const n = nodes[i];
    primitives.push(makePrimitive(n.x, n.y, n.z, n.x, n.y, n.z, r));
  }
  return rasterizePrimitives(primitives, k, cellsMax);
}

/** Choose adaptive per-group max voxel axis count from total scene complexity so builds stay under budget. */
function adaptiveGridAxis(groups: readonly MembraneGroup[]): number {
  let totalNodes = 0;
  for (let i = 0; i < groups.length; i++) totalNodes += groups[i].nodes.length;
  if (totalNodes <= 48 && groups.length <= 2) return 60;
  if (totalNodes <= 80 && groups.length <= 6) return 46;
  if (totalNodes <= 180 && groups.length <= 12) return 32;
  return 24;
}

/**
 * Build one merged single-draw-call {@link MembraneGeometry} across independent per-group local AABB grids.
 * Automatically steps down resolution if a huge scene would exceed {@link MAX_MEMBRANE_VERTICES}.
 */
export function buildMembraneGeometry(
  groups: readonly MembraneGroup[],
  gridAxisOverride?: number
): MembraneGeometry {
  const started = typeof performance !== "undefined" ? performance.now() : 0;
  const active = groups.filter(g => g.nodes.length >= MIN_MEMBRANE_GROUP_SIZE).slice(0, MAX_MEMBRANE_GROUPS);
  if (active.length === 0) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      groups: new Float32Array(0),
      indices: new Uint32Array(0),
      ranges: [],
      buildMs: 0
    };
  }

  let axis = gridAxisOverride ?? adaptiveGridAxis(active);
  const built: Array<{ group: MembraneGroup; mesh: BuiltGroupMesh }> = [];
  let totalVertices = 0;
  let totalIndices = 0;

  for (let i = 0; i < active.length; i++) {
    const remaining = active.length - i;
    const budgetLeft = Math.max(0, MAX_MEMBRANE_VERTICES - totalVertices);
    if (budgetLeft < 24) break;
    // Step down resolution cleanly if accumulated vertices approach the hard global ceiling.
    const perGroupCap = budgetLeft / remaining;
    const groupAxis = perGroupCap < 1200 ? Math.min(axis, 14) : perGroupCap < 2600 ? Math.min(axis, 20) : axis;
    const mesh = buildGroupMesh(active[i], groupAxis);
    if (!mesh) continue;
    const vCount = mesh.positions.length / 3;
    if (totalVertices + vCount > MAX_MEMBRANE_VERTICES && axis > 14) {
      // Retry this group once at coarse resolution to stay strictly under MAX_MEMBRANE_VERTICES.
      const coarse = buildGroupMesh(active[i], 14);
      if (!coarse || totalVertices + coarse.positions.length / 3 > MAX_MEMBRANE_VERTICES) continue;
      built.push({ group: active[i], mesh: coarse });
      totalVertices += coarse.positions.length / 3;
      totalIndices += coarse.indices.length;
      axis = 14;
      continue;
    }
    if (totalVertices + vCount > MAX_MEMBRANE_VERTICES) continue;
    built.push({ group: active[i], mesh });
    totalVertices += vCount;
    totalIndices += mesh.indices.length;
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const groupIndices = new Float32Array(totalVertices);
  const indices = new Uint32Array(totalIndices);
  const ranges: MembraneGroupRange[] = [];

  let vOffset = 0;
  let iOffset = 0;
  for (let g = 0; g < built.length; g++) {
    const { group, mesh } = built[g];
    const vCount = mesh.positions.length / 3;
    positions.set(mesh.positions, vOffset * 3);
    normals.set(mesh.normals, vOffset * 3);
    groupIndices.fill(g, vOffset, vOffset + vCount);
    for (let k = 0; k < mesh.indices.length; k++) {
      indices[iOffset + k] = mesh.indices[k] + vOffset;
    }
    ranges.push({
      id: group.id,
      groupIndex: g,
      vertexStart: vOffset,
      vertexCount: vCount,
      indexStart: iOffset,
      indexCount: mesh.indices.length,
      alphaMemberIds: group.alphaMemberIds,
      ...(group.hubId !== undefined ? { hubId: group.hubId } : {}),
      ...(group.directoryPath !== undefined ? { directoryPath: group.directoryPath } : {})
    });
    vOffset += vCount;
    iOffset += mesh.indices.length;
  }

  const buildMs = typeof performance !== "undefined" ? performance.now() - started : 0;
  return { positions, normals, groups: groupIndices, indices, ranges, buildMs };
}

/** One sphere input to {@link bakeBodySdf} in local container coordinates. */
export interface BodySdfNode {
  x: number;
  y: number;
  z: number;
  radius: number;
}

/** Options controlling {@link bakeBodySdf} resolution, clearance margin, bounding cap, and Flow bond weighting. */
export interface BodySdfOptions {
  /** Clearance margin kept outside every member sphere (non-negative). */
  margin: number;
  /** Maximum voxel grid cells along the longest axis (defaults to `14` for small bodies, `18` for macro). */
  maxGridAxis?: number;
  /** Optional internal Flow edges connecting indices in `nodes` (`refCount >= 2` forms thicker covalent necks). */
  edges?: readonly MembraneEdge[];
  /** Optional hard outer bounding radius about `(0, 0, 0)` so nested inner chambers never breach their parent container. */
  maxRadius?: number;
}

/** Pure local-space concave SDF mesh returned by {@link bakeBodySdf}, reusable by collapsed shells and World Map doorway peeking. */
export interface BakedBodySdf {
  positions: Float64Array;
  normals: Float64Array;
  triangles: Uint32Array;
  /** Exact bounding sphere radius about local `(0, 0, 0)` enclosing every output vertex. */
  radius: number;
}

/**
 * Bake one closed, outward-wound, analytic-normal concave electron-density SDF mesh around packed local-space
 * `nodes` (1 or more spheres), guaranteeing strict containment of every member sphere plus `margin`.
 *
 * When `edges` are supplied (3D Flow collapsed bags), strong multi-symbol pairs (`refCount >= 2`) sculpt thicker
 * covalent necks while disconnected sub-components join via slender pinched waists so the container remains one
 * cohesive pickable organism with honest multi-lobe silhouette. Without `edges` (3D Structure / directory bags),
 * nodes bridge along a uniform minimum spanning tree.
 */
export function bakeBodySdf(nodes: readonly BodySdfNode[], options: BodySdfOptions): BakedBodySdf {
  const { margin, edges, maxRadius } = options;
  if (!(Number.isFinite(margin) && margin >= 0)) {
    throw new Error("A wrapper's padding must be a finite, nonnegative length.");
  }
  if (nodes.length === 0) {
    return { positions: new Float64Array(0), normals: new Float64Array(0), triangles: new Uint32Array(0), radius: 0 };
  }

  const cellsMax = Math.max(10, Math.floor(options.maxGridAxis ?? (nodes.length >= 12 ? 18 : 14)));
  const membraneNodes: MembraneNode[] = nodes.map((n, i) => ({
    id: String(i),
    x: n.x,
    y: n.y,
    z: n.z,
    radius: Math.max(0.05, n.radius),
    weight: 1
  }));
  const { medianRadius, pitch, neck: baseNeck } = groupFieldParams(membraneNodes);

  // Estimate voxel step over the member AABB so the Taubin safety pad keeps every surface vertex strictly outside `r + margin`.
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < membraneNodes.length; i++) {
    const n = membraneNodes[i];
    const r = n.radius + margin;
    if (n.x - r < minX) minX = n.x - r;
    if (n.x + r > maxX) maxX = n.x + r;
    if (n.y - r < minY) minY = n.y - r;
    if (n.y + r > maxY) maxY = n.y + r;
    if (n.z - r < minZ) minZ = n.z - r;
    if (n.z + r > maxZ) maxZ = n.z + r;
  }
  const rawSpan = Math.max(1e-3, maxX - minX, maxY - minY, maxZ - minZ);
  const estStep = rawSpan / Math.max(6, cellsMax - 4);
  const rawSafety = Math.max(0.45, Math.min(margin * 0.65 + 2.5, estStep * 0.30));
  const safetyPad = maxRadius !== undefined && maxRadius > 0
    ? Math.min(rawSafety, margin * 0.35)
    : rawSafety;
  const k = Math.max(estStep * 1.10, Math.min(rawSpan * 0.08, Math.max(medianRadius * 0.95, pitch * 0.22)));
  const neck = Math.max(estStep * 1.12, Math.min(baseNeck, medianRadius * 1.25));

  const sphereRadii = new Float64Array(membraneNodes.length);
  for (let i = 0; i < membraneNodes.length; i++) {
    sphereRadii[i] = Math.max(membraneNodes[i].radius + margin + safetyPad, estStep * 1.05);
  }

  // Taper each connecting capsule strictly within its endpoints' padded sphere radii so bridging a large nested
  // chamber to a tiny sibling file never inflates the smaller sibling into empty space.
  const pushTaperedBridge = (ia: number, ib: number, desiredR: number): void => {
    const a = membraneNodes[ia];
    const b = membraneNodes[ib];
    const rA = Math.min(desiredR, sphereRadii[ia] * 0.92);
    const rB = Math.min(desiredR, sphereRadii[ib] * 0.92);
    primitives.push(makePrimitive(a.x, a.y, a.z, b.x, b.y, b.z, rA, rB));
  };

  const primitives: SdfPrimitive[] = [];
  if (membraneNodes.length >= 2) {
    if (edges && edges.length > 0) {
      // 3D Flow collapsed body: real internal bond weights + slender pinched MST bridges across disconnected sub-components.
      const parent = new Int32Array(membraneNodes.length);
      for (let i = 0; i < membraneNodes.length; i++) parent[i] = i;
      const find = (x: number): number => {
        let cur = x;
        while (parent[cur] !== cur) {
          parent[cur] = parent[parent[cur]];
          cur = parent[cur];
        }
        return cur;
      };
      const capped = edges.length > MAX_GROUP_CAPSULE_EDGES ? edges.slice(0, MAX_GROUP_CAPSULE_EDGES) : edges;
      for (let i = 0; i < capped.length; i++) {
        const edge = capped[i];
        const a = membraneNodes[edge.a];
        const b = membraneNodes[edge.b];
        if (!a || !b || edge.a === edge.b) continue;
        const ra = find(edge.a);
        const rb = find(edge.b);
        if (ra !== rb) parent[ra] = rb;
        const refCount = Math.max(1, edge.refCount ?? 1);
        const r = refCount >= 2
          ? Math.max(estStep * 1.15, neck * Math.min(1.55, 0.72 + 0.26 * Math.log2(refCount)))
          : Math.max(estStep * 1.08, neck * 0.54);
        pushTaperedBridge(edge.a, edge.b, r);
      }
      // Bridge any disconnected sub-components via shortest cross-component MST edges at a visibly pinched waist radius
      // so the collapsed container stays one cohesive pickable organism while clearly revealing separate sub-lobes.
      const mst = minimumSpanningEdges(membraneNodes);
      const waistR = Math.max(estStep * 1.05, neck * 0.46);
      for (let i = 0; i < mst.length; i++) {
        const edge = mst[i];
        const ra = find(edge.a);
        const rb = find(edge.b);
        if (ra === rb) continue;
        parent[ra] = rb;
        pushTaperedBridge(edge.a, edge.b, waistR);
      }
    } else {
      // 3D Structure / plain container: uniform MST bridges over outline spheres.
      const mst = minimumSpanningEdges(membraneNodes);
      const bridgeR = Math.max(estStep * 1.12, neck * 0.85);
      for (let i = 0; i < mst.length; i++) {
        pushTaperedBridge(mst[i].a, mst[i].b, bridgeR);
      }
    }
  }

  for (let i = 0; i < membraneNodes.length; i++) {
    const n = membraneNodes[i];
    primitives.push(makePrimitive(n.x, n.y, n.z, n.x, n.y, n.z, sphereRadii[i]));
  }

  const built = rasterizePrimitives(primitives, k, cellsMax);
  if (!built) {
    return { positions: new Float64Array(0), normals: new Float64Array(0), triangles: new Uint32Array(0), radius: 0 };
  }
  const positions = Float64Array.from(built.positions);
  const normals = Float64Array.from(built.normals);
  const capRadius = maxRadius !== undefined && maxRadius > 0 ? maxRadius : Infinity;
  let maxDist = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const d = Math.hypot(positions[i], positions[i + 1], positions[i + 2]);
    if (d > maxDist) maxDist = d;
  }
  // Uniform positive scaling keeps the body inside `capRadius` while strictly preserving outward
  // triangle winding, analytic normals, and concave proportions (unlike per-vertex radial clamping).
  let radius = maxDist;
  if (maxDist > capRadius && maxDist > 1e-9) {
    const shrink = capRadius / maxDist;
    for (let i = 0; i < positions.length; i++) positions[i] *= shrink;
    radius = capRadius;
  }
  return { positions, normals, triangles: built.indices, radius };
}

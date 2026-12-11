/**
 * Deterministic Leiden community detection over the Live Documentation dependency graph.
 *
 * @remarks
 * Single shared engine for both the Explorer (3D Local Map Flow at `Context: Scan root`) and the
 * CLI (`live-documentation:inspect --communities`). Partitions a connected component purely from its
 * weighted reference topology — zero directory boundaries, zero synthetic `cluster001` IDs — using
 * deterministic multi-level Leiden modularity optimization (fast local moving + well-connected
 * subset refinement + connected-component enforcement), guarded by a minimum Newman-Girvan
 * modularity floor (`Q >= minModularity`), coarsened recursive sub-partitions (~6–12 children per
 * pop with strictly zero 1-cell embryos), and internal-centrality hub naming.
 *
 * Pure-function module: no DOM, no filesystem, no Three.js.
 *
 * @module
 */

import { isDocumentArchetype } from "../config/liveDocumentationConfig";
import type { LiveDocGraph } from "./graph";
import { components, fileGroups, getNeighbors } from "./pathfind";

/** Minimum component size required before splitting into macro emergent communities (smaller components stay one intact group). */
export const DEFAULT_MIN_MEMBERS = 12;

/** Default minimum Newman-Girvan modularity `Q` required to accept a macro community split. */
export const DEFAULT_MIN_MODULARITY = 0.15;

/** Default minimum internal modularity `Q` required to sub-partition a macro community on pop. */
export const DEFAULT_MIN_SUB_MODULARITY = 0.12;

/** Default target maximum macro communities at the top level. */
export const DEFAULT_MAX_COMMUNITIES = 8;

/** Default target minimum macro communities when a large modular component can split further. */
export const DEFAULT_MIN_COMMUNITIES = 5;

/** Default target maximum sub-communities emitted when a macro community pops (~6–12 children). */
export const DEFAULT_MAX_SUB_COMMUNITIES = 10;

/** Default target minimum sub-communities below which tiny connected sub-clusters stop merging. */
export const DEFAULT_MIN_SUB_COMMUNITIES = 6;

/** Weighted reference edge fed into the community detector. */
export interface CommunityEdgeInput {
  source: string;
  target: string;
  /** Documented reference count between `source` and `target` (defaults to `1`). */
  count?: number;
}

/** Optional display/source classification metadata for hub naming (never fed into clustering). */
export interface CommunityNodeInfo {
  /** Workspace-relative path used for basename & disambiguation (defaults to the node id). */
  path?: string;
  /** Whether the node is a source file rather than a hand-authored document or synthetic hub. */
  isSource?: boolean;
}

/** Configuration options for deterministic Leiden community partitioning. */
export interface CommunityOptions {
  /** Minimum number of members required before attempting a macro split (default `12`). */
  minMembers?: number;
  /** Maximum macro communities returned (default `8`). */
  maxCommunities?: number;
  /** Soft lower bound for expanding an overly dominant modular community (default `5`). */
  minCommunities?: number;
  /** Maximum sub-communities per macro community on recursive pop (default `10`). */
  maxSubCommunities?: number;
  /** Soft lower bound before absorbing small peripheral sub-clusters (default `6`). */
  minSubCommunities?: number;
  /** Modularity resolution parameter `gamma` for Leiden passes (default `1.0`). */
  resolution?: number;
  /** Minimum Newman-Girvan modularity `Q` (`gamma = 1.0`) required to accept a macro split (default `0.15`). */
  minModularity?: number;
  /** Minimum internal modularity `Q` required to sub-partition a macro community (default `0.12`). */
  minSubModularity?: number;
  /** Optional metadata callback for hub naming (never used during clustering). */
  nodeInfo?: (id: string) => CommunityNodeInfo | undefined;
}

/** One emergent sub-community nested inside a macro community (strictly >= 2 files, internally connected). */
export interface EmergentSubCommunity {
  /** Highest internal-centrality file id strictly inside this sub-community. */
  hub: string;
  /** Disambiguated hub filename among sibling sub-communities. */
  name: string;
  /** Sorted member file ids (strictly >= 2 files — zero 1-cell embryos). */
  files: readonly string[];
  /** Sum of weighted edges strictly inside this sub-community. */
  internalWeight: number;
}

/** One macro emergent community partitioned purely from the reference graph. */
export interface EmergentCommunity {
  /** Highest internal-centrality source file id strictly inside this community. */
  hub: string;
  /** Disambiguated hub filename (never a synthetic ID or directory stamp). */
  name: string;
  /** Sorted member file ids (strictly >= 2 files). */
  files: readonly string[];
  /** Coarsened recursive sub-communities (~6–12 children, strictly >= 2 files each, internally connected). */
  subCommunities: readonly EmergentSubCommunity[];
  /** Loose files inside this community that stand outside any multi-file sub-community (zero 1-cell embryos). */
  looseFiles: readonly string[];
  /** Newman-Girvan modularity `Q` of `subCommunities` on this community's induced subgraph (`0` if unsplit). */
  subModularity: number;
  /** Sum of weighted edges strictly inside this community. */
  internalWeight: number;
  /** Sum of weighted edges connecting this community to other macro communities. */
  externalWeight: number;
}

/** Reason why a component was left unsplit rather than artificially partitioned. */
export type UnsplitReason = "too-small" | "no-edges" | "below-modularity-floor" | "single-community";

/** Deterministic result of Leiden community detection over a set of member files. */
export interface CommunityPartition {
  /** Macro communities sorted by descending size, ties broken by hub path; empty when unsplit. */
  communities: readonly EmergentCommunity[];
  /** Newman-Girvan modularity `Q` (at `gamma = 1.0`) of the macro partition (`0` when unsplit). */
  modularity: number;
  /** Whether a statistically modular partition was accepted (`communities.length >= 2`). */
  partitioned: boolean;
  /** Present when `partitioned` is `false`. */
  reason?: UnsplitReason;
  /** Number of unique member files evaluated. */
  memberCount: number;
}

/** Bundled reference connection between two macro communities. */
export interface CommunityCrossLink {
  sourceHub: string;
  sourceName: string;
  targetHub: string;
  targetName: string;
  /** Total documented references connecting files of the two communities. */
  references: number;
}

/** Whole-graph emergent communities summary shared by CLI `inspect --communities` and headless tooling. */
export interface GraphCommunitiesResult {
  /** Total files in the Live Doc graph. */
  files: number;
  /** Largest connected component and its deterministic Leiden community partition. */
  mainComponent: CommunityPartition & {
    /** Most connected file of the main connected component (matching `fileGroups`). */
    seed: string | null;
  };
  /** Bundled inter-community reference counts between macro communities of the main component. */
  crossLinks: readonly CommunityCrossLink[];
  /** Remaining disconnected multi-file groups outside the main component. */
  otherGroups: ReadonlyArray<{ seed: string; size: number; members: readonly string[] }>;
  /** Files with zero resolved dependencies in either direction. */
  alone: readonly string[];
}

interface RawEdge {
  a: number;
  b: number;
  w: number;
  rawCount: number;
}

interface WeightedGraph {
  n: number;
  adj: Array<Array<{ to: number; w: number }>>;
  /** Sum of `2 * w` for internal edges collapsed into supernode `i` (`0` on the base graph). */
  selfLoop: Float64Array;
  /** Total weighted degree `selfLoop[i] + sum_{j != i} w(i, j)`. */
  deg: Float64Array;
  /** Invariant `2m = sum_i deg[i]`. */
  twoM: number;
}

const EPS = 1e-12;

/** Build an undirected adjacency-list graph from deduplicated base edges (`a < b`). */
function buildGraph(n: number, edges: readonly RawEdge[]): WeightedGraph {
  const adj: Array<Array<{ to: number; w: number }>> = Array.from({ length: n }, () => []);
  const selfLoop = new Float64Array(n);
  const deg = new Float64Array(n);
  let twoM = 0;
  for (const edge of edges) {
    if (edge.a === edge.b || !(edge.w > 0)) continue;
    adj[edge.a].push({ to: edge.b, w: edge.w });
    adj[edge.b].push({ to: edge.a, w: edge.w });
    deg[edge.a] += edge.w;
    deg[edge.b] += edge.w;
    twoM += 2 * edge.w;
  }
  for (let i = 0; i < n; i++) {
    if (adj[i].length > 1) adj[i].sort((x, y) => x.to - y.to);
  }
  return { n, adj, selfLoop, deg, twoM };
}

/** Aggregate `g` according to partition `part` (`0..partCount-1`), preserving `2m` strictly. */
function aggregateGraph(g: WeightedGraph, part: Int32Array, partCount: number): WeightedGraph {
  const selfLoop = new Float64Array(partCount);
  const edgeMaps: Array<Map<number, number>> = Array.from({ length: partCount }, () => new Map<number, number>());
  for (let i = 0; i < g.n; i++) {
    const ci = part[i];
    selfLoop[ci] += g.selfLoop[i];
    for (const { to: j, w } of g.adj[i]) {
      if (j <= i) continue;
      const cj = part[j];
      if (ci === cj) {
        selfLoop[ci] += 2 * w;
      } else {
        const u = Math.min(ci, cj);
        const v = Math.max(ci, cj);
        edgeMaps[u].set(v, (edgeMaps[u].get(v) ?? 0) + w);
      }
    }
  }
  const adj: Array<Array<{ to: number; w: number }>> = Array.from({ length: partCount }, () => []);
  const deg = Float64Array.from(selfLoop);
  let twoM = 0;
  for (let i = 0; i < partCount; i++) twoM += selfLoop[i];
  for (let u = 0; u < partCount; u++) {
    for (const [v, w] of edgeMaps[u]) {
      adj[u].push({ to: v, w });
      adj[v].push({ to: u, w });
      deg[u] += w;
      deg[v] += w;
      twoM += 2 * w;
    }
  }
  for (let i = 0; i < partCount; i++) {
    if (adj[i].length > 1) adj[i].sort((x, y) => x.to - y.to);
  }
  return { n: partCount, adj, selfLoop, deg, twoM };
}

/**
 * Exact Newman-Girvan modularity `Q` (at resolution `gamma`, default `1.0`) of partition `comm`
 * over base undirected edges `edges`.
 */
export function computeModularity(
  n: number,
  edges: ReadonlyArray<{ a: number; b: number; w: number }>,
  comm: Int32Array,
  gamma = 1.0
): number {
  let twoM = 0;
  const deg = new Float64Array(n);
  for (const edge of edges) {
    if (edge.a === edge.b || !(edge.w > 0)) continue;
    deg[edge.a] += edge.w;
    deg[edge.b] += edge.w;
    twoM += 2 * edge.w;
  }
  if (!(twoM > 0)) return 0;
  const sigmaTot = new Map<number, number>();
  const sigmaIn = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const c = comm[i];
    sigmaTot.set(c, (sigmaTot.get(c) ?? 0) + deg[i]);
  }
  for (const edge of edges) {
    if (edge.a === edge.b || !(edge.w > 0)) continue;
    const ca = comm[edge.a];
    if (ca === comm[edge.b]) sigmaIn.set(ca, (sigmaIn.get(ca) ?? 0) + 2 * edge.w);
  }
  let q = 0;
  for (const [c, tot] of sigmaTot) {
    const inside = sigmaIn.get(c) ?? 0;
    const share = tot / twoM;
    q += inside / twoM - gamma * share * share;
  }
  return q;
}

/** Compact arbitrary community labels into `0..count-1` in canonical order of first node appearance. */
function compactLabels(labels: Int32Array): number {
  const remap = new Map<number, number>();
  let next = 0;
  for (let i = 0; i < labels.length; i++) {
    let mapped = remap.get(labels[i]);
    if (mapped === undefined) {
      mapped = next++;
      remap.set(labels[i], mapped);
    }
    labels[i] = mapped;
  }
  return next;
}

/**
 * Leiden Phase 1: Deterministic queue-based fast local moving over `g`, mutating `comm` in place
 * and returning the compacted community count.
 */
function fastLocalMove(g: WeightedGraph, comm: Int32Array, gamma: number): number {
  const n = g.n;
  if (n <= 1 || !(g.twoM > 0)) return compactLabels(comm);
  const twoM = g.twoM;
  const initialCount = compactLabels(comm);

  const sigmaTot = new Float64Array(n);
  const commSize = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const c = comm[i];
    sigmaTot[c] += g.deg[i];
    commSize[c] += 1;
  }

  // Deterministic circular queue of nodes to inspect.
  const cap = n + 1;
  const queue = new Int32Array(cap);
  const inQueue = new Uint8Array(n);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) {
    queue[tail] = i;
    tail = (tail + 1) % cap;
    inQueue[i] = 1;
  }

  // Scratch arrays for per-node neighbor community weights (zero allocations per visit).
  const wToComm = new Float64Array(n);
  const touched = new Int32Array(n);
  let nextEmptyHint = initialCount;
  const maxVisits = Math.max(256, n * 64);
  let visits = 0;

  const findEmptyCommunity = (): number => {
    for (let k = 0; k < n; k++) {
      const candidate = (nextEmptyHint + k) % n;
      if (commSize[candidate] === 0) {
        nextEmptyHint = (candidate + 1) % n;
        return candidate;
      }
    }
    return -1;
  };

  while (head !== tail && visits < maxVisits) {
    const v = queue[head];
    head = (head + 1) % cap;
    inQueue[v] = 0;
    visits++;

    const ki = g.deg[v];
    if (!(ki > 0)) continue;

    const ci = comm[v];
    sigmaTot[ci] -= ki;
    commSize[ci] -= 1;

    let touchedLen = 0;
    let wCi = 0;
    for (const { to: u, w } of g.adj[v]) {
      const cu = comm[u];
      if (cu === ci) {
        wCi += w;
      } else {
        if (wToComm[cu] === 0) touched[touchedLen++] = cu;
        wToComm[cu] += w;
      }
    }

    const baseScore = wCi - gamma * (sigmaTot[ci] * ki) / twoM;
    let bestComm = ci;
    let bestGain = 0;

    // Evaluate neighbor communities deterministically.
    for (let t = 0; t < touchedLen; t++) {
      const ct = touched[t];
      const gain = wToComm[ct] - gamma * (sigmaTot[ct] * ki) / twoM - baseScore;
      wToComm[ct] = 0;
      if (gain > bestGain + EPS || (Math.abs(gain - bestGain) <= EPS && bestGain > EPS && ct < bestComm)) {
        bestGain = gain;
        bestComm = ct;
      }
    }

    // Allow a node with negative modularity contribution to split into its own community (Traag et al. 2019).
    if (commSize[ci] > 0 && -baseScore > bestGain + EPS) {
      const empty = findEmptyCommunity();
      if (empty !== -1) bestComm = empty;
    }

    comm[v] = bestComm;
    sigmaTot[bestComm] += ki;
    commSize[bestComm] += 1;

    if (bestComm !== ci) {
      for (const { to: u } of g.adj[v]) {
        if (comm[u] !== bestComm && !inQueue[u]) {
          inQueue[u] = 1;
          queue[tail] = u;
          tail = (tail + 1) % cap;
        }
      }
    }
  }

  return compactLabels(comm);
}

/**
 * Leiden Phase 2: Deterministic well-connected subset refinement inside each community of `coarseComm`.
 *
 * @remarks
 * Every refined sub-community starts as a singleton and only merges nodes along real edges
 * (`w(v, T) > 0`) when both `v` and `T` satisfy the Traag–Waltman–van Eck modularity
 * well-connectedness criterion inside their coarse community `S`. Therefore every refined
 * sub-community is strictly internally connected.
 */
function refinePartition(
  g: WeightedGraph,
  coarseComm: Int32Array,
  coarseCount: number,
  gamma: number
): { refComm: Int32Array; refCount: number; parentOfRef: Int32Array } {
  const n = g.n;
  const twoM = g.twoM;
  const refComm = Int32Array.from({ length: n }, (_, i) => i);
  if (n <= 1 || !(twoM > 0)) {
    return { refComm, refCount: n, parentOfRef: Int32Array.from(coarseComm) };
  }

  const buckets: number[][] = Array.from({ length: coarseCount }, () => []);
  for (let i = 0; i < n; i++) buckets[coarseComm[i]].push(i);

  const refSize = new Int32Array(n).fill(1);
  const refSigmaTot = Float64Array.from(g.deg);
  const cutToRest = new Float64Array(n);
  const inSubEdge = new Float64Array(n);
  const wToT = new Float64Array(n);
  const touched = new Int32Array(n);

  for (let c = 0; c < coarseCount; c++) {
    const members = buckets[c];
    if (members.length <= 1) continue;

    let sigmaTotS = 0;
    for (const v of members) {
      sigmaTotS += g.deg[v];
      let eIn = 0;
      for (const { to: u, w } of g.adj[v]) {
        if (coarseComm[u] === c) eIn += w;
      }
      inSubEdge[v] = eIn;
      cutToRest[v] = eIn;
    }

    for (const v of members) {
      // Only consider nodes that are still singletons in the refined partition.
      if (refSize[refComm[v]] !== 1) continue;
      const kv = g.deg[v];
      const wellConnectedV = inSubEdge[v] + EPS >= gamma * (kv * (sigmaTotS - kv)) / twoM;
      if (!wellConnectedV) continue;

      let touchedLen = 0;
      for (const { to: u, w } of g.adj[v]) {
        if (coarseComm[u] !== c) continue;
        const t = refComm[u];
        if (t === refComm[v]) continue;
        if (wToT[t] === 0) touched[touchedLen++] = t;
        wToT[t] += w;
      }

      let bestT = -1;
      let bestGain = -EPS;
      for (let idx = 0; idx < touchedLen; idx++) {
        const t = touched[idx];
        const wvt = wToT[t];
        wToT[t] = 0;
        if (!(wvt > 0)) continue;
        const st = refSigmaTot[t];
        const wellConnectedT = cutToRest[t] + EPS >= gamma * (st * (sigmaTotS - st)) / twoM;
        if (!wellConnectedT) continue;
        const gain = wvt - gamma * (kv * st) / twoM;
        if (gain > bestGain + EPS || (Math.abs(gain - bestGain) <= EPS && bestT !== -1 && t < bestT)) {
          bestGain = gain;
          bestT = t;
        }
      }

      if (bestT !== -1) {
        const oldR = refComm[v];
        // Recompute exact weight from v to bestT for cutToRest update.
        let wToBest = 0;
        for (const { to: u, w } of g.adj[v]) {
          if (refComm[u] === bestT) wToBest += w;
        }
        refComm[v] = bestT;
        refSize[oldR] = 0;
        refSigmaTot[oldR] = 0;
        cutToRest[oldR] = 0;
        refSize[bestT] += 1;
        refSigmaTot[bestT] += kv;
        cutToRest[bestT] = Math.max(0, cutToRest[bestT] + inSubEdge[v] - 2 * wToBest);
      }
    }
  }

  const refCount = compactLabels(refComm);
  const parentOfRef = new Int32Array(refCount);
  for (let i = 0; i < n; i++) parentOfRef[refComm[i]] = coarseComm[i];
  return { refComm, refCount, parentOfRef };
}

/**
 * Split any community that is disconnected on the base graph into its exact connected components.
 * Guarantees 100% internal connectivity on the output partition.
 */
function enforceInternalConnectivity(g: WeightedGraph, comm: Int32Array): number {
  const n = g.n;
  const visited = new Uint8Array(n);
  const nextComm = new Int32Array(n);
  const queue = new Int32Array(n);
  let nextId = 0;

  for (let start = 0; start < n; start++) {
    if (visited[start]) continue;
    const orig = comm[start];
    const assigned = nextId++;
    visited[start] = 1;
    nextComm[start] = assigned;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    while (head < tail) {
      const v = queue[head++];
      for (const { to: u } of g.adj[v]) {
        if (!visited[u] && comm[u] === orig) {
          visited[u] = 1;
          nextComm[u] = assigned;
          queue[tail++] = u;
        }
      }
    }
  }

  comm.set(nextComm);
  return nextId;
}

/** Run full deterministic multi-level Leiden over `(n, edges)` at resolution `gamma`. */
function runLeiden(n: number, edges: readonly RawEdge[], gamma: number): { comm: Int32Array; count: number } {
  const baseGraph = buildGraph(n, edges);
  if (n <= 1 || !(baseGraph.twoM > 0)) {
    return { comm: Int32Array.from({ length: n }, (_, i) => i), count: n };
  }

  let g = baseGraph;
  let comm: Int32Array = Int32Array.from({ length: n }, (_, i) => i);
  const supernodeOf = Int32Array.from({ length: n }, (_, i) => i);
  const bestGlobal = Int32Array.from({ length: n }, (_, i) => i);

  for (let iter = 0; iter < 16; iter++) {
    const coarseCount = fastLocalMove(g, comm, gamma);

    // Project coarse partition back onto base nodes.
    for (let i = 0; i < n; i++) bestGlobal[i] = comm[supernodeOf[i]];

    if (coarseCount === g.n) break;

    const { refComm, refCount, parentOfRef } = refinePartition(g, comm, coarseCount, gamma);
    if (refCount === g.n) break;

    for (let i = 0; i < n; i++) supernodeOf[i] = refComm[supernodeOf[i]];
    g = aggregateGraph(g, refComm, refCount);
    comm = parentOfRef;
  }

  const count = enforceInternalConnectivity(baseGraph, bestGlobal);
  return { comm: bestGlobal, count };
}

/**
 * Connected-only greedy modularity-preserving coarsening of `comm`:
 * 1. Always absorbs any 1-node community into its highest-delta-Q adjacent community (zero 1-cell embryos).
 * 2. Merges adjacent pairs by highest modularity gain until `active <= maxCount` and no community
 *    smaller than `minSize` remains while `active > minCount`.
 *
 * Because only adjacent communities (`w(a, b) > 0`) are ever merged, internal connectivity is
 * strictly preserved.
 */
function coarsenConnectedCommunities(
  n: number,
  edges: readonly RawEdge[],
  comm: Int32Array,
  maxCount: number,
  minCount: number,
  minSize: number
): number {
  const totalW = edges.reduce((sum, edge) => sum + edge.w, 0);
  if (!(totalW > 0)) return compactLabels(comm);
  const twoM = 2 * totalW;

  const active = new Set<number>();
  const sizeOf = new Map<number, number>();
  const degC = new Map<number, number>();
  const pairW = new Map<number, Map<number, number>>();

  for (let i = 0; i < n; i++) {
    const c = comm[i];
    active.add(c);
    sizeOf.set(c, (sizeOf.get(c) ?? 0) + 1);
  }
  for (const edge of edges) {
    const ca = comm[edge.a];
    const cb = comm[edge.b];
    degC.set(ca, (degC.get(ca) ?? 0) + edge.w);
    degC.set(cb, (degC.get(cb) ?? 0) + edge.w);
    if (ca !== cb) {
      let ma = pairW.get(ca);
      if (!ma) pairW.set(ca, ma = new Map<number, number>());
      let mb = pairW.get(cb);
      if (!mb) pairW.set(cb, mb = new Map<number, number>());
      ma.set(cb, (ma.get(cb) ?? 0) + edge.w);
      mb.set(ca, (mb.get(ca) ?? 0) + edge.w);
    }
  }

  const parent = new Map<number, number>([...active].map(c => [c, c]));
  const find = (c: number): number => {
    let cur = c;
    while (parent.get(cur)! !== cur) cur = parent.get(cur)!;
    while (c !== cur) {
      const next = parent.get(c)!;
      parent.set(c, cur);
      c = next;
    }
    return cur;
  };

  const mergePair = (a: number, b: number): void => {
    const keep = Math.min(a, b);
    const drop = Math.max(a, b);
    parent.set(drop, keep);
    active.delete(drop);
    sizeOf.set(keep, (sizeOf.get(keep) ?? 0) + (sizeOf.get(drop) ?? 0));
    degC.set(keep, (degC.get(keep) ?? 0) + (degC.get(drop) ?? 0));
    const dropNbrs = pairW.get(drop);
    if (dropNbrs) {
      for (const [c, w] of dropNbrs) {
        if (c === keep || !active.has(c)) continue;
        let mk = pairW.get(keep);
        if (!mk) pairW.set(keep, mk = new Map<number, number>());
        mk.set(c, (mk.get(c) ?? 0) + w);
        pairW.get(c)!.set(keep, (pairW.get(c)!.get(keep) ?? 0) + w);
        pairW.get(c)!.delete(drop);
      }
    }
    pairW.get(keep)?.delete(drop);
    pairW.delete(drop);
  };

  const bestNeighborOf = (a: number): [number, number] | null => {
    const nbrs = pairW.get(a);
    if (!nbrs || nbrs.size === 0) return null;
    let bestB = -1;
    let bestDQ = -Infinity;
    let bestW = -1;
    for (const [b, wab] of nbrs) {
      if (!active.has(b) || b === a) continue;
      const dq = 2 * (wab / twoM - ((degC.get(a) ?? 0) * (degC.get(b) ?? 0)) / (twoM * twoM));
      if (
        dq > bestDQ + EPS ||
        (Math.abs(dq - bestDQ) <= EPS && (wab > bestW + EPS || (Math.abs(wab - bestW) <= EPS && (bestB === -1 || b < bestB))))
      ) {
        bestDQ = dq;
        bestW = wab;
        bestB = b;
      }
    }
    return bestB === -1 ? null : [a, bestB];
  };

  // Phase A: Strictly eliminate 1-cell embryos by absorbing any singleton community with an adjacent peer.
  while (active.size > 1) {
    const singleton = [...active]
      .filter(c => (sizeOf.get(c) ?? 0) === 1 && (pairW.get(c)?.size ?? 0) > 0)
      .sort((a, b) => a - b)[0];
    if (singleton === undefined) break;
    const pair = bestNeighborOf(singleton);
    if (!pair) break;
    mergePair(pair[0], pair[1]);
  }

  // Phase B: Coarsen mergeable communities (those with at least one cross-community edge) down to `maxCount`
  // and absorb tiny peripheral clusters while above `minCount`. Isolated communities with zero cross-edges cannot
  // merge and must never force connected communities to over-collapse trying to meet `maxCount`.
  for (;;) {
    let mergeableCount = 0;
    for (const c of active) if ((pairW.get(c)?.size ?? 0) > 0) mergeableCount++;
    if (mergeableCount <= 2) break;
    const tooMany = mergeableCount > maxCount;
    const tiny = !tooMany && mergeableCount > minCount
      ? [...active]
          .filter(c => (sizeOf.get(c) ?? 0) < minSize && (pairW.get(c)?.size ?? 0) > 0)
          .sort((a, b) => (sizeOf.get(a) ?? 0) - (sizeOf.get(b) ?? 0) || a - b)[0]
      : undefined;
    if (!tooMany && tiny === undefined) break;

    let bestPair: [number, number] | null = null;
    if (tiny !== undefined) {
      bestPair = bestNeighborOf(tiny);
    } else {
      let bestDQ = -Infinity;
      const ordered = [...active].sort((a, b) => a - b);
      for (const a of ordered) {
        const nbrs = pairW.get(a);
        if (!nbrs) continue;
        for (const [b, wab] of nbrs) {
          if (!active.has(b) || a >= b) continue;
          const dq = 2 * (wab / twoM - ((degC.get(a) ?? 0) * (degC.get(b) ?? 0)) / (twoM * twoM));
          if (
            dq > bestDQ + EPS ||
            (Math.abs(dq - bestDQ) <= EPS &&
              bestPair &&
              (a < bestPair[0] || (a === bestPair[0] && b < bestPair[1])))
          ) {
            bestDQ = dq;
            bestPair = [a, b];
          }
        }
      }
    }
    if (!bestPair) break;
    mergePair(bestPair[0], bestPair[1]);
  }

  for (let i = 0; i < n; i++) comm[i] = find(comm[i]);
  return compactLabels(comm);
}

/** Disambiguate colliding hub basenames with their shortest unique trailing path suffix. */
function uniqueHubNames(items: ReadonlyArray<{ key: string; path: string }>): Map<string, string> {
  const byBase = new Map<string, Array<{ key: string; parts: string[] }>>();
  for (const item of items) {
    const clean = item.path.replace(/^related:/, "");
    const parts = clean.split("/").filter(Boolean);
    const base = parts[parts.length - 1] || clean;
    let group = byBase.get(base);
    if (!group) byBase.set(base, group = []);
    group.push({ key: item.key, parts: parts.length ? parts : [clean] });
  }
  const names = new Map<string, string>();
  for (const [base, group] of byBase) {
    if (group.length === 1) {
      names.set(group[0].key, base);
      continue;
    }
    for (const item of group) {
      let depth = 2;
      let candidate = item.parts.slice(-depth).join("/");
      while (
        depth < item.parts.length &&
        group.some(other => other !== item && other.parts.slice(-depth).join("/") === candidate)
      ) {
        depth++;
        candidate = item.parts.slice(-depth).join("/");
      }
      names.set(item.key, candidate);
    }
  }
  return names;
}

/**
 * Select the community's hub strictly by **internal** weighted centrality (sum of `w` over edges
 * with BOTH endpoints inside `indices`, tie-breaking by internal distinct neighbor count and
 * deterministic id order). Prefers source files over documents when present.
 */
function pickInternalHub(
  indices: readonly number[],
  edges: readonly RawEdge[],
  sortedIds: readonly string[],
  isSource: (id: string) => boolean
): { hub: string; internalWeight: number } {
  const memberSet = new Set(indices);
  const internalW = new Map<number, number>();
  const internalDeg = new Map<number, number>();
  let totalInternal = 0;
  for (const edge of edges) {
    if (memberSet.has(edge.a) && memberSet.has(edge.b)) {
      totalInternal += edge.w;
      internalW.set(edge.a, (internalW.get(edge.a) ?? 0) + edge.w);
      internalW.set(edge.b, (internalW.get(edge.b) ?? 0) + edge.w);
      internalDeg.set(edge.a, (internalDeg.get(edge.a) ?? 0) + 1);
      internalDeg.set(edge.b, (internalDeg.get(edge.b) ?? 0) + 1);
    }
  }
  const sourcePool = indices.filter(i => isSource(sortedIds[i]));
  const pool = sourcePool.length ? sourcePool : indices;
  let best = pool[0];
  let bestW = internalW.get(best) ?? 0;
  let bestDeg = internalDeg.get(best) ?? 0;
  for (const i of pool) {
    const wi = internalW.get(i) ?? 0;
    const di = internalDeg.get(i) ?? 0;
    if (
      wi > bestW + EPS ||
      (Math.abs(wi - bestW) <= EPS &&
        (di > bestDeg || (di === bestDeg && sortedIds[i] < sortedIds[best])))
    ) {
      best = i;
      bestW = wi;
      bestDeg = di;
    }
  }
  return { hub: sortedIds[best], internalWeight: totalInternal };
}

/** Build induced subgraph over `indices` (remapped to `0..indices.length-1`). */
function inducedSubgraph(indices: readonly number[], edges: readonly RawEdge[]): { localEdges: RawEdge[]; map: Map<number, number> } {
  const map = new Map<number, number>(indices.map((orig, k) => [orig, k]));
  const localEdges: RawEdge[] = [];
  for (const edge of edges) {
    const a = map.get(edge.a);
    const b = map.get(edge.b);
    if (a !== undefined && b !== undefined && a !== b) {
      localEdges.push({ a: Math.min(a, b), b: Math.max(a, b), w: edge.w, rawCount: edge.rawCount });
    }
  }
  return { localEdges, map };
}

/**
 * Partition a set of member files purely from their weighted reference edges via deterministic
 * multi-level Leiden community detection.
 */
export function partitionCommunities(
  members: readonly string[],
  links: readonly CommunityEdgeInput[],
  options: CommunityOptions = {}
): CommunityPartition {
  const {
    minMembers = DEFAULT_MIN_MEMBERS,
    maxCommunities = DEFAULT_MAX_COMMUNITIES,
    minCommunities = DEFAULT_MIN_COMMUNITIES,
    maxSubCommunities = DEFAULT_MAX_SUB_COMMUNITIES,
    minSubCommunities = DEFAULT_MIN_SUB_COMMUNITIES,
    resolution = 1.0,
    minModularity = DEFAULT_MIN_MODULARITY,
    minSubModularity = DEFAULT_MIN_SUB_MODULARITY,
    nodeInfo
  } = options;

  const sortedIds = [...new Set(members)].sort();
  const n = sortedIds.length;
  if (n < Math.max(4, minMembers)) {
    return { communities: [], modularity: 0, partitioned: false, reason: "too-small", memberCount: n };
  }

  const index = new Map(sortedIds.map((id, i) => [id, i]));
  // Aggregate raw reference counts per unordered file pair first, then apply w = 1 + log2(count)
  // so directed LiveDocGraph edges and pre-merged Explorer FileConnections produce identical weights.
  const pairCounts = new Map<string, { a: number; b: number; rawCount: number }>();
  for (const link of links) {
    const a = index.get(link.source);
    const b = index.get(link.target);
    if (a === undefined || b === undefined || a === b) continue;
    const u = Math.min(a, b);
    const v = Math.max(a, b);
    const key = `${u},${v}`;
    const count = Math.max(1, link.count ?? 1);
    const prev = pairCounts.get(key);
    if (prev) prev.rawCount += count;
    else pairCounts.set(key, { a: u, b: v, rawCount: count });
  }

  const rawEdges: RawEdge[] = [...pairCounts.values()]
    .sort((x, y) => x.a - y.a || x.b - y.b)
    .map(entry => ({
      a: entry.a,
      b: entry.b,
      rawCount: entry.rawCount,
      w: 1 + Math.log2(entry.rawCount)
    }));

  if (rawEdges.length === 0) {
    return { communities: [], modularity: 0, partitioned: false, reason: "no-edges", memberCount: n };
  }

  // Step 1: Multi-level deterministic Leiden.
  const leiden = runLeiden(n, rawEdges, resolution);
  const macroComm = leiden.comm;
  let macroCount = leiden.count;

  // Step 2: Expand an overly dominant community only when it genuinely contains modular structure.
  if (n >= 24 && macroCount >= 1 && macroCount < minCommunities) {
    for (let extra = 0; extra < minCommunities && macroCount < minCommunities; extra++) {
      const buckets = new Map<number, number[]>();
      for (let i = 0; i < n; i++) {
        let bucket = buckets.get(macroComm[i]);
        if (!bucket) buckets.set(macroComm[i], bucket = []);
        bucket.push(i);
      }
      const largest = [...buckets.entries()].sort((a, b) => b[1].length - a[1].length || a[0] - b[0])[0];
      if (!largest || largest[1].length < Math.max(12, Math.floor(n * 0.25))) break;
      const { localEdges } = inducedSubgraph(largest[1], rawEdges);
      if (localEdges.length === 0) break;
      const split = runLeiden(largest[1].length, localEdges, 1.5);
      if (split.count < 2) break;
      const splitCoarsened = coarsenConnectedCommunities(largest[1].length, localEdges, split.comm, Math.max(2, minCommunities - macroCount + 1), 2, 2);
      if (splitCoarsened < 2) break;
      const localQ = computeModularity(largest[1].length, localEdges, split.comm, 1.0);
      if (localQ < minSubModularity) break;

      let nextId = macroCount;
      const remap = new Map<number, number>([[0, largest[0]]]);
      for (let k = 0; k < largest[1].length; k++) {
        const sc = split.comm[k];
        let assigned = remap.get(sc);
        if (assigned === undefined) remap.set(sc, assigned = nextId++);
        macroComm[largest[1][k]] = assigned;
      }
      macroCount = compactLabels(macroComm);
    }
  }

  // Step 3: Coarsen connected communities down to <= maxCommunities, strictly eliminating 1-cell embryos.
  const minMacroSize = Math.max(2, Math.floor(n * 0.015));
  macroCount = coarsenConnectedCommunities(n, rawEdges, macroComm, maxCommunities, minCommunities, minMacroSize);

  // Step 4: Check minimum modularity Q guard (at standard Newman-Girvan gamma = 1.0).
  const modularity = computeModularity(n, rawEdges, macroComm, 1.0);
  if (macroCount < 2) {
    return { communities: [], modularity, partitioned: false, reason: "single-community", memberCount: n };
  }
  if (modularity < minModularity) {
    return { communities: [], modularity, partitioned: false, reason: "below-modularity-floor", memberCount: n };
  }

  // Step 5: Assemble macro communities, internal-centrality hub names, and coarsened recursive sub-communities.
  const macroGroups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    let list = macroGroups.get(macroComm[i]);
    if (!list) macroGroups.set(macroComm[i], list = []);
    list.push(i);
  }

  const isSource = (id: string): boolean => {
    const info = nodeInfo?.(id);
    if (info?.isSource !== undefined) return info.isSource;
    return !id.startsWith("related:");
  };
  const pathOf = (id: string): string => nodeInfo?.(id)?.path ?? id;

  const rawMacro = [...macroGroups.entries()].map(([commId, indices]) => {
    const files = indices.map(i => sortedIds[i]).sort();
    const { hub, internalWeight } = pickInternalHub(indices, rawEdges, sortedIds, isSource);

    let externalWeight = 0;
    for (const edge of rawEdges) {
      const ca = macroComm[edge.a];
      const cb = macroComm[edge.b];
      if ((ca === commId) !== (cb === commId)) externalWeight += edge.w;
    }

    // Recursive Leiden sub-partition inside this macro community, coarsened to ~6-12 children with zero 1-cell embryos.
    let subCommunities: EmergentSubCommunity[] = [];
    const looseFiles: string[] = [];
    let subModularity = 0;

    if (indices.length >= 6) {
      const { localEdges } = inducedSubgraph(indices, rawEdges);
      if (localEdges.length > 0) {
        const subLeiden = runLeiden(indices.length, localEdges, resolution);
        const minSubSize = Math.max(2, Math.floor(indices.length * 0.02));
        const subCount = coarsenConnectedCommunities(
          indices.length,
          localEdges,
          subLeiden.comm,
          maxSubCommunities,
          minSubCommunities,
          minSubSize
        );
        const qSub = computeModularity(indices.length, localEdges, subLeiden.comm, 1.0);
        if (subCount >= 2 && qSub >= minSubModularity) {
          subModularity = qSub;
          const subBuckets = new Map<number, number[]>();
          for (let k = 0; k < indices.length; k++) {
            const sc = subLeiden.comm[k];
            let bucket = subBuckets.get(sc);
            if (!bucket) subBuckets.set(sc, bucket = []);
            bucket.push(indices[k]);
          }
          const rawSubs: Array<{ hub: string; path: string; files: string[]; internalWeight: number }> = [];
          for (const subIndices of subBuckets.values()) {
            if (subIndices.length < 2) {
              // Strictly zero 1-cell embryos: any isolated singleton stays loose rather than wrapped.
              for (const idx of subIndices) looseFiles.push(sortedIds[idx]);
              continue;
            }
            const subFiles = subIndices.map(i => sortedIds[i]).sort();
            const subHubInfo = pickInternalHub(subIndices, rawEdges, sortedIds, isSource);
            rawSubs.push({
              hub: subHubInfo.hub,
              path: pathOf(subHubInfo.hub),
              files: subFiles,
              internalWeight: subHubInfo.internalWeight
            });
          }
          rawSubs.sort((a, b) => b.files.length - a.files.length || (a.hub < b.hub ? -1 : a.hub > b.hub ? 1 : 0));
          if (rawSubs.length >= 2) {
            const subNames = uniqueHubNames(rawSubs.map(sub => ({ key: sub.hub, path: sub.path })));
            subCommunities = rawSubs.map(sub => ({
              hub: sub.hub,
              name: subNames.get(sub.hub)!,
              files: sub.files,
              internalWeight: sub.internalWeight
            }));
            looseFiles.sort();
          } else {
            looseFiles.length = 0;
            subModularity = 0;
          }
        }
      }
    }

    return {
      hub,
      path: pathOf(hub),
      files,
      subCommunities,
      looseFiles,
      subModularity,
      internalWeight,
      externalWeight
    };
  });

  // Guard against degenerate single-file macro communities (if input was disconnected).
  const validMacro = rawMacro
    .filter(c => c.files.length >= 2)
    .sort((a, b) => b.files.length - a.files.length || (a.hub < b.hub ? -1 : a.hub > b.hub ? 1 : 0));

  if (validMacro.length < 2) {
    return { communities: [], modularity, partitioned: false, reason: "single-community", memberCount: n };
  }

  const macroNames = uniqueHubNames(validMacro.map(c => ({ key: c.hub, path: c.path })));
  const communities: EmergentCommunity[] = validMacro.map(c => ({
    hub: c.hub,
    name: macroNames.get(c.hub)!,
    files: c.files,
    subCommunities: c.subCommunities,
    looseFiles: c.looseFiles,
    subModularity: c.subModularity,
    internalWeight: c.internalWeight,
    externalWeight: c.externalWeight
  }));

  return {
    communities,
    modularity,
    partitioned: true,
    memberCount: n
  };
}

/**
 * Compute deterministic emergent Leiden communities over a `LiveDocGraph`: partitions the main
 * connected component using the exact documented reference counts from each file's `edges`, and
 * reports inter-community reference bundles alongside any remaining disconnected groups and lone
 * files.
 */
export function graphCommunities(
  graph: LiveDocGraph,
  options: CommunityOptions = {}
): GraphCommunitiesResult {
  const allFiles = Object.keys(graph.files);
  const codeIds = allFiles.filter((id) => !isDocumentArchetype(graph.files[id]));
  const codeComponents = codeIds.length > 0
    ? components(codeIds, (id) =>
        getNeighbors(graph, id, "outbound").filter((to) => !isDocumentArchetype(graph.files[to]))
      )
    : [];
  const hasCodeGroup = codeComponents.length > 0 && codeComponents[0].members.length > 1;

  let mainGroup: { seed: string; size: number; members: string[] } | undefined;
  let otherGroups: Array<{ seed: string; size: number; members: string[] }>;
  let alone: string[];
  if (hasCodeGroup) {
    const codeGroups = codeComponents
      .filter((group) => group.members.length > 1)
      .map((group) => ({ seed: group.seed, size: group.members.length, members: group.members }));
    [mainGroup, ...otherGroups] = codeGroups;
    alone = codeComponents.filter((group) => group.members.length === 1).map((group) => group.seed);
  } else {
    const full = fileGroups(graph);
    [mainGroup, ...otherGroups] = full.groups;
    alone = full.alone;
  }

  if (!mainGroup) {
    return {
      files: allFiles.length,
      mainComponent: {
        seed: null,
        communities: [],
        modularity: 0,
        partitioned: false,
        reason: "too-small",
        memberCount: 0
      },
      crossLinks: [],
      otherGroups: [],
      alone
    };
  }

  const mainSet = new Set(mainGroup.members);
  const pairCounts = new Map<string, { source: string; target: string; count: number }>();
  for (const id of mainGroup.members) {
    const file = graph.files[id];
    if (!file) continue;
    for (const edge of file.edges) {
      if (!edge.to || edge.to === id || !mainSet.has(edge.to)) continue;
      const u = id < edge.to ? id : edge.to;
      const v = id < edge.to ? edge.to : id;
      const key = `${u}\0${v}`;
      const prev = pairCounts.get(key);
      if (prev) prev.count += 1;
      else pairCounts.set(key, { source: u, target: v, count: 1 });
    }
  }
  const edges = [...pairCounts.values()];
  const partition = partitionCommunities(mainGroup.members, edges, {
    ...options,
    nodeInfo: options.nodeInfo ?? (id => ({
      path: graph.files[id]?.codePath ?? id,
      isSource: !isDocumentArchetype(graph.files[id]) && graph.files[id]?.archetype !== "related-doc"
    }))
  });

  // Summarize bundled references between macro communities.
  const commOf = new Map<string, EmergentCommunity>();
  for (const comm of partition.communities) {
    for (const file of comm.files) commOf.set(file, comm);
  }
  const crossMap = new Map<string, CommunityCrossLink>();
  for (const edge of edges) {
    const ca = commOf.get(edge.source);
    const cb = commOf.get(edge.target);
    if (!ca || !cb || ca === cb) continue;
    const [first, second] = ca.hub < cb.hub ? [ca, cb] : [cb, ca];
    const key = `${first.hub}\0${second.hub}`;
    const prev = crossMap.get(key);
    if (prev) prev.references += edge.count;
    else crossMap.set(key, { sourceHub: first.hub, sourceName: first.name, targetHub: second.hub, targetName: second.name, references: edge.count });
  }
  const crossLinks = [...crossMap.values()].sort(
    (a, b) => b.references - a.references || a.sourceHub.localeCompare(b.sourceHub) || a.targetHub.localeCompare(b.targetHub)
  );

  return {
    files: allFiles.length,
    mainComponent: {
      seed: mainGroup.seed,
      ...partition
    },
    crossLinks,
    otherGroups,
    alone
  };
}

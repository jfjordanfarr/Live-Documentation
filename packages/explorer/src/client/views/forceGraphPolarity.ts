/**
 * Apical/basal polarity and outward doorway weight for the 3D Local Map's Flow layout (2026-12-07).
 *
 * Derived strictly from canonical Live Doc graph facts — never path heuristics or synthetic metadata:
 *
 * - **Apical (`vertical > 0`, `outward > 0`):** Files carrying exterior World Map openings (HTTP routes,
 *   hosted SOAP/WCF service contracts, or hosted service addresses — excluding SQL database objects, which
 *   sit at the bottom as data foundations) and top-level code consumers/orchestrators that reach downward
 *   into the codebase.
 * - **Basal (`vertical < 0`, `outward = 0`):** Foundational files that others stand on — shared types,
 *   schemas, database tables/procedures, and low-level primitives with high inbound dependents and few or
 *   zero outbound dependencies.
 * - **Neutral (`vertical = 0`, `outward = 0`):** Directory hubs (Structure mode receives zero polarity),
 *   disconnected single-file isolates, and non-runtime observers (tests, hand-authored docs, assets,
 *   unsupported files) so tests stay beside the code they verify instead of pulling away from it.
 *
 * Topological height uses deterministic, cycle-safe SpringRank relaxation over directed code reference
 * edges (`u -> v` means `u` uses `v`, so `u` stands above `v`), blended with exterior doorway weight and
 * aggregated cleanly onto emergent community shells and directory shells.
 *
 * Pure-function module: no DOM, no GPU.
 */

import {
  ADDRESS_KIND,
  ROUTE_KIND,
  SERVICE_CONTRACT_KIND,
  SQL_OBJECT_KINDS
} from "@live-documentation/engine/live-docs/openings";

import type { ExplorerEntryPoint, ExplorerPublicSymbol } from "../../shared/types";
import { isCodeArchetype } from "../types";

/** Per-node apical/basal and outward radial polarity profile for 3D Flow. */
export interface SpatialNodePolarity {
  /** Signed vertical polarity in `[-1, +1]`: `+1` apical crown/doors, `-1` basal floor/foundations, `0` neutral. */
  vertical: number;
  /** Outward radial `X-Z` weight in `[0, 1]`: strongest on World Map doorways and top entry consumers. */
  outward: number;
  /** Direct exterior doorway weight in `[0, 1]` (`1` route/service-contract, `0.85` command/program/declared entry, `0.65` address, `0.55` module entry, `0` none). */
  door: number;
}

/** Named 3D Flow polarity profile presets compared during the 2026-12-07 polarity sweep. */
export type FlowPolarityPreset = "off" | "gentle" | "hyphae" | "outward";

/** Default continuous Door Pull multiplier for 3D Flow perimeter tug (`0` disables outward door pull). */
export const DEFAULT_DOOR_PULL = 1.5;

/** Maximum continuous Door Pull multiplier exposed by the Explorer tuning control. */
export const MAX_DOOR_PULL = 6;

/** Dimensionless force parameters governing 3D Flow apical/basal stratification and outward doorway pull. */
export interface FlowPolaritySettings {
  /** Harmonic vertical layer stiffness relative to `gravity`; zero disables vertical polarity. */
  verticalStrength: number;
  /** Target apical/basal half-height `H` as a multiple of the graph's natural packing radius `R_nat`. */
  verticalSpan: number;
  /** Internal `Y`-axis gravity multiplier in `(0, 1]`; mildly below `1` opens vertical headroom without cigar buckling. */
  gravityYScale: number;
  /** Outward `X-Z` doorway perimeter pull preset multiplier (`0` in `off` defers to `doorPull` when nonzero). */
  outwardStrength: number;
  /** Outer `X-Z` envelope radius multiplier relative to the graph's natural packing radius. */
  outwardRadiusScale: number;
  /** Optional explicit continuous Door Pull override (`0` disables outward door pull, default {@link DEFAULT_DOOR_PULL}). */
  doorPull?: number;
}

/** Concrete parameter presets for baseline (`off`) and the three explored 3D Flow polarity regimes. */
export const FLOW_POLARITY_PRESETS: Readonly<Record<FlowPolarityPreset, FlowPolaritySettings>> = {
  off: { verticalStrength: 0, verticalSpan: 0, gravityYScale: 1, outwardStrength: 0, outwardRadiusScale: 1 },
  gentle: { verticalStrength: 3.4, verticalSpan: 1.05, gravityYScale: 0.82, outwardStrength: 0.8, outwardRadiusScale: 1.0 },
  hyphae: { verticalStrength: 7.5, verticalSpan: 1.55, gravityYScale: 0.6, outwardStrength: 1.0, outwardRadiusScale: 1.06 },
  outward: { verticalStrength: 2.0, verticalSpan: 0.55, gravityYScale: 0.94, outwardStrength: 1.55, outwardRadiusScale: 1.25 }
};

/** Neutral zero-polarity profile shared by directory hubs, isolates, tests, docs, and Structure mode. */
export const NEUTRAL_POLARITY: Readonly<SpatialNodePolarity> = Object.freeze({ vertical: 0, outward: 0, door: 0 });

/** Minimal node shape read by {@link computeFilePolarities}. */
export interface PolarityNodeInput {
  id: string;
  archetype?: string;
  directoryPath?: string;
  shellFiles?: number;
  publicSymbolsExtended?: readonly ExplorerPublicSymbol[];
  entries?: readonly ExplorerEntryPoint[];
}

/** Minimal directed or bidirectional link shape read by {@link computeFilePolarities} and {@link aggregateShellPolarities}. */
export interface PolarityLinkInput {
  source: string | { id: string };
  target: string | { id: string };
  kind?: string;
  /** Reference count when `forward`/`backward` are absent (source uses target). */
  count?: number;
  /** Reference count on raw `ExplorerLinkPayload` edges when `count` is absent. */
  referenceCount?: number;
  /** References where `source` uses `target` (`FileConnection`). */
  forward?: number;
  /** References where `target` uses `source` (`FileConnection`). */
  backward?: number;
}

/** One macro or directory shell aggregating constituent file polarities. */
export interface PolarityShellInput {
  id: string;
  files: readonly string[];
}

const PRIMARY_EXTERIOR_DOOR_KINDS: ReadonlySet<string> = new Set([ROUTE_KIND, SERVICE_CONTRACT_KIND]);
const PRIMARY_ENTRY_REASONS: ReadonlySet<string> = new Set(["command", "program", "declared"]);
const SPRING_RANK_LAMBDA = 0.25;
const SPRING_RANK_ITERATIONS = 40;
const MIN_RMS_SCALE = 0.75;
const MIN_FIELD_RADIUS = 40;

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const endpointId = (end: string | { id: string }): string => (typeof end === "string" ? end : end.id);

const isReferenceEdge = (kind: string | undefined): boolean =>
  kind !== "containment" && kind !== "related-doc" && kind !== "cited-by";

/**
 * Exterior doorway weight for a file's documented symbols and canonical non-tooling entry points (`0`..`1`).
 *
 * - True non-SQL served external openings (`route`, hosted `service-contract`, or other non-SQL `openings`): `1.0`
 * - Canonical non-tooling user/app entry doors (`command`, `program`, `declared`): `0.85`
 * - Hosted `address` endpoint bindings: `0.65`
 * - Canonical package library `module` entry surfaces: `0.55`
 * - Database objects (`SQL_OBJECT_KINDS`: tables, views, procedures, functions, sequences, SQL types) and
 *   unhosted shared-library `contracts`: `0` (basal foundations).
 */
export function exteriorDoorWeight(
  symbols: readonly ExplorerPublicSymbol[] | undefined,
  entries?: readonly ExplorerEntryPoint[]
): number {
  let weight = 0;
  let hasSqlSymbol = false;
  if (symbols?.length) {
    for (const symbol of symbols) {
      for (const opening of symbol.openings ?? []) {
        if (SQL_OBJECT_KINDS.has(opening.kind)) {
          hasSqlSymbol = true;
          continue;
        }
        weight = Math.max(weight, opening.kind === ADDRESS_KIND ? 0.65 : 1);
      }
      if (symbol.kind) {
        if (SQL_OBJECT_KINDS.has(symbol.kind)) hasSqlSymbol = true;
        else if (PRIMARY_EXTERIOR_DOOR_KINDS.has(symbol.kind)) weight = Math.max(weight, 1);
        else if (symbol.kind === ADDRESS_KIND) weight = Math.max(weight, 0.65);
      }
    }
  }
  if (entries?.length && !(weight === 0 && hasSqlSymbol)) {
    for (const entry of entries) {
      if (PRIMARY_ENTRY_REASONS.has(entry.reason)) weight = Math.max(weight, 0.85);
      else if (entry.reason === "module") weight = Math.max(weight, 0.55);
    }
  }
  return weight;
}

/** Deterministic synchronous SpringRank over a directed weighted graph (`u -> v` prefers `h[u] - h[v] = 1`). */
function solveSpringRank(
  count: number,
  outAdj: ReadonlyArray<ReadonlyArray<{ to: number; w: number }>>,
  inAdj: ReadonlyArray<ReadonlyArray<{ from: number; w: number }>>
): Float64Array {
  const height = new Float64Array(count);
  const next = new Float64Array(count);
  for (let iter = 0; iter < SPRING_RANK_ITERATIONS; iter++) {
    for (let u = 0; u < count; u++) {
      let denom = SPRING_RANK_LAMBDA;
      let num = 0;
      for (const { to, w } of outAdj[u]) {
        denom += w;
        num += w * (height[to] + 1);
      }
      for (const { from, w } of inAdj[u]) {
        denom += w;
        num += w * (height[from] - 1);
      }
      next[u] = num / denom;
    }
    height.set(next);
  }
  return height;
}

/** Read directed `(u uses v)` counts from either a `FileConnection` (`forward`/`backward`) or raw link (`count`). */
function directedRefs(link: PolarityLinkInput): { forward: number; backward: number } {
  if (link.forward !== undefined || link.backward !== undefined) {
    return {
      forward: Math.max(0, link.forward ?? 0),
      backward: Math.max(0, link.backward ?? 0)
    };
  }
  return { forward: Math.max(0, link.count ?? link.referenceCount ?? 1), backward: 0 };
}

/**
 * Compute deterministic apical/basal and outward polarity for every code file in a graph.
 *
 * - Directory hubs (`directoryPath !== undefined`), synthetic shells (`shellFiles !== undefined`), tests,
 *   related documents, assets, and unsupported files receive zero polarity (omitted from the map).
 * - Disconnected isolated code files with no exterior doors receive zero polarity.
 * - Result is invariant to node and link input ordering.
 */
export function computeFilePolarities(
  nodes: readonly PolarityNodeInput[],
  links: readonly PolarityLinkInput[]
): Map<string, SpatialNodePolarity> {
  const codeNodes = nodes.filter(
    node => node.directoryPath === undefined && node.shellFiles === undefined && isCodeArchetype(node.archetype)
  );
  const n = codeNodes.length;
  if (n === 0) return new Map();

  const indexOf = new Map<string, number>();
  for (let i = 0; i < n; i++) indexOf.set(codeNodes[i].id, i);

  // Deduplicate/accumulate directed code edges so ordering and duplicate raw links cannot skew weights.
  const directed = new Map<string, { from: number; to: number; refs: number }>();
  const addDirected = (from: number, to: number, refs: number): void => {
    if (from === to || !(refs > 0)) return;
    const key = `${from}\0${to}`;
    const existing = directed.get(key);
    if (existing) existing.refs += refs;
    else directed.set(key, { from, to, refs });
  };
  for (const link of links) {
    if (!isReferenceEdge(link.kind)) continue;
    const s = indexOf.get(endpointId(link.source));
    const t = indexOf.get(endpointId(link.target));
    if (s === undefined || t === undefined || s === t) continue;
    const { forward, backward } = directedRefs(link);
    if (forward > 0) addDirected(s, t, forward);
    if (backward > 0) addDirected(t, s, backward);
  }

  const outAdj: Array<Array<{ to: number; w: number }>> = Array.from({ length: n }, () => []);
  const inAdj: Array<Array<{ from: number; w: number }>> = Array.from({ length: n }, () => []);
  const outDeg = new Int32Array(n);
  const inDeg = new Int32Array(n);
  for (const { from, to, refs } of directed.values()) {
    const w = 1 + 0.5 * Math.log2(Math.max(1, refs));
    outAdj[from].push({ to, w });
    inAdj[to].push({ from, w });
    outDeg[from]++;
    inDeg[to]++;
  }

  const height = solveSpringRank(n, outAdj, inAdj);
  let sumSq = 0;
  let connectedCount = 0;
  for (let u = 0; u < n; u++) {
    if (inDeg[u] + outDeg[u] === 0) continue;
    sumSq += height[u] * height[u];
    connectedCount++;
  }
  const rms = connectedCount > 0 ? Math.max(MIN_RMS_SCALE, Math.sqrt(sumSq / connectedCount)) : 1;

  const result = new Map<string, SpatialNodePolarity>();
  for (let u = 0; u < n; u++) {
    const node = codeNodes[u];
    const door = exteriorDoorWeight(node.publicSymbolsExtended, node.entries);
    const totalDeg = inDeg[u] + outDeg[u];
    if (totalDeg === 0 && door === 0) continue;

    const rankNorm = totalDeg > 0 ? Math.tanh(height[u] / (1.35 * rms)) : 0;
    // Smooth local fan-in/fan-out balance in [-1, +1]: ensures shared foundational sinks (types, configs,
    // DTOs, SQL tables) anchor solidly on the basal floor even when top-level controllers import them directly.
    const localFlow = totalDeg > 0
      ? ((outDeg[u] - inDeg[u]) / totalDeg) * (Math.log1p(totalDeg) / Math.log1p(totalDeg + 2.5))
      : 0;
    const basalAnchor = localFlow < 0 ? localFlow : 0;
    const rawTopo = rankNorm < 0 || localFlow < 0
      ? Math.min(rankNorm, 0.45 * rankNorm + 0.65 * basalAnchor)
      : rankNorm * 0.82;
    const topoVertical = clamp(rawTopo, -1, 1);

    const vertical = door >= 0.65
      ? clamp(Math.max(topoVertical, 0.55 * door + 0.45 * Math.max(0, rankNorm)) + 0.15 * door, -1, 1)
      : door > 0
        ? clamp(topoVertical + 0.55 * door, -1, 1)
        : topoVertical;

    let outward: number;
    if (door > 0) {
      outward = clamp(0.8 * door + 0.2 * Math.max(0, rankNorm), 0, 1);
    } else if (inDeg[u] === 0 && outDeg[u] > 0) {
      outward = 0.48 * Math.min(1, Math.log1p(outDeg[u]) / Math.log1p(5));
    } else if (rankNorm > 0.35 && outDeg[u] > inDeg[u]) {
      outward = Math.min(0.32, (rankNorm - 0.35) * 0.45);
    } else {
      outward = 0;
    }

    if (Math.abs(vertical) > 1e-6 || outward > 1e-6 || door > 0) {
      result.set(node.id, { vertical, outward, door });
    }
  }
  return result;
}

/**
 * Aggregate per-file polarities onto emergent community shells, directory shells, or wrapped islands.
 *
 * When inter-shell bundled `macroLinks` are supplied (as in Scan-root 3D Flow emergent communities),
 * macro-level directed flow between communities is solved by the same SpringRank relaxation and blended
 * with constituent file polarities and doorway presence so entry/controller communities rise apically and
 * outward while shared core/data-model communities anchor basally.
 */
export function aggregateShellPolarities(
  shells: readonly PolarityShellInput[],
  filePolarities: ReadonlyMap<string, SpatialNodePolarity>,
  macroLinks: readonly PolarityLinkInput[] = []
): Map<string, SpatialNodePolarity> {
  const m = shells.length;
  if (m === 0) return new Map();

  const shellIndex = new Map<string, number>();
  for (let i = 0; i < m; i++) shellIndex.set(shells[i].id, i);

  // Solve inter-shell directed SpringRank using net directional flow on bundled pairs so asymmetric
  // subsystem dependencies (e.g. 68 refs forward vs 12 back) preserve their architectural direction.
  const outAdj: Array<Array<{ to: number; w: number }>> = Array.from({ length: m }, () => []);
  const inAdj: Array<Array<{ from: number; w: number }>> = Array.from({ length: m }, () => []);
  const macroDeg = new Int32Array(m);
  if (m >= 2 && macroLinks.length > 0) {
    const pairNet = new Map<string, { low: number; high: number; lowToHigh: number; highToLow: number }>();
    for (const link of macroLinks) {
      if (!isReferenceEdge(link.kind)) continue;
      const s = shellIndex.get(endpointId(link.source));
      const t = shellIndex.get(endpointId(link.target));
      if (s === undefined || t === undefined || s === t) continue;
      const { forward, backward } = directedRefs(link);
      const low = Math.min(s, t), high = Math.max(s, t);
      const l2h = s === low ? forward : backward;
      const h2l = s === low ? backward : forward;
      const key = `${low}\0${high}`;
      const existing = pairNet.get(key);
      if (existing) {
        existing.lowToHigh += l2h;
        existing.highToLow += h2l;
      } else {
        pairNet.set(key, { low, high, lowToHigh: l2h, highToLow: h2l });
      }
    }
    for (const { low, high, lowToHigh, highToLow } of pairNet.values()) {
      const diff = lowToHigh - highToLow;
      if (diff === 0) continue;
      const from = diff > 0 ? low : high;
      const to = diff > 0 ? high : low;
      const net = Math.abs(diff);
      const total = lowToHigh + highToLow;
      // Weight by net asymmetry and log-scaled reference volume so strongly one-way subsystem edges dominate.
      const w = (net / total) * (1 + Math.log2(1 + net));
      outAdj[from].push({ to, w });
      inAdj[to].push({ from, w });
      macroDeg[from]++;
      macroDeg[to]++;
    }
  }
  const hasMacroEdges = macroDeg.some(d => d > 0);
  const macroHeight = hasMacroEdges ? solveSpringRank(m, outAdj, inAdj) : new Float64Array(m);
  let macroSumSq = 0;
  let macroConnected = 0;
  for (let i = 0; i < m; i++) {
    if (macroDeg[i] === 0) continue;
    macroSumSq += macroHeight[i] * macroHeight[i];
    macroConnected++;
  }
  const macroRms = macroConnected > 0 ? Math.max(MIN_RMS_SCALE, Math.sqrt(macroSumSq / macroConnected)) : 1;

  const result = new Map<string, SpatialNodePolarity>();
  for (let i = 0; i < m; i++) {
    const shell = shells[i];
    let sumV = 0;
    let sumOut = 0;
    let maxDoor = 0;
    let doorFiles = 0;
    let polarizedFiles = 0;
    for (const fileId of shell.files) {
      const p = filePolarities.get(fileId);
      if (!p) continue;
      sumV += p.vertical;
      sumOut += p.outward;
      if (p.door > 0) {
        maxDoor = Math.max(maxDoor, p.door);
        doorFiles++;
      }
      polarizedFiles++;
    }
    if (polarizedFiles === 0 && macroDeg[i] === 0) continue;

    const meanV = polarizedFiles > 0 ? sumV / polarizedFiles : 0;
    const meanOut = polarizedFiles > 0 ? sumOut / polarizedFiles : 0;
    const doorShare = polarizedFiles > 0 ? doorFiles / polarizedFiles : 0;
    const macroRank = macroDeg[i] > 0 ? Math.tanh(macroHeight[i] / (1.35 * macroRms)) : 0;
    // Gate shell doorway lift/outwardness by doorway concentration: a single stray entry inside a large
    // foundation community stays tightly gated (`doorShare * 8`), while a community hosting multiple real
    // doors (`doorFiles >= 2`, e.g. 10 CLI commands in a 150-file subsystem) scales by `sqrt(doorShare) * 1.45`
    // so multi-door entry communities retain meaningful outward pull instead of being crushed linearly.
    const concentration = doorFiles >= 2
      ? Math.min(1, Math.sqrt(doorShare) * 1.45)
      : Math.min(1, doorShare * 8);
    const effectiveDoor = maxDoor * concentration;
    const doorBoost = effectiveDoor > 0 ? 0.3 * effectiveDoor : 0;

    const vertical = hasMacroEdges && macroDeg[i] > 0
      ? clamp(0.55 * macroRank + 0.45 * meanV + doorBoost, -1, 1)
      : clamp(meanV + doorBoost, -1, 1);

    const outward = clamp(
      Math.max(
        0.85 * effectiveDoor,
        meanOut,
        hasMacroEdges && macroRank > 0.25 ? (macroRank - 0.25) * 0.65 : 0
      ),
      0,
      1
    );

    if (Math.abs(vertical) > 1e-6 || outward > 1e-6 || effectiveDoor > 0) {
      result.set(shell.id, { vertical, outward, door: effectiveDoor });
    }
  }
  return result;
}

/**
 * Characteristic natural radius of a spatial field, derived solely from fixed sphere radii, link gap,
 * charge, and gravity (never live positions, preserving exact energy conservation).
 *
 * Combines sphere packing volume with the 3D electrostatic charge-gravity equilibrium radius
 * `sqrt(sumCharge / (3 * meanGravity))` over connected nodes (excluding isolated Kuiper-belt specks so
 * outer isolates never distort the main component's vertical span or doorway shell radius).
 */
export function characteristicFieldRadius(
  radii: ArrayLike<number>,
  linkGap: number,
  options?: {
    charge?: number;
    chargeRange?: number;
    gravity?: number;
    chargeWeight?: ArrayLike<number>;
    gravityWeight?: ArrayLike<number>;
    connectedIndices?: readonly number[];
  }
): number {
  const indices = options?.connectedIndices && options.connectedIndices.length > 0
    ? options.connectedIndices
    : Array.from({ length: radii.length }, (_, i) => i);
  const pad = 0.45 * Math.max(0, linkGap);
  let volume = 0;
  let chargeSum = 0;
  let gravityWeightSum = 0;
  for (const i of indices) {
    const e = Math.max(1, radii[i]) + pad;
    volume += e * e * e;
    chargeSum += options?.chargeWeight ? options.chargeWeight[i] : 1;
    gravityWeightSum += options?.gravityWeight ? options.gravityWeight[i] : 1;
  }
  const rPack = Math.cbrt(volume);
  const charge = options?.charge ?? 0;
  const gravity = options?.gravity ?? 0;
  let rCharge = 0;
  if (charge > 0 && gravity > 0 && indices.length > 0 && gravityWeightSum > 0) {
    const meanGWeight = gravityWeightSum / indices.length;
    rCharge = Math.sqrt((chargeSum * charge) / (3 * gravity * meanGWeight));
    const range = options?.chargeRange ?? 0;
    if (range > 0) rCharge = Math.min(rCharge, Math.max(rPack, range * 1.5));
  }
  return Math.max(MIN_FIELD_RADIUS, rPack, rCharge);
}

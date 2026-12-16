/**
 * Pure one-hop comparison model for comparing two distinct held rows on one file against a target file
 * or target symbol (`ask.compare`), without fabricating multi-hop shortcuts or conflating sibling exports.
 *
 * Bridges the engine's canonical address grammar and `routeBetween(..., "outbound", 1)` into Astra's
 * stationary 2D `RowAnswer` / `RowComparison` contract (`row-comparison.ts`).
 *
 * @module row-comparison-model
 */

import {
  addressOfRow,
  formatAddress,
  parseAddress,
  resolveAddress,
  type AddressGround
} from "@live-documentation/engine/live-docs/address";
import { fileAt, type GraphFile, type GraphSymbol, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { routeBetween, type WalkEnd } from "@live-documentation/engine/live-docs/pathfind";

import type { RowAnswer } from "./row-comparison";

/** Canonical Link Format 4 `ask.compare` shape shared across links, history, and `inspect --view`. */
export interface AskCompare {
  /** Exactly two distinct row addresses belonging to the same source file. */
  rows: readonly [string, string];
  /** Target file or target row address (for example `Portal/App_Code/Globals.cs#PaymentsEnabled`). */
  with: string;
  /** Index of the currently active FROM row (`0` or `1`). */
  front: 0 | 1;
}

/** One eligible pair of rows and target that can enter stationary 2D comparison. */
export interface ComparablePairCandidate {
  sourceId: string;
  targetId: string;
  /** Canonical address of the target (preserves row precision such as `#PaymentsEnabled`). */
  targetAddress: string;
  /** Display symbol names rendered on the 2D card (`data-symbol`). */
  symbols: readonly [string, string];
  /** Canonical row addresses corresponding to `symbols`. */
  rowAddresses: readonly [string, string];
  /** Short human label for choice menus when multiple pairs or targets are eligible. */
  label: string;
  /** Plain target display label for tooltips and `aria-describedby`. */
  targetLabel: string;
}

/** Fully resolved stationary comparison ready to pass to `showRowComparison` (with shell callbacks added). */
export interface ResolvedRowComparison {
  sourceId: string;
  targetId: string;
  targetAddress: string;
  rowAddresses: readonly [string, string];
  answers: readonly [RowAnswer, RowAnswer];
  active: 0 | 1;
}

/** Plain-English wording for a one-hop miss when no direct reference joins the pair. */
export const NO_DIRECT_PATH_FOUND = "No direct path found";

/** Builds the canonical {@link AddressGround} over a {@link LiveDocGraph} for address resolution. */
function groundOf(graph: LiveDocGraph): AddressGround<GraphSymbol> {
  return { files: graph.files };
}

/** Returns true when `row.name` is uniquely rendered on `file` so `.symbol-row[data-symbol]` is unambiguous. */
function hasUniqueRenderedName(file: GraphFile, row: GraphSymbol): boolean {
  let count = 0;
  for (const candidate of file.symbols) {
    if (candidate.name === row.name) count += 1;
  }
  return count === 1;
}

/** Matches a stored edge anchor (`edge.from` / `edge.toSymbol`) to a symbol row of `file`. */
function matchEdgeRow(file: GraphFile, anchor: string | undefined): GraphSymbol | undefined {
  if (!anchor) return undefined;
  return file.symbols.find(sym => sym.slug === anchor) ?? file.symbols.find(sym => sym.name === anchor);
}

/**
 * When a one-hop query between `sourceRow` and `targetEnd` resolves only at file level (`found-files`),
 * checks whether every scanned edge from `sourceFile` to `targetEnd` is recorded on one unambiguous
 * sibling row (for example `"Recorded on Post"` when comparing `Get` against `PaymentsEnabled`).
 */
function findRecordedOnRow(
  sourceFile: GraphFile,
  targetEnd: Extract<WalkEnd, { kind: "file" | "row" }>,
  excludeRow: GraphSymbol
): string | undefined {
  const matchingEdges = sourceFile.edges.filter(edge => {
    if (edge.to !== targetEnd.path) return false;
    if (targetEnd.kind === "row" && targetEnd.row) {
      if (!edge.toSymbol) return false;
      return edge.toSymbol === targetEnd.row.slug || edge.toSymbol === targetEnd.row.name;
    }
    return true;
  });
  if (matchingEdges.length === 0) return undefined;

  const recorders = new Set<string>();
  for (const edge of matchingEdges) {
    const owner = matchEdgeRow(sourceFile, edge.from);
    if (!owner || owner === excludeRow) return undefined;
    recorders.add(owner.name);
  }
  return recorders.size === 1 ? [...recorders][0] : undefined;
}

/**
 * Resolves one row's strictly one-hop outbound question against `targetEnd` (a file or specific row)
 * into Astra's {@link RowAnswer}. Multi-hop paths (> 1 hop) are never collapsed into a fake direct wire.
 */
export function resolveOneHopRowAnswer(
  graph: LiveDocGraph,
  sourcePath: string,
  sourceRow: GraphSymbol,
  targetEnd: Extract<WalkEnd, { kind: "file" | "row" }>
): RowAnswer {
  const sourceFile = fileAt(graph.files, sourcePath);
  if (!sourceFile || sourcePath === targetEnd.path) {
    return { symbol: sourceRow.name, verdict: "no-path" };
  }

  const route = routeBetween(
    graph,
    { kind: "row", path: sourcePath, row: sourceRow },
    targetEnd,
    "outbound",
    1
  );

  if (route.verdict === "found-rows" && route.steps.length === 2 && route.steps[1].row) {
    return {
      symbol: sourceRow.name,
      verdict: "found-rows",
      offered: route.steps[1].row.name
    };
  }

  if (route.verdict === "found-files" && route.steps.length === 2) {
    const offered = targetEnd.kind === "row" && targetEnd.row ? targetEnd.row.name : undefined;
    const recordedOn = findRecordedOnRow(sourceFile, targetEnd, sourceRow);
    return {
      symbol: sourceRow.name,
      verdict: "found-files",
      ...(offered ? { offered } : {}),
      ...(recordedOn ? { recordedOn } : {})
    };
  }

  return { symbol: sourceRow.name, verdict: "no-path" };
}

/** Resolves a target address string into a file or row {@link WalkEnd} and plain display label. */
function resolveTargetEnd(
  graph: LiveDocGraph,
  ground: AddressGround<GraphSymbol>,
  rawAddress: string,
  mode: "typed" | "link"
): { end: Extract<WalkEnd, { kind: "file" | "row" }>; canonical: string; label: string } | null {
  const parsed = parseAddress(rawAddress);
  if (!parsed.ok) return null;
  if (parsed.value.kind !== "file" && parsed.value.kind !== "row") return null;
  const resolved = resolveAddress(ground, parsed.value, mode);
  if (resolved.outcome !== "one") return null;
  const { thing } = resolved;
  if (thing.kind === "file") {
    const basename = thing.path.split("/").pop() ?? thing.path;
    return {
      end: { kind: "file", path: thing.path },
      canonical: formatAddress({ kind: "file", path: thing.path }),
      label: basename
    };
  }
  if (thing.kind === "row") {
    const targetFile = fileAt(graph.files, thing.path);
    const rowAddr = thing.address ?? (targetFile ? addressOfRow(targetFile, thing.row) : undefined);
    const basename = thing.path.split("/").pop() ?? thing.path;
    return {
      end: { kind: "row", path: thing.path, row: thing.row },
      canonical: rowAddr ? formatAddress(rowAddr) : rawAddress,
      label: `${basename} \u00b7 ${thing.row.name}`
    };
  }
  return null;
}

/**
 * Finds every eligible stationary 2D comparison candidate from the ordered held list and optional
 * explicit destination address.
 *
 * Eligibility rules:
 * - Source file holds at least two distinct unambiguously rendered named rows (ignoring whole-file & `internals:`).
 * - Target prefers `explicitDestination` (if it resolves to a file or row on a different file),
 *   else distinct held file/row targets on other files in held order.
 */
export function findComparablePairs(
  graph: LiveDocGraph,
  heldAddresses: readonly string[],
  explicitDestination?: string | null
): ComparablePairCandidate[] {
  const ground = groundOf(graph);
  const rowsByFile = new Map<string, Array<{ row: GraphSymbol; address: string }>>();
  const heldTargets: Array<{ end: Extract<WalkEnd, { kind: "file" | "row" }>; canonical: string; label: string }> = [];
  const seenTargets = new Set<string>();

  for (const raw of heldAddresses) {
    const parsed = parseAddress(raw);
    if (!parsed.ok) continue;
    if (parsed.value.kind === "row") {
      const resolved = resolveAddress(ground, parsed.value, "typed");
      if (resolved.outcome !== "one" || resolved.thing.kind !== "row") continue;
      const { path: filePath, row, address: resolvedAddr } = resolved.thing;
      const file = fileAt(graph.files, filePath);
      if (!file || !hasUniqueRenderedName(file, row)) continue;
      const rowAddr = resolvedAddr ?? addressOfRow(file, row);
      const canonical = rowAddr ? formatAddress(rowAddr) : raw;
      const list = rowsByFile.get(filePath) ?? [];
      if (!list.some(entry => entry.row === row)) {
        list.push({ row, address: canonical });
        rowsByFile.set(filePath, list);
      }
      if (!seenTargets.has(canonical)) {
        seenTargets.add(canonical);
        const basename = filePath.split("/").pop() ?? filePath;
        heldTargets.push({
          end: { kind: "row", path: filePath, row },
          canonical,
          label: `${basename} \u00b7 ${row.name}`
        });
      }
    } else if (parsed.value.kind === "file") {
      const target = resolveTargetEnd(graph, ground, raw, "typed");
      if (target && !seenTargets.has(target.canonical)) {
        seenTargets.add(target.canonical);
        heldTargets.push(target);
      }
    }
  }

  const explicitTarget = explicitDestination
    ? resolveTargetEnd(graph, ground, explicitDestination, "typed")
    : null;

  const candidates: ComparablePairCandidate[] = [];
  for (const [sourceId, rows] of rowsByFile.entries()) {
    if (rows.length < 2) continue;
    // Choose the two newest held rows on this file, preserving their held order [older, newer].
    const pair = rows.slice(-2) as [{ row: GraphSymbol; address: string }, { row: GraphSymbol; address: string }];
    const targets = explicitTarget && explicitTarget.end.path !== sourceId
      ? [explicitTarget]
      : heldTargets.filter(t => t.end.path !== sourceId);
    for (const target of targets) {
      candidates.push({
        sourceId,
        targetId: target.end.path,
        targetAddress: target.canonical,
        symbols: [pair[0].row.name, pair[1].row.name],
        rowAddresses: [pair[0].address, pair[1].address],
        label: `Compare ${pair[0].row.name} and ${pair[1].row.name} with ${target.label}`,
        targetLabel: target.label
      });
    }
  }
  return candidates;
}

/**
 * Resolves a canonical {@link AskCompare} question (from a Link Format 4 payload, history entry, or tray press)
 * into a {@link ResolvedRowComparison} using strict one-hop outbound evidence. Returns `null` when either row
 * or the target cannot be resolved cleanly on this scan.
 */
export function resolveComparisonFromAsk(
  graph: LiveDocGraph,
  ask: AskCompare,
  mode: "typed" | "link" = "link"
): ResolvedRowComparison | null {
  const ground = groundOf(graph);
  const parsed0 = parseAddress(ask.rows[0]);
  const parsed1 = parseAddress(ask.rows[1]);
  if (!parsed0.ok || !parsed1.ok || parsed0.value.kind !== "row" || parsed1.value.kind !== "row") return null;

  const res0 = resolveAddress(ground, parsed0.value, mode);
  const res1 = resolveAddress(ground, parsed1.value, mode);
  if (res0.outcome !== "one" || res0.thing.kind !== "row" || res1.outcome !== "one" || res1.thing.kind !== "row") {
    return null;
  }
  const thing0 = res0.thing;
  const thing1 = res1.thing;
  if (thing0.path !== thing1.path || thing0.row === thing1.row) return null;

  const sourceFile = fileAt(graph.files, thing0.path);
  if (!sourceFile || !hasUniqueRenderedName(sourceFile, thing0.row) || !hasUniqueRenderedName(sourceFile, thing1.row)) {
    return null;
  }

  const target = resolveTargetEnd(graph, ground, ask.with, mode);
  if (!target || target.end.path === thing0.path) return null;

  const addr0 = thing0.address ?? addressOfRow(sourceFile, thing0.row);
  const addr1 = thing1.address ?? addressOfRow(sourceFile, thing1.row);
  const answer0 = resolveOneHopRowAnswer(graph, thing0.path, thing0.row, target.end);
  const answer1 = resolveOneHopRowAnswer(graph, thing1.path, thing1.row, target.end);

  return {
    sourceId: thing0.path,
    targetId: target.end.path,
    targetAddress: target.canonical,
    rowAddresses: [addr0 ? formatAddress(addr0) : ask.rows[0], addr1 ? formatAddress(addr1) : ask.rows[1]],
    answers: [answer0, answer1],
    active: ask.front
  };
}

/**
 * Returns the truthful verdict text for a one-hop comparison answer: uses `"No direct path found"` on a
 * one-hop miss so multi-hop reachability is never falsely denied.
 */
export function directComparisonVerdict(answer: RowAnswer): string {
  if (answer.verdict === "no-path") return NO_DIRECT_PATH_FOUND;
  if (answer.verdict === "found-rows") return `${answer.symbol} uses ${answer.offered}`;
  return answer.recordedOn ? `File path only \u00b7 Recorded on ${answer.recordedOn}` : "File path only";
}

/**
 * The symbols of a file that connect to nothing, and what a card pinned whole does with their rows (Tuning → 2D Layout →
 * Unconnected, a trial of 2026-11-23 on the owner's word: "can we make it so that, by default, the symbols which have no
 * reference to anything else are not shown or dimmed or something? I'm looking at this powershell module here going
 * 'holy moly'", before a JSON file of the PowerShell sample whose card was a column of dozens of rows, none wired).
 *
 * A symbol is unconnected when no reference of the whole graph touches it: nothing in another file uses it, it uses
 * nothing in another file, and no reference ties it to another symbol of its own file. It is decided from the graph the
 * page holds, not from what the picture happens to show, so a row does not change kind with the pins or the filters.
 *
 * Pure-function module: no DOM.
 *
 * @module unconnected-symbols
 */

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../shared/types";
import type { UnconnectedRows } from "../../types";
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import { buildSelfLoopEdges } from "./subgraph-builder";
import { countOf } from "./word-seams";

const endpointId = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;

/** Each file's unconnected symbols, asked a file at a time: its symbols' normalized names, or nothing when it has none. */
export interface UnconnectedSymbols {
  get(file: string): ReadonlySet<string> | undefined;
  has(file: string): boolean;
}

/**
 * Each file's unconnected symbols, by the file's id, as their normalized names. A file whose every symbol is touched,
 * or that has none, is absent.
 *
 * Worked out for a file when it is first asked for, from the links that touch it and its own laces, and kept: a map
 * draws a few cards, and until 2026-12-04 every symbol of every file of the graph was worked out before the first of
 * them, 2.0 s of the first picture's 2.8 s on WebsitePanel's whole export (45,247 files, 598,906 symbols) unslowed on
 * two cores (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`). What a link
 * touches is still read from every link of the graph, once, into each file's own list, so that a row's kind is the
 * graph's and never the picture's, as before.
 */
export function unconnectedSymbols(graph: Pick<ExplorerGraphPayload, "nodes" | "links">): UnconnectedSymbols {
  // Across files: a link names the symbol that uses at its source and the symbol used at its target, when it names
  // either. Gathered by file, as written, each name normalized only when its file is asked for.
  const linked = new Map<string, string[]>();
  const note = (file: string, symbol: string | undefined): void => {
    if (symbol === undefined) return;
    const names = linked.get(file);
    if (names) names.push(symbol);
    else linked.set(file, [symbol]);
  };
  for (const link of graph.links) {
    note(endpointId(link.source), link.sourceSymbol);
    note(endpointId(link.target), link.targetSymbol);
  }
  const nodes = new Map<string, ExplorerNodePayload | ExplorerNodePayload[]>();
  for (const node of graph.nodes) {
    const existing = nodes.get(node.id);
    if (existing === undefined) nodes.set(node.id, node);
    else if (Array.isArray(existing)) existing.push(node);
    else nodes.set(node.id, [existing, node]);
  }
  const worked = new Map<string, ReadonlySet<string> | undefined>();
  const of = (file: string): ReadonlySet<string> | undefined => {
    if (worked.has(file)) return worked.get(file);
    const entry = nodes.get(file);
    if (!entry) return undefined;
    const touched = new Set<string>();
    const touch = (symbol: string | undefined): void => {
      const name = normalizeSymbolIdentifier(symbol);
      if (name) touched.add(name);
    };
    const fileLinks = linked.get(file);
    if (fileLinks) {
      for (const symbol of fileLinks) touch(symbol);
      linked.delete(file);
    }
    const candidates = Array.isArray(entry) ? entry : [entry];
    // Within the file: the references the card draws as its laces (across every node with this id, matching the eager pass).
    for (const node of candidates) {
      for (const edge of buildSelfLoopEdges(node)) {
        touch(edge.sourceSymbol);
        touch(edge.targetSymbol);
      }
    }
    let alone: Set<string> | undefined;
    for (const node of candidates) {
      let current: Set<string> | undefined;
      for (const symbol of node.publicSymbols ?? []) {
        const name = normalizeSymbolIdentifier(symbol);
        if (name && !touched.has(name)) (current ??= new Set()).add(name);
      }
      if (current) alone = current;
    }
    worked.set(file, alone);
    return alone;
  };
  return { get: of, has: (file) => of(file) !== undefined };
}

/** What one row of a card pinned whole is under the lever: drawn as today, drawn faded, or not drawn. */
export type UnconnectedRow = "shown" | "dimmed" | "folded";

/**
 * One row's treatment. Only an unconnected row of a card that draws every row is touched, and never one the person
 * asked for: a symbol pinned by name, the symbol the address or a search names, or a row whose evidence is open; nor
 * any row of a card whose folded rows the person has asked to see.
 */
export function unconnectedRow(choice: UnconnectedRows, row: { unconnected: boolean; wholeCard: boolean; asked: boolean; revealed: boolean }): UnconnectedRow {
  if (choice === "shown" || !row.unconnected || !row.wholeCard || row.asked) return "shown";
  if (choice === "dimmed") return "dimmed";
  return row.revealed ? "shown" : "folded";
}

/**
 * Progressive symbol disclosure level on a 2D card:
 * - `"collapsed"` (L0): default-visible rows only.
 * - `"connected"` (L1): hidden connected-elsewhere symbols also revealed inside primary `.node-symbols`.
 * - `"all"` (L2): globally unconnected symbols also revealed inside `.node-symbols-unconnected`.
 */
export type CardExpansionLevel = "collapsed" | "connected" | "all";

/** Non-default expansion level persisted in `controller.expandedCards`. */
export type StoredExpansionLevel = Exclude<CardExpansionLevel, "collapsed">;

/** Partition of a card's collapsible public symbols (excluding `Internals`). */
export interface SymbolDisclosureCounts {
  hiddenConnected: number;
  hiddenUnconnected: number;
  expandedConnected: number;
  expandedUnconnected: number;
  level: CardExpansionLevel;
}

/** One interactive pill in a card's symbol disclosure bar. */
export interface SymbolDisclosurePill {
  /** Compact drawn pill text (≤ 16 characters for typical counts), using no-break space to keep count and noun together. */
  label: string;
  /** Accessible name describing the exact action and row count. */
  ariaLabel: string;
  /** Tooltip explaining the scope revealed or folded on click. */
  title: string;
  /** Expansion level entered when pressed. */
  target: CardExpansionLevel;
  /** Whether pressing expands or folds rows. */
  kind: "expand" | "fold";
  /** Signed row count delta applied on click (+N rows shown, −N rows folded). */
  delta: number;
}

/** Complete pill plan and placement for a card's symbol disclosure controls. */
export interface SymbolDisclosurePlan {
  pills: SymbolDisclosurePill[];
  /** `"seam"` places the refold bar between `.node-symbols` and `.node-symbols-unconnected`; `"footer"` places pills at the card foot. */
  placement: "none" | "footer" | "seam";
}

/**
 * Computes the exact 4-case symbol disclosure pills for a 2D card (2026-11-25):
 * 1. `C = 0, U = 0`: no pills.
 * 2. `C > 0, U = 0`: `+C connected` (L0) / `−C connected` (L1).
 * 3. `C = 0, U > 0`: `+U unconnected` (L0) / `−U unconnected` (L2, at `.node-symbols-unconnected` seam).
 * 4. `C > 0, U > 0`:
 *    - L0: `Connected +C` · `All +T`
 *    - L1: `+U unconnected` · `−C connected`
 *    - L2: `−U unconnected` · `−T all` (at `.node-symbols-unconnected` seam).
 *
 * Every pill carries the exact row delta on click, zero inert pills are emitted, and stale expansion levels
 * (e.g. `level: "all"` after `U` drops to 0, or `level: "connected"` after `C` drops to 0) normalize cleanly.
 */
export function symbolDisclosurePlan(counts: SymbolDisclosureCounts): SymbolDisclosurePlan {
  const c = Math.max(0, counts.hiddenConnected) + Math.max(0, counts.expandedConnected);
  const u = Math.max(0, counts.hiddenUnconnected) + Math.max(0, counts.expandedUnconnected);
  const t = c + u;
  if (t === 0) return { pills: [], placement: "none" };

  // Case 2: hidden connected symbols only (C > 0, U = 0).
  if (u === 0) {
    if (counts.level === "collapsed") {
      const label = `+${c}\u00a0connected`;
      return {
        placement: "footer",
        pills: [{
          label,
          ariaLabel: `Show ${label} ${c === 1 ? "symbol" : "symbols"}`,
          title: `Show ${countOf(c, "connected symbol")} hidden on this card`,
          target: "connected",
          kind: "expand",
          delta: c
        }]
      };
    }
    const label = `\u2212${c}\u00a0connected`;
    return {
      placement: "footer",
      pills: [{
        label,
        ariaLabel: `Fold ${label} ${c === 1 ? "symbol" : "symbols"}`,
        title: `Fold ${countOf(c, "connected symbol")}`,
        target: "collapsed",
        kind: "fold",
        delta: -c
      }]
    };
  }

  // Case 3: globally unconnected symbols only (C = 0, U > 0), e.g. pinned-whole cards.
  if (c === 0) {
    if (counts.level === "all") {
      const label = `\u2212${u}\u00a0unconnected`;
      return {
        placement: "seam",
        pills: [{
          label,
          ariaLabel: `Fold ${label} ${u === 1 ? "symbol" : "symbols"}`,
          title: `Fold ${countOf(u, "unconnected symbol")}`,
          target: "collapsed",
          kind: "fold",
          delta: -u
        }]
      };
    }
    const label = `+${u}\u00a0unconnected`;
    return {
      placement: "footer",
      pills: [{
        label,
        ariaLabel: `Show ${label} ${u === 1 ? "symbol" : "symbols"}`,
        title: `Show ${countOf(u, "symbol")} with no connections in this graph`,
        target: "all",
        kind: "expand",
        delta: u
      }]
    };
  }

  // Case 4: both connected-elsewhere and globally unconnected symbols exist (C > 0, U > 0).
  if (counts.level === "collapsed") {
    const connLabel = `Connected\u00a0+${c}`;
    const allLabel = `All\u00a0+${t}`;
    return {
      placement: "footer",
      pills: [
        {
          label: connLabel,
          ariaLabel: `Show ${connLabel} ${c === 1 ? "symbol" : "symbols"}`,
          title: `Show ${countOf(c, "connected symbol")} hidden on this card`,
          target: "connected",
          kind: "expand",
          delta: c
        },
        {
          label: allLabel,
          ariaLabel: `Show ${allLabel} ${t === 1 ? "symbol" : "symbols"}`,
          title: `Show all ${countOf(t, "hidden symbol")} (${c} connected, ${u} unconnected)`,
          target: "all",
          kind: "expand",
          delta: t
        }
      ]
    };
  }
  if (counts.level === "connected") {
    const unconnLabel = `+${u}\u00a0unconnected`;
    const foldConnLabel = `\u2212${c}\u00a0connected`;
    return {
      placement: "footer",
      pills: [
        {
          label: unconnLabel,
          ariaLabel: `Show ${unconnLabel} ${u === 1 ? "symbol" : "symbols"}`,
          title: `Show ${countOf(u, "symbol")} with no connections in this graph`,
          target: "all",
          kind: "expand",
          delta: u
        },
        {
          label: foldConnLabel,
          ariaLabel: `Fold ${foldConnLabel} ${c === 1 ? "symbol" : "symbols"}`,
          title: `Fold ${countOf(c, "connected symbol")}`,
          target: "collapsed",
          kind: "fold",
          delta: -c
        }
      ]
    };
  }
  const foldUnconnLabel = `\u2212${u}\u00a0unconnected`;
  const foldAllLabel = `\u2212${t}\u00a0all`;
  return {
    placement: "seam",
    pills: [
      {
        label: foldUnconnLabel,
        ariaLabel: `Fold ${foldUnconnLabel} ${u === 1 ? "symbol" : "symbols"}`,
        title: `Fold ${countOf(u, "unconnected symbol")}`,
        target: "connected",
        kind: "fold",
        delta: -u
      },
      {
        label: foldAllLabel,
        ariaLabel: `Fold ${foldAllLabel} ${t === 1 ? "symbol" : "symbols"}`,
        title: `Fold all ${countOf(t, "expanded symbol")} (${c} connected, ${u} unconnected)`,
        target: "collapsed",
        kind: "fold",
        delta: -t
      }
    ]
  };
}

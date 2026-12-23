/**
 * Independent symbol pins shared by the Explorer views.
 *
 * Pure-function module: no DOM, no side effects.
 *
 * Pins retain independent file and symbol neighborhoods in both Local Map
 * representations. A followed path is not a set of pins: it has its own scope.
 *
 * @module pin-state
 */

import type { ExplorerLinkPayload } from "../../shared/types";
import { normalizeSymbolIdentifier } from "./symbolAnchors";

// ─── Types ─────────────────────────────────────────────────────────

/**
 * A single pinned symbol on a node.
 */
export interface PinEntry {
  readonly nodeId: string;
  readonly symbol: string;
}

/**
 * Immutable pin set. All mutations return a new PinSet.
 */
export interface PinSet {
  readonly entries: readonly PinEntry[];
}

// ─── Constants ─────────────────────────────────────────────────────

/** The empty pin set. */
export const EMPTY_PIN_SET: PinSet = { entries: [] };

/** The file-level endpoint for connections not attributed to a public symbol. */
export const INTERNAL_SYMBOL = "__internals__";

// ─── Pin Manipulation ──────────────────────────────────────────────

/** Build a stable key for de-duplication. */
function pinKey(nodeId: string, symbol: string): string {
  return `${nodeId}\0${symbol}`;
}

/**
 * Add a pin. If the exact (nodeId, symbol) already exists, returns
 * the same PinSet unchanged.
 */
export function addPin(set: PinSet, nodeId: string, symbol: string): PinSet {
  const key = pinKey(nodeId, symbol);
  if (set.entries.some(e => pinKey(e.nodeId, e.symbol) === key)) {
    return set;
  }
  return { entries: [...set.entries, { nodeId, symbol }] };
}

/**
 * Remove a pin by (nodeId, symbol). Returns unchanged PinSet if not found.
 */
export function removePin(set: PinSet, nodeId: string, symbol: string): PinSet {
  const key = pinKey(nodeId, symbol);
  const filtered = set.entries.filter(e => pinKey(e.nodeId, e.symbol) !== key);
  if (filtered.length === set.entries.length) return set;
  return { entries: filtered };
}

/**
 * Remove all pins for a specific node.
 */
function removePinsForNode(set: PinSet, nodeId: string): PinSet {
  const filtered = set.entries.filter(e => e.nodeId !== nodeId);
  if (filtered.length === set.entries.length) return set;
  return { entries: filtered };
}

/** Retain every interface of a file; repeating the action never releases it. */
export function retainFile(set: PinSet, nodeId: string): PinSet {
  if (isSymbolPinned(set, nodeId, "*")) return set;
  return addPin(removePinsForNode(set, nodeId), nodeId, "*");
}

// ─── Queries ───────────────────────────────────────────────────────

/**
 * Check whether a specific (nodeId, symbol) is pinned.
 */
export function isSymbolPinned(set: PinSet, nodeId: string, symbol: string): boolean {
  const key = pinKey(nodeId, symbol);
  return set.entries.some(e => pinKey(e.nodeId, e.symbol) === key);
}

// ─── Connection Visibility ─────────────────────────────────────────

// A pin set never changes in place, so its rule is made once.
const rules = new WeakMap<PinSet, (link: ExplorerLinkPayload) => Asked>();

/** Whether the pins ask about a reference: surely, or only maybe, or not at all. */
export type Asked = "surely" | "maybe" | null;

/**
 * Whether a reference is one the pins ask about: every reference of a file pinned whole, and those of a pinned row. A
 * reference its file cannot give to a named row may be any row's, so each pin of the file asks about it, but only maybe:
 * the map draws it to Internals, and fainter. The command line answers by the same rule (`held-parity.test.ts`).
 */
export function askedByPins(set: PinSet): (link: ExplorerLinkPayload) => Asked {
  const known = rules.get(set);
  if (known) return known;
  const rowsOf = new Map<string, Set<string>>();
  for (const { nodeId, symbol } of set.entries) {
    (rowsOf.get(nodeId) ?? rowsOf.set(nodeId, new Set()).get(nodeId)!).add(symbol === "*" ? "*" : normalizeSymbolIdentifier(symbol) ?? symbol);
  }
  const asks = (endpoint: string | { id: string }, symbol: string | undefined): Asked => {
    const rows = rowsOf.get(typeof endpoint === "string" ? endpoint : endpoint.id);
    if (!rows) return null;
    if (rows.has("*") || rows.has(symbol ? normalizeSymbolIdentifier(symbol) ?? "" : INTERNAL_SYMBOL)) return "surely";
    return symbol ? null : "maybe";
  };
  const rule = (link: ExplorerLinkPayload): Asked => {
    const ends = [asks(link.source, link.sourceSymbol), asks(link.target, link.targetSymbol)];
    return ends.includes("surely") ? "surely" : ends[0] ?? ends[1];
  };
  rules.set(set, rule);
  return rule;
}

/** The references of `links` that the pins ask about, each once. */
export function getVisibleConnections(set: PinSet, links: readonly ExplorerLinkPayload[]): readonly ExplorerLinkPayload[] {
  return set.entries.length ? links.filter(askedByPins(set)) : [];
}

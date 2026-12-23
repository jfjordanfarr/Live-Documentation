/**
 * What one drawn line stands for: how many references it carries, how wide that makes it, and how it is said to a reader
 * who does not see it; and where a card's node-level hubs stand, which a line that names no symbol ends at. Pure.
 *
 * @module wire-gathering
 */

import type { LocalEdge } from "./types";

/**
 * The registry's name for a card's node-level hubs, `inbound:#hub` and `outbound:#hub`, which a pair line of an opened
 * directory carries for its symbols at both ends (2026-11-12); no symbol is named so.
 */
export const NODE_HUB = "#hub";

/**
 * Where a card's node-level hubs stand, below the top of its header (the file's name and the room its controls keep), in
 * the map's own units (2026-11-19): at the middle of the header's first line, where no symbol row can be mistaken for a
 * hub's end. A name of one line beside the controls' room makes one line as tall as the taller of the two, and the hubs
 * stand at its middle; every other first line is a line of the name. The page reads the header from itself (the branch
 * renderer's `standHubs`), and the layout lab's card model computes it from the name's lines, so that both stand a hub
 * alike. Until then a hub stood half way down its card, level with whichever row stood there, and the owner read a
 * line's end as that row's.
 */
export function hubLine(headerHeight: number, lineHeight: number, roomHeight: number): number {
  return (headerHeight <= Math.max(lineHeight, roomHeight) + 0.5 ? headerHeight : lineHeight) / 2;
}

/** The least and greatest width of a gathered wire, in the map's own pixels: one wire's own width, and four times it. */
export const GATHERED_WIDTH = { least: 2, greatest: 8 } as const;

/** A gathered wire's width in the map's own pixels: one wire's for one, growing with the logarithm of its count to a ceiling. */
export function gatheredWidth(count: number): number {
  if (!(count > 1)) return GATHERED_WIDTH.least;
  return Math.min(GATHERED_WIDTH.greatest, GATHERED_WIDTH.least + 1.6 * Math.log(count));
}

/** Layout counts links. A link can carry several references, even inside a folded directory. */
export function referencesOf(edge: Pick<LocalEdge, "referenceCount" | "gathered" | "standsFor">): number {
  if (edge.gathered === undefined) return edge.referenceCount ?? 1;
  return edge.gathered + (edge.standsFor?.reduce((extra, link) => extra + (link.referenceCount ?? 1) - 1, 0) ?? 0);
}

/**
 * The accessible description of one drawn connection, in the scan's own names (2026-11-19, first for a returning
 * connection's laces): a pair line of an opened directory by its two files and its count; a reference by its two ends,
 * a row's symbol named in its file as the row's own name says it ("Post in PaymentService.cs"), an end at a file's
 * Internals or hub by the file alone.
 */
export function wireDescription(edge: LocalEdge, nameOf: (nodeId: string) => string): string {
  // A pair line carries its count (isPairLine of directory-flow.ts, which imports this module).
  if (edge.gathered !== undefined) {
    const count = referencesOf(edge);
    return `${nameOf(edge.targetId)} offers ${nameOf(edge.sourceId)} ${count} ${count === 1 ? "reference" : "references"}`;
  }
  const end = (nodeId: string, symbol: string | undefined): string => (symbol && symbol !== NODE_HUB ? `${symbol} in ${nameOf(nodeId)}` : nameOf(nodeId));
  return `${end(edge.targetId, edge.targetSymbol)} offers ${end(edge.sourceId, edge.sourceSymbol)}`;
}

/** Index a reference in encounter order without treating a multi-reference row pair as one occurrence. */
export function memberAt(edges: readonly LocalEdge[], index: number): LocalEdge | undefined {
  if (!Number.isInteger(index) || index < 0) return undefined;
  for (const edge of edges) {
    index -= referencesOf(edge);
    if (index < 0) return edge;
  }
  return undefined;
}

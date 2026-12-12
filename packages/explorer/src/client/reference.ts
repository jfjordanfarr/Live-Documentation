/** Identify a board reference across a share or rescan without depending on its position in a list. */
import type { WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

/** The same named row on the board, the Local Map and the path strip. An unresolved anchor names no row. */
export function referenceRowName(graph: Pick<LiveDocGraph, "files">, file: string, slug?: string): string | undefined {
  return slug ? fileAt(graph.files, file)?.symbols.find(row => row.slug === slug)?.name : undefined;
}

/** A lookup key only. Always resolve it against the board before drawing or describing a reference. */
export function referenceKey(line: WireLine): string {
  return JSON.stringify([line.from, line.to, line.fromSymbol, line.toSymbol, line.basis, line.kind, line.label, line.parameter, !!line.typeOnly]);
}

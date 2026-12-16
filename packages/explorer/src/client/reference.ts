/** Identify the same scanned reference on a board, inside a system and after sharing a view. */
import { isDocumentArchetype } from "@live-documentation/engine/config/liveDocumentationConfig";
import {
  referenceOf,
  resolveReference,
  type Asking,
  type Reference,
  type ReferenceEdge
} from "@live-documentation/engine/live-docs/address";
import { wireLine, type WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import type { LocalEdge } from "./views/localView/types";

/** The same named row on the board, the Local Map and the path strip. An unresolved anchor names no row. */
export function referenceRowName(graph: Pick<LiveDocGraph, "files">, file: string, slug?: string): string | undefined {
  return slug ? fileAt(graph.files, file)?.symbols.find(row => row.slug === slug)?.name : undefined;
}

/** What a reference text resolves to as an in-page scanned wire line: one, several, or not in this scan. */
export type LineReferenceResolution =
  | { outcome: "one"; line: WireLine; reference: Reference }
  | { outcome: "several"; candidates: Array<{ line: WireLine; reference: Reference }> }
  | { outcome: "not in this scan" };

/** The canonical address-based reference for one scanned wire line, no longer than needed; undefined when absent, self-referential, or a document link. */
export function referenceOfLine(graph: Pick<LiveDocGraph, "files">, line: WireLine): Reference | undefined {
  const file = fileAt(graph.files, line.from);
  const target = fileAt(graph.files, line.to);
  if (!file || !target || line.from === line.to || isDocumentArchetype(file) || isDocumentArchetype(target)) return undefined;
  const edge: ReferenceEdge = {
    kind: line.kind,
    label: line.label,
    to: line.to,
    ...(line.fromSymbol !== undefined ? { from: line.fromSymbol } : {}),
    ...(line.toSymbol !== undefined ? { toSymbol: line.toSymbol } : {}),
    ...(line.parameter !== undefined ? { parameter: line.parameter } : {})
  };
  return referenceOf(graph, line.from, edge);
}

/** Resolves an address-based reference back to the matching scanned wire line(s), excluding document links and self-references. */
export function resolveReferenceLine(
  graph: Pick<LiveDocGraph, "files">,
  reference: Reference,
  asking: Asking = "link"
): LineReferenceResolution {
  const resolved = resolveReference(graph, reference, asking);
  if (resolved.outcome === "not in this scan") return resolved;
  const raw = resolved.outcome === "one"
    ? [{ from: resolved.from, edge: resolved.edge }]
    : resolved.candidates;
  const matches: Array<{ line: WireLine; reference: Reference }> = [];
  for (const { from, edge } of raw) {
    if (!edge.to || edge.to === from) continue;
    const file = fileAt(graph.files, from);
    const target = fileAt(graph.files, edge.to);
    if (!file || !target || isDocumentArchetype(file) || isDocumentArchetype(target)) continue;
    const line = wireLine(from, edge);
    const canonical = referenceOf(graph, from, edge);
    if (line && canonical) matches.push({ line, reference: canonical });
  }
  if (matches.length === 0) return { outcome: "not in this scan" };
  return matches.length === 1
    ? { outcome: "one", line: matches[0].line, reference: matches[0].reference }
    : { outcome: "several", candidates: matches };
}

/** A lookup key only. Always resolve it against the scan before drawing or describing a reference. */
export function referenceKey(line: WireLine): string {
  return JSON.stringify([line.from, line.to, line.fromSymbol, line.toSymbol, line.basis, line.kind, line.label, line.parameter, !!line.typeOnly]);
}

type RowPair = Pick<LocalEdge, "sourceId" | "targetId" | "sourceSymbol" | "targetSymbol">;

/** Index only files the user visits. Never infer a missing row from a label or turn a prose citation into a dependency. */
export function referenceIndex(graph: Pick<LiveDocGraph, "files">) {
  const bySource = new Map<string, Map<string, WireLine[]>>();
  const identity = (target: string, from?: string, to?: string): string => JSON.stringify([target, from, to]);

  function read(source: string): Map<string, WireLine[]> {
    const known = bySource.get(source);
    if (known) return known;
    const pairs = new Map<string, WireLine[]>();
    bySource.set(source, pairs);
    const file = fileAt(graph.files, source);
    if (!file || isDocumentArchetype(file)) return pairs;
    for (const edge of file.edges) {
      if (!edge.to || edge.to === source) continue;
      const target = fileAt(graph.files, edge.to);
      if (!target || isDocumentArchetype(target)) continue;
      const from = referenceRowName(graph, source, edge.from);
      const to = referenceRowName(graph, edge.to, edge.toSymbol);
      if ((edge.from && !from) || (edge.toSymbol && !to)) continue;
      const pair = identity(edge.to, from, to);
      const lines = pairs.get(pair) ?? [];
      lines.push(wireLine(source, edge)!);
      pairs.set(pair, lines);
    }
    return pairs;
  }

  return {
    find(from: string, key: string): WireLine | undefined {
      for (const lines of read(from).values()) {
        for (const line of lines) if (referenceKey(line) === key) return line;
      }
      return undefined;
    },
    forLink(link: RowPair, key?: string): readonly WireLine[] {
      const lines = read(link.sourceId).get(identity(link.targetId, link.sourceSymbol, link.targetSymbol)) ?? [];
      return key ? lines.filter(line => referenceKey(line) === key) : lines;
    }
  };
}

/** Identify the same scanned reference on a board, inside a system and after sharing a view. */
import { isDocumentArchetype } from "@live-documentation/engine/config/liveDocumentationConfig";
import { wireLine, type WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import type { LocalEdge } from "./views/localView/types";

/** The same named row on the board, the Local Map and the path strip. An unresolved anchor names no row. */
export function referenceRowName(graph: Pick<LiveDocGraph, "files">, file: string, slug?: string): string | undefined {
  return slug ? fileAt(graph.files, file)?.symbols.find(row => row.slug === slug)?.name : undefined;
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

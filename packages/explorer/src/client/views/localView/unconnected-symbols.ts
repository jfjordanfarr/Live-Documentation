/**
 * The symbols of a file that connect to nothing, which a card says more faintly (the owner, 2026-11-23: "can we make it
 * so that, by default, the symbols which have no reference to anything else are not shown or dimmed or something? I'm
 * looking at this powershell module here going 'holy moly'").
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
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import { buildSelfLoopEdges } from "./subgraph-builder";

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

/** Decide which references appear on a 2D path or loop back to a row of the same file. */
import type { ExplorerNodePayload } from "../../../shared/types";
import type { PathResult } from "./state";
import type { LocalSubgraphLink } from "./types";

/**
 * Build self-loop edges from intra-file type references.
 *
 * When a symbol references another symbol in the same file, we create a self-loop edge,
 * which the connections module draws as the two laces of the French Corset.
 */
export function buildSelfLoopEdges(center: ExplorerNodePayload): LocalSubgraphLink[] {
  const selfLoopEdges: LocalSubgraphLink[] = [];
  const seenKeys = new Set<string>();

  const symbols = center.publicSymbolsExtended;
  if (!symbols) return selfLoopEdges;

  // Build a set of symbol names in this file for quick lookup
  const localSymbolNames = new Set(symbols.map(s => s.name));
  const namesByAnchor = new Map(symbols.filter(s => s.anchor).map(s => [s.anchor, s.name]));

  for (const symbol of symbols) {
    const typeRefs = symbol.typeReferences;
    if (!typeRefs) continue;

    for (const ref of typeRefs) {
      // Check if this type reference points to a symbol in the same file
      const isSelfReference =
        (ref.isResolved && ref.targetId === center.id) ||
        (!ref.isResolved && (namesByAnchor.has(ref.targetAnchor) || localSymbolNames.has(ref.typeName)));

      if (isSelfReference) {
        const targetSymbol = namesByAnchor.get(ref.targetAnchor) ?? ref.typeName;
        const key = `${center.id}|${center.id}|type-reference|${symbol.name}|${targetSymbol}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        selfLoopEdges.push({
          sourceId: center.id,
          targetId: center.id,
          direction: "outbound",
          kind: "type-reference",
          sourceSymbol: symbol.name,
          targetSymbol
        });
      }
    }
  }

  return selfLoopEdges;
}

/**
 * Index every visit, even when a later hop revisits a file at a different row.
 * A whole-file question accepts any row. On a specific board reference, a
 * missing row means the scan identifies only that file.
 */
export function pathSteps(path: PathResult, nodes: ReadonlyMap<string, ExplorerNodePayload>) {
  const { nodeIds, rows, exact } = path;
  if (nodeIds.length < 2 || nodeIds.some(id => !nodes.has(id))) return null;
  const at = new Map<string, number[]>();
  for (let i = 1; i < nodeIds.length; i++) {
    const source = nodeIds[i];
    const visits = at.get(source);
    if (visits) visits.push(i);
    else at.set(source, [i]);
  }
  const matches = (index: number, symbol?: string): boolean =>
    (!exact && rows?.[index] === undefined) || rows?.[index] === symbol;
  return {
    center: nodes.get(nodeIds[0])!,
    follows(source: string, target: string, sourceSymbol?: string, targetSymbol?: string): boolean {
      return at.get(source)?.some(i =>
        nodeIds[i - 1] === target && matches(i, sourceSymbol) && matches(i - 1, targetSymbol)
      ) ?? false;
    }
  };
}

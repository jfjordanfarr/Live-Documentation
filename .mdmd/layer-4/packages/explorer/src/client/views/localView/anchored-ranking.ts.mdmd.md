# `packages/explorer/src/client/views/localView/anchored-ranking.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/anchored-ranking.ts`
- File Bytes: 11755
- Generated At: 2026-12-08T20:42:23.781Z

## Authored
### Purpose

Holds an opened directory's unpinned Flow columns steady when a pin brings outside files into the 2D Local Map (Option C), detaching only the exact minimum-cardinality subset of conflicting own cards where a forward path prevents keeping all own anchors simultaneously. Called by `branches.ts` (`rankBranches`) when `RankingOptions.anchors` is provided.

### Notes

Current: added on 2026-11-24 following the owner's decision on Option C ("Let's roll with it", [November 24 record, Turn 4](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-24/2026-11-24.1.record.md#turn-4)) after calling Flow's pin reshuffle "too much surprise" and measuring 102/249 reshuffling pins in [the Flow pins probe](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-23/Probes/flow-pins/README.md). Uses Dilworth/König bipartite matching (`minimumConflictingAnchors`) on the strict partial order of forward-DAG inversions (`u` reaches `v` with `baseCol(u) >= baseCol(v)`) to detach the fewest own nodes needed for acyclicity, then contracts remaining own columns onto an ordered spine solved by `rankByNetworkSimplex`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Anchored column ranking for opened directories in Flow (Option C, 2026-11-24).

When a person pins a file inside an opened directory at Flow, the incoming files from outside the directory join the
picture with pair lines. Ranking every card from scratch reshuffled the directory's own columns on 102 of 249
single-file pins (measured 2026-11-23), even though 196 fit inside existing columns and 27 only needed a column
inserted.

This module holds the opened directories' unpinned own columns steady wherever the forward DAG allows:
- Every forward reference across all ranked files strictly runs left to right (`col(provider) < col(consumer)`).
- Non-conflicting own files keep their base column grouping (`baseCol(a) === baseCol(b) => col(a) === col(b)`) and
  strict relative column order (`baseCol(a) < baseCol(b) => col(a) < col(b)`).
- Incoming cards (and newly joined or retained loose own files) fit into existing columns between their providers and
  consumers where room exists, or insert the fewest columns needed between neighbouring base columns (or at either
  end) without splitting any own column.
- Real conflicts — where a directed forward path runs from an own file at column `a` to an own file at column `b <= a`,
  making the anchored constraint graph cyclic — are resolved by detaching the exact minimum-cardinality subset of
  conflicting own files (minimum vertex cover of the conflict poset via Dilworth/König bipartite matching) and letting
  network simplex place the detached own files and incoming files at minimum total column span while all remaining
  own files stay locked to their base columns.

Pure-function module: no DOM.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `minimumConflictingAnchors` {#symbol-minimumconflictinganchors}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/anchored-ranking.ts#L43)
- Parameters: `anchors`: `ReadonlyMap`

##### `minimumConflictingAnchors` — Summary
Finds the exact minimum-size subset of anchored own node indices to detach so that no directed path in the forward
DAG runs from a remaining anchored own node at column `a` to another at column `b <= a`.

Because reachability in a DAG combined with `baseCol(u) >= baseCol(v)` is irreflexive and transitive, the conflicting
pairs form a strict partial order `(P, <)`. Detaching the fewest nodes so no comparable pair remains is equivalent to
finding a maximum antichain of `(P, <)`, solved exactly in polynomial time by maximum bipartite matching on the split
graph `(P_L, P_R)` and König's minimum vertex cover theorem.

#### `rankAnchoredColumns` {#symbol-rankanchoredcolumns}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/anchored-ranking.ts#L166)
- Parameters: `anchors`: `ReadonlyMap`

##### `rankAnchoredColumns` — Summary
Ranks `ids` into non-empty integer columns `0..M-1` while holding non-conflicting anchored nodes to their base column
grouping and strict relative order. Returns `null` when no node in `ids` has an anchor (caller falls back to
unanchored ranking).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`network-simplex.Constraint`](./network-simplex.ts.mdmd.md#symbol-constraint) (type-only)
- [`network-simplex.rankByNetworkSimplex`](./network-simplex.ts.mdmd.md#symbol-rankbynetworksimplex)
<!-- LIVE-DOC:END Dependencies -->

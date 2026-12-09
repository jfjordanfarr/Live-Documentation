# `packages/explorer/src/client/views/localView/branch-order.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/branch-order.ts`
- File Bytes: 31733
- Generated At: 2026-12-09T01:05:32.927Z

## Authored
### Purpose

Orders a ranked Local Map exploration so that its wires cross as little as the directory bands allow, bundles the wires of one offering pin through the columns they pass together, reserves each bundle a lane inside a directory that holds an end of every wire in it, and, when the rows may move, stands each card's rows where their wires lead.

### Notes

This is the ordering and lane step of layered graph drawing, with the shared directory bands as a constraint: files of one directory stay together in a column, and a band's row is the same in every column it spans. The sweep walks the columns left to right and then right to left, settling each column by the barycenter of what it is wired to in the column just settled; the band rows are repacked once per pass from where every member's wires lead; the order with the fewest crossings between adjacent columns is kept. A bundle is the wires of one offering pin: they run together through every column they pass, and each leaves in the gutter before its consumer's column, where the eye needs the separation; the shared run is one segment, so the sweep counts its crossings once and stops arranging identical strings. This is the edge bundling of layered drawings (Pupyrev, Nachmanson and Kaufmann, 2010), taken up on 2026-10-05 after the owner saw the first pass's "guitar strings" of parallel wires and asked to keep a bundle bunched until separation is warranted ([Turn 8](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-8)). A bundle's stand-in in a column it passes is a virtual node placed in the band tree: into the deepest directory spanning that column that holds an end of every wire in the bundle, else the root, so that no lane lies inside a directory that holds neither end, which the first pass did when it placed every lane after a file. In a directory's stack of files the stand-in joins the column's list and the lane is the gap after a file or above the first; in a directory of directories the stand-ins of one column share a lane band of their own, whose row is packed with its sibling directories' rows; a directory that spans a column with no file of its own there keeps its wire inside its box through a column of only its lane. Every reference keeps its own wire; the bundle only shares its place.

The ordering owns each card's rows: the input lists them as given and names the row at each end of every wire, and a wire's height on its card is its row's place in that list. When the caller says which rows may move, the port-ordering step of layered drawing follows the column sweep: each card's movable rows are sorted by the mean height of their wires' far ends, wired rows first and unwired ones after them, a row that may not move keeping its place; rows whose wires lead alike, and the unwired rows among themselves, are ordered by the file's own references, which the input lists per card as pairs of row names: such a row moves halfway from where it stands toward the rows it refers to or is built on, so the two rows of a self-reference draw together, and a row with none keeps its place (the owner's suggestion of a tie-breaker, [Turn 15 of 2026-10-05](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-15); a wire to another card always outweighs it); the cards are settled one at a time, left to right and then right to left, each against its neighbours' rows as they stand, since two cards wired crosswise would otherwise both turn over and cross again; then the columns are swept once more at the new heights, and the result is kept only if it crosses no more than the given rows did. Asked for by the owner on 2026-10-05 after the bundles showed the cables of one card climbing across its neighbour's wires ([Turn 10](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-10)), and chosen over a partition that would keep the Live Doc's order within groups ([Turn 11](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-11)).

The band tree is never mutated, so the best order is a snapshot of it and the columns and lanes are read from that one tree at the end; the first pass kept the columns beside the bands and a snapshot that shared arrays drifted from them, which drew the page in one order and the lanes in another until the estate's five-file picture showed sixteen wires across cards ([Turn 4](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-4)). The test that the bands walk to exactly the returned columns keeps that invariant, and the test that a lane holds no wire whose ends are both outside its host keeps the other. Written on 2026-10-05 under the owner's answers on routing as a balance rather than a rule. Since 2026-10-06 the input may carry a `start`, each column's files top to bottom as a previous picture stood them, which outranks the seed (a file the start does not name follows the named ones in the column's given order, so a start taken from a picture that showed fewer files still begins where that picture stood); or a `seed`: each column's starting order is then shuffled by a small deterministic generator (mulberry32) before the sweep, the same for a seed and different between seeds, so that the layout lab can start the only inexact step of the layout from many places and keep the cheapest order by the exact placement's measure.

`leading` (2026-11-12) holds named items at the head of their column's list from every start and through every sweep: the closed boxes of an opened directory under the directory flow trial, which stand as a band above its files. Absent, the comparison is the one it was.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Orders files within 2D Local Map columns and symbol rows within cards to
minimize wire crossings while respecting directory-band containment, bundling
multi-column wires by offering pin into shared lanes.

Pure DOM-free graph ordering: runs barycenter sweeps over an immutable band
tree, places each bundle's lane inside the deepest directory holding an end
of every wire in it, and counts crossings in O(n log n) via merge sort.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ForwardReference` {#symbol-forwardreference}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L14)

##### `ForwardReference` — Summary
A reference that reads forward, from a provider's column to a consumer's column to its right.

#### `OrderInput` {#symbol-orderinput}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L28)

##### `OrderInput` — Summary
What the ordering takes: the ranked columns, each file's directory, and the forward references with their heights on the cards.

#### `Bundle` {#symbol-bundle}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L63)

##### `Bundle` — Summary
The wires of one offering pin that pass one column together, sharing a slot in its lane.

#### `Lane` {#symbol-lane}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L70)

##### `Lane` — Summary
A gap through which threaded wires pass, inside a directory that holds an end of every wire in it.

#### `BranchOrder` {#symbol-branchorder}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L84)

##### `BranchOrder` — Summary
The chosen order: the bands as rows and lists, the columns top to bottom, the lanes, each threaded reference's passages, and the crossings.

#### `orderBranches` {#symbol-orderbranches}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L130)
- Returns: [`BranchOrder`](#symbol-branchorder)
- Parameters: `input`: [`OrderInput`](#symbol-orderinput)

##### `orderBranches` — Summary
Orders a ranked exploration and reserves its lanes: the band rows and the
files within them by a barycenter sweep that keeps the fewest crossings, and
a lane through every column a bundle passes. See the module note.

#### `walkColumns` {#symbol-walkcolumns}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L430)

##### `walkColumns` — Summary
The files of every column, top to bottom, as the bands' rows and lists lay them.

#### `repackRows` {#symbol-repackrows}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L472)
- Returns: [`DirectoryBand`](./directory-bands.ts.mdmd.md#symbol-directoryband)[]

##### `repackRows` — Summary
Sorts every level of the band tree by the mean key of its members and packs
the siblings into rows in that order; bands whose columns do not overlap may
share a row. Ties keep the directories' alphabetical order. Lane stand-ins
are sorted one by one, and those of one column that stand together, with no
directory spanning that column between them, share one lane band, so that a
lane goes where its wires lead and no row is spent that another lane can
share.

#### `countCrossings` {#symbol-countcrossings}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L548)
- Parameters: `positions`: `ReadonlyMap`

##### `countCrossings` — Summary
Crossings between the wires of each adjacent column pair, by endpoint order: two wires cross where their left ends
and their right ends stand in strictly opposite orders. Counted as the inversions of the right ends once the wires
are sorted by their left ends (ties by the right end, so that wires sharing a left end never count), in n log n by a
merge sort, after Barth, Jünger and Mutzel, "Simple and efficient bilayer cross counting" (2002). Until 2026-12-03
every pair was compared, and a hub's fan of 700 wires cost 6 ms a call; the number is the same, `branch-order.test.ts`
holding it to that comparison.

#### `crossingsOf` {#symbol-crossingsof}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-order.ts#L586)
- Parameters: `rows`: `ReadonlyMap`

##### `crossingsOf` — Summary
The crossings among the wires between adjacent columns of an order, at the given rows, for a scope whose wires skip no column.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`directory-bands.DirectoryBand`](./directory-bands.ts.mdmd.md#symbol-directoryband) (type-only)
- [`directory-bands.FlowNode`](./directory-bands.ts.mdmd.md#symbol-flownode) (type-only)
- [`directory-bands.computeDirectoryBands`](./directory-bands.ts.mdmd.md#symbol-computedirectorybands)
<!-- LIVE-DOC:END Dependencies -->

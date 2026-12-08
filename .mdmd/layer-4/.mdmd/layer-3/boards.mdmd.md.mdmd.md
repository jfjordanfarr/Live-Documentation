# `.mdmd/layer-3/boards.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/boards.mdmd.md`
- File Bytes: 9170
- Generated At: 2026-12-08T22:05:34.849Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Boards
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Boards` {#symbol-boards}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L1)

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L3)

#### `Authored (heading)` {#symbol-authored}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L10)

#### `Purpose (heading)` {#symbol-purpose}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L12)

##### `Purpose (heading)` — Summary
Describe the board text: what a person declares about an estate in one small markdown file in the Live Doc family, and how it joins scanned Live Docs to give the World Map its pieces, doors, and wires. Landed on 2026-09-28 from the probe record's board-text.md; traded-file and position-ownership tradeoffs live in board-file.md.

#### `The model` {#symbol-the-model}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L16)

#### `The grammar` {#symbol-the-grammar}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L25)

#### `What lint checks` {#symbol-what-lint-checks}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L38)

##### `What lint checks` — Summary
`lintBoard` checks syntactic and structural invariants: unique names; every name referenced by `Holds`, `Connections`, or `Layout` is declared; a piece is held by at most one region with no cycles; door kinds are valid opening kinds; legend words are built-in shapes or tints; layout names each piece at most once; no self-connections. Graph-dependent checks run during the join and report issues without refusing the board: a `From` with no docs, a `From` outside the workspace, or a declared connection targeting a door the target neither serves nor declares.

#### `Where a board meets the graph` {#symbol-where-a-board-meets-the-graph}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L42)

##### `Where a board meets the graph` — Summary
A workspace's board comes from `board` in `.live-docs.config.json` unless overridden on the CLI (`live-docs:visualize -- --board <file>` or `live-docs:board <file>`).

#### `Several scans, one graph` {#symbol-several-scans-one-graph}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L54)

##### `Several scans, one graph` — Summary
`readEstateGraph` (`graphFiles.ts`) reads the scans named by a board (the workspace root if scanned, plus each piece's `From` folder when scanned alone), and `estateGraph.ts` merges them into one workspace-keyed graph. Cross-scan calls left unlinked inside a single scan match across pieces by opening rules: route calls against route doors, exact address matches, SQL schema/name declarations, and project references by name. Browser-script calls stay inside their own scan; server-side clients also match routes hosted by other scans. Nested scans are refused with a warning (the outer scan stands for them). A single root scan behaves identically to before.

#### `Measured against` {#symbol-measured-against}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L58)

#### `Not covered` {#symbol-not-covered}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L63)

#### `System References` {#symbol-system-references}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L71)

#### `Components` {#symbol-components}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L73)

#### `Related` {#symbol-related}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L81)

#### `Evidence` {#symbol-evidence}
- Type: heading
- Source: [source](../../../layer-3/boards.mdmd.md#L89)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`vision.mdmd`](../layer-1/vision.mdmd.md.mdmd.md)
- [`architectural-decisions.mdmd`](./architectural-decisions.mdmd.md.mdmd.md)
- [`board.mdmd`](./board.mdmd.md.mdmd.md)
- [`openings.mdmd`](./openings.mdmd.md.mdmd.md)
- [`world-map.mdmd`](./world-map.mdmd.md.mdmd.md)
- [`board.test`](../../packages/engine/src/live-docs/board.test.ts.mdmd.md)
- [`board`](../../packages/engine/src/live-docs/board.ts.mdmd.md)
- [`boardGraph.test`](../../packages/engine/src/live-docs/boardGraph.test.ts.mdmd.md)
- [`boardGraph`](../../packages/engine/src/live-docs/boardGraph.ts.mdmd.md)
- [`estateGraph.test`](../../packages/engine/src/live-docs/estateGraph.test.ts.mdmd.md)
- [`estateGraph`](../../packages/engine/src/live-docs/estateGraph.ts.mdmd.md)
- [`graphFiles`](../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md)
- [`board`](../../scripts/live-docs/board.ts.mdmd.md)
- [`board.test`](../../tests/integration/live-docs/board.test.ts.mdmd.md)
- [`estate.test`](../../tests/integration/live-docs/estate.test.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->

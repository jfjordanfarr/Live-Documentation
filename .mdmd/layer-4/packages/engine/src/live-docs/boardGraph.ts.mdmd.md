# `packages/engine/src/live-docs/boardGraph.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/boardGraph.ts`
- File Bytes: 12855
- Generated At: 2026-12-08T21:32:46.954Z

## Authored
### Purpose
Where a board meets the graph. Given a parsed board, the graph derived from the docs and the board's path, it gives each thing its files (the docs under its `From` folder, the deepest folder winning so a nested thing keeps its own), the doors it serves (its files' opening symbols with their files, then what it declares), what it stands on (what its manifests name and no doc answers to), the wires between things that the file-level edges imply, keyed by the door they land on and the basis they were observed with, the declared connections as wires with `declared` as their basis, and what the join found wanting, reported and never refused. It touches no file system, so the CLI and the Explorer call the same function.

### Notes
- Written on 2026-09-28 with the grammar ([Turn 45](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-45)). A wire is what Structurizr calls an implied relationship, which [the survey of declared facts](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Research/declared-facts-prior-art.md) found the C4 tools derive rather than store; the design, and what it does not cover yet (snapshots, the wires of a closed region), are in [Boards](../../../../../layer-3/boards.mdmd.md).
- A file under no thing's folder belongs to nothing, and an edge to or from it implies no wire: a board that leaves a folder out leaves its wires out, by design.
- What a thing stands on is read from the docs of its manifests, told by `MANIFEST_KINDS` in `openings.ts`, the kinds the project and package manifest adapters publish; a new manifest adapter publishes one of them or adds its own there, or its externals are not read here. A `packages.config` publishes no symbol, so the packages it lists are not read as standing-on; this is a gap.
- Wires come out sorted by from, to, door and basis, so the CLI's report and the tests are stable; the lines behind a wire keep the files' order.
- Measured by `boardGraph.test.ts` on six docs rendered through the Live Doc grammar, and by the estate's board in `tests/integration/live-docs/board.test.ts`, where every remote hand-verified edge is a wire.
- Since 2026-10-09 ([Turn 10 of the October 9 session](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/2026-10-09.1.record.md#turn-10)) what a thing stands on is read from its manifests' edges rather than their doc lines, so that a project reference the estate graph linked across scans is a wire and no longer something stood on; and each thing lists its ghosts, what its files name under a basis that nothing on the board serves, one per name and basis with the files that name it, the owner's word for a call whose other half is not on the board. The folder a `From` line names is `folderOf`, shared with the reader of the scans in `graphFiles.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Where a board meets the graph.

A board names things and where their docs come from; the graph holds every
doc of the workspace. This module joins them: which files each thing has,
the doors it serves, what it stands on, the wires between things that the
file-level edges imply, the declared connections as wires of their own, and
what the join found wanting. A wire is what Structurizr calls an implied
relationship: an edge between files of two things is a wire between the
things, grouped by the door it lands on and the basis it was observed with.
Nothing here reads the file system, so a host that holds a board and a
graph can draw the board wherever it runs.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `WireBasis` {#symbol-wirebasis}
- Type: type
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L29)

##### `WireBasis` — Summary
How a wire is known: the basis of the edges it stands for, or `declared` for a connection a person wrote.

#### `WireDoor` {#symbol-wiredoor}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L32)

##### `WireDoor` — Summary
A door a wire lands on; the kind is absent when a declared connection names a door nothing serves.

#### `WireLine` {#symbol-wireline}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L38)

##### `WireLine` — Summary
One file-level edge behind a wire: the evidence a hover shows.

#### `Wire` {#symbol-wire}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L46)

##### `Wire` — Summary
One wire between two things.

#### `StandsOn` {#symbol-standson}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L60)

##### `StandsOn` — Summary
Something a thing stands on that lives outside it: what a manifest names and no doc answers to.

#### `Ghost` {#symbol-ghost}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L68)

##### `Ghost` — Summary
A ghost: what files of a thing name and nothing on the board serves, a route, an address or a database object, with the basis it was named under.

#### `ServedDoor` {#symbol-serveddoor}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L82)
- Extends: [`Door`](./board.ts.mdmd.md#symbol-door)

##### `ServedDoor` — Summary
A door a thing serves, with the file whose doc publishes it; no file when the board declares the door.

#### `BoardThing` {#symbol-boardthing}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L87)

##### `BoardThing` — Summary
A thing of the board with what the graph says about it.

#### `BoardGraph` {#symbol-boardgraph}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L102)

##### `BoardGraph` — Summary
A board joined to the graph.

#### `deriveBoardGraph` {#symbol-deriveboardgraph}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L120)
- Returns: [`BoardGraph`](#symbol-boardgraph)
- Parameters: `board`: [`Board`](./board.ts.mdmd.md#symbol-board); `graph`: [`LiveDocGraph`](./graph.ts.mdmd.md#symbol-livedocgraph)

##### `deriveBoardGraph` — Summary
Joins a board to the graph of the workspace it sits in.

##### `deriveBoardGraph` — Parameters
- `board`: The parsed board.
- `boardPath`: Workspace-relative path of the board file, with forward slashes; `From` paths resolve against its folder.
- `graph`: The graph derived from the workspace's docs.

#### `folderOf` {#symbol-folderof}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L248)

##### `folderOf` — Summary
The workspace-relative folder a `From` line names, resolved against the board's folder;
undefined when it leaves the workspace.

#### `doorsOf` {#symbol-doorsof}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/boardGraph.ts#L254)
- Returns: [`Door`](./board.ts.mdmd.md#symbol-door)[]
- Parameters: `file`: [`GraphFile`](./graph.ts.mdmd.md#symbol-graphfile)

##### `doorsOf` — Summary
The doors a file serves: each of its public symbols' ({@link symbolDoors}).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.isDocumentArchetype`](../config/liveDocumentationConfig.ts.mdmd.md#symbol-isdocumentarchetype)
- [`Board`](./board.ts.mdmd.md#symbol-board) (type-only)
- [`board.BoardIssue`](./board.ts.mdmd.md#symbol-boardissue) (type-only)
- [`board.Door`](./board.ts.mdmd.md#symbol-door) (type-only)
- [`board.Thing`](./board.ts.mdmd.md#symbol-thing) (type-only)
- [`board.doorLandedOn`](./board.ts.mdmd.md#symbol-doorlandedon)
- [`board.symbolDoors`](./board.ts.mdmd.md#symbol-symboldoors)
- [`EstateGraph`](./estateGraph.ts.mdmd.md#symbol-estategraph) (type-only)
- [`graph.EdgeBasis`](./graph.ts.mdmd.md#symbol-edgebasis) (type-only)
- [`graph.GraphFile`](./graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`graph.LiveDocGraph`](./graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`openings.MANIFEST_KINDS`](./openings.ts.mdmd.md#symbol-manifest_kinds)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/boards.mdmd.md`](../../../../../layer-3/boards.mdmd.md)
- [`.mdmd/layer-3/live-documentation-engine.mdmd.md`](../../../../../layer-3/live-documentation-engine.mdmd.md)
- [`.mdmd/layer-3/world-map.mdmd.md`](../../../../../layer-3/world-map.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

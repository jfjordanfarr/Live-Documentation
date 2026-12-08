# `packages/explorer/src/client/views/worldMap/index.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/worldMap/index.ts`
- File Bytes: 6682
- Generated At: 2026-12-08T20:42:24.642Z

## Authored
### Purpose
The World Map view's door: reads the bundle's board text, refuses it with a note when it is not a board or has faults, joins it to the graph with the engine's own modules, builds the model, and gives a `WorldMapController` the root to draw into with the two ways out of the view, a file into the Local Map and a thing's folder into the Membrane Map. A bundle without a board gets a note that says how to build one. The controller's handle is left at `window.__worldMap` for the tests.

### Notes
- Written on 2026-09-28 when the World Map landed ([Turn 46](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-46)), the board probe's rendering ported onto real data. The parse, lint and join are the calls `npm run live-docs:board` makes, so what the page draws is what the command prints. The view is created once and rendered once; `dispose` empties the root.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The World Map view: a board, read from the bundle's board text and the graph,
drawn as pieces with doors, wires between them and tinted regions.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OpenedDoor` {#symbol-openeddoor}
- Type: type (type-only)
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L15)

#### `OpenedThing` {#symbol-openedthing}
- Type: type (type-only)
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L15)

#### `WorldLayout` {#symbol-worldlayout}
- Type: type (type-only)
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L15)

#### `heldFiles` {#symbol-heldfiles}
- Type: unknown
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L16)

#### `resolveDoorSymbol` {#symbol-resolvedoorsymbol}
- Type: unknown
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L16)

#### `resolveDoorTarget` {#symbol-resolvedoortarget}
- Type: unknown
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L16)

#### `resolveWorldThingEntry` {#symbol-resolveworldthingentry}
- Type: unknown
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L16)

#### `WorldMapViewOptions` {#symbol-worldmapviewoptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L19)

##### `WorldMapViewOptions` — Summary
What the World Map view is given: where to draw, the graph, the bundle's board when it carries one, and the doors into the other views.

#### `WorldDoorEntry` {#symbol-worlddoorentry}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L38)

##### `WorldDoorEntry` — Summary
One file-backed exterior door served by a board piece, keyed identically to `WorldMapController`'s drawn doors.

#### `WorldMapView` {#symbol-worldmapview}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L50)

##### `WorldMapView` — Summary
The World Map view as the client holds it: drawn, disposed, and driven by tests through its handle.

#### `createWorldMapView` {#symbol-createworldmapview}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/worldMap/index.ts#L68)
- Returns: [`WorldMapView`](#symbol-worldmapview)
- Parameters: `options`: [`WorldMapViewOptions`](#symbol-worldmapviewoptions)

##### `createWorldMapView` — Summary
Creates the World Map over the bundle's board, or a note saying the bundle has none.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`board.lintBoard`](../../../../../engine/src/live-docs/board.ts.mdmd.md#symbol-lintboard)
- [`board.parseBoard`](../../../../../engine/src/live-docs/board.ts.mdmd.md#symbol-parseboard)
- [`boardGraph.deriveBoardGraph`](../../../../../engine/src/live-docs/boardGraph.ts.mdmd.md#symbol-deriveboardgraph)
- [`document.LiveDocSyntaxError`](../../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedocsyntaxerror)
- [`graph.LiveDocGraph`](../../../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`controller.OpenedDoor`](./controller.ts.mdmd.md#symbol-openeddoor) (type-only)
- [`controller.OpenedThing`](./controller.ts.mdmd.md#symbol-openedthing) (type-only)
- [`controller.WorldLayout`](./controller.ts.mdmd.md#symbol-worldlayout) (type-only)
- [`controller.WorldMapApi`](./controller.ts.mdmd.md#symbol-worldmapapi) (type-only)
- [`controller.WorldMapController`](./controller.ts.mdmd.md#symbol-worldmapcontroller)
- [`controller.WorldMapOptions`](./controller.ts.mdmd.md#symbol-worldmapoptions) (type-only)
- [`layout.Shape`](./layout.ts.mdmd.md#symbol-shape) (type-only)
- [`model.buildWorldModel`](./model.ts.mdmd.md#symbol-buildworldmodel)
- [`way-down.heldFiles`](./way-down.ts.mdmd.md#symbol-heldfiles) (re-export)
- [`way-down.resolveDoorSymbol`](./way-down.ts.mdmd.md#symbol-resolvedoorsymbol) (re-export)
- [`way-down.resolveDoorTarget`](./way-down.ts.mdmd.md#symbol-resolvedoortarget) (re-export)
- [`way-down.resolveWorldThingEntry`](./way-down.ts.mdmd.md#symbol-resolveworldthingentry) (re-export)
<!-- LIVE-DOC:END Dependencies -->

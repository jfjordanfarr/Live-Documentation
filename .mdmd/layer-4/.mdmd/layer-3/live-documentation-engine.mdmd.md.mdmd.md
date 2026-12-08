# `.mdmd/layer-3/live-documentation-engine.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/live-documentation-engine.mdmd.md`
- File Bytes: 5188
- Generated At: 2026-12-08T22:05:34.873Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-07._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `The Live Documentation Engine` {#symbol-the-live-documentation-engine}
- Type: heading
- Source: [source](../../../layer-3/live-documentation-engine.mdmd.md#L1)

##### `The Live Documentation Engine` — Summary
_Current as of 2026-12-07._

#### `Purpose (heading)` {#symbol-purpose}
- Type: heading
- Source: [source](../../../layer-3/live-documentation-engine.mdmd.md#L5)

##### `Purpose (heading)` — Summary
`packages/engine` is the host-neutral analysis engine shared by the CLI, the generator, the browser scanning page, and the Explorer: configuration, language adapters, source analysis, Live Doc grammar, document composition, graph derivation, pathfinding, Leiden community detection, openings, and World Map boards. The adapters have their own specification, and the `FileHost` browser/Node boundary is documented in One Engine, Two Hosts.

#### `Core Modules (packages/engine/src/live-docs/) (heading)` {#symbol-core-modules-packagesenginesrclive-docs}
- Type: heading
- Source: [source](../../../layer-3/live-documentation-engine.mdmd.md#L9)

#### `Who Reads the Facts` {#symbol-who-reads-the-facts}
- Type: heading
- Source: [source](../../../layer-3/live-documentation-engine.mdmd.md#L24)

##### `Who Reads the Facts` — Summary
Today, Markdown Live Docs are parsed solely through `parseLiveDoc` (never ad-hoc regexes) into `LiveDocGraph` (`index.json`), while the scanning page and `--stored-form` / `--stored-form-only` paths write and read `.fpk` directly into the identical graph model (`graphViewOf` / `graphOf`). Every consumer — `live-docs:lint`, `inspect`, `board`, `oracle:compare`, and the Explorer — operates on that canonical graph.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`boards.mdmd`](./boards.mdmd.md.mdmd.md)
- [`engine-and-hosts.mdmd`](./engine-and-hosts.mdmd.md.mdmd.md)
- [`openings.mdmd`](./openings.mdmd.md.mdmd.md)
- [`polyglot-adapters.mdmd`](./polyglot-adapters.mdmd.md.mdmd.md)
- [`stored-form.mdmd`](./stored-form.mdmd.md.mdmd.md)
- [`board`](../../packages/engine/src/live-docs/board.ts.mdmd.md)
- [`boardGraph`](../../packages/engine/src/live-docs/boardGraph.ts.mdmd.md)
- [`communities`](../../packages/engine/src/live-docs/communities.ts.mdmd.md)
- [`compose`](../../packages/engine/src/live-docs/compose.ts.mdmd.md)
- [`core`](../../packages/engine/src/live-docs/core.ts.mdmd.md)
- [`discovery`](../../packages/engine/src/live-docs/discovery.ts.mdmd.md)
- [`discoveryCore`](../../packages/engine/src/live-docs/discoveryCore.ts.mdmd.md)
- [`document`](../../packages/engine/src/live-docs/document.ts.mdmd.md)
- [`estateGraph`](../../packages/engine/src/live-docs/estateGraph.ts.mdmd.md)
- [`graph`](../../packages/engine/src/live-docs/graph.ts.mdmd.md)
- [`graphFiles`](../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md)
- [`graphFilesCore`](../../packages/engine/src/live-docs/graphFilesCore.ts.mdmd.md)
- [`leftOutPaths`](../../packages/engine/src/live-docs/leftOutPaths.ts.mdmd.md)
- [`leftUnlinked`](../../packages/engine/src/live-docs/leftUnlinked.ts.mdmd.md)
- [`openings`](../../packages/engine/src/live-docs/openings.ts.mdmd.md)
- [`pathfind`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md)
- [`sourceAnalysis`](../../packages/engine/src/live-docs/sourceAnalysis.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->

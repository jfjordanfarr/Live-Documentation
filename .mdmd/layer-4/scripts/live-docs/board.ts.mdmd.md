# `scripts/live-docs/board.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/board.ts`
- Entry: command `live-docs:board` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 8155
- Generated At: 2026-12-08T20:42:25.325Z

## Authored
### Purpose
The command `npm run live-docs:board -- <board.md>`: reads a board, refuses a fault in its text or its names, joins it to the workspace's graph read from the docs, and prints what the World Map would draw: each thing with its folder, files, doors and what it stands on; each wire with its door, technology, basis and count; and what the join found wanting. A fault in the board exits 1; a `From` with no docs or a door nothing serves is printed and exits 0, because a board may name what is not beside it.

### Notes
- Written on 2026-09-28 with the grammar ([Turn 45](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-45)) as the headless peer of the World Map, under the rule that whatever a person can learn by clicking they can learn by a command. It reads the graph through `readLiveDocGraph`, so it knows what the docs know and nothing more.
- The report is the join the Explorer draws, `deriveBoardGraph`, printed; a difference between the two is a bug in one of them. The design is [Boards](../../../layer-3/boards.mdmd.md).
- Since 2026-10-09 ([Turn 10 of the October 9 session](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/2026-10-09.1.record.md#turn-10)) it reads the graph through `readEstateGraph`, prints the scans it read, lists each thing's ghosts after what it stands on, and reports a scan found inside another under Wanting, so that it stays the headless peer of a World Map drawn over several scans.
- Since 2026-11-12 the configuration is the file `--config` names, else the workspace's own `.live-docs.config.json`, else the defaults, by `readConfiguration` in [cli.ts](cli.ts.mdmd.md), where it read only the file given; a missing board or a refused argument is one line with the command that lists the options, where a missing board printed the usage and exited 1.
- Since 2026-11-12, without a board named, the command reads the one the configuration names as `board`, a path from the workspace root, as the Explorer's build does; with neither, it asks for one on one line.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Reads a board, checks it, joins it to the docs of the scans its things name,
and prints what the World Map would draw: each thing with its files, doors,
what it stands on and its ghosts, every wire between things with its basis,
and what the reading and the join found wanting.

Usage:
  npm run live-docs:board -- [<board.md>] [--workspace <dir>] [--config <file>]

The configuration is the file given, else the workspace's own
`.live-docs.config.json` when it has one, else the shipped defaults; the
board is the one named, else the one the configuration names, as the
Explorer's build chooses it.

A fault in the board's text or its names exits 1; a `From` with no docs or a
declared door nothing serves is printed and exits 0, because a board may name
what is not beside it.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LISTED` {#symbol-listed}
- Type: const
- Source: [source](../../../../scripts/live-docs/board.ts#L42)

##### `LISTED` — Summary
How many of a thing's files, or of a wire's edges, `--files` lists before it counts the rest.

#### `renderBoardReport` {#symbol-renderboardreport}
- Type: function
- Source: [source](../../../../scripts/live-docs/board.ts#L94)
- Parameters: `derived`: [`BoardGraph`](../../packages/engine/src/live-docs/boardGraph.ts.mdmd.md#symbol-boardgraph)

##### `renderBoardReport` — Summary
The lines the report prints; with `files`, each thing's files and each wire's edges, each list cut at {@link LISTED}.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:path` - `path`
- `node:process` - `process`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`board.lintBoard`](../../packages/engine/src/live-docs/board.ts.mdmd.md#symbol-lintboard)
- [`board.parseBoard`](../../packages/engine/src/live-docs/board.ts.mdmd.md#symbol-parseboard)
- [`BoardGraph`](../../packages/engine/src/live-docs/boardGraph.ts.mdmd.md#symbol-boardgraph) (type-only)
- [`boardGraph.deriveBoardGraph`](../../packages/engine/src/live-docs/boardGraph.ts.mdmd.md#symbol-deriveboardgraph)
- [`document.LiveDocSyntaxError`](../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-livedocsyntaxerror)
- [`graphFiles.readEstateGraph`](../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readestategraph)
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.readConfiguration`](./cli.ts.mdmd.md#symbol-readconfiguration)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`cli.typedPath`](./cli.ts.mdmd.md#symbol-typedpath)
- [`cli.workspaceFolder`](./cli.ts.mdmd.md#symbol-workspacefolder)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/boards.mdmd.md`](../../../layer-3/boards.mdmd.md)
- [`.mdmd/layer-3/world-map.mdmd.md`](../../../layer-3/world-map.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

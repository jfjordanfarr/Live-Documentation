# `packages/explorer/src/client/bootstrap/index.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/bootstrap/index.ts`
- File Bytes: 167
- Generated At: 2026-12-08T20:42:22.596Z

## Authored
### Purpose
Barrel for the entry heuristics that choose which file to focus when neither the URL nor local storage names one.

### Notes
- Extracted from client/index.ts on 2025-12-19. Only the entry heuristics live here; the client's initialization is in `index.ts`.
- Since 2026-10-08 only `inferDefaultEntryNodeId` is re-exported; `scoreNode`, `buildDegreeMap` and the resolver type are imported from `entry-heuristics.ts` by the one file that names them, its test ([the dead code sweep](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-08/Probes/dead-code-sweep.md)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Bootstrap Module Index

Re-exports the entry heuristic the client imports through here.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `inferDefaultEntryNodeId` {#symbol-inferdefaultentrynodeid}
- Type: unknown
- Source: [source](../../../../../../../packages/explorer/src/client/bootstrap/index.ts#L7)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`entry-heuristics.inferDefaultEntryNodeId`](./entry-heuristics.ts.mdmd.md#symbol-inferdefaultentrynodeid) (re-export)
<!-- LIVE-DOC:END Dependencies -->

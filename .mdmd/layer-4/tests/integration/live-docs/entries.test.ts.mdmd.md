# `tests/integration/live-docs/entries.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/entries.test.ts`
- File Bytes: 5148
- Generated At: 2026-12-08T20:42:27.387Z

## Authored
### Purpose
The entry points the docs declare, over the entry-points fixture: a manifest's scripts, binary and main module written on the files they start, a tsconfig a tool reads, a stylesheet the configuration declares, a test by its archetype, a dynamic import recorded as an edge, and what the walk from the entries then says.

### Notes
- Written 2026-10-15 ([Turn 4](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-4)). The expectations are a reading of the fixture's eleven files, not a run of the generator; the fixture is copied to a temporary workspace before generating.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The entry points the docs declare, over the entry-points fixture: a
manifest's scripts, binary and main module written on the files they start,
a tsconfig a tool reads, a stylesheet the configuration declares, a test by
its archetype, a dynamic import recorded as an edge, and what the walk from
the entries then says: what is reached, what nothing reaches, and what only
a test reaches. The expectations are a reading of the fixture's files, not
a run of the generator.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:os` - `os`
- `node:path` - `path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`document.entryWords`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-entrywords)
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graphFiles.readLiveDocGraph`](../../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`pathfind.reachability`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-reachability-function)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

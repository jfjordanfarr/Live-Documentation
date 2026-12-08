# `tests/integration/live-docs/include-dirs.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/include-dirs.test.ts`
- File Bytes: 4402
- Generated At: 2026-12-08T20:42:27.494Z

## Authored
### Purpose
The C and C++ adapter's include rule held to the compiler: over the include-directories fixture, every quoted include the generated docs resolve is the file scip-clang resolved under `-I include -I src -I .`, no other, the decoys nothing includes stay unreferenced, and a system include stays external.

### Notes
- Written 2026-10-16 after the measurement that chose the rule ([the probe](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/Probes/include-rules/README.md); [Turn 10 of the October 15 session](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-10)). The compiler's resolutions are the edges of the fixture's `expected/compiler-edges.json` whose symbol is the included file's own; `npm run oracle:index` rewrites them after a change to the fixture. The fixture is copied to a temporary workspace with the shipped defaults and `expected/**` excluded, so the expectation file is never documented as part of the program.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The C and C++ adapter's include rule, held to the compiler: over the
include-directories fixture, whose quoted includes a compiler resolves
through `-I include -I src -I .`, every include the generated docs resolve
must be the file scip-clang resolved, and nothing else. The compiler's
resolutions are the edges of `expected/compiler-edges.json` that carry the
included file's own symbol; `npm run oracle:index` writes them. The rule was
chosen by measurement on 2026-10-16 (the probe record under
`AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/Probes/include-rules`); this test keeps it.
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
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graphFiles.readLiveDocGraph`](../../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

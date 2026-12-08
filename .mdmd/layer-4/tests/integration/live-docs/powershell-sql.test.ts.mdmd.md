# `tests/integration/live-docs/powershell-sql.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/powershell-sql.test.ts`
- File Bytes: 4206
- Generated At: 2026-12-08T20:42:27.564Z

## Authored
### Purpose
Holds the PowerShell reader's SQL-string rule to its made fixture: the fixture generated, every script's lines to `.sql` files compared with `expected/sql-lines.json`, each line's basis the contract's, and the known fault an expected failure. The rule, in one sentence: a PowerShell script is joined to a procedure, table or view when a string of its own holds SQL with a verb naming it.

### Notes
- Written on 2026-12-03, its cases first and seen failing, for the PowerShell reader's SQL-string rule; its forms are modelled on the real places a census of dbatools and tSQLt found ([the record, sections 13 and 14](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#14-folding-out-of-sql-strings-and-powershell-reads-its-strings-of-sql)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
PowerShell to the procedures, tables and views a string of SQL names: the made fixture
`programs/powershell/sql-strings` generated, and every script's lines to a `.sql` file held to
`expected/sql-lines.json`, written by hand from the files. The rule, in one sentence: a PowerShell script is joined to
a procedure, table or view when a string of its own holds SQL with a verb naming it. Its forms are modelled on the
real places of AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md,
section 13; a known fault is an expected failure.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:path` - `path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graphFiles.readLiveDocGraph`](../../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- [`fixture.copyFixture`](../../../scripts/oracle/fixture.ts.mdmd.md#symbol-copyfixture)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

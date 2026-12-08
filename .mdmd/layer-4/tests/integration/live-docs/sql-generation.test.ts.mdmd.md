# `tests/integration/live-docs/sql-generation.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/sql-generation.test.ts`
- File Bytes: 2392
- Generated At: 2026-12-08T20:42:27.622Z

## Authored
### Purpose
Runs the generator over SQL scripts whose bracketed names hold apostrophes, the cold run's smallest crash among them, and reads the docs back through the graph: generation must finish and each procedure's name must be the name itself.

### Notes
- Written on 2026-11-19 ([the probe](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)). It failed before the mend with the cold run's own message, `smallest.sql.md: line 7: unexpected evidence on the opening entry`, and passes after it. The tSQLt-shaped script uses CRLF line endings, as tSQLt's files do.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A SQL script's names reach a Live Doc that the graph reads back. On
2026-11-19 a cold run on tSQLt found generation stopped by one apostrophe in
a bracketed procedure name, `[test that it doesn't fail]`: the SQL reader
took the apostrophe for the start of a string, the name ran across lines,
and the doc it wrote could not be read. This runs the generator over the
smallest such script, and over one in tSQLt's own shape.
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
- [`graphFiles.readLiveDocGraph`](../../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- `vitest` - `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

# `packages/generator/src/generator.unread.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/generator/src/generator.unread.test.ts`
- File Bytes: 3382
- Generated At: 2026-12-08T20:42:24.809Z

## Authored
### Purpose
Holds the generator to carry a reader's unread lines to every surface it writes: the file's Live Doc (`Unread Lines`), the stored form, and the run's result the command line prints, by name and by line, and none for a file read whole.

### Notes
- Written on 2026-12-04 with the `Unread Lines` line ([the probe's record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)). It runs the real C# reader on a class whose header is written in each branch of `#if NETCF` … `#else`, which C# allows and the grammar reads as an error, so that the reader reads the first branch and says the second's lines unread (since the evening of 2026-12-04; until then the case was a base list in `#if !NETCF` … `#endif`, which the reader now reads whole).
- Beside it a file the grammar reads whole, whose doc carries no such line and whose stored record no mark, so that a line written for every file would fail here.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A file whose reader could not read some of its lines says so, in the doc, the stored form and the run's result,
by name and by line (2026-12-04): a C# file the grammar cannot follow is never shown as one that declares nothing.
The file here writes a class's header in each branch of a conditional section, which C# allows and the grammar reads
as an error: the reader reads the branch a build that defines no symbol compiles, the `#else`, and says the first's
lines unread (the ledger's cause in
`knownDifferences.ts`), beside a file the grammar reads whole.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `readScan`
- `node:fs` - `mkdtempSync`, `readFileSync`, `rmSync`, `writeFileSync`
- `node:os` - `tmpdir`
- `node:path` - `path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`document.UNSUPPORTED_NOTE`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-unsupported_note)
- [`document.parseLiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`generator.generateLiveDocs`](./generator.ts.mdmd.md#symbol-generatelivedocs)
- `vitest` - `afterAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

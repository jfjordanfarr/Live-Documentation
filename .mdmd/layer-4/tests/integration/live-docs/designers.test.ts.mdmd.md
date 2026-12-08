# `tests/integration/live-docs/designers.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/designers.test.ts`
- File Bytes: 5849
- Generated At: 2026-12-08T20:42:27.384Z

## Authored
### Purpose
Generates the made designer fixture and holds each designer file's symbols, its lines to a `.sql` file and the names it keeps with no wire to the fixture's hand-written expectations, with a trap script that no designer file may reach.

### Notes
- Written on 2026-12-04 by builder `designers`, asked for in [the day's record, turn 1](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1): the owner shows the tool on .NET Framework code where requests reach SQL Server through designer files, and the census of that day found 137 places naming the database in designer files no reader read. [The measurement](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md) tells how the forms were read on real files and what an independent review broke.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The designer files of .NET data access (a typed DataSet's `.xsd`, LINQ to SQL's `.dbml`, Entity Framework's `.edmx`)
joined to the database objects they name outright: the made fixture `programs/csharp/designers` generated, and each
designer file's symbols, its lines to `.sql` files and the names it keeps with no wire held to
`expected/designer-edges.json`, written by hand from the files. `Database/dbo.Traps.sql` creates an object for every
name a designer file holds where no rule reads one, so that a trap read shows as a line to it. The forms were read on
real designer files first: AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md.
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

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/openings.mdmd.md`](../../../../layer-3/openings.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

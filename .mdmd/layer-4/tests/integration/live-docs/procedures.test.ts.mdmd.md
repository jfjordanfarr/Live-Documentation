# `tests/integration/live-docs/procedures.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/procedures.test.ts`
- File Bytes: 5868
- Generated At: 2026-12-08T20:42:27.575Z

## Authored
### Purpose
Generates the made procedures fixture and holds every C# file's lines to a `.sql` file, and the names it keeps with no wire, to the fixture's hand-written expectations: the integration test of the C# reader's rules that join code to a stored procedure it names by a bare name.

### Notes
- Written on 2026-12-03 with the C# reader's procedure rules; the oracles were drawn and read in [the record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md), and moved here as the standing run's expectations that day.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
C# to the stored procedures it names by a bare name: the made fixture `programs/csharp/procedures` generated, and
every C# file's lines to a `.sql` file, and the names it keeps with no wire, held to `expected/procedure-edges.json`,
which was written by hand from the files. Each form the by-name rule joins is there (a procedure's name as a plain
string where a command's text is set, or as the whole value of a string constant), what it misses (an expected
failure), and each trap; `Database/dbo.Traps.sql` creates a procedure for every trap's name, so that a trap read would
show as a line to it. The rule and its measurement: AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md, section 12.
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

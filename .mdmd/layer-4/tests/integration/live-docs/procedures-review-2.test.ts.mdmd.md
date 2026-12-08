# `tests/integration/live-docs/procedures-review-2.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/procedures-review-2.test.ts`
- File Bytes: 4177
- Generated At: 2026-12-08T20:42:27.567Z

## Authored
### Purpose
Makes each case of the second review's fixture a test: a case the reader gets right is a plain case, a case it gets wrong an expected failure, so that the run fails the day it is mended. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
The truth of each case is the C# compiler's, kept beside the record as compiler-truth.txt. When a case starts to pass, change its `today` to `holds` in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The second adversarial review of the C# reader's lines to stored procedures and of its signature type links
(2026-12-03): the made fixture `programs/csharp/procedures-review-2` generated, each case of
`expected/review-cases.json` a test. A case the reader gets right is a plain case; one it gets wrong is an expected
failure (`it.fails`), so that the run fails on the day it is mended and the case is moved. The truth of each case is
the C# compiler's, kept beside the review's record:
AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md.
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

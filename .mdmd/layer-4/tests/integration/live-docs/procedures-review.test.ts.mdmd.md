# `tests/integration/live-docs/procedures-review.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/procedures-review.test.ts`
- File Bytes: 4576
- Generated At: 2026-12-07T05:04:58.541Z

## Authored
### Purpose
Holds the C# reader's procedure rules to an independent reviewer's cases: generates the procedures-review fixture and checks each case of expected/review-cases.json, a case the reader fails today as an expected failure that fails on the day it is mended (PROCEDURES_REVIEW_PLAIN=1 runs every case plainly). Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md).

### Notes
_Pending notes_

## Generated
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

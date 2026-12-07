# `tests/integration/live-docs/left-out-names.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/left-out-names.test.ts`
- File Bytes: 10985
- Generated At: 2026-12-07T05:04:58.482Z

## Authored
### Purpose
The oracle that no path a person left out of a scan is written or shown: it scans the made folder of `left-out-fixture.ts` by the command line twice, by a leave-out list matched without regard to case and by git's own ignore rules, and searches every byte each run writes or prints (the Live Docs, the graph index, the stored form and its text, the command's output, `inspect`'s answers, and what the Explorer's graph and Knowledge Sources build) for every planted name. The list's truth is `git check-ignore`'s, never the tool's own.

### Notes
Written on 2026-12-03 for the owner's ruling of that day (Turns 8, 9 and 11 of the day's record), and committed failing before the mend: before it, the ASP.NET, PowerShell and TypeScript readers wrote left-out paths as written into the docs, the graph, the stored form and the command's notices. It searches bytes rather than reading fields, so that a field nobody thought of is caught too. It also holds the promise's limit as a fact: the names a left-out file declares are still found where kept code names them, and a broken reference the list cannot match is still named as written.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `graphOf`, `readScan`, `textOfScan`
- `node:child_process` - `spawnSync`
- `node:fs`
- `node:os`
- `node:path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graphFiles.readLiveDocGraph`](../../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`leftOutPaths.connectionsToLeftOut`](../../../packages/engine/src/live-docs/leftOutPaths.ts.mdmd.md#symbol-connectionstoleftout)
- [`sources-facts.sourcesFacts`](../../../packages/explorer/src/client/panels/sources-facts.ts.mdmd.md#symbol-sourcesfacts-function)
- [`graph.explorerGraphOf`](../../../packages/explorer/src/shared/graph.ts.mdmd.md#symbol-explorergraphof)
- [`left-out-fixture.DECLARED_NAMES`](./left-out-fixture.ts.mdmd.md#symbol-declared_names)
- [`left-out-fixture.KEPT_FILES`](./left-out-fixture.ts.mdmd.md#symbol-kept_files)
- [`left-out-fixture.LEAVE_OUT_LIST`](./left-out-fixture.ts.mdmd.md#symbol-leave_out_list)
- [`left-out-fixture.LEFT_OUT_FILES`](./left-out-fixture.ts.mdmd.md#symbol-left_out_files)
- [`left-out-fixture.PLANTED_PATH_NAMES`](./left-out-fixture.ts.mdmd.md#symbol-planted_path_names)
- [`left-out-fixture.STILL_NAMED`](./left-out-fixture.ts.mdmd.md#symbol-still_named)
- [`left-out-fixture.writeLeftOutFixture`](./left-out-fixture.ts.mdmd.md#symbol-writeleftoutfixture)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/engine-and-hosts.mdmd.md`](../../../../layer-3/engine-and-hosts.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

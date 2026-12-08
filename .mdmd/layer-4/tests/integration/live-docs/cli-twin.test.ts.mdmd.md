# `tests/integration/live-docs/cli-twin.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/cli-twin.test.ts`
- File Bytes: 31773
- Generated At: 2026-12-08T22:32:20.534Z

## Authored
### Purpose
End-to-end integration tests for the CLI peer workflow (`leave-out.ts`, `generate.ts --leave-out --stored-form --stored-form-only`, and `visualize-static.ts --from-stored-form`) over temporary copies of the Estate fixture.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`).

Until 2026-11-27 the cases copied the estate whole and leaned on the `obj` folders a working copy of it held, which git ignores and which the C# editor extension's design-time builds keep beside every project: in a fresh checkout the rule `obj/` left nothing out, the first case failed, and the second case's "no `/obj/` path kept" held by default. The copy now leaves build output out (`BUILD_OUTPUT` of [fixture.ts](../../../scripts/oracle/fixture.ts.mdmd.md)) and writes its own `obj` beside two projects, a generated C# source among it, so that every case reads the same files wherever it runs: the first holds that `obj/` takes exactly those two folders, and the second fails when `obj/` is taken from its list (seen 2026-11-27). The measurements: [two unsound tests](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/two-unsound-tests/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Integration tests for the CLI twins of the scanning page and direct stored-form (`.fpk`) commands:
1. `scripts/live-docs/leave-out.ts` (one-list leave-out preview, proposals, explanations, JSON & text output)
2. `scripts/live-docs/generate.ts` (`--leave-out`, `--ignore-case`/`--case-sensitive`, `--stored-form`, `--stored-form-only`)
3. `scripts/live-docs/visualize-static.ts` (`--from-stored-form` directly from an `.fpk` binary without markdown Live Docs)
4. `scripts/live-docs/inspect.ts` & `scripts/live-docs/link.ts` (`--from-stored-form` parity with markdown Live Docs)
5. `scripts/live-docs/export-markdown.ts` (single-file and whole-directory Markdown export + Section 9 path-safety refusals)
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `LAYOUT_VERSION`, `Scan`, `graphOf`, `readScan`, `textOf`, `writeScan`
- `node:child_process` - `spawnSync`
- `node:fs`
- `node:os`
- `node:path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`document.parseLiveDoc`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`graphFiles.readLiveDocGraph`](../../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`leaveOutModel.LeaveOutExplanation`](../../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutexplanation) (type-only)
- [`leaveOutModel.LeaveOutTotals`](../../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveouttotals) (type-only)
- [`leaveOutModel.createFileHostLeaveOutSource`](../../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-createfilehostleaveoutsource)
- [`leaveOutModel.createLeaveOutSession`](../../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-createleaveoutsession)
- [`leaveOutModel.formatLeaveOutSummary`](../../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-formatleaveoutsummary)
- [`nodeHost.NODE_FILE_HOST`](../../../packages/engine/src/tooling/nodeHost.ts.mdmd.md#symbol-node_file_host)
- [`fixture.BUILD_OUTPUT`](../../../scripts/oracle/fixture.ts.mdmd.md#symbol-build_output)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

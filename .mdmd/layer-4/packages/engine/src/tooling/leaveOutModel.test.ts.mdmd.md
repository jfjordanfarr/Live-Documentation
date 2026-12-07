# `packages/engine/src/tooling/leaveOutModel.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/tooling/leaveOutModel.test.ts`
- File Bytes: 32516
- Generated At: 2026-12-07T05:04:52.384Z

## Authored
### Purpose
Unit and performance regression tests for `leaveOutModel.ts`, verifying undo/redo, ignore-file Use/Add/Ignore flows, starting-list proposals, own-code warnings, path explanations, plain-text formatting, and sub-250 ms re-evaluation on a 100,000-file synthetic tree.

### Notes
Added on `day/2026-11-25` (Turn 4, Track 3; see `2026-11-25.1.record.md`). Measured 15.7 ms re-evaluation on 100k files after toggling a rule.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`enginePath.path`](./enginePath.ts.mdmd.md)
- [`leaveOutModel.LeaveOutEntry`](./leaveOutModel.ts.mdmd.md#symbol-leaveoutentry) (type-only)
- [`leaveOutModel.LeaveOutEvaluation`](./leaveOutModel.ts.mdmd.md#symbol-leaveoutevaluation) (type-only)
- [`leaveOutModel.LeaveOutGroup`](./leaveOutModel.ts.mdmd.md#symbol-leaveoutgroup) (type-only)
- [`leaveOutModel.LeaveOutSession`](./leaveOutModel.ts.mdmd.md#symbol-leaveoutsession) (type-only)
- [`leaveOutModel.LeaveOutSource`](./leaveOutModel.ts.mdmd.md#symbol-leaveoutsource) (type-only)
- [`leaveOutModel.OWN_OUTPUT`](./leaveOutModel.ts.mdmd.md#symbol-own_output)
- [`leaveOutModel.actingLineCount`](./leaveOutModel.ts.mdmd.md#symbol-actinglinecount)
- [`leaveOutModel.asWalkedWhole`](./leaveOutModel.ts.mdmd.md#symbol-aswalkedwhole)
- [`leaveOutModel.blocksOf`](./leaveOutModel.ts.mdmd.md#symbol-blocksof)
- [`leaveOutModel.byKind`](./leaveOutModel.ts.mdmd.md#symbol-bykind)
- [`leaveOutModel.createFileHostLeaveOutSource`](./leaveOutModel.ts.mdmd.md#symbol-createfilehostleaveoutsource)
- [`leaveOutModel.createLeaveOutSession`](./leaveOutModel.ts.mdmd.md#symbol-createleaveoutsession)
- [`leaveOutModel.createMemoryLeaveOutSource`](./leaveOutModel.ts.mdmd.md#symbol-creatememoryleaveoutsource)
- [`leaveOutModel.filePattern`](./leaveOutModel.ts.mdmd.md#symbol-filepattern)
- [`leaveOutModel.folderPattern`](./leaveOutModel.ts.mdmd.md#symbol-folderpattern)
- [`leaveOutModel.formatLeaveOutSummary`](./leaveOutModel.ts.mdmd.md#symbol-formatleaveoutsummary)
- [`leaveOutModel.kindOf`](./leaveOutModel.ts.mdmd.md#symbol-kindof)
- [`workspaceFiles.FileHost`](./workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

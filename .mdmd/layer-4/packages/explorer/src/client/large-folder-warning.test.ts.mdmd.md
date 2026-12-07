# `packages/explorer/src/client/large-folder-warning.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/large-folder-warning.test.ts`
- File Bytes: 9945
- Generated At: 2026-12-07T05:04:52.807Z

## Authored
### Purpose
Unit tests for `large-folder-warning.ts`, verifying honest memory-headroom phrasing, non-Chromium fallback, repeated-copy detection, and zero false positives on ordinary repositories.

### Notes
Covers ordinary single-copy repos, flat sibling folders, language mirrors (`CS`/`VB`), shared asset packs, SVN/TFS multi-branch exports (including matching `Branches/1.0` and `Releases/1.0` container names), natural version ordering, high-risk vs caution thresholds, and absent `performance.memory` (added 2026-12-05).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`large-folder-warning.detectDuplicateTreeCopies`](./large-folder-warning.ts.mdmd.md#symbol-detectduplicatetreecopies)
- [`large-folder-warning.estimateScanMemoryBytes`](./large-folder-warning.ts.mdmd.md#symbol-estimatescanmemorybytes)
- [`large-folder-warning.evaluateLargeFolderWarning`](./large-folder-warning.ts.mdmd.md#symbol-evaluatelargefolderwarning)
- [`large-folder-warning.formatMemorySize`](./large-folder-warning.ts.mdmd.md#symbol-formatmemorysize)
- [`large-folder-warning.readBrowserHeapLimit`](./large-folder-warning.ts.mdmd.md#symbol-readbrowserheaplimit)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

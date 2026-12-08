# `packages/explorer/src/client/large-folder-warning.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/large-folder-warning.ts`
- File Bytes: 20321
- Generated At: 2026-12-08T20:42:22.821Z

## Authored
### Purpose
Computes the honest large-folder memory warning and repeated-copy detection for the scanning page's leave-out screen (Option B, chosen by the owner on 2026-12-04 Turn 3).

### Notes
Pure, DOM-free logic calibrated against 24 real repositories (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/Probes/large-folder-banner/README.md`). Compares the estimated tab working memory against `performance.memory.jsHeapSizeLimit` without self-contradictory phrasing, falls back to plain file counts and known text size when the browser does not report a heap ceiling, and proposes keeping one mainline copy when a multi-branch export repeats the same nested source tree.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Honest large-folder memory warning and repeated-copy detection for the scanning page's leave-out screen.

Pure-function module: no DOM.

Memory figures rest on measurements across 24 real repositories (`AI-Agent-Workspace/AgentSessionHistory/2026/12/
2026-12-04/Probes/large-folders/README.md` and `the-page.md`): after the 2026-12-04 memory mends, scanning holds a
fixed baseline of about 120 MiB (tree-sitter WebAssembly + TypeScript compiler) plus roughly 46 KiB of combined
worker and page-graph live heap per readable file and about 4 KiB per other kept file (unsupported or media).

When Chromium exposes `performance.memory.jsHeapSizeLimit`, the warning compares the estimate against that ceiling
honestly — never claiming a folder needs "more memory than this browser gives a page" when the estimate is smaller
than the ceiling. When the browser does not expose a heap ceiling (Firefox, Safari, or restricted contexts), no RAM
limit is invented: the banner states only what the page knows for certain (file counts, on-disk text size when known,
and any repeated copies of one folder tree).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SCAN_BASE_MEMORY_BYTES` {#symbol-scan_base_memory_bytes}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L28)

##### `SCAN_BASE_MEMORY_BYTES` — Summary
Fixed baseline live heap for tree-sitter WebAssembly and the TypeScript runtime (bytes).

#### `BYTES_PER_READABLE_FILE` {#symbol-bytes_per_readable_file}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L30)

##### `BYTES_PER_READABLE_FILE` — Summary
Estimated combined live heap (worker scan + opened graph) per readable source file (bytes).

#### `BYTES_PER_OTHER_KEPT_FILE` {#symbol-bytes_per_other_kept_file}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L32)

##### `BYTES_PER_OTHER_KEPT_FILE` — Summary
Estimated combined live heap per non-readable kept file (unsupported or media, bytes).

#### `LARGE_READABLE_THRESHOLD` {#symbol-large_readable_threshold}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L35)

##### `LARGE_READABLE_THRESHOLD` — Summary
Readable-file threshold above which scanning in a browser tab warrants a calm heads-up even without copies.

#### `LARGE_KEPT_THRESHOLD` {#symbol-large_kept_threshold}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L37)

##### `LARGE_KEPT_THRESHOLD` — Summary
Total kept-file threshold above which scanning in a browser tab warrants a calm heads-up even without copies.

#### `TIGHT_HEAP_SHARE` {#symbol-tight_heap_share}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L39)

##### `TIGHT_HEAP_SHARE` — Summary
Share of a reported browser heap limit at which a medium-to-large scan becomes tight (e.g. weak 1–2 GB tabs).

#### `MIN_WARN_READABLE_FILES` {#symbol-min_warn_readable_files}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L41)

##### `MIN_WARN_READABLE_FILES` — Summary
Minimum readable files before tight-heap-share or repeated-copy warnings appear (keeps small repos quiet).

#### `HIGH_RISK_HEAP_SHARE` {#symbol-high_risk_heap_share}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L43)

##### `HIGH_RISK_HEAP_SHARE` — Summary
Share of a reported browser heap limit at which a scan risks running out of memory in the tab.

#### `DuplicateCopyGroup` {#symbol-duplicatecopygroup}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L74)

##### `DuplicateCopyGroup` — Summary
One group of disjoint folders that repeat the same subtree of relative file paths.

#### `LargeFolderWarningInput` {#symbol-largefolderwarninginput}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L90)

##### `LargeFolderWarningInput` — Summary
Input to {@link evaluateLargeFolderWarning}.

#### `LargeFolderWarning` {#symbol-largefolderwarning}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L104)

##### `LargeFolderWarning` — Summary
Evaluated warning state for the Option B banner on the leave-out screen.

#### `readBrowserHeapLimit` {#symbol-readbrowserheaplimit}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L135)
- Parameters: `perf`: `PerformanceWithMemory`

##### `readBrowserHeapLimit` — Summary
Reads Chromium's per-tab JavaScript heap limit when exposed, or returns `null` in browsers that do not report it.
Never invents or guesses a ceiling.

#### `estimateScanMemoryBytes` {#symbol-estimatescanmemorybytes}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L143)

##### `estimateScanMemoryBytes` — Summary
Estimates combined working memory (worker scan + opened graph) in bytes from kept file counts.

#### `formatMemorySize` {#symbol-formatmemorysize}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L150)

##### `formatMemorySize` — Summary
Formats a byte count cleanly for human prose (`"850 MB"` below 1 GiB, `"1.6 GB"` at or above 1 GiB).

#### `detectDuplicateTreeCopies` {#symbol-detectduplicatetreecopies}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L191)
- Returns: [`DuplicateCopyGroup`](#symbol-duplicatecopygroup)[]

##### `detectDuplicateTreeCopies` — Summary
Detects disjoint folder roots (depth 1..4) that repeat the same codebase tree by relative file path.

A pair of non-nested folders matches only when:
- each holds at least 200 kept files and at least 150 readable files,
- they share at least 65% of the smaller folder's relative paths and at least 50% of their union (Jaccard), and
- their shared paths span at least 2 distinct relative subdirectories (ruling out flat layer/provider folders).

Only clusters whose extra copies account for at least 500 readable files AND at least 25% of all readable files in
the scanned folder are returned, sorted by largest readable-file savings first.

#### `evaluateLargeFolderWarning` {#symbol-evaluatelargefolderwarning}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/large-folder-warning.ts#L400)
- Returns: [`LargeFolderWarning`](#symbol-largefolderwarning)
- Parameters: `input`: [`LargeFolderWarningInput`](#symbol-largefolderwarninginput)

##### `evaluateLargeFolderWarning` — Summary
Evaluates whether the leave-out screen should display the Option B large-folder warning banner, and builds the
honest plain-language message and optional `"Keep one copy"` action.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.hasReader`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-hasreader)
<!-- LIVE-DOC:END Dependencies -->

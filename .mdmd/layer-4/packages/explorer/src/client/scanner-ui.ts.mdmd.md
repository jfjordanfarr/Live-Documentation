# `packages/explorer/src/client/scanner-ui.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/scanner-ui.ts`
- File Bytes: 133076
- Generated At: 2026-12-08T20:42:23.114Z

## Authored
### Purpose
Client UI and browser host (`FileHost` + lazy `GrammarHost` over inlined gzipped `.wasm` blocks) for the self-contained scanning HTML page. Implements the blank welcome screen (Pick Folder, Drop Folder, Choose Folder, Open `.fpk`), the three-column one-list leave-out screen powered by `leaveOutModel.ts`, live plain-English scan progress (`Listing Files...`, `Reading File Text...`, `Saving...`), the five trust-moment security guarantees, seamless Explorer handoff, and the Save Copy dialog (Filled HTML, Blank Scanner HTML, `.fpk`, `.gitignore`).

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`). Uses zero Node builtins, zero emoji, and only Explorer palette tokens.

The leave-out screen is drawn while its walk of the folder goes (since 2026-12-03), and since 2026-12-04 nothing a person can press moves under their pointer while it does ([the day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)). Its lists are drawn into the rows already on screen (`drawInto`), so a button pressed or focused stays the same button across a part; each list remembers the order its rows were drawn in and keeps it while the walk goes and while the hand is on its column (the pointer over it, or the keyboard's focus in it), new rows coming after the rest; Will Be Read shows a folder's row from the moment its parent is listed, by name, its count filling in; a list takes its order by size once the walk has ended and the hand is away, its rows gliding there. A listener on a drawn node must depend only on what the node's key names, since the node kept is the first one drawn.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Browser-native single-file scanning UI: Welcome screen, one-list Leave-Out editor, live Scanning Progress view,
Explorer sidebar Scan Bar, and Save Copy modal.

Runs directly on `file://` with zero Node stand-ins and zero network requests:
- Tree-sitter runtime & language grammars inflate lazily on first use from gzipped base64 `<script data-grammar>`
  data blocks via `DecompressionStream("gzip")`.
- Supports all three browser folder entry mechanisms (File System Access API `showDirectoryPicker`, drag-and-drop
  with `getAsFileSystemHandle` + `webkitGetAsEntry` fallback, and `<input type="file" webkitdirectory>`) plus
  opening a saved `.fpk` scan directly.
- Drives leave-out selection from `@live-documentation/engine/tooling/leaveOutModel` (`createLeaveOutSession`),
  runs `runLiveDocs` from `@live-documentation/generator/generatorCore` with `storedForm.skipMarkdownOutput: true` in a
  worker made from the page's verified worker block (`scan-worker-entry.ts`, `worker-block.ts`), verifies the emitted
  bytes via `hydrateStoredScan`, and hands off to the Explorer.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScannerUiState` {#symbol-scanneruistate}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L62)

##### `ScannerUiState` — Summary
High-level UI phase of the single-file scanning page.

#### `OpenExplorerPayload` {#symbol-openexplorerpayload}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L65)

##### `OpenExplorerPayload` — Summary
Result passed when the scanning page hands off a verified scan to the Explorer.

#### `LiveDocsScannerHandle` {#symbol-livedocsscannerhandle}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L80)

##### `LiveDocsScannerHandle` — Summary
Diagnostic handle exposed on `window.__liveDocsScanner` for browser verification.

#### `ScannerControllerOptions` {#symbol-scannercontrolleroptions}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L96)

##### `ScannerControllerOptions` — Summary
Configuration for {@link createScannerController}.

#### `ScannerController` {#symbol-scannercontroller}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L110)

##### `ScannerController` — Summary
Controller returned by {@link createScannerController}.

#### `FileHandleLike` {#symbol-filehandlelike}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L128)

##### `FileHandleLike` — Summary
Narrow interface matching `FileSystemFileHandle` for browser folder adapters.

#### `DirectoryHandleLike` {#symbol-directoryhandlelike}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L135)

##### `DirectoryHandleLike` — Summary
Narrow interface matching `FileSystemDirectoryHandle` for browser folder adapters.

#### `WebkitEntryLike` {#symbol-webkitentrylike}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L148)

##### `WebkitEntryLike` — Summary
Narrow interface matching `FileSystemEntry` from `webkitGetAsEntry()`.

#### `WebkitFileEntryLike` {#symbol-webkitfileentrylike}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L155)
- Extends: [`WebkitEntryLike`](#symbol-webkitentrylike)

##### `WebkitFileEntryLike` — Summary
Narrow interface matching `FileSystemFileEntry` from `webkitGetAsEntry()`.

#### `WebkitDirectoryReaderLike` {#symbol-webkitdirectoryreaderlike}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L161)

##### `WebkitDirectoryReaderLike` — Summary
Narrow interface matching `FileSystemDirectoryReader` from `webkitGetAsEntry()`.

#### `WebkitDirectoryEntryLike` {#symbol-webkitdirectoryentrylike}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L166)
- Extends: [`WebkitEntryLike`](#symbol-webkitentrylike)

##### `WebkitDirectoryEntryLike` — Summary
Narrow interface matching `FileSystemDirectoryEntry` from `webkitGetAsEntry()`.

#### `KEPT_WORDS` {#symbol-kept_words}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L352)

##### `KEPT_WORDS` — Summary
The leave-out screen's words for what becomes of the files it keeps, in one place. A kind of file no reader handles
yet is "unsupported": the owner took "not read" for "left out" three times on 2026-12-03 and said of "unsupported"
"Yes! That helps so much!" (Turn 14). The count and the sentence under the pointer are the Explorer's own
(`UNSUPPORTED_COUNT` and `UNSUPPORTED_SENTENCE` in `panels/sources-facts.ts`), so the page that makes a scan and the Explorer
that shows it say the same thing: one kind's row names it as the Explorer's card does ("Live Documentation cannot
read .yml files yet."), and the totals, which gather every such kind, say "these kinds of files".

#### `createPageGrammars` {#symbol-createpagegrammars}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L535)
- Returns: [`GrammarHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-grammarhost)

##### `createPageGrammars` — Summary
Lazily inflates gzipped base64 tree-sitter `.wasm` payloads embedded in `<script data-grammar="...">` blocks.

#### `FolderAdapter` {#symbol-folderadapter}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L560)

##### `FolderAdapter` — Summary
Browser folder adapter pairing a leave-out source with a {@link FileHost}.

#### `createDirectoryHandleAdapter` {#symbol-createdirectoryhandleadapter}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L649)
- Returns: [`FolderAdapter`](#symbol-folderadapter)
- Parameters: `root`: [`DirectoryHandleLike`](#symbol-directoryhandlelike); `grammars`: [`GrammarHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-grammarhost)

##### `createDirectoryHandleAdapter` — Summary
Lazy `FileSystemDirectoryHandle` adapter (File System Access API `showDirectoryPicker` & modern drag-and-drop).

##### `createDirectoryHandleAdapter` — Remarks
Each folder is listed once, and the listing is kept: the leave-out screen's walk and the scan's own walk are both
answered from it (until 2026-12-03 the scan listed the whole folder again, 450 s slowed on 103,534 files, 292 of them
at "Listing Files... (0)"). What a single listing gets wrong: a file added to the folder after it was listed is not
scanned, and one deleted since is read and fails as a file the scan could not map; the scan is of the folder the
person saw on the leave-out screen. When a folder is listed, its subfolders are listed ahead, a few at once
({@link LISTING_AT_ONCE}), since the walk that asked will almost always enter them; a folder the list leaves out is so
listed at most once and its own subfolders never. Only folders not yet listed keep a handle: a file is found from the
top by its folders' names and its own when it is read, where a handle was kept for every file and every folder
(103,534 and 64,504 of them, 2026-12-03). The count of
files listed so far is what "Listing Files... (n)" says.

#### `createWebkitDirectoryAdapter` {#symbol-createwebkitdirectoryadapter}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L829)
- Returns: [`FolderAdapter`](#symbol-folderadapter)
- Parameters: `rootEntry`: [`WebkitDirectoryEntryLike`](#symbol-webkitdirectoryentrylike); `grammars`: [`GrammarHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-grammarhost)

##### `createWebkitDirectoryAdapter` — Summary
Lazy `webkitGetAsEntry()` directory adapter (fallback for drag-and-drop when `getAsFileSystemHandle` is absent).
Loops `reader.readEntries` until an empty batch so Chromium directories with >100 entries are never truncated.

#### `createFileListAdapter` {#symbol-createfilelistadapter}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L980)
- Parameters: `fileList`: `FileList`; `grammars`: [`GrammarHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-grammarhost)

##### `createFileListAdapter` — Summary
`<input type="file" webkitdirectory>` adapter: indexes paths up front from `webkitRelativePath` without eagerly
loading file bytes into memory; reads bytes lazily on `host.read()` / `host.head()` and reads `.gitignore`/`.tfignore`
lazily on `source.text()`.

#### `SCAN_WORDS` {#symbol-scan_words}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L1112)

##### `SCAN_WORDS` — Summary
The words the page says while it works, in one place. "Listing Files...", "Reading File Text..." and "Saving..." are
the owner's (2026-11-21); "Connecting Files..." (the second pass, which reads each file's references against the
tables the first pass built) and "Opening Map..." (the stored form read back and the Explorer drawn) are the root's
words of 2026-12-03, the owner's to change. Each pass has words of its own, so that no count starts again under the
same words, as the first pass's did under the second's until 2026-12-03.

#### `SCAN_BAR` {#symbol-scan_bar}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L1126)

##### `SCAN_BAR` — Summary
Where each stage of a scan starts and ends on the one bar, which runs once from empty to full across the whole scan.
The shares are the stages' times on DNN Platform (10,776 files, .NET Framework, the nearest public code to the
owner's) with the processor slowed four times, 2026-12-03: listing 0.8 s, reading 171 s, connecting 96 s, saving
5.3 s, opening 9.2 s, of 283 s.

#### `formatScanProgress` {#symbol-formatscanprogress}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L1140)
- Parameters: `event`: [`ScanProgressEvent`](../../../generator/src/generatorCore.ts.mdmd.md#symbol-scanprogressevent)

##### `formatScanProgress` — Summary
Formats a {@link ScanProgressEvent} in the owner's plain phrases, with where the whole scan stands on the bar.

#### `NOT_LOOKED_INSIDE` {#symbol-not_looked_inside}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L1155)

##### `NOT_LOOKED_INSIDE` — Summary
The reason a scan's record gives for folders it left out whole without ever listing them, after the rule's own.

#### `createScannerController` {#symbol-createscannercontroller}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scanner-ui.ts#L1195)
- Returns: [`ScannerController`](#symbol-scannercontroller)
- Parameters: `options`: [`ScannerControllerOptions`](#symbol-scannercontrolleroptions)

##### `createScannerController` — Summary
Creates the controller for the single-file browser scanning page, owning the Welcome screen, the one-list Leave-Out
editor, live Scanning Progress, the Explorer sidebar Scan Bar, and the Save Copy modal.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `LeftOut` (type-only)
- [`liveDocumentationConfig.hasReader`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-hasreader)
- [`liveDocumentationConfig.isMediaAsset`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-ismediaasset)
- [`enginePath`](../../../engine/src/tooling/enginePath.ts.mdmd.md#symbol-enginepath)
- [`leaveOutModel.KeptFolderNode`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-keptfoldernode) (type-only)
- [`leaveOutModel.LeaveOutEntry`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutentry) (type-only)
- [`leaveOutModel.LeaveOutEvaluation`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutevaluation) (type-only)
- [`leaveOutModel.LeaveOutGroup`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutgroup) (type-only)
- [`leaveOutModel.LeaveOutLineGroup`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutlinegroup) (type-only)
- [`leaveOutModel.LeaveOutSession`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutsession) (type-only)
- [`leaveOutModel.LeaveOutSource`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutsource) (type-only)
- [`leaveOutModel.OWN_OUTPUT`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-own_output)
- [`leaveOutModel.actingLineCount`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-actinglinecount)
- [`leaveOutModel.asWalkedWhole`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-aswalkedwhole)
- [`leaveOutModel.blocksOf`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-blocksof)
- [`leaveOutModel.byKind`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-bykind)
- [`leaveOutModel.createLeaveOutSession`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-createleaveoutsession)
- [`leaveOutModel.createMemoryLeaveOutSource`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-creatememoryleaveoutsource)
- [`leaveOutModel.filePattern`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-filepattern)
- [`leaveOutModel.folderPattern`](../../../engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-folderpattern)
- [`sourceText.decodeSourceText`](../../../engine/src/tooling/sourceText.ts.mdmd.md#symbol-decodesourcetext)
- [`workspaceFiles.FileHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.FolderEntries`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-folderentries) (type-only)
- [`workspaceFiles.GrammarHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-grammarhost) (type-only)
- [`clipboard.writeClipboard`](./copy/clipboard.ts.mdmd.md#symbol-writeclipboard)
- [`large-folder-warning.DuplicateCopyGroup`](./large-folder-warning.ts.mdmd.md#symbol-duplicatecopygroup) (type-only)
- [`large-folder-warning.evaluateLargeFolderWarning`](./large-folder-warning.ts.mdmd.md#symbol-evaluatelargefolderwarning)
- [`large-folder-warning.readBrowserHeapLimit`](./large-folder-warning.ts.mdmd.md#symbol-readbrowserheaplimit)
- [`sources-facts.UNSUPPORTED`](./panels/sources-facts.ts.mdmd.md#symbol-unsupported)
- [`sources-facts.UNSUPPORTED_COUNT`](./panels/sources-facts.ts.mdmd.md#symbol-unsupported_count)
- [`sources-facts.UNSUPPORTED_SENTENCE`](./panels/sources-facts.ts.mdmd.md#symbol-unsupported_sentence)
- [`scan-worker.ScanRequest`](./scan-worker.ts.mdmd.md#symbol-scanrequest) (type-only)
- [`scan-worker.WorkerNews`](./scan-worker.ts.mdmd.md#symbol-workernews) (type-only)
- [`scan-worker.answerFrom`](./scan-worker.ts.mdmd.md#symbol-answerfrom)
- [`stored-scan.EmbeddedScanMeta`](./stored-scan.ts.mdmd.md#symbol-embeddedscanmeta) (type-only)
- [`stored-scan.hydrateStoredScan`](./stored-scan.ts.mdmd.md#symbol-hydratestoredscan)
- [`stored-scan.serializeSelfContainedHtml`](./stored-scan.ts.mdmd.md#symbol-serializeselfcontainedhtml)
- [`worker-block.checkedBlock`](./worker-block.ts.mdmd.md#symbol-checkedblock)
- [`worker-block.grammarBlockKey`](./worker-block.ts.mdmd.md#symbol-grammarblockkey)
- [`worker-block.grammarBlockSelector`](./worker-block.ts.mdmd.md#symbol-grammarblockselector)
- [`worker-block.unpackedBlock`](./worker-block.ts.mdmd.md#symbol-unpackedblock)
- [`StaticExplorerData`](../shared/staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata) (type-only)
- [`template.sidebar`](../shared/template.html.mdmd.md#symbol-sidebar)
- [`generatorCore.ScanProgressEvent`](../../../generator/src/generatorCore.ts.mdmd.md#symbol-scanprogressevent) (type-only)
<!-- LIVE-DOC:END Dependencies -->

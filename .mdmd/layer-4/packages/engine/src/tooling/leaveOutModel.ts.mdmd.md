# `packages/engine/src/tooling/leaveOutModel.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/tooling/leaveOutModel.ts`
- Generated At: 2026-11-25T06:09:15.576Z

## Authored
### Purpose
Productized, zero-Node-import one-list leave-out session model shared between the browser scanning page and the CLI twin. Evaluates patterns against a folder listing with O(1) immutable bottom-up folder rollups and an iterative cached walk so editing the list stays responsive (~15 ms) even on 100,000-file trees.

### Notes
Promoted on `day/2026-11-25` (Turn 4, Track 3; see `2026-11-25.1.record.md`) from the November 21 probe (`Probes/leave-out/choice/model.mjs` and `as-text.ts`), fixing the two root causes of the original `~8 s` latency (re-walking pruned subtrees and per-folder microtask overhead).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OWN_OUTPUT` {#symbol-own_output}
- Type: const
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L38)

##### `OWN_OUTPUT` — Summary
The tool's own default output folder, never scanned.

#### `LeaveOutEntryKind` {#symbol-leaveoutentrykind}
- Type: type
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L41)

##### `LeaveOutEntryKind` — Summary
Entry kind reported by a {@link LeaveOutSource}.

#### `LeaveOutEntry` {#symbol-leaveoutentry}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L44)

##### `LeaveOutEntry` — Summary
One immediate child of a folder reported by a {@link LeaveOutSource}.

#### `LeaveOutSource` {#symbol-leaveoutsource}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L55)

##### `LeaveOutSource` — Summary
Folder and small-text-file provider for {@link createLeaveOutSession}.

Implemented over a disk `FileHost` ({@link createFileHostLeaveOutSource}), an in-memory pre-listed tree
({@link createMemoryLeaveOutSource}), a browser `FileSystemDirectoryHandle`, or an `<input webkitdirectory>` list.

#### `PrunedFolderEntry` {#symbol-prunedfolderentry}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L76)

##### `PrunedFolderEntry` — Summary
One folder left out whole by a line of the list or a fixed rule.

#### `LeaveOutGroup` {#symbol-leaveoutgroup}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L89)

##### `LeaveOutGroup` — Summary
Shared summary of what one line or fixed rule leaves out.

#### `LeaveOutLineGroup` {#symbol-leaveoutlinegroup}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L99)
- Extends: [`LeaveOutGroup`](#symbol-leaveoutgroup)

##### `LeaveOutLineGroup` — Summary
Files and folders left out by a specific line of the list.

#### `LeaveOutFixedGroup` {#symbol-leaveoutfixedgroup}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L105)
- Extends: [`LeaveOutGroup`](#symbol-leaveoutgroup)

##### `LeaveOutFixedGroup` — Summary
Files and folders left out by an always-on rule (`version control` or `own output`).

#### `KeptFolderNode` {#symbol-keptfoldernode}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L111)

##### `KeptFolderNode` — Summary
Kept folder tree node with kept file counts rolled up from descendants.

#### `FoundIgnoreFile` {#symbol-foundignorefile}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L121)

##### `FoundIgnoreFile` — Summary
An ignore file discovered in an entered folder, offered to the person to use, add, or ignore.

#### `NegationNote` {#symbol-negationnote}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L128)

##### `NegationNote` — Summary
A `!` negation line that could name files beneath one or more folders left out whole.

#### `LeaveOutTotals` {#symbol-leaveouttotals}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L135)

##### `LeaveOutTotals` — Summary
Top-level counts for an evaluation.

#### `LeaveOutTimings` {#symbol-leaveouttimings}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L144)

##### `LeaveOutTimings` — Summary
Timing breakdown for an evaluation pass.

#### `LeaveOutEvaluation` {#symbol-leaveoutevaluation}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L154)

##### `LeaveOutEvaluation` — Summary
Complete result of evaluating the current one-list leave-out rules against a source.

#### `LeaveOutProgress` {#symbol-leaveoutprogress}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L172)

##### `LeaveOutProgress` — Summary
Progress update reported periodically during a long evaluation walk.

#### `EvaluateOptions` {#symbol-evaluateoptions}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L178)

##### `EvaluateOptions` — Summary
Options for {@link LeaveOutSession.evaluate}.

#### `FoundIgnoreChoice` {#symbol-foundignorechoice}
- Type: type
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L186)

##### `FoundIgnoreChoice` — Summary
Choice taken on discovered `.gitignore` / `.tfignore` files.

#### `ApplyIgnoreFilesOptions` {#symbol-applyignorefilesoptions}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L189)

##### `ApplyIgnoreFilesOptions` — Summary
Options for {@link LeaveOutSession.applyIgnoreFiles}.

#### `ApplyIgnoreFilesResult` {#symbol-applyignorefilesresult}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L195)

##### `ApplyIgnoreFilesResult` — Summary
Result of applying a choice on discovered ignore files.

#### `ProposedStartingList` {#symbol-proposedstartinglist}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L204)

##### `ProposedStartingList` — Summary
Evidence-based starting-list proposals generated from the source's folders.

#### `ListPreview` {#symbol-listpreview}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L212)

##### `ListPreview` — Summary
Preview of how many currently known files a candidate pattern list would leave out.

#### `LeaveOutExplanation` {#symbol-leaveoutexplanation}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L219)

##### `LeaveOutExplanation` — Summary
Plain-language and structured explanation of why a single path is kept or left out.

#### `ListBlock` {#symbol-listblock}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L232)

##### `ListBlock` — Summary
One heading-delimited block of the list text (lines `first`..`last`, 1-based inclusive).

#### `LeaveOutSessionSnapshot` {#symbol-leaveoutsessionsnapshot}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L239)

##### `LeaveOutSessionSnapshot` — Summary
Read-only snapshot of a {@link LeaveOutSession}'s current state.

#### `LeaveOutSessionOptions` {#symbol-leaveoutsessionoptions}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L252)

##### `LeaveOutSessionOptions` — Summary
Options for {@link createLeaveOutSession}.

#### `LeaveOutSession` {#symbol-leaveoutsession}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L265)

##### `LeaveOutSession` — Summary
Stateful one-list leave-out session shared by the scanning page and CLI twin.

#### `FormatLeaveOutSummaryOptions` {#symbol-formatleaveoutsummaryoptions}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L301)

##### `FormatLeaveOutSummaryOptions` — Summary
Options for {@link formatLeaveOutSummary}.

#### `folderPattern` {#symbol-folderpattern}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L337)

##### `folderPattern` — Summary
A path naming one folder from the top, by git's rules, with wildcard/comment characters escaped.

#### `filePattern` {#symbol-filepattern}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L342)

##### `filePattern` — Summary
A path naming one file from the top, by git's rules, with wildcard/comment characters escaped.

#### `kindOf` {#symbol-kindof}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L347)

##### `kindOf` — Summary
The kind of a file: its lower-cased extension, or `"(no extension)"`.

#### `actingLineCount` {#symbol-actinglinecount}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L358)

##### `actingLineCount` — Summary
Counts lines in the list that act: neither blank nor comments.

#### `blocksOf` {#symbol-blocksof}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L368)
- Returns: [`ListBlock`](#symbol-listblock)[]

##### `blocksOf` — Summary
Splits the list into `###` heading blocks (lines above the first heading form the first block with empty title).

#### `byKind` {#symbol-bykind}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L382)

##### `byKind` — Summary
What will be read, grouped by file kind, largest first.

#### `totals` {#symbol-totals}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L392)
- Returns: [`LeaveOutTotals`](#symbol-leaveouttotals)

##### `totals` — Summary
Computes top-level totals from an evaluation result's `kept`, `lines`, and `fixed` groups.

#### `createFileHostLeaveOutSource` {#symbol-createfilehostleaveoutsource}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L411)
- Returns: [`LeaveOutSource`](#symbol-leaveoutsource)

##### `createFileHostLeaveOutSource` — Summary
Adapts an engine {@link FileHost} at `workspaceRoot` into a {@link LeaveOutSource}.

Uses `enginePath` only (zero Node imports), so it works over both `NODE_FILE_HOST` and browser hosts.

#### `createMemoryLeaveOutSource` {#symbol-creatememoryleaveoutsource}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L446)
- Returns: [`LeaveOutSource`](#symbol-leaveoutsource)

##### `createMemoryLeaveOutSource` — Summary
Creates an in-memory {@link LeaveOutSource} from a flat list of workspace-relative file paths and optional file texts.

Useful for `<input webkitdirectory>` listings, unit tests, and synthetic large-tree benchmarks.

#### `createLeaveOutSession` {#symbol-createleaveoutsession}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L1150)
- Returns: [`LeaveOutSession`](#symbol-leaveoutsession)
- Parameters: `options`: [`LeaveOutSessionOptions`](#symbol-leaveoutsessionoptions)

##### `createLeaveOutSession` — Summary
Creates a stateful one-list leave-out session managing list text, case setting, undo/redo, ignore-file
discovery & actions (`use` / `add` / `ignore`), starting-list proposals, fast incremental evaluation with
superseding cancellation, and path explanations.

#### `formatLeaveOutSummary` {#symbol-formatleaveoutsummary}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/leaveOutModel.ts#L1504)
- Parameters: `result`: [`LeaveOutEvaluation`](#symbol-leaveoutevaluation); `options`: [`FormatLeaveOutSummaryOptions`](#symbol-formatleaveoutsummaryoptions)

##### `formatLeaveOutSummary` — Summary
Formats a {@link LeaveOutEvaluation} as the plain-text twin of the scanning page's leave-out preview:
discovered ignore files, totals, left-out breakdown by `###` block and line (highlighting reader-read code kinds),
and kept files by kind and top folder.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.LIVE_DOCUMENTATION_SOURCE_FILE_NAMES`](../config/liveDocumentationConfig.ts.mdmd.md#symbol-live_documentation_source_file_names)
- [`liveDocumentationConfig.hasReader`](../config/liveDocumentationConfig.ts.mdmd.md#symbol-hasreader)
- [`enginePath.path`](./enginePath.ts.mdmd.md)
- [`leaveOut.DecidingLine`](./leaveOut.ts.mdmd.md#symbol-decidingline) (type-only)
- [`LeaveOut`](./leaveOut.ts.mdmd.md#symbol-leaveout-interface) (type-only)
- [`leaveOut.ProposedLine`](./leaveOut.ts.mdmd.md#symbol-proposedline) (type-only)
- [`leaveOut.fromGitignores`](./leaveOut.ts.mdmd.md#symbol-fromgitignores)
- [`leaveOut.fromTfignores`](./leaveOut.ts.mdmd.md#symbol-fromtfignores)
- [`leaveOut`](./leaveOut.ts.mdmd.md#symbol-leaveout-function)
- [`leaveOut.proposeLines`](./leaveOut.ts.mdmd.md#symbol-proposelines)
- [`sourceText.decodeSourceText`](./sourceText.ts.mdmd.md#symbol-decodesourcetext)
- [`workspaceFiles.FileHost`](./workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
<!-- LIVE-DOC:END Dependencies -->

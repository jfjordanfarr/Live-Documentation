# `packages/engine/src/tooling/workspaceFiles.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/tooling/workspaceFiles.ts`
- File Bytes: 21696
- Generated At: 2026-12-09T00:01:19.949Z

## Authored
### Purpose
Makes a scan read each file once. The generator builds the run's reads over the host that runs the engine (the disk under Node, a picked folder in a page) and hands them to every reader on the file index it already hands them; a reader asks `readSourceText(path, fileIndex)`, and every later ask for the same file (another reader's table, the test of whether it is binary, the count of how its text was decoded) is answered from that one read, decoded once. For example, a C# file in DNN's Library was read five times in one scan before, and is read once now.

### Notes
- Written on 2026-11-22, the third step of [the road to one engine for a page and a command line](../../../../../layer-3/engine-and-hosts.mdmd.md#6-the-road), where the measures before and after are. The owner's reason, 2026-11-21: a weak machine at work, so that reading each file once matters ([the record, Turn 2](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#turn-2)).
- The reads ride on the file index rather than on an object of their own, because the index already is the run's one object: every reader already receives it, and every table a reader builds from many files is already kept by it (`WeakMap`s keyed by it), so what is kept of a run dies with the run.
- A failed read is not kept: the reader that asked meets the failure and reads it as the machine's or the file's (`throwIfMachineFailure`, `sourceText.ts`), and the next to ask reads again, as every reader did before. So a failure of the machine's that passes costs the reader that met it alone, and nothing about failures changed with this module (the generator's test of a file whose reading throws in the index pass alone holds it).
- What a run keeps of each file read whole: its reading (its text, or why it is not text) and its first bytes, up to the binary test's measure. A file never read whole (a picture, a font) is asked of the host for its first bytes alone.
- The first bytes are copied, never cut with `slice`: on Node's `Buffer` that is a view of the same memory, and until it was found later on 2026-11-22 every kept head held its whole file, about 250 MB at the peak of a scan of the whole of DNN. A unit case fails on the view.
- On 2026-11-22 a budget on what a run keeps was built at root's ruling, and deleted the same day. Past the budget, a file was held only until the next was read. Measured under Node on the whole of DNN and in a page slowed four times on its Library, no budget moved the time beyond the machine's noise or the peak beyond its spread ([the measurements](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/engine-hosts/README.md#2026-11-22-last-the-budget-measured-in-a-slowed-page-and-deleted)). Every file read whole is kept for the run.
- Extended on 2026-11-24 for Step 5 of [the road to one engine for a page and a command line](../../../../../layer-3/engine-and-hosts.mdmd.md#6-the-road): `FileHost` now also supplies `entries(folder)` returning sorted `FolderEntries` (`files`, `folders`, and optional `linkedFolders`) so the pure walker (`workspaceWalk.ts`) lists workspaces through the host without `glob`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The one way a scan's readers get a file's bytes: through the host that runs the engine, once per file per run,
decoded once by the one reading step.

Written 2026-11-22, the third step of the road to one engine for a page and a command line
(`.mdmd/layer-3/engine-and-hosts.mdmd.md`, section 6). Until then each file was read three to five times in one
scan, each reader opening it from Node's disk for itself: the index pass to learn its symbols, the generator to test
whether it is binary and again to say how its text was decoded, its own reader, and the readers whose tables are
built from many files (C#'s types, a project's reach, PowerShell's definitions), each with a read of its own.

The host answers two questions, so that a disk and a folder picked in a page can each answer them: a file's bytes,
and its first bytes, for a file that may be binary and need not be read whole. The engine keeps, for the run, what
each whole read decoded to and its first bytes, so that every reader that asks again, and the binary test, is
answered from it. A read that fails is not kept: its failure goes to the reader that asked, which reads it as the
machine's or the file's (`throwIfMachineFailure`), and the next to ask reads again, as every reader did before, so
that a failure of the machine's that passes (too many open files at one moment) costs that reader alone. The
generator hands these reads to every reader on the file index it already hands them (`WorkspaceFileIndex`), which is
the run's own: what is kept dies with the run.

Nothing here reads a disk: the host does.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `FolderEntries` {#symbol-folderentries}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L29)

##### `FolderEntries` — Summary
A folder's immediate entries, by name, sorted: its files (links to files included), its real subfolders, and any links to folders.

#### `PathKind` {#symbol-pathkind}
- Type: type
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L37)

##### `PathKind` — Summary
What lies at a path: a file, or a folder.

#### `FolderChildren` {#symbol-folderchildren}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L40)

##### `FolderChildren` — Summary
A folder's entries by name: its files, and its folders.

#### `DiskFallback` {#symbol-diskfallback}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L51)

##### `DiskFallback` — Summary
Process-level disk fallback registered by Node entry points (`registerNodeDiskFallback` in `nodeHost.ts`) for
standalone reader calls that omit a run's `WorkspaceFileIndex` / `WorkspaceReads` (such as adapter unit tests and
standalone CLI/oracle tools). Browser scans never register a disk fallback and never bundle `nodeHost.ts`
(Step 9 of `.mdmd/layer-3/engine-and-hosts.mdmd.md`).

#### `setDiskFallback` {#symbol-setdiskfallback}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L69)
- Parameters: `fallback`: [`DiskFallback`](#symbol-diskfallback)

##### `setDiskFallback` — Summary
Registers (or clears) the standalone disk fallback used when a reader is called without a run's `FileHost`/`fileIndex`.

#### `getDiskFallback` {#symbol-getdiskfallback}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L74)
- Returns: [`DiskFallback`](#symbol-diskfallback)

##### `getDiskFallback` — Summary
Returns the currently registered {@link DiskFallback}, if any.

#### `requireDiskFallback` {#symbol-requirediskfallback}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L79)
- Returns: [`DiskFallback`](#symbol-diskfallback)

##### `requireDiskFallback` — Summary
Returns the active {@link DiskFallback} or throws a clear diagnostic telling the caller to pass the run's `fileIndex`/`reads` or register Node's fallback.

#### `GrammarHost` {#symbol-grammarhost}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L90)

##### `GrammarHost` — Summary
Provides the tree-sitter WebAssembly runtime and compiled language grammars as raw bytes.

#### `GitIgnoreAnswer` {#symbol-gitignoreanswer}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L98)

##### `GitIgnoreAnswer` — Summary
What git says of a list of paths: which it ignores, which it cannot judge, and which lie in no repository.

#### `GitIgnores` {#symbol-gitignores}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L116)

##### `GitIgnores` — Summary
Git's word on what it ignores in a workspace, from one listing.

#### `GitUnanswered` {#symbol-gitunanswered}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L128)

##### `GitUnanswered` — Summary
Why git gave no listing of what it ignores in a folder that lies in a repository.

#### `GitHost` {#symbol-githost}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L134)

##### `GitHost` — Summary
Optional version-control port supplied by hosts that can run git (such as Node); omitted in browser pages.

#### `OutputSink` {#symbol-outputsink}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L147)

##### `OutputSink` — Summary
Host port for reading, listing, writing, and pruning generated Live Docs and the derived graph index
(Step 6 of `.mdmd/layer-3/engine-and-hosts.mdmd.md`). Under Node, backed by disk (`NODE_OUTPUT_SINK`);
in a browser page, backed by an in-memory map without touching any `node:fs` stand-in.

#### `ScansAboveFn` {#symbol-scansabovefn}
- Type: type
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L164)

##### `ScansAboveFn` — Summary
Checks ancestor folders above `workspaceRoot` for outer scans. Returns the outer scan folders when the host can
inspect ancestors (Node), or `undefined` when the host cannot see above the workspace (a browser page).

#### `FileHost` {#symbol-filehost}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L178)

##### `FileHost` — Summary
What runs the engine gives it of a workspace: a file's bytes, its first bytes, a folder's entries, and optional
ports for grammars, git, ancestor scans, and generated-doc output. Paths are absolute, as the readers hold them.

The engine runs on a thread of its own wherever it runs: Node's, or a worker's in the scanning page
(`scan-worker.ts`), which asks the page for what it reads. From 2026-12-03 to 2026-12-04 a host whose thread was also
a page's offered a `pause` that the engine called between one file and the next; one file's read still held the page
for seconds, so the page's scan moved to a worker and the turns went.

#### `SourceReadingMeta` {#symbol-sourcereadingmeta}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L202)

##### `SourceReadingMeta` — Summary
Scalar reading metadata for one file read whole through {@link WorkspaceReads}.

#### `WorkspaceReads (interface)` {#symbol-workspacereads-interface}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L213)

##### `WorkspaceReads (interface)` — Summary
A run's reads: each file read once through the host, decoded once, and kept for the run.

#### `BinaryTest` {#symbol-binarytest}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L230)

##### `BinaryTest` — Summary
The run's one test of whether a file is binary, over its first `bytes` bytes (`isBinaryContent` in `archetype.ts`).

#### `ReadsWatch` {#symbol-readswatch}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L236)

##### `ReadsWatch` — Summary
What a run's reads tell of themselves as they go.

#### `canonicalTextBytes` {#symbol-canonicaltextbytes}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L269)

##### `canonicalTextBytes` — Summary
Canonical LF-normalized byte length of a non-binary text file: subtracts the carriage-return byte(s) of every CRLF
line break so LF and CRLF checkouts of the same text file produce identical `fileBytes` across operating systems.
Respects UTF-32/UTF-16 BOMs and unmarked UTF-16 within `sniffBytes` (matching `isBinaryContent` in `archetype.ts`),
subtracting 4 bytes per UTF-32 CRLF, 2 bytes per UTF-16 CRLF, and 1 byte per single-byte/UTF-8 CRLF (`0x0d 0x0a`).

#### `workspaceReads (function)` {#symbol-workspacereads-function}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/workspaceFiles.ts#L353)
- Returns: [`WorkspaceReads`](#symbol-workspacereads-interface)
- Parameters: `test`: [`BinaryTest`](#symbol-binarytest); `watch`: [`ReadsWatch`](#symbol-readswatch)

##### `workspaceReads (function)` — Summary
The reads of one run over a host. Each whole read keeps its reading and the answer of the binary test over its first
bytes, so that the test asks the host nothing more; the test of a file not read whole asks the host for its first
bytes, once. Every file read whole is kept for the run. A budget on what is kept was built and measured on
2026-11-22, under Node on the whole of DNN and in a slowed page on its Library, and deleted the same day: no budget
moved the time beyond the machine's noise or the peak beyond its spread.

Until 2026-12-04 the first 8,000 bytes themselves were kept, of every file read whole and of every file the test read
the head of, for the one question the generator asks of them: 56 MB of 243 live at the end of a scan of 8,230 files of
WebsitePanel (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/README.md`).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`extractionCache.ExtractionCacheStore`](./extractionCache.ts.mdmd.md#symbol-extractioncachestore) (type-only)
- [`sourceText.SourceTextReading`](./sourceText.ts.mdmd.md#symbol-sourcetextreading) (type-only)
- [`sourceText.decodeSourceText`](./sourceText.ts.mdmd.md#symbol-decodesourcetext)
- [`sourceText.unmarkedUtf16`](./sourceText.ts.mdmd.md#symbol-unmarkedutf16)
<!-- LIVE-DOC:END Dependencies -->

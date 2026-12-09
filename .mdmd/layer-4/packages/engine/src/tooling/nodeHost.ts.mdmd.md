# `packages/engine/src/tooling/nodeHost.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/tooling/nodeHost.ts`
- File Bytes: 6988
- Generated At: 2026-12-09T00:01:19.940Z

## Authored
### Purpose
Where the command line reads a source file from the disk: a file's bytes, and its first bytes for the test of whether it is binary. The engine asks whoever runs it for a file's bytes (`FileHost`, `workspaceFiles.ts`); under Node this answers, and in a page the page answers from the folder a person picked. It is the one module of a scan that reads a source file from a disk.

### Notes
- Written on 2026-11-22, the third step of [the road to one engine for a page and a command line](../../../../../layer-3/engine-and-hosts.mdmd.md#6-the-road), at the owner's ask on 2026-11-21 that a page and a command line come from one engine ([the record, Turn 2](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#turn-2)). Before, every reader and the generator read the disk for themselves (`sourceText.ts`'s `readSourceText`, the generator's test of a file's first bytes, the JSON reader's `readFileSync` of a `tsconfig.json`).
- A reader called with no run's reads, as its own tests call it, reads through `readFileBytes` here directly (`readSourceReading` in `sourceText.ts`). That keeps this module in the page's bundle, so the check that the engine runs in a page still lists `promises.readFile` and `promises.open` for it, though the page's own scan asks neither: it hands the generator its own host.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The Node host's answer to the engine's one question of a file (`FileHost` in `workspaceFiles.ts`): its bytes, and its
first bytes, read from the disk by Node. The only module of a scan's path that reads a source file from a disk.

Written 2026-11-22 for the third step of the road to one engine for a page and a command line
(`.mdmd/layer-3/engine-and-hosts.mdmd.md`): the reads every reader and the generator made of Node for themselves,
gathered into the one host that answers them. The generator reads through it unless it is handed another host, as
the check that the engine runs in a page hands it one; a reader called with no run's reads (as a reader's own tests
call it) reads through it directly (`readSourceReading` in `sourceText.ts`).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `readFileBytes` {#symbol-readfilebytes}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L23)

##### `readFileBytes` — Summary
A file's bytes, from the disk.

#### `readFileHead` {#symbol-readfilehead}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L28)

##### `readFileHead` — Summary
The first `bytes` of a file, for the content's say on what the file is; fewer when the file is shorter.

#### `readFileSize` {#symbol-readfilesize}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L40)

##### `readFileSize` — Summary
A file's size in bytes, from `fs.stat`, without reading its contents.

#### `readFileStat` {#symbol-readfilestat}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L46)

##### `readFileStat` — Summary
A file's raw byte size and modification time (ms since epoch), from `fs.stat`, without reading its contents.

#### `listFolderEntries` {#symbol-listfolderentries}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L56)

##### `listFolderEntries` — Summary
A folder's immediate files and subfolders on the disk, sorted by name. Symbolic links are inspected with `stat`: a
link to a file joins `files`, a link to a folder joins `linkedFolders`, a link whose target is absent, loops or
passes through a file is skipped, and a failure of the machine's (permission denied, too many open files) is thrown.

#### `listFilesOnDisk` {#symbol-listfilesondisk}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L87)
- Parameters: `ignoredFolders`: `ReadonlySet`

##### `listFilesOnDisk` — Summary
Workspace-relative paths of files matching `extension` on the disk, skipping `.git` and `ignoredFolders` by folder
name, sorted. Used only when a language reader is called standalone without a run's `WorkspaceFileIndex`.

#### `kindOnDisk` {#symbol-kindondisk}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L122)
- Returns: [`PathKind`](./workspaceFiles.ts.mdmd.md#symbol-pathkind)

##### `kindOnDisk` — Summary
What lies at a path on the disk, links followed: a file, a folder, or nothing. A failure of the machine's is thrown;
any other (no such file, a name the disk cannot hold) is nothing there. For a reader called with no run's listing,
as a reader's own tests call it (`pathKind` in `workspaceProbes.ts`).

#### `childrenOnDisk` {#symbol-childrenondisk}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L133)
- Returns: [`FolderChildren`](./workspaceFiles.ts.mdmd.md#symbol-folderchildren)

##### `childrenOnDisk` — Summary
A folder's files and folders on the disk, by name, links followed; nothing when it is no folder (`folderChildren`).

#### `NODE_FILE_HOST` {#symbol-node_file_host}
- Type: const
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L146)
- Returns: [`FileHost`](./workspaceFiles.ts.mdmd.md#symbol-filehost)

##### `NODE_FILE_HOST` — Summary
The disk, as Node reads it.

#### `NODE_DISK_FALLBACK` {#symbol-node_disk_fallback}
- Type: const
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L149)
- Returns: [`DiskFallback`](./workspaceFiles.ts.mdmd.md#symbol-diskfallback)

##### `NODE_DISK_FALLBACK` — Summary
Node's standalone disk fallback for readers called outside a run (Step 9 of `.mdmd/layer-3/engine-and-hosts.mdmd.md`).

#### `registerNodeDiskFallback` {#symbol-registernodediskfallback}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/nodeHost.ts#L157)

##### `registerNodeDiskFallback` — Summary
Registers {@link NODE_DISK_FALLBACK} for the process so standalone Node callers and tests can invoke readers without a run's `fileIndex`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `promises`, `readdirSync`, `statSync`
- `node:path` - `path`
- [`sourceText.throwIfMachineFailure`](./sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
- [`workspaceFiles.DiskFallback`](./workspaceFiles.ts.mdmd.md#symbol-diskfallback) (type-only)
- [`workspaceFiles.FileHost`](./workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.FolderChildren`](./workspaceFiles.ts.mdmd.md#symbol-folderchildren) (type-only)
- [`workspaceFiles.FolderEntries`](./workspaceFiles.ts.mdmd.md#symbol-folderentries) (type-only)
- [`workspaceFiles.PathKind`](./workspaceFiles.ts.mdmd.md#symbol-pathkind) (type-only)
- [`workspaceFiles.setDiskFallback`](./workspaceFiles.ts.mdmd.md#symbol-setdiskfallback)
<!-- LIVE-DOC:END Dependencies -->

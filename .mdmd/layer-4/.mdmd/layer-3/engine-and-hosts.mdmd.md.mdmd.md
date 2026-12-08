# `.mdmd/layer-3/engine-and-hosts.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/engine-and-hosts.mdmd.md`
- File Bytes: 58575
- Generated At: 2026-12-08T22:05:34.860Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current shipped architecture as of 2026-12-07. Originally drafted on 2026-11-21 as a 9-step strangler plan; all nine steps landed on `main` by 2026-11-24 with zero Node stand-ins remaining (`tests/page-scan/node-needs.json` empty, 51/51 Chromium parity fixtures green), followed by the single-file browser scanning page (`live-documentation-scanner.html`, 2026-11-25) and Web Worker scanning (`scan-worker.ts`, 2026-12-04)._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `One Engine, Two Hosts` {#symbol-one-engine-two-hosts}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L1)

##### `One Engine, Two Hosts` — Summary
_Current shipped architecture as of 2026-12-07. Originally drafted on 2026-11-21 as a 9-step strangler plan; all nine steps landed on `main` by 2026-11-24 with zero Node stand-ins remaining (`tests/page-scan/node-needs.json` empty, 51/51 Chromium parity fixtures green), followed by the single-file browser scanning page (`live-documentation-scanner.html`, 2026-11-25) and Web Worker scanning (`scan-worker.ts`, 2026-12-04)._

#### `1. What was asked` {#symbol-1-what-was-asked}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L7)

##### `1. What was asked` — Summary
On 2026-11-21 (Turn 2), asked whether the page should come before the package:

#### `2. The idea` {#symbol-2-the-idea}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L25)

#### `3. The port, from the calls counted` {#symbol-3-the-port-from-the-calls-counted}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L58)

##### `3. The port, from the calls counted` — Summary
The check counted every call the engine makes of Node, two ways: which modules of the engine name each function (the committed list, `node-needs.json`) and how often each was called while scanning the 45 folders.

#### `What the host gives` {#symbol-what-the-host-gives}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L72)

##### `What the host gives` — Summary
Two things, and a third that saves work, kept as small as they can be, because each must be written twice, once for a disk and once for a picked folder:

#### `What the engine builds once over them` {#symbol-what-the-engine-builds-once-over-them}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L84)

##### `What the engine builds once over them` — Summary
From those, the engine itself builds, once per run, the one object every reader asks. Call it `WorkspaceFiles`. *As built from 2026-11-22:* it is the file index the generator already hands every reader (`WorkspaceFileIndex`, a set of the run's paths), growing into `WorkspaceFiles` a method at a time, `read` first (step 3), not an object beside it; the index was already the run's identity, by which every table a reader builds from many files is kept (root's ruling, 2026-11-22).

#### `What is no longer the host's at all` {#symbol-what-is-no-longer-the-hosts-at-all}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L97)

#### `The listing comes first, and what is left out is decided on it` {#symbol-the-listing-comes-first-and-what-is-left-out-is-decided-on-it}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L103)

##### `The listing comes first, and what is left out is decided on it` — Summary
The scan becomes two steps. First the host lists the folder, and nothing is read but the ignore files the listing names. Then one function, pure (it reads nothing and depends only on what it is given) and shared by both hosts, decides what is left out, from what the listing holds:

#### `Each file is read once` {#symbol-each-file-is-read-once}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L147)

##### `Each file is read once` — Summary
Today a file is read three to five times in one scan, and `go.mod` 30 times in one sample, once for each Go file below it. The reasons, in the code:

#### `4. What cannot cross into a page` {#symbol-4-what-cannot-cross-into-a-page}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L159)

##### `4. What cannot cross into a page` — Summary
A page cannot start a program, so it cannot run git. Three things run git today; the third, the history, was shown on 2026-11-21 not to need the program at all.

#### `5. The readers that read other files` {#symbol-5-the-readers-that-read-other-files}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L181)

##### `5. The readers that read other files` — Summary
Most of a reader's work is one file in hand. The hard part is the readers that must look at other files to understand this one. Each keeps a table built from many files. Today it is held in a memory keyed by the run's list of files (`fileIndex`, a set of paths) and built from reads and probes of its own. As the code stands on `day/2026-11-21`:

#### `6. The road` {#symbol-6-the-road}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L197)

##### `6. The road` — Summary
The road is a strangler: the new shape grows around the old one, one kind of call at a time, until nothing calls the old way. At every step the whole gate and the page check stay green, and the check's list of what the engine needs of Node loses a module or a member of one. A reviewer sees each step as a shorter `node-needs.json`, and the page check proves at each step that the page still writes what Node writes.

#### `7. Alternatives Weighed and Rejected` {#symbol-7-alternatives-weighed-and-rejected}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L222)

##### `7. Alternatives Weighed and Rejected` — Summary
**Permanent Node stand-ins swapped at bundle time (retired in Step 9, 2026-11-24).**

#### `8. Shipped Status and Remaining Unknowns` {#symbol-8-shipped-status-and-remaining-unknowns}
- Type: heading
- Source: [source](../../../layer-3/engine-and-hosts.mdmd.md#L239)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`internal-tooling.mdmd.Proven on Windows`](../layer-2/internal-tooling.mdmd.md.mdmd.md#symbol-proven-on-windows)
- [`board.mdmd`](./board.mdmd.md.mdmd.md)
- [`stored-form.mdmd`](./stored-form.mdmd.md.mdmd.md)
- [`treeSitter`](../../packages/engine/src/live-docs/adapters/treeSitter.ts.mdmd.md)
- [`discoveryCore`](../../packages/engine/src/live-docs/discoveryCore.ts.mdmd.md)
- [`graphFilesCore`](../../packages/engine/src/live-docs/graphFilesCore.ts.mdmd.md)
- [`leftOutPaths`](../../packages/engine/src/live-docs/leftOutPaths.ts.mdmd.md)
- [`enginePath`](../../packages/engine/src/tooling/enginePath.ts.mdmd.md)
- [`leaveOut`](../../packages/engine/src/tooling/leaveOut.ts.mdmd.md)
- [`nodeGitHost`](../../packages/engine/src/tooling/nodeGitHost.ts.mdmd.md)
- [`nodeGrammars`](../../packages/engine/src/tooling/nodeGrammars.ts.mdmd.md)
- [`nodeHost`](../../packages/engine/src/tooling/nodeHost.ts.mdmd.md)
- [`nodeOutputSink`](../../packages/engine/src/tooling/nodeOutputSink.ts.mdmd.md)
- [`workspaceFiles`](../../packages/engine/src/tooling/workspaceFiles.ts.mdmd.md)
- [`workspaceListing`](../../packages/engine/src/tooling/workspaceListing.ts.mdmd.md)
- [`workspaceProbes`](../../packages/engine/src/tooling/workspaceProbes.ts.mdmd.md)
- [`workspaceWalk`](../../packages/engine/src/tooling/workspaceWalk.ts.mdmd.md)
- [`generator`](../../packages/generator/src/generator.ts.mdmd.md)
- [`generatorCore`](../../packages/generator/src/generatorCore.ts.mdmd.md)
- [`left-out-fixture`](../../tests/integration/live-docs/left-out-fixture.ts.mdmd.md)
- [`left-out-names.test`](../../tests/integration/live-docs/left-out-names.test.ts.mdmd.md)
- [`node-needs`](../../tests/page-scan/node-needs.json.mdmd.md)
- [`page-entry`](../../tests/page-scan/page-entry.mjs.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->

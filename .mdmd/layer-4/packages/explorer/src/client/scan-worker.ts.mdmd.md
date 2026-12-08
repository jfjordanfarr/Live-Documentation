# `packages/explorer/src/client/scan-worker.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/scan-worker.ts`
- File Bytes: 8352
- Generated At: 2026-12-08T20:42:23.067Z

## Authored
### Purpose
Runs the scanning page's scan off the page's thread. The page makes a worker from its own script (a `blob:` URL; the page's policy allows `worker-src blob:`), and in it `serveScan` runs the engine's `runLiveDocs` with a host that asks the page for every folder's entries, every file's bytes and first bytes, and every grammar. The page answers each question from the same host it would have handed the engine itself (`answerFrom`), carrying a failure across whole with its `code` and `syscall`, so the engine is handed the same answers and the same folder gives the same bytes. The worker tells the page its progress, and hands back the stored form's bytes or why it failed.

### Notes
Written on 2026-12-04 by the listing builder ([the day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)). From 2026-12-03 the engine gave the page its turn between one file and the next, but a file is read in one piece: TypeScript's parser reads a file in one synchronous call, and a bundled script of a few megabytes held the page for 5.5 s on DNN Platform at the owner's scale, slowed four times (MonacoEditor's `editor.main.js`). Here the page's thread only answers the worker and draws the progress, and the engine's turns were removed. The page's script carries the engine once and runs in the worker as it is but for its entry (`scanner-entry.ts`) and the Explorer's boot (`index.ts`), which both stand down where there is no document. The measurements are in the scanning-page journey probe's section of 2026-12-04 (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`), and `tests/e2e/scanner-answers.spec.ts` holds the page answering while such a file is scanned.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The scanning page's scan, run off the page's thread: a worker made from the page's verified worker block runs the
engine (`runLiveDocs`), and the page answers what the engine asks of the folder (a file's bytes, its first bytes, a
folder's entries) and of the grammars, from the same host it would have handed the engine itself.

Since 2026-12-03 the engine gives a page its turn between one file and the next, but a file is read in one piece:
TypeScript's parser reads a file in one synchronous call, and a bundled script of a few megabytes held the page's
thread for 5.5 s on DNN Platform at the owner's scale, slowed four times (MonacoEditor's `editor.main.js`, in
"Connecting Files..."). In a worker the page's thread only answers the worker and draws the progress. The engine is
handed the same answers it was handed on the page, so the same folder gives the same bytes.

The worker is made (a `blob:` URL, which the page's policy allows as `worker-src blob:`) from a script of its own,
carried in the page as a block the browser does not run and checked against the hash the page's script was built
with (`scan-worker-entry.ts`, `worker-block.ts`, since 2026-12-04). Until then it was made from the page's one
script, which so carried the engine and TypeScript onto the page's thread at its start.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScanRequest` {#symbol-scanrequest}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scan-worker.ts#L28)

##### `ScanRequest` — Summary
What the page asks the worker to scan: everything `runLiveDocs` is handed but the host, which stays the page's.

#### `HostQuestion` {#symbol-hostquestion}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/scan-worker.ts#L39)

##### `HostQuestion` — Summary
What the worker asks of the page's host, by the name of the host's method.

#### `CarriedFailure (interface)` {#symbol-carriedfailure-interface}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/scan-worker.ts#L48)

##### `CarriedFailure (interface)` — Summary
A failure as the page's host met it, carried to the worker whole: the engine reads its `code` and `syscall`.

#### `HostAnswer` {#symbol-hostanswer}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/scan-worker.ts#L58)

##### `HostAnswer` — Summary
The page's answer to a {@link HostQuestion}.

#### `WorkerNews` {#symbol-workernews}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/scan-worker.ts#L63)
- Returns: [`HostQuestion`](#symbol-hostquestion)

##### `WorkerNews` — Summary
What the worker tells the page.

#### `carriedFailure (function)` {#symbol-carriedfailure-function}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scan-worker.ts#L76)
- Returns: [`CarriedFailure`](#symbol-carriedfailure-interface)

##### `carriedFailure (function)` — Summary
A failure the page's host threw, as it can cross to the worker.

#### `answerFrom` {#symbol-answerfrom}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scan-worker.ts#L89)
- Parameters: `host`: [`FileHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost); `question`: [`HostQuestion`](#symbol-hostquestion)

##### `answerFrom` — Summary
Answers one of the worker's questions from the page's host; the answer's bytes are copied, never taken from the host.

#### `serveScan` {#symbol-servescan}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/scan-worker.ts#L121)
- Parameters: `scope`: `WorkerScope`

##### `serveScan` — Summary
In the worker: runs the scan the page asks for with `run` (the engine's `runLiveDocs`), asking the page for every
file, folder and grammar. The engine is handed in by the worker's own entry (`scan-worker-entry.ts`), so that this
module, whose page side the page's script imports, brings none of the engine into the page.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `LeftOut` (type-only)
- [`workspaceFiles.FileHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.FolderEntries`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-folderentries) (type-only)
- [`worker-block.BlockRefusedError`](./worker-block.ts.mdmd.md#symbol-blockrefusederror)
- [`generatorCore.ScanProgressEvent`](../../../generator/src/generatorCore.ts.mdmd.md#symbol-scanprogressevent) (type-only)
- [`generatorCore.runLiveDocs`](../../../generator/src/generatorCore.ts.mdmd.md#symbol-runlivedocs) (type-only)
<!-- LIVE-DOC:END Dependencies -->

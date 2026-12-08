# `scripts/real-repositories/scan.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/scan.ts`
- File Bytes: 9518
- Generated At: 2026-12-08T20:42:25.798Z

## Authored
### Purpose
Scans one folder for the standing run as a stranger would, from this checkout's command line, and gathers what the table says of it: the leave-out preview seeded from the folder's own ignore files, then the generator writing only the stored form, each a child process held to the machine's limits, with the lists, the output and the stored form kept in a run folder outside the folder scanned. Built on 2026-11-27 ([the first table](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)).

### Notes
- The two commands are those the generator's and the leave-out's `--help` give for a scan that leaves nothing in the folder; they are the only way the run learns anything, so the run tests the command line a pipeline or an agent would use.
- `--use-gitignore` seeds the list from the folder's own ignore files, as a stranger's checkout would want. The preview's proposals (`--propose`) are not taken: they are a person's to accept, and on DNN Platform the one proposal would leave out its committed `Packages` folder.
- Every Node process of the command is given the heap V8 would give itself on the owner's machine (`NODE_OPTIONS=--max-old-space-size`), npm's among them, so a scan that needs more heap than that machine would give ends here as it would there.
- What the table counts by kind of file is read from the stored form the scan wrote, the tool's own facts; nothing is read from the corpus itself.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Scans one folder as a stranger would, from this checkout's command line, and gathers what the table says of it.

Two commands, each in a child process held to the machine's limits: the leave-out preview, seeded from the folder's
own ignore files, which writes the list it would use; then the generator, reading that list and writing only the
stored form, so that nothing is written into the folder. Both lists and the stored form go to a run folder outside
it. What the table holds of the files mapped is counted from that stored form, the facts the tool itself wrote; a
corpus with an oracle of its procedure places, or of lines read by hand, is held to it there (`expectations.ts`).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScanFacts` {#symbol-scanfacts}
- Type: type
- Source: [source](../../../../scripts/real-repositories/scan.ts#L28)

##### `ScanFacts` — Summary
The facts of one scan: a corpus's result from the leave-out preview on.

#### `STRANGER_COMMANDS` {#symbol-stranger_commands}
- Type: const
- Source: [source](../../../../scripts/real-repositories/scan.ts#L33)

##### `STRANGER_COMMANDS` — Summary
The two command lines of a scan, as a stranger types them, with the folders named in angle brackets.

#### `scanFolder` {#symbol-scanfolder}
- Type: function
- Source: [source](../../../../scripts/real-repositories/scan.ts#L45)

##### `scanFolder` — Summary
Scans `workspace` with the tool of `checkout`, keeping its lists, its output and its stored form in `runFolder`,
which is emptied first. Every outcome of the tool's is a result; this throws only for a fault of its own.

#### `kindsOf` {#symbol-kindsof}
- Type: function
- Source: [source](../../../../scripts/real-repositories/scan.ts#L135)
- Returns: [`KindCount`](./table.ts.mdmd.md#symbol-kindcount)[]

##### `kindsOf` — Summary
The files of a stored form counted by kind: the extension in lower case, or the whole name of a file without one,
as the tool's own count of what no reader reads names a kind. Most files first.

#### `unreadLinesOf` {#symbol-unreadlinesof}
- Type: function
- Source: [source](../../../../scripts/real-repositories/scan.ts#L153)

##### `unreadLinesOf` — Summary
The files whose docs say their reader could not read some of their lines, in path order, each with those lines in words.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `StoredFile`, `readScan`
- `node:fs/promises`
- `node:os` - `os`
- `node:path` - `path`
- `node:process` - `process`
- [`document.unreadLinesWords`](../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-unreadlineswords)
- [`child.ChildOutcome`](./child.ts.mdmd.md#symbol-childoutcome) (type-only)
- [`child.runChild`](./child.ts.mdmd.md#symbol-runchild)
- [`corpora.RunLimits`](./corpora.ts.mdmd.md#symbol-runlimits) (type-only)
- [`expectations.LineOracle`](./expectations.ts.mdmd.md#symbol-lineoracle) (type-only)
- [`expectations.LineVerdict`](./expectations.ts.mdmd.md#symbol-lineverdict) (type-only)
- [`expectations.ProcedureOracle`](./expectations.ts.mdmd.md#symbol-procedureoracle) (type-only)
- [`expectations.ProcedureVerdict`](./expectations.ts.mdmd.md#symbol-procedureverdict) (type-only)
- [`expectations.checkLines`](./expectations.ts.mdmd.md#symbol-checklines)
- [`expectations.checkProcedures`](./expectations.ts.mdmd.md#symbol-checkprocedures)
- [`table.CorpusResult`](./table.ts.mdmd.md#symbol-corpusresult) (type-only)
- [`table.KindCount`](./table.ts.mdmd.md#symbol-kindcount) (type-only)
- [`table.cutMessage`](./table.ts.mdmd.md#symbol-cutmessage)
- [`toolOutput.LeaveOutReport`](./toolOutput.ts.mdmd.md#symbol-leaveoutreport) (type-only)
- [`toolOutput.endingOf`](./toolOutput.ts.mdmd.md#symbol-endingof)
- [`toolOutput.readGeneratorOutput`](./toolOutput.ts.mdmd.md#symbol-readgeneratoroutput)
- [`toolOutput.readLeaveOutOutput`](./toolOutput.ts.mdmd.md#symbol-readleaveoutoutput)
- [`steps.npmInvocation`](../steps.mjs.mdmd.md#symbol-npminvocation)
<!-- LIVE-DOC:END Dependencies -->

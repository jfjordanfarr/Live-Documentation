# `scripts/live-docs/inspect/history.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/inspect/history.ts`
- File Bytes: 19703
- Generated At: 2026-12-08T20:42:25.407Z

## Authored
### Purpose
What `inspect --at` and `inspect --between` answer from the history, in text and JSON: a file at a commit with its wires, the walk from a commit's entries, and what changed between two commits; and the refusals, naming the command to run when there is no history.

### Notes
- Written 2026-10-17 for C9 of [the plan](../../../../../.mdmd/layer-3/change-over-time.mdmd.md). Every answer's first line, or its `answeredFrom: "shape"`, says that it comes from the shape alone, as C9 recommended.
- A commit is named by a prefix of its id among the sampled commits; a commit between two samples is not in the sequence, and the refusal says how the history was sampled.
- The walk's starts carry the entry mark and the test flag, not the Entry lines, which the history does not keep.

`--between` prints the directories renamed whole across the span as "Renamed whole" (2026-10-18, the plan's C4), the same fact the Explorer's step panel shows.

Since 2026-11-19 ([Turn 35](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-35) and [Turn 37](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-37) of November 18) the history carries each commit's rows and words, and the CLI prints what a 2D card of that moment will show: `--at --from` a file's symbols in the doc's order with their kinds and type references, its dependency lines, re-exports, citing documents and links, answered from the rows; `--at --from --to` the links between two files or two symbols named `path#Symbol` in both directions; `--at --from --words` its authored block and its symbols' descriptions, read from the part of the words store beside the sequence for its directory, or, where the doc that stood is in a form today's reader finds no authored block in, "Not readable", and where none stood, "None". The walk and `--between` still answer from the shape.

Since 2026-10-20 ([Turn 9](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-9)) `--at` lists a file's linked documents and `--between` the documents linked and unlinked, from the shape alone as before.
Since 2026-10-22 ([Turn 8 of the October 21 session](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-8)) the walk from a commit's entries lists the files not read apart from the unreachable, in text and as `unread` in its JSON, as the present's walk does.
Since 2026-11-19 ([the Windows and command-line probe's second leg](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/windows-and-cli/README.md#second-leg-november-19)) a question finds the file it names at that commit in any case, by `fileNamedAt`, as today's questions do: the name as spelled first, then the one file that differs by case alone; two that do are named back, and a name no file answers to is still said not to have existed. `codePathOf`, which reads a doc's path as its file's, moved here from `inspect.ts` and reads the docs folder and suffix in any case.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What the inspect CLI answers from the history: a file at a commit, the walk
from the entries of a commit, and what changed between two commits, in text
and JSON, read from `<docsRoot>/history/history.json` (the plan's C9).

Every answer says in its first line, or in its `answeredFrom` field, what it
comes from: the walk and what changed between two commits from the shape
alone, files, their archetypes, symbol counts, entry marks and wires; a
file at a commit and the links between two files or two symbols, since
2026-11-19, from the rows that day's docs listed, which the history carries
so that a command prints whatever the page can show of a moment.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `HistoryRefusal` {#symbol-historyrefusal}
- Type: class
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L33)

##### `HistoryRefusal` — Summary
A question the history cannot answer as asked, said plainly.

#### `codePathOf` {#symbol-codepathof}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L39)
- Parameters: `config`: [`LiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig)

##### `codePathOf` — Summary
A file as a history question names it: its workspace-relative path, also when given as its doc's path, with
backslashes, or with the docs folder and the doc's suffix in any case.

#### `fileNamedAt` {#symbol-filenamedat}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L55)
- Parameters: `moment`: [`Moment`](../../../packages/engine/src/live-docs/history/sequence.ts.mdmd.md#symbol-moment)

##### `fileNamedAt` — Summary
The file a question names, as the moment holds it: the name as written when the moment holds that file, else the
one file it holds whose path differs by case alone, since on Windows a path's case is not the person's to get
right; the name as written when none does, so that the answer says the file did not exist. Two files that differ
by case alone, as a repository made on Linux may hold, are named back.

#### `readHistory` {#symbol-readhistory}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L68)
- Parameters: `config`: [`LiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig)

##### `readHistory` — Summary
The sequence the history command wrote for this workspace; a refusal naming the command when there is none.

#### `resolveStep` {#symbol-resolvestep}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L87)
- Parameters: `sequence`: [`HistorySequence`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence)

##### `resolveStep` — Summary
The step of the commit a reference names: a prefix of its id.

#### `emitFileAt` {#symbol-emitfileat}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L107)
- Parameters: `sequence`: [`HistorySequence`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence)

##### `emitFileAt` — Summary
What a file was at a commit: whether it existed, its shape, and its wires either way; and, where the history carries
them, its rows as its card drew them, each symbol with its kind and type references, its dependency lines, and the
links from and to its symbols.

#### `emitLinksAt` {#symbol-emitlinksat}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L176)
- Parameters: `sequence`: [`HistorySequence`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence)

##### `emitLinksAt` — Summary
The links at a commit between two files, or two symbols named `path#Symbol` by their anchors or names, in both
directions, from the rows the history carries.

#### `historyFolder` {#symbol-historyfolder}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L206)
- Parameters: `config`: [`LiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig)

##### `historyFolder` — Summary
The folder the history command writes the sequence and its words store into.

#### `emitWordsAt` {#symbol-emitwordsat}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L214)
- Parameters: `sequence`: [`HistorySequence`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence)

##### `emitWordsAt` — Summary
A file's words at a commit: its authored block and each symbol's description as that day's docs held them, read
from the part of the words store beside the sequence for the file's directory; or, where they cannot be read, why.

#### `emitReachableAt` {#symbol-emitreachableat}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L268)
- Parameters: `sequence`: [`HistorySequence`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence); `config`: [`LiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig)

##### `emitReachableAt` — Summary
What the entries of a commit reach, by the pathfinder over the graph the commit's shape makes.

#### `emitBetween` {#symbol-emitbetween}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L303)
- Parameters: `sequence`: [`HistorySequence`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence)

##### `emitBetween` — Summary
What changed from one commit to a later one, each file followed through every rename between.

#### `count` {#symbol-count}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/history.ts#L345)

##### `count` — Summary
A count with its noun, the plural given where adding an s does not make it ("directories").
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `promises`
- `node:path` - `path`
- [`LiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig) (type-only)
- [`format.CommitInfo`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-commitinfo) (type-only)
- [`format.HISTORY_DIRECTORY`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-history_directory)
- [`format.HISTORY_FILE`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-history_file)
- [`format.HISTORY_FORMAT`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-history_format)
- [`format.HistorySequence`](../../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence) (type-only)
- [`queries.changesBetween`](../../../packages/engine/src/live-docs/history/queries.ts.mdmd.md#symbol-changesbetween-function)
- [`queries.entryMarked`](../../../packages/engine/src/live-docs/history/queries.ts.mdmd.md#symbol-entrymarked)
- [`queries.fileOfShape`](../../../packages/engine/src/live-docs/history/queries.ts.mdmd.md#symbol-fileofshape)
- [`queries.graphOfShape`](../../../packages/engine/src/live-docs/history/queries.ts.mdmd.md#symbol-graphofshape)
- [`queries.linksBetween`](../../../packages/engine/src/live-docs/history/queries.ts.mdmd.md#symbol-linksbetween)
- [`queries.rowsOfFile`](../../../packages/engine/src/live-docs/history/queries.ts.mdmd.md#symbol-rowsoffile)
- [`queries.stepsMatching`](../../../packages/engine/src/live-docs/history/queries.ts.mdmd.md#symbol-stepsmatching)
- [`queries.symbolNamed`](../../../packages/engine/src/live-docs/history/queries.ts.mdmd.md#symbol-symbolnamed)
- [`rows.RowLink`](../../../packages/engine/src/live-docs/history/rows.ts.mdmd.md#symbol-rowlink) (type-only)
- [`sequence.Moment`](../../../packages/engine/src/live-docs/history/sequence.ts.mdmd.md#symbol-moment) (type-only)
- [`sequence.commitAt`](../../../packages/engine/src/live-docs/history/sequence.ts.mdmd.md#symbol-commitat)
- [`sequence.momentAt`](../../../packages/engine/src/live-docs/history/sequence.ts.mdmd.md#symbol-momentat)
- [`sequence.seek`](../../../packages/engine/src/live-docs/history/sequence.ts.mdmd.md#symbol-seek)
- [`summary.sectionsOfDescription`](../../../packages/engine/src/live-docs/history/summary.ts.mdmd.md#symbol-sectionsofdescription)
- [`words.WordsPart`](../../../packages/engine/src/live-docs/history/words.ts.mdmd.md#symbol-wordspart) (type-only)
- [`words.textInPart`](../../../packages/engine/src/live-docs/history/words.ts.mdmd.md#symbol-textinpart)
- [`words.wordsOfFile`](../../../packages/engine/src/live-docs/history/words.ts.mdmd.md#symbol-wordsoffile-function)
- [`words.wordsPartFile`](../../../packages/engine/src/live-docs/history/words.ts.mdmd.md#symbol-wordspartfile)
- [`pathfind.reachability`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-reachability-function)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../layer-3/architectural-decisions.mdmd.md)
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../../layer-3/change-over-time.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

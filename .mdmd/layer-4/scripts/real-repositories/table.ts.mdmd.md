# `scripts/real-repositories/table.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/table.ts`
- File Bytes: 18275
- Generated At: 2026-12-08T20:42:25.808Z

## Authored
### Purpose
The standing run's report: its shape as JSON (`RunReport`), the cut every message passes through (`cutMessage`), and the table as Markdown (`renderTable`), rendered from the JSON alone so that the two say the same. Built on 2026-11-27 ([the first table](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)).

### Notes
- No score, and no threshold: a benchmark that graded itself was deleted on 2026-09-27 for inventing its expected edges, and this table reports only what the tool did and said.
- It holds paths, counts, reasons and messages, and no line of any corpus's source, since the table is committed and nothing more of anyone's source may be (the owner, 2026-11-22). A message can quote what it read, so each is cut to its first line and to 240 characters and marked when cut.
- The tool's words are escaped before they reach Markdown, and paths are written as code spans fenced to hold any backtick, so that nothing in a corpus's names is read as markup or splits a table's line.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The standing run's report: its shape as JSON, the cut every message passes through, and the table as Markdown.

The report holds paths, counts, reasons and the tool's messages, and no line of any corpus's source text. A message
can quote what it read (a parse error naming a token, a refused doc's line), so every message is cut to its first
line and to {@link MESSAGE_LIMIT} characters, and marked as cut when anything was taken away. The Markdown is
rendered from the JSON alone, so the two say the same. Pure: it is given the report and returns text.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `MESSAGE_LIMIT` {#symbol-message_limit}
- Type: const
- Source: [source](../../../../scripts/real-repositories/table.ts#L16)

##### `MESSAGE_LIMIT` — Summary
The longest a message's line may be in the table, in characters.

#### `CutText` {#symbol-cuttext}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/table.ts#L19)

##### `CutText` — Summary
A message as the table holds it: its first line, and whether anything was cut away.

#### `KindCount` {#symbol-kindcount}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/table.ts#L25)

##### `KindCount` — Summary
The files of one kind the scan mapped, by extension (or by name, for a file without one), and what was found in them.

#### `CorpusResult` {#symbol-corpusresult}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/table.ts#L38)

##### `CorpusResult` — Summary
One corpus's row and section.

#### `RunReport` {#symbol-runreport}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/table.ts#L89)

##### `RunReport` — Summary
The whole report of one run of the command.

#### `cutMessage` {#symbol-cutmessage}
- Type: function
- Source: [source](../../../../scripts/real-repositories/table.ts#L103)
- Returns: [`CutText`](#symbol-cuttext)

##### `cutMessage` — Summary
The first line of a message, at most {@link MESSAGE_LIMIT} characters, and whether anything was cut away.

#### `renderTable` {#symbol-rendertable}
- Type: function
- Source: [source](../../../../scripts/real-repositories/table.ts#L135)
- Parameters: `report`: [`RunReport`](#symbol-runreport)

##### `renderTable` — Summary
The report as Markdown: a summary of every corpus, then a section for each.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`corpora.RunLimits`](./corpora.ts.mdmd.md#symbol-runlimits) (type-only)
- [`expectations.LineVerdict`](./expectations.ts.mdmd.md#symbol-lineverdict) (type-only)
- [`expectations.ProcedureVerdict`](./expectations.ts.mdmd.md#symbol-procedureverdict) (type-only)
- [`toolOutput.Ending`](./toolOutput.ts.mdmd.md#symbol-ending) (type-only)
<!-- LIVE-DOC:END Dependencies -->

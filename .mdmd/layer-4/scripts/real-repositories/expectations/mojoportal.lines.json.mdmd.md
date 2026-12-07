# `scripts/real-repositories/expectations/mojoportal.lines.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/expectations/mojoportal.lines.json`
- File Bytes: 8563
- Generated At: 2026-12-07T05:04:56.337Z

## Authored
### Purpose
The SQL lines the standing run holds mojoPortal to: lines its scan drew between the legacy setup and upgrade scripts of four database engines (SQL Server, MySQL, PostgreSQL, SQLite), each kept in a folder of its own and each creating the same tables, read by hand: a script's line to another engine's script, or to another script for a name it creates itself, is false; an upgrade's line to its own engine's script that creates the table it alters is true.

### Notes
- Written on 2026-12-04 for the brief of [the day's record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1), from the hand reading in [the record of SQL scripts that create the same names](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-own-creations/README.md), which says how each line was chosen (by `sql-rules.mts`, one class at a time) and read.
- Read by `checkLines` in `expectations.ts`. A `false` line stays listed whether or not the map draws it, so that one drawn again is said again; a `true` line the map stops drawing is said as lost, and becomes `expected`, with why, only when the loss is a cost chosen and said; neither is trimmed to fit the tool.
- Paths, names and line numbers only: no source text of the corpus.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `repository` {#symbol-repository}
- Type: key

#### `sampled` {#symbol-sampled}
- Type: key

#### `lines` {#symbol-lines}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

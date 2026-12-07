# `scripts/real-repositories/expectations/dbatools.lines.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/expectations/dbatools.lines.json`
- File Bytes: 2366
- Generated At: 2026-12-07T05:04:56.330Z

## Authored
### Purpose
The SQL lines the standing run holds dbatools to: lines its scan drew among Ola Hallengren's maintenance solution as dbatools ships it, one script for each procedure or table and two scripts (`MaintenanceSolution.sql` and its Azure twin) that create them all again, read by hand: the bundle's lines to the single scripts for what it creates itself are false; a procedure's line to the single script of a procedure or table it uses is true, and its own error message names that script.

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

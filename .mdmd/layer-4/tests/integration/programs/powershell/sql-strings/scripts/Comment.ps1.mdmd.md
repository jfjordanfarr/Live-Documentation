# `tests/integration/programs/powershell/sql-strings/scripts/Comment.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/Comment.ps1`
- Entry: program
- File Bytes: 150
- Generated At: 2026-12-08T20:42:28.242Z

## Authored
### Purpose
A script of the made PowerShell sql-strings fixture that writes `EXEC Ops.Hidden` only in a line comment and a block comment. A comment is no string, so it must draw nothing.

### Notes
- Written on 2026-12-03, its cases first and seen failing, for the PowerShell reader's SQL-string rule; its forms are modelled on the real places a census of dbatools and tSQLt found ([the record, sections 13 and 14](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#14-folding-out-of-sql-strings-and-powershell-reads-its-strings-of-sql)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
EXEC Ops.Hidden is named only in comments here: nothing is drawn.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

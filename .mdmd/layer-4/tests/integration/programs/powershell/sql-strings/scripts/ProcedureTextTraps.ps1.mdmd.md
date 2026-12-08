# `tests/integration/programs/powershell/sql-strings/scripts/ProcedureTextTraps.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/ProcedureTextTraps.ps1`
- Entry: program
- File Bytes: 1120
- Generated At: 2026-12-08T20:42:28.252Z

## Authored
### Purpose
Commands' texts that name a procedure or table `Database/` creates and must draw nothing: the command set to `Text`, the type set only in another function, a table's name, a text with a variable, a text in a comment, and a text at the script's own level where only a function sets the type.

### Notes
- Written on 2026-12-04 for the traps of the PowerShell reader's by-name position; why, and the real places read by hand, are in [the census of that day](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Each command's text here names a procedure (or a table) Database/ creates, and none must draw a line: the command is
not set to run a stored procedure where its text is set, the name is a table's, or the text is not written out.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Get-AsText` {#symbol-get-astext}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/ProcedureTextTraps.ps1#L4)

#### `Set-Type` {#symbol-set-type}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/ProcedureTextTraps.ps1#L11)

#### `Set-Text` {#symbol-set-text}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/ProcedureTextTraps.ps1#L15)

#### `Get-List` {#symbol-get-list}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/ProcedureTextTraps.ps1#L19)

#### `Invoke-Named` {#symbol-invoke-named}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/ProcedureTextTraps.ps1#L25)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

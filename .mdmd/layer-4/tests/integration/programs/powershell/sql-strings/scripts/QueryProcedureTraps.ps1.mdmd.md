# `tests/integration/programs/powershell/sql-strings/scripts/QueryProcedureTraps.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/QueryProcedureTraps.ps1`
- File Bytes: 748
- Generated At: 2026-12-08T20:42:28.256Z

## Authored
### Purpose
`Invoke-DbaQuery` given a procedure's name with no command type, with the type `Text`, and by a variable: nothing must be drawn or kept.

### Notes
- Written on 2026-12-04 for the traps of the `Invoke-DbaQuery` position; why is in [the census of that day](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Queries that name a procedure Database/ creates, and a name it does not, and must draw nothing and keep nothing:
the command type not said, said as Text, or the query not written out.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Get-NoType` {#symbol-get-notype}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/QueryProcedureTraps.ps1#L4)

#### `Get-AsText` {#symbol-get-astext}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/QueryProcedureTraps.ps1#L9)

#### `Get-ByVariable` {#symbol-get-byvariable}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/QueryProcedureTraps.ps1#L14)

#### `Get-Unknown` {#symbol-get-unknown}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/QueryProcedureTraps.ps1#L19)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

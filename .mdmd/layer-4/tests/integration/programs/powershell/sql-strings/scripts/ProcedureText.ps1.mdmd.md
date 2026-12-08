# `tests/integration/programs/powershell/sql-strings/scripts/ProcedureText.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/ProcedureText.ps1`
- Entry: program
- File Bytes: 1229
- Generated At: 2026-12-08T20:42:28.250Z

## Authored
### Purpose
A procedure's name as the text of a command the same function, or the script's own level, sets to run a stored procedure: single- and double-quoted, one- and two-part, bracketed, the property in lower case, and the type given as `[System.Data.CommandType]::StoredProcedure` or as the string `'StoredProcedure'`. Each must draw a line to the script that creates the procedure.

### Notes
- Written on 2026-12-04 for the PowerShell reader's by-name position, modelled on the scripts of ScriptRunner's ActionPacks and Sitecore's docker images that the census read; nothing is copied from them; why, and the real places read by hand, are in [the census of that day](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A procedure's name as the text of a command a script sets to run a stored procedure: each must draw a line to the
script that creates that procedure.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Get-Actions` {#symbol-get-actions}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/ProcedureText.ps1#L4)

#### `Register-Execution` {#symbol-register-execution}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/ProcedureText.ps1#L12)

#### `New-Role` {#symbol-new-role}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/ProcedureText.ps1#L21)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Roles.CreateRole`](../Database/Roles.CreateRole.sql.mdmd.md#symbol-rolescreaterole) (contract)
- [`dbo.GetActions`](../Database/dbo.GetActions.sql.mdmd.md#symbol-dbogetactions) (contract)
- [`dbo.PurgeTargets`](../Database/dbo.PurgeTargets.sql.mdmd.md#symbol-dbopurgetargets) (contract)
- [`dbo.RegisterExecution`](../Database/dbo.RegisterExecution.sql.mdmd.md#symbol-dboregisterexecution) (contract)
<!-- LIVE-DOC:END Dependencies -->

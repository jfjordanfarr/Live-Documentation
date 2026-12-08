# `tests/integration/programs/powershell/sql-strings/scripts/QueryProcedure.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/QueryProcedure.ps1`
- File Bytes: 750
- Generated At: 2026-12-08T20:42:28.254Z

## Authored
### Purpose
`Invoke-DbaQuery -Query 'name' -CommandType StoredProcedure`, which joins the procedure, and procedures no script of the scan creates named where the code says it runs one, which are kept as names.

### Notes
- Written on 2026-12-04 for the PowerShell reader's by-name positions and the names kept for a map of several scans; why is in [the census of that day](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A procedure named where the code says outright that it runs one: dbatools' Invoke-DbaQuery given the name as its
query and StoredProcedure as its command type. A procedure no script of the scan creates is kept as a name.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Register-Run` {#symbol-register-run}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/QueryProcedure.ps1#L4)

#### `Get-Elsewhere` {#symbol-get-elsewhere}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/QueryProcedure.ps1#L9)

#### `Get-Outside` {#symbol-get-outside}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/QueryProcedure.ps1#L14)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `[audit].[WriteOutside]` (contract, procedure)
- `dbo.ProcedureElsewhere` (contract, procedure)
- [`dbo.RegisterExecution`](../Database/dbo.RegisterExecution.sql.mdmd.md#symbol-dboregisterexecution) (contract)
<!-- LIVE-DOC:END Dependencies -->

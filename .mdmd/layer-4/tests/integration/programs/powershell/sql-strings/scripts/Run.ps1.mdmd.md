# `tests/integration/programs/powershell/sql-strings/scripts/Run.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/Run.ps1`
- Entry: program
- File Bytes: 728
- Generated At: 2026-12-08T20:42:28.258Z

## Authored
### Purpose
A script of the made PowerShell sql-strings fixture holding every form that must draw: a hashtable's `Query = "EXEC Ops.Reset;"` splatted into `Invoke-Sqlcmd`, a function's argument in single quotes, a variable given two `EXEC` statements, and a here-string of a `UNION` reading two views. Each names an object of `Database/` and must draw a line to its script.

### Notes
- Written on 2026-12-03, its cases first and seen failing, for the PowerShell reader's SQL-string rule; its forms are modelled on the real places a census of dbatools and tSQLt found ([the record, sections 13 and 14](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#14-folding-out-of-sql-strings-and-powershell-reads-its-strings-of-sql)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Each string here holds SQL with a verb naming an object of Database/: each must draw a line to that object's script.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Invoke-Ops` {#symbol-invoke-ops}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/Run.ps1#L3)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Audit.server_permissions`](../Database/Audit.server_permissions.sql.mdmd.md#symbol-auditserver_permissions) (contract)
- [`Audit.server_role_members`](../Database/Audit.server_role_members.sql.mdmd.md#symbol-auditserver_role_members) (contract)
- [`Ops.Reset`](../Database/Ops.Reset.sql.mdmd.md#symbol-opsreset) (contract)
- [`Ops.RunNew`](../Database/Ops.RunNew.sql.mdmd.md#symbol-opsrunnew) (contract)
- [`Ops.SetVerbose`](../Database/Ops.SetVerbose.sql.mdmd.md#symbol-opssetverbose) (contract)
- [`Ops.XmlFormatter`](../Database/Ops.XmlFormatter.sql.mdmd.md#symbol-opsxmlformatter) (contract)
<!-- LIVE-DOC:END Dependencies -->

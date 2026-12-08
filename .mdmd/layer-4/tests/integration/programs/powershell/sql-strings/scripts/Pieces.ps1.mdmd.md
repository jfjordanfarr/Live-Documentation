# `tests/integration/programs/powershell/sql-strings/scripts/Pieces.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/Pieces.ps1`
- Entry: program
- File Bytes: 478
- Generated At: 2026-12-08T20:42:28.249Z

## Authored
### Purpose
Pieces of SQL that do not begin a string as a statement and must still draw: a query continued from another string after UNION, and a command line holding its query in quotes.

### Notes
- Written on 2026-12-04 for the true lines a narrower reading of SQL must not lose, modelled on the places the census's comparison found at risk; why is in [the census of that day](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pieces of SQL that do not begin a string as a statement, and must still draw: a query continued from another
string, and a command line that holds its query in quotes.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Audit.server_permissions`](../Database/Audit.server_permissions.sql.mdmd.md#symbol-auditserver_permissions) (contract)
- [`Audit.server_role_members`](../Database/Audit.server_role_members.sql.mdmd.md#symbol-auditserver_role_members) (contract)
- [`Ops.RunNew`](../Database/Ops.RunNew.sql.mdmd.md#symbol-opsrunnew) (contract)
<!-- LIVE-DOC:END Dependencies -->

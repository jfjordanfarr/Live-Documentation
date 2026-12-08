# `tests/integration/programs/powershell/sql-strings/scripts/BareNames.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/BareNames.ps1`
- Entry: program
- File Bytes: 758
- Generated At: 2026-12-08T20:42:28.240Z

## Authored
### Purpose
A script of the made PowerShell sql-strings fixture holding every kind of bare name the census of dbatools and tSQLt found: an allowed value of `[ValidateSet(...)]`, `-in`, `-contains`, `-eq`, `Should -Be`, a hashtable's value and a `.Replace(...)` argument, each a procedure's or table's name standing alone. None is SQL with a verb, so it must draw nothing.

### Notes
- Written on 2026-12-03, its cases first and seen failing, for the PowerShell reader's SQL-string rule; its forms are modelled on the real places a census of dbatools and tSQLt found ([the record, sections 13 and 14](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#14-folding-out-of-sql-strings-and-powershell-reads-its-strings-of-sql)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Each name here stands alone in its string, never in SQL with a verb: each must draw nothing, though a procedure or
table of that name is created in Database/.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Get-SolutionLog` {#symbol-get-solutionlog}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/BareNames.ps1#L4)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

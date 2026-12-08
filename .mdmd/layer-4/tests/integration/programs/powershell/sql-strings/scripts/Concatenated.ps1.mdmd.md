# `tests/integration/programs/powershell/sql-strings/scripts/Concatenated.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/Concatenated.ps1`
- File Bytes: 357
- Generated At: 2026-12-08T20:42:28.243Z

## Authored
### Purpose
A string of SQL joined with `+` to a variable: the procedure's name the variable touches is no name, so nothing must be drawn.

### Notes
- Written on 2026-12-04 for the adversarial review's finding that a concatenation's strings were read one by one; why is in [the census of that day](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A string of SQL joined with + to a value PowerShell fills in: the name the value touches is no name, as it is inside
one string. The code runs Ops.Reset<suffix>, not Ops.Reset. Found by the adversarial review of 2026-12-04.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Invoke-Suffixed` {#symbol-invoke-suffixed}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/powershell/sql-strings/scripts/Concatenated.ps1#L4)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

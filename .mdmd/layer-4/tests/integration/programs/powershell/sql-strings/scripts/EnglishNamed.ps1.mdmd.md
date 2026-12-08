# `tests/integration/programs/powershell/sql-strings/scripts/EnglishNamed.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/sql-strings/scripts/EnglishNamed.ps1`
- Entry: program
- File Bytes: 289
- Generated At: 2026-12-08T20:42:28.247Z

## Authored
### Purpose
A script of the made PowerShell sql-strings fixture holding "Update Shipments from the old list", English whose words read as SQL updating a table the scan holds. It was the rule's known fault until 2026-12-04; since then an UPDATE with no SET is no statement and a FROM outside a statement names nothing, so nothing must be drawn.

### Notes
- Written on 2026-12-03, its cases first and seen failing, for the PowerShell reader's SQL-string rule; its forms are modelled on the real places a census of dbatools and tSQLt found ([the record, sections 13 and 14](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#14-folding-out-of-sql-strings-and-powershell-reads-its-strings-of-sql)).
- Since 2026-12-04 a plain case: the reading of a string as SQL only where it holds a statement was measured and built that day ([the census, section 9](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md#9-english-read-as-sql-measured-and-mended)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A sentence of English whose words read as SQL naming a table Database/ creates. The rule's known fault until
2026-12-04; since then an UPDATE with no SET is no statement and a FROM outside a statement names nothing.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

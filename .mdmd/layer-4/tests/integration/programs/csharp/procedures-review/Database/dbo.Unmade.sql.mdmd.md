# `tests/integration/programs/csharp/procedures-review/Database/dbo.Unmade.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/Database/dbo.Unmade.sql`
- File Bytes: 286
- Generated At: 2026-12-08T20:42:28.041Z

## Authored
### Purpose
Writes CREATE PROCEDURE only in a line comment, a block comment and a printed string, so that it creates none of the procedures Binding.cs runs: they must stay names with no wire. Part of the fixture of the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md).

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Procedures this script does not create: one in a line comment, one in a block comment, one in a string it prints.
CREATE PROCEDURE dbo.RvCommentedOut AS SELECT 1;
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

# `tests/integration/programs/csharp/procedures-review/Database/dbo.RvDeadBranch.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/Database/dbo.RvDeadBranch.sql`
- Entry: opening [`dbo.RvDeadBranch`](#symbol-dborvdeadbranch)
- File Bytes: 51
- Generated At: 2026-12-07T05:04:59.198Z

## Authored
### Purpose
Creates a decoy procedure that App/Preprocessor/IfTrueElse.cs names but does not call: a line to this script is the case "the #else of #if true, which no configuration compiles, draws a line". Part of the fixture of the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md).

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `dbo.RvDeadBranch` {#symbol-dborvdeadbranch}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures-review/Database/dbo.RvDeadBranch.sql#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

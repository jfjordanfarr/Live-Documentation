# `tests/integration/programs/csharp/procedures-review/Database/dbo.RvCallerShadowedConst.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/Database/dbo.RvCallerShadowedConst.sql`
- Entry: opening [`dbo.RvCallerShadowedConst`](#symbol-dborvcallershadowedconst)
- File Bytes: 60
- Generated At: 2026-12-07T05:04:59.189Z

## Authored
### Purpose
Creates a decoy procedure that App/Folding/CallerLocalShadowsConst.cs names but does not call: a line to this script is the case "a local handed to a wrapper is read as the class's const of the same name". Part of the fixture of the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md).

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `dbo.RvCallerShadowedConst` {#symbol-dborvcallershadowedconst}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures-review/Database/dbo.RvCallerShadowedConst.sql#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

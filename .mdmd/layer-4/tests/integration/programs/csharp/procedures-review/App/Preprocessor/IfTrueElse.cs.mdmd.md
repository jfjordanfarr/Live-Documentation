# `tests/integration/programs/csharp/procedures-review/App/Preprocessor/IfTrueElse.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Preprocessor/IfTrueElse.cs`
- Generated At: 2026-12-03T12:53:33.331Z

## Authored
### Purpose
Sections no configuration compiles though their condition is not written false, the #else of #if true and #if !true, each holding a command: the reader reads both. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `IfTrueElse` {#symbol-iftrueelse}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Preprocessor/IfTrueElse.cs#L10)

##### `IfTrueElse` — Summary
Sections that no configuration compiles, though their condition is not written `false`: the `#else` of
`#if true`, and `#if !true`.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Preprocessor/IfTrueElse.cs#L14)

#### `Retired` {#symbol-retired}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Preprocessor/IfTrueElse.cs#L24)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvDeadBranch`](../../Database/dbo.RvDeadBranch.sql.mdmd.md#symbol-dborvdeadbranch) (contract)
- [`dbo.RvLiveBranch`](../../Database/dbo.RvLiveBranch.sql.mdmd.md#symbol-dborvlivebranch) (contract)
- [`dbo.RvNotTrue`](../../Database/dbo.RvNotTrue.sql.mdmd.md#symbol-dborvnottrue) (contract)
<!-- LIVE-DOC:END Dependencies -->

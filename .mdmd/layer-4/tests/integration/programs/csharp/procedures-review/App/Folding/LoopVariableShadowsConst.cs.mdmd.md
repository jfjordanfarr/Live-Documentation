# `tests/integration/programs/csharp/procedures-review/App/Folding/LoopVariableShadowsConst.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Folding/LoopVariableShadowsConst.cs`
- File Bytes: 821
- Generated At: 2026-12-07T05:04:59.171Z

## Authored
### Purpose
A foreach variable with the name of a const of the class, given as a command's text: the reader folds it to the constant. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LoopVariableShadowsConst` {#symbol-loopvariableshadowsconst}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/LoopVariableShadowsConst.cs#L8)

##### `LoopVariableShadowsConst` — Summary
A loop's variable with the name of a `const`: each turn runs a name from the list, never the constant.

#### `RunAll` {#symbol-runall}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/LoopVariableShadowsConst.cs#L13)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvLoopShadowedConst`](../../Database/dbo.RvLoopShadowedConst.sql.mdmd.md#symbol-dborvloopshadowedconst) (contract)
<!-- LIVE-DOC:END Dependencies -->

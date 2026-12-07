# `tests/integration/programs/csharp/procedures-review/App/Folding/LocalShadowsConst.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Folding/LocalShadowsConst.cs`
- File Bytes: 1000
- Generated At: 2026-12-07T05:04:59.170Z

## Authored
### Purpose
A local variable with the name of a const of the class, given as a command's text: the reader folds it to the constant. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LocalShadowsConst` {#symbol-localshadowsconst}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/LocalShadowsConst.cs#L10)

##### `LocalShadowsConst` — Summary
A local variable with the name of a `const` of the class: inside the method the name is the local's, whose value
is known only at run time, and never the constant's.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/LocalShadowsConst.cs#L15)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvShadowedConst`](../../Database/dbo.RvShadowedConst.sql.mdmd.md#symbol-dborvshadowedconst) (contract)
<!-- LIVE-DOC:END Dependencies -->

# `tests/integration/programs/csharp/procedures-review/App/Folding/CallerLocalShadowsConst.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Folding/CallerLocalShadowsConst.cs`
- File Bytes: 866
- Generated At: 2026-12-07T05:04:59.162Z

## Authored
### Purpose
A wrapper's caller hands it a local that has the name of a const of the class: the reader folds the name to the constant. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CallerLocalShadowsConst` {#symbol-callerlocalshadowsconst}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CallerLocalShadowsConst.cs#L7)

##### `CallerLocalShadowsConst` — Summary
A wrapper's caller hands it a local variable that has the name of a `const` of the class.

#### `ExportFor` {#symbol-exportfor}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CallerLocalShadowsConst.cs#L12)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvCallerShadowedConst`](../../Database/dbo.RvCallerShadowedConst.sql.mdmd.md#symbol-dborvcallershadowedconst) (contract)
<!-- LIVE-DOC:END Dependencies -->

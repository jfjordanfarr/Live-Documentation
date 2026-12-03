# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/ConstantCondition.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/ConstantCondition.cs`
- Generated At: 2026-12-03T18:11:49.806Z

## Authored
### Purpose
A conditional on a constant: the compiler folds it to its one live branch, `"CurrentRun"`. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a conditional's branch that a constant condition makes dead, which the compiler folds away. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ConstantCondition` {#symbol-constantcondition}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ConstantCondition.cs#L7)

##### `ConstantCondition` — Summary
A conditional on a constant: the compiler folds it to its one live branch, `"CurrentRun"`.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ConstantCondition.cs#L11)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.CurrentRun`](../../Database/dbo.CurrentRun.sql.mdmd.md#symbol-dbocurrentrun) (contract)
- [`dbo.LegacyNeverRun`](../../Database/dbo.LegacyNeverRun.sql.mdmd.md#symbol-dbolegacyneverrun) (contract)
<!-- LIVE-DOC:END Dependencies -->

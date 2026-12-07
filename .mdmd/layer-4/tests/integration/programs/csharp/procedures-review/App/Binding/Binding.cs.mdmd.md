# `tests/integration/programs/csharp/procedures-review/App/Binding/Binding.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Binding/Binding.cs`
- File Bytes: 2033
- Generated At: 2026-12-07T05:04:59.142Z

## Authored
### Purpose
Names whose binding to a script is in question, each run as a stored procedure through one wrapper: names a script creates only in a comment or a printed string, a one-part name of dbo's table and another schema's procedure, a name that differs from a procedure's by case alone, and SQL Server's own sp_helptext. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Binding` {#symbol-binding}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Binding/Binding.cs#L7)

##### `Binding` — Summary
Names whose binding to a script is in question, each run as a stored procedure.

#### `CreatedNowhere` {#symbol-creatednowhere}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Binding/Binding.cs#L12)

##### `CreatedNowhere` — Summary
Created only in a comment, a block comment and a printed string of a script: no script creates them.

#### `TableNotProcedure` {#symbol-tablenotprocedure}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Binding/Binding.cs#L20)

##### `TableNotProcedure` — Summary
A table of this name in dbo, and a procedure of this name in another schema only.

#### `CaseOnly` {#symbol-caseonly}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Binding/Binding.cs#L26)

##### `CaseOnly` — Summary
A name that differs from a procedure's by case alone, which SQL Server's default collation runs.

#### `Builtin` {#symbol-builtin}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Binding/Binding.cs#L32)

##### `Builtin` — Summary
SQL Server's own procedure, run as one.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `RvBlockCommented` (contract, procedure)
- `RvCommentedOut` (contract, procedure)
- `RvPrinted` (contract, procedure)
- `sp_helptext` (contract, procedure)
- [`dbo.RvCaseOnly`](../../Database/dbo.RvCaseOnly.sql.mdmd.md#symbol-dborvcaseonly) (contract)
<!-- LIVE-DOC:END Dependencies -->

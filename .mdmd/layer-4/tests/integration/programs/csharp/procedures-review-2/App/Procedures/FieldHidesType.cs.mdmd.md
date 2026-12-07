# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/FieldHidesType.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/FieldHidesType.cs`
- File Bytes: 1040
- Generated At: 2026-12-07T05:04:59.012Z

## Authored
### Purpose
A class of constants, whose name a field of another class also bears. The field's type: its `Load` is a value set at run time, not a constant. `Procs.Load` here is the field `Procs`'s `Load`: C# finds a member of the enclosing type before a type of the namespace, so the constant `Procs.Load` is not read. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a member of the enclosing type taken for a type of its name: the field Procs read as the class Procs. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Procs` {#symbol-procs}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/FieldHidesType.cs#L7)

##### `Procs` — Summary
A class of constants, whose name a field of another class also bears.

#### `Load (field overload 1)` {#symbol-load-field-overload-1}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/FieldHidesType.cs#L9)

#### `Names` {#symbol-names}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/FieldHidesType.cs#L13)

##### `Names` — Summary
The field's type: its `Load` is a value set at run time, not a constant.

#### `Load (field overload 2)` {#symbol-load-field-overload-2}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/FieldHidesType.cs#L15)

#### `FieldHidesType` {#symbol-fieldhidestype}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/FieldHidesType.cs#L22)

##### `FieldHidesType` — Summary
`Procs.Load` here is the field `Procs`'s `Load`: C# finds a member of the enclosing type before a
type of the namespace, so the constant `Procs.Load` is not read.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/FieldHidesType.cs#L26)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.HiddenByField`](../../Database/dbo.HiddenByField.sql.mdmd.md#symbol-dbohiddenbyfield) (contract)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Left Unlinked -->
### Left Unlinked
- names that may be the file's variable or a type, left unlinked
  - `Procs.Load`
<!-- LIVE-DOC:END Left Unlinked -->

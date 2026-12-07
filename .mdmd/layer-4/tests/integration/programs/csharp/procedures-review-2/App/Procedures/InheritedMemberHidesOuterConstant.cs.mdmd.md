# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/InheritedMemberHidesOuterConstant.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/InheritedMemberHidesOuterConstant.cs`
- File Bytes: 848
- Generated At: 2026-12-07T05:04:59.019Z

## Authored
### Purpose
An outer type's constant, hidden in a nested type by a member that type inherits from a framework base. `Message` here is `Exception.Message`, inherited: C# looks in the nested type and its bases before the outer type. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a member inherited from a base the workspace does not declare (Exception.Message) hides an outer type's constant. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Outer` {#symbol-outer}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/InheritedMemberHidesOuterConstant.cs#L8)

##### `Outer` — Summary
An outer type's constant, hidden in a nested type by a member that type inherits from a framework base.

#### `Message` {#symbol-message}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/InheritedMemberHidesOuterConstant.cs#L10)

#### `Failure (class)` {#symbol-failure-class}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/InheritedMemberHidesOuterConstant.cs#L13)

##### `Failure (class)` — Summary
`Message` here is `Exception.Message`, inherited: C# looks in the nested type and its bases before the outer type.

##### `Failure (class)` — Links
- `Exception.Message`

#### `Failure (constructor)` {#symbol-failure-constructor}
- Type: constructor
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/InheritedMemberHidesOuterConstant.cs#L15)

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/InheritedMemberHidesOuterConstant.cs#L17)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.OuterConstant`](../../Database/dbo.OuterConstant.sql.mdmd.md#symbol-dboouterconstant) (contract)
<!-- LIVE-DOC:END Dependencies -->

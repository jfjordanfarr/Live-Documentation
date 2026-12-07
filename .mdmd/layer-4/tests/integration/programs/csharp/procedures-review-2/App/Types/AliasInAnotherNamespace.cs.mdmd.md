# `tests/integration/programs/csharp/procedures-review-2/App/Types/AliasInAnotherNamespace.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Types/AliasInAnotherNamespace.cs`
- File Bytes: 545
- Generated At: 2026-12-07T05:04:59.047Z

## Authored
### Purpose
The alias `Thing` is written in this namespace block, and holds in it alone. `Thing` here is `Review2.Types.Thing`: the other block's alias does not reach this one. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a using alias read outside the namespace block that declares it. Holds at 4fd9fd166: the alias inside its own block. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LeftUser` {#symbol-leftuser}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/AliasInAnotherNamespace.cs#L6)

##### `LeftUser` — Summary
The alias `Thing` is written in this namespace block, and holds in it alone.

#### `Take (method overload 1)` {#symbol-take-method-overload-1}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/AliasInAnotherNamespace.cs#L8)
- Parameters: `thing`: [`Thing`](./Circle.cs.mdmd.md#symbol-circle)

#### `RightUser` {#symbol-rightuser}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/AliasInAnotherNamespace.cs#L17)

##### `RightUser` — Summary
`Thing` here is `Review2.Types.Thing`: the other block's alias does not reach this one.

#### `Take (method overload 2)` {#symbol-take-method-overload-2}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/AliasInAnotherNamespace.cs#L19)
- Parameters: `thing`: [`Thing`](./Circle.cs.mdmd.md#symbol-circle)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Circle`](./Circle.cs.mdmd.md#symbol-circle)
<!-- LIVE-DOC:END Dependencies -->

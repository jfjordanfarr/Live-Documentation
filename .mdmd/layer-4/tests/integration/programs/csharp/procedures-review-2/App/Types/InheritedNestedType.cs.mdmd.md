# `tests/integration/programs/csharp/procedures-review-2/App/Types/InheritedNestedType.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Types/InheritedNestedType.cs`
- File Bytes: 379
- Generated At: 2026-12-07T05:04:59.065Z

## Authored
### Purpose
`KeyCollection` here is `Dictionary<string, int>.KeyCollection`, inherited: C# looks in the type's bases before its namespace. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a nested type inherited from a base the workspace does not declare (Dictionary<,>.KeyCollection). The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Lookup` {#symbol-lookup}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/InheritedNestedType.cs#L6)

##### `Lookup` — Summary
`KeyCollection` here is `Dictionary<string, int>.KeyCollection`, inherited: C# looks in the type's bases before its namespace.

#### `AllKeys` {#symbol-allkeys}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/InheritedNestedType.cs#L8)
- Returns: [`KeyCollection`](./Entity.cs.mdmd.md#symbol-keycollection)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Entity.KeyCollection`](./Entity.cs.mdmd.md#symbol-keycollection)
<!-- LIVE-DOC:END Dependencies -->

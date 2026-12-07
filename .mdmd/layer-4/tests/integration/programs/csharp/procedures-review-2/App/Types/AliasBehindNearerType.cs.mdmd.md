# `tests/integration/programs/csharp/procedures-review-2/App/Types/AliasBehindNearerType.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Types/AliasBehindNearerType.cs`
- File Bytes: 464
- Generated At: 2026-12-07T05:04:59.045Z

## Authored
### Purpose
A `Shape` of the namespace, which C# finds before the compilation unit's alias of that name. `Shape` in its signature is `Review2.Types.Drawing.Shape`, not the alias's `Circle`. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a using alias read before a nearer namespace member of its name. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Shape` {#symbol-shape}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/AliasBehindNearerType.cs#L6)

##### `Shape` — Summary
A `Shape` of the namespace, which C# finds before the compilation unit's alias of that name.

#### `Canvas` {#symbol-canvas}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/AliasBehindNearerType.cs#L11)

##### `Canvas` — Summary
`Shape` in its signature is `Review2.Types.Drawing.Shape`, not the alias's `Circle`.

#### `Draw` {#symbol-draw}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/AliasBehindNearerType.cs#L13)
- Parameters: `shape`: [`Shape`](./Circle.cs.mdmd.md#symbol-circle)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Circle`](./Circle.cs.mdmd.md#symbol-circle)
<!-- LIVE-DOC:END Dependencies -->

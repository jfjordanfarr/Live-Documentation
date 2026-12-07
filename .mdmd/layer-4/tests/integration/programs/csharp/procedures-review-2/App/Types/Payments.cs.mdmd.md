# `tests/integration/programs/csharp/procedures-review-2/App/Types/Payments.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Types/Payments.cs`
- File Bytes: 245
- Generated At: 2026-12-07T05:04:59.070Z

## Authored
### Purpose
Its base writes one type argument, so it is `Batch<T>` of `BatchGeneric.cs`, never the `Batch` of `Batch.cs`. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a miss: a generic base whose non-generic namesake lives in another file draws no link. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Payments` {#symbol-payments}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/Payments.cs#L4)
- Extends: [`Batch`](./BatchGeneric.cs.mdmd.md#symbol-batch)

##### `Payments` — Summary
Its base writes one type argument, so it is `Batch<T>` of `BatchGeneric.cs`, never the `Batch` of `Batch.cs`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`BatchGeneric.Batch`](./BatchGeneric.cs.mdmd.md#symbol-batch)
- [`Entity`](./Entity.cs.mdmd.md#symbol-entity)
<!-- LIVE-DOC:END Dependencies -->

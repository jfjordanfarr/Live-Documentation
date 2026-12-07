# `tests/integration/programs/csharp/procedures-review-2/App/Types/GlobalUser.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Types/GlobalUser.cs`
- File Bytes: 283
- Generated At: 2026-12-07T05:04:59.063Z

## Authored
### Purpose
`global::Report.Model` is the global namespace's `Report.Model`, never `Review2.Types.Report.Model`. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: global:: dropped: the name read from the nearest namespace out. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `GlobalUser` {#symbol-globaluser}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/GlobalUser.cs#L4)

##### `GlobalUser` — Summary
`global::Report.Model` is the global namespace's `Report.Model`, never `Review2.Types.Report.Model`.

#### `Use` {#symbol-use}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Types/GlobalUser.cs#L6)
- Parameters: `model`: [`Model`](./NearReport.cs.mdmd.md#symbol-model)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`NearReport.Model`](./NearReport.cs.mdmd.md#symbol-model)
<!-- LIVE-DOC:END Dependencies -->

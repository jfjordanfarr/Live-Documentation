# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityA.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityA.cs`
- File Bytes: 563
- Generated At: 2026-12-07T05:04:58.999Z

## Authored
### Purpose
The non-generic `Ledger`: its constant and its helper are its own, and no `Ledger<T>` sees them. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Holds a declaration the cases beside it lean on; it is no case of its own. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Ledger` {#symbol-ledger}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityA.cs#L7)

##### `Ledger` — Summary
The non-generic `Ledger`: its constant and its helper are its own, and no `Ledger<T>` sees them.

#### `Name` {#symbol-name}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityA.cs#L9)

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityA.cs#L11)
- Parameters: `type`: `CommandType`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.LedgerPlain`](../../Database/dbo.LedgerPlain.sql.mdmd.md#symbol-dboledgerplain) (contract)
<!-- LIVE-DOC:END Dependencies -->

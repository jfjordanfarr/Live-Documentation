# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityB.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityB.cs`
- File Bytes: 1031
- Generated At: 2026-12-07T05:04:59.002Z

## Authored
### Purpose
A journal whose `Run` writes a log line and runs nothing. `Ledger<T>`, another type than `Ledger`: `Name` here is its own constant, and `Run` the one it inherits from `Journal`. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: Ledger and Ledger<T> taken for one enclosing type: the other's constant folded, the other's helper followed. Broken at 4fd9fd166: a miss: the type's own constant, behind its namesake's. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Journal` {#symbol-journal}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityB.cs#L7)

##### `Journal` — Summary
A journal whose `Run` writes a log line and runs nothing.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityB.cs#L9)
- Parameters: `type`: `CommandType`

#### `Ledger` {#symbol-ledger}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityB.cs#L20)
- Extends: [`Journal`](#symbol-journal)

##### `Ledger` — Summary
`Ledger<T>`, another type than `Ledger`: `Name` here is its own constant, and `Run` the
one it inherits from `Journal`.

#### `Name` {#symbol-name}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityB.cs#L22)

#### `Read` {#symbol-read}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityB.cs#L24)
- Parameters: `connection`: `SqlConnection`

#### `Log` {#symbol-log}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ArityB.cs#L31)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.LedgerGeneric`](../../Database/dbo.LedgerGeneric.sql.mdmd.md#symbol-dboledgergeneric) (contract)
- [`dbo.LedgerLogNeverRun`](../../Database/dbo.LedgerLogNeverRun.sql.mdmd.md#symbol-dboledgerlogneverrun) (contract)
<!-- LIVE-DOC:END Dependencies -->

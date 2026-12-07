# `tests/integration/programs/csharp/procedures/App/Orders/EnterpriseReader.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Orders/EnterpriseReader.cs`
- File Bytes: 1421
- Generated At: 2026-12-07T05:04:59.264Z

## Authored
### Purpose
Enterprise Library's `GetStoredProcCommand`, given a procedure's name as its argument, which joins; and a trap beside it: a bare name given to `GetSqlStringCommand`, which is SQL text.

### Notes
- Written on 2026-12-04 for the C# by-name rule's position "Enterprise Library's `GetStoredProcCommand`", whose real form is the Data Access Application Block's own tests; why, and the real places read by hand, are in [the census of that day](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `EnterpriseReader (class)` {#symbol-enterprisereader-class}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/EnterpriseReader.cs#L8)

##### `EnterpriseReader (class)` — Summary
Enterprise Library's Data Access Block, whose GetStoredProcCommand takes a procedure's name.

#### `EnterpriseReader (constructor)` {#symbol-enterprisereader-constructor}
- Type: constructor
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/EnterpriseReader.cs#L12)
- Parameters: `database`: `Database`

#### `Lines` {#symbol-lines}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/EnterpriseReader.cs#L17)
- Returns: `IDataReader`

#### `Archived` {#symbol-archived}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/EnterpriseReader.cs#L28)
- Returns: `IDataReader`

##### `Archived` — Summary
A procedure no script of the scan creates, named where the code says it is one: kept as a name.

#### `Text` {#symbol-text}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/EnterpriseReader.cs#L34)
- Returns: `IDataReader`

##### `Text` — Summary
A bare name given for SQL text names no procedure.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `ListArchivedLines` (contract, procedure)
- `Microsoft.Practices.EnterpriseLibrary.Data`
- [`dbo.ListOrderLines`](../../Database/dbo.ListOrderLines.sql.mdmd.md#symbol-dbolistorderlines) (contract)
<!-- LIVE-DOC:END Dependencies -->

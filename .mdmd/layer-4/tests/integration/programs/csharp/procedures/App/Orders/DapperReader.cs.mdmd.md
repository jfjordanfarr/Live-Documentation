# `tests/integration/programs/csharp/procedures/App/Orders/DapperReader.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Orders/DapperReader.cs`
- File Bytes: 1438
- Generated At: 2026-12-07T05:04:59.261Z

## Authored
### Purpose
Dapper's calls given a procedure's name and `CommandType.StoredProcedure` in the same call, the type by name (`commandType:`) and in its place, each of which joins; and two traps beside them: a bare name run as text, and a procedure's name inside the parameters' object, which is no argument of the call.

### Notes
- Written on 2026-12-04 for the C# by-name rule's position "a call that also passes `CommandType.StoredProcedure`", whose real form is Frapper's Dapper repository classes; why, and the real places read by hand, are in [the census of that day](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md), asked for in [the day's record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `DapperReader (class)` {#symbol-dapperreader-class}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/DapperReader.cs#L8)

##### `DapperReader (class)` — Summary
Dapper's calls, given a procedure's name and the command's type in the same call.

#### `DapperReader (constructor)` {#symbol-dapperreader-constructor}
- Type: constructor
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/DapperReader.cs#L12)
- Parameters: `connection`: `IDbConnection`

#### `Page` {#symbol-page}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/DapperReader.cs#L18)

##### `Page` — Summary
The type given by name, `commandType:`.

#### `Count` {#symbol-count}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/DapperReader.cs#L24)

##### `Count` — Summary
The type given in its place, after the parameters, transaction, buffering and timeout.

#### `Text` {#symbol-text}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/DapperReader.cs#L30)

##### `Text` — Summary
A bare name run as text names no procedure.

#### `Nested` {#symbol-nested}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/DapperReader.cs#L36)

##### `Nested` — Summary
A name inside the parameters' object is no argument of the call.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `Dapper`
- [`dbo.CountOrders`](../../Database/dbo.CountOrders.sql.mdmd.md#symbol-dbocountorders) (contract)
- [`dbo.PageOrders`](../../Database/dbo.PageOrders.sql.mdmd.md#symbol-dbopageorders) (contract)
<!-- LIVE-DOC:END Dependencies -->

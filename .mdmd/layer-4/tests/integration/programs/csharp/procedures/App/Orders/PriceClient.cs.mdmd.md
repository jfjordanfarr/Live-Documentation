# `tests/integration/programs/csharp/procedures/App/Orders/PriceClient.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Orders/PriceClient.cs`
- File Bytes: 1041
- Generated At: 2026-12-07T05:04:59.269Z

## Authored
### Purpose
Microsoft's `SqlHelper` given a procedure's name right after `CommandType.StoredProcedure`, which joins; and two traps beside it: `SqlHelper` with `CommandType.Text`, and a logger given the type and a string.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `PriceClient (class)` {#symbol-priceclient-class}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/PriceClient.cs#L8)

##### `PriceClient (class)` — Summary
Microsoft's SqlHelper, given the name right after the command's type.

#### `PriceClient (constructor)` {#symbol-priceclient-constructor}
- Type: constructor
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/PriceClient.cs#L12)

#### `Price` {#symbol-price}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/PriceClient.cs#L17)

#### `Text` {#symbol-text}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/PriceClient.cs#L23)

##### `Text` — Summary
A bare name run as text names no procedure.

#### `Log` {#symbol-log}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/PriceClient.cs#L29)

##### `Log` — Summary
A logger given the type and a string: its body sets no command's text.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `Microsoft.ApplicationBlocks.Data`
- [`Logger`](../Logging/Logger.cs.mdmd.md#symbol-logger)
- [`dbo.PriceOrder`](../../Database/dbo.PriceOrder.sql.mdmd.md#symbol-dbopriceorder) (contract)
- [`dbo.Traps.dbo.Saving`](../../Database/dbo.Traps.sql.mdmd.md#symbol-dbosaving) (contract)
<!-- LIVE-DOC:END Dependencies -->

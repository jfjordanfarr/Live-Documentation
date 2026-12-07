# `tests/integration/programs/csharp/procedures/App/Orders/SalesReader.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Orders/SalesReader.cs`
- File Bytes: 528
- Generated At: 2026-12-07T05:04:59.271Z

## Authored
### Purpose
A name written with its schema, `sales.GetOrder`, which must bind to the `sales` procedure and not to `dbo`'s namesake.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SalesReader` {#symbol-salesreader}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/SalesReader.cs#L7)

##### `SalesReader` — Summary
A name written with its schema binds to that schema's procedure, not to dbo's namesake.

#### `Get` {#symbol-get}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/SalesReader.cs#L9)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`sales.GetOrder`](../../Database/sales.GetOrder.sql.mdmd.md#symbol-salesgetorder) (contract)
<!-- LIVE-DOC:END Dependencies -->

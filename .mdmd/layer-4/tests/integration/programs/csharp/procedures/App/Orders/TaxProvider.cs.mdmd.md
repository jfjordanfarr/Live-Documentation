# `tests/integration/programs/csharp/procedures/App/Orders/TaxProvider.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Orders/TaxProvider.cs`
- File Bytes: 1296
- Generated At: 2026-12-07T05:04:59.275Z

## Authored
### Purpose
A provider that sets each command through its own helper with the name held in a constant, which joins; and a helper given the name before the type, a trap the rule's position does not read.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TaxProvider` {#symbol-taxprovider}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/TaxProvider.cs#L7)

##### `TaxProvider` — Summary
A provider that sets each command through its own helper, the name held in a constant.

#### `Tax` {#symbol-tax}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/TaxProvider.cs#L11)
- Parameters: `connection`: `SqlConnection`

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/TaxProvider.cs#L22)
- Parameters: `connection`: `SqlConnection`

##### `Run` — Summary
A helper given the name before the type: its body sets the command's text and type from the two, so the call runs the procedure.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`TaxProvider.Helpers`](./TaxProvider.Helpers.cs.mdmd.md)
- [`dbo.NameFirst`](../../Database/dbo.NameFirst.sql.mdmd.md#symbol-dbonamefirst) (contract)
- [`dbo.TaxOrder`](../../Database/dbo.TaxOrder.sql.mdmd.md#symbol-dbotaxorder) (contract)
<!-- LIVE-DOC:END Dependencies -->

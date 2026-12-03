# `tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs`
- Generated At: 2026-12-03T12:17:23.527Z

## Authored
### Purpose
The forms the command rule joins, one method each: a command's constructor text, `CommandText` as a statement and in an initializer, a data adapter's select command set in a nested initializer, both branches of a conditional, a name held in a constant with its schema and in brackets, and a procedure no script creates, kept as a name.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OrderReader` {#symbol-orderreader}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs#L7)

##### `OrderReader` — Summary
Reads and writes orders through stored procedures, each named as the command's own text.

#### `Get` {#symbol-get}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs#L13)

##### `Get` — Summary
The name as the constructor's first argument, the type set on the command after it.

#### `Save` {#symbol-save}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs#L24)

##### `Save` — Summary
The name and the type set on the command as statements.

#### `List` {#symbol-list}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs#L34)

##### `List` — Summary
The name and the type in the command's initializer.

#### `Cancel` {#symbol-cancel}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs#L46)
- Returns: `DataTable`

##### `Cancel` — Summary
A data adapter, its select command's type set in a nested initializer.

#### `Archive` {#symbol-archive}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs#L61)

##### `Archive` — Summary
One of two names, chosen by a condition.

#### `Ship` {#symbol-ship}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs#L73)

##### `Ship` — Summary
The name held in a constant, written with its schema and in brackets.

#### `Missing` {#symbol-missing}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Orders/OrderReader.cs#L80)

##### `Missing` — Summary
A procedure no script of the workspace creates: kept as a name, with no wire.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `MissingOrder` (contract)
- [`dbo.ArchiveOrder`](../../Database/dbo.ArchiveOrder.sql.mdmd.md#symbol-dboarchiveorder) (contract)
- [`dbo.CancelOrder`](../../Database/dbo.CancelOrder.sql.mdmd.md#symbol-dbocancelorder) (contract)
- [`dbo.GetOrder`](../../Database/dbo.GetOrder.sql.mdmd.md#symbol-dbogetorder) (contract)
- [`dbo.ListParcels`](../../Database/dbo.ListParcels.sql.mdmd.md#symbol-dbolistparcels) (contract)
- [`dbo.RestoreOrder`](../../Database/dbo.RestoreOrder.sql.mdmd.md#symbol-dborestoreorder) (contract)
- [`dbo.SaveOrder`](../../Database/dbo.SaveOrder.sql.mdmd.md#symbol-dbosaveorder) (contract)
- [`dbo.ShipOrder`](../../Database/dbo.ShipOrder.sql.mdmd.md#symbol-dboshiporder) (contract)
<!-- LIVE-DOC:END Dependencies -->

# `tests/integration/programs/csharp/designers/Model/Store.edmx`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/designers/Model/Store.edmx`
- File Bytes: 4703
- Generated At: 2026-12-07T05:04:58.833Z

## Authored
### Purpose
An Entity Framework model of version 3.0 whose storage model holds every form met on real files: a table renamed by `Table`, a view by its defining query, an entity set with no schema, a procedure whose store name has spaces, composable functions, a function of command text, a built-in function, and traps in the conceptual model and an XML comment; part of the made fixture of the designer readers (`tests/integration/live-docs/designers.test.ts`).

### Notes
- Written on 2026-12-04 by builder `designers`, asked for in [the day's record, turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1): the owner shows the tool on .NET Framework code where requests reach SQL Server through designer files, and the census of that day found 137 places naming the database in designer files no reader read. [The measurement](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md) tells how the forms were read on real files and what an independent review broke.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OrderEntity` {#symbol-orderentity}
- Type: entity
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Model/Store.edmx#L62)

#### `usp_Renamed_Import` {#symbol-usp_renamed_import}
- Type: query
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Model/Store.edmx#L73)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `StoreModelStoreContainer.Patrons` (contract, database-object)
- [`dbo.Orders.dbo.Consignments`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboconsignments) (contract)
- [`dbo.Orders.dbo.vw_OrderSummary`](../Database/dbo.Orders.sql.mdmd.md#symbol-dbovw_ordersummary) (contract)
- [`dbo.Procedures.dbo.Sales by Year`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbosales-by-year) (contract)
- [`dbo.Procedures.dbo.fn_OrderTotal`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbofn_ordertotal) (contract)
- [`dbo.Procedures.dbo.tvf_OpenOrders`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbotvf_openorders) (contract)
<!-- LIVE-DOC:END Dependencies -->

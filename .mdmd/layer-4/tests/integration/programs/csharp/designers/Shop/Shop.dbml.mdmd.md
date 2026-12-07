# `tests/integration/programs/csharp/designers/Shop/Shop.dbml`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/designers/Shop/Shop.dbml`
- File Bytes: 2116
- Generated At: 2026-12-07T05:04:58.843Z

## Authored
### Purpose
A LINQ to SQL model: tables, a bracketed name, a view, a procedure called by another method name, a composable function, a procedure no script creates, a `<Table>` naming a procedure, and a table in an XML comment; part of the made fixture of the designer readers (`tests/integration/live-docs/designers.test.ts`).

### Notes
- Written on 2026-12-04 by builder `designers`, asked for in [the day's record, turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1): the owner shows the tool on .NET Framework code where requests reach SQL Server through designer files, and the census of that day found 137 places naming the database in designer files no reader read. [The measurement](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md) tells how the forms were read on real files and what an independent review broke.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Order` {#symbol-order}
- Type: entity
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.dbml#L4)

#### `OrderDetail` {#symbol-orderdetail}
- Type: entity
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.dbml#L10)

#### `OrderSummary` {#symbol-ordersummary}
- Type: entity
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.dbml#L15)

#### `Mistake` {#symbol-mistake}
- Type: entity
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.dbml#L20)

#### `MethodName` {#symbol-methodname}
- Type: query
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.dbml#L25)

#### `OrderTotal` {#symbol-ordertotal}
- Type: query
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.dbml#L31)

#### `NotInTheScan` {#symbol-notinthescan}
- Type: query
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.dbml#L35)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `dbo.OnlyAProcedure` (contract, database-object)
- `dbo.usp_NotInTheScan` (contract, procedure)
- [`dbo.Orders.dbo.Consignments`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboconsignments) (contract)
- [`dbo.Orders.dbo.Order Details`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboorder-details) (contract)
- [`dbo.Orders.dbo.vw_OrderSummary`](../Database/dbo.Orders.sql.mdmd.md#symbol-dbovw_ordersummary) (contract)
- [`dbo.Procedures.dbo.fn_OrderTotal`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbofn_ordertotal) (contract)
- [`dbo.Procedures.dbo.usp_GetOrder`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbousp_getorder) (contract)
<!-- LIVE-DOC:END Dependencies -->

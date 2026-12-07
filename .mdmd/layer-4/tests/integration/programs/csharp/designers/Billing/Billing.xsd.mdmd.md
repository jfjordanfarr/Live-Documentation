# `tests/integration/programs/csharp/designers/Billing/Billing.xsd`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/designers/Billing/Billing.xsd`
- File Bytes: 6477
- Generated At: 2026-12-07T05:04:58.821Z

## Authored
### Purpose
A typed DataSet in the shape Visual Studio's designer writes: SQL text (an escaped `>`, a CDATA section), stored procedures written with and without their database, a scalar function its source marks as one, a procedure no script creates, an in-memory table, and a source left in an XML comment; part of the made fixture of the designer readers (`tests/integration/live-docs/designers.test.ts`).

### Notes
- Written on 2026-12-04 by builder `designers`, asked for in [the day's record, turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1): the owner shows the tool on .NET Framework code where requests reach SQL Server through designer files, and the census of that day found 137 places naming the database in designer files no reader read. [The measurement](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md) tells how the forms were read on real files and what an independent review broke.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OrderTotal` {#symbol-ordertotal}
- Type: query
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Billing/Billing.xsd#L46)

#### `Refund` {#symbol-refund}
- Type: query
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Billing/Billing.xsd#L53)

#### `Archive` {#symbol-archive}
- Type: query
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Billing/Billing.xsd#L60)

#### `OpenSummary` {#symbol-opensummary}
- Type: query
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Billing/Billing.xsd#L67)

#### `Orders` {#symbol-orders}
- Type: data-table
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Billing/Billing.xsd#L81)

#### `InMemoryOrders` {#symbol-inmemoryorders}
- Type: data-table
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Billing/Billing.xsd#L89)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `dbo.usp_Archive` (contract, procedure)
- [`dbo.Orders.dbo.Consignments`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboconsignments) (contract)
- [`dbo.Orders.dbo.Order Details`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboorder-details) (contract)
- [`dbo.Orders.dbo.vw_OrderSummary`](../Database/dbo.Orders.sql.mdmd.md#symbol-dbovw_ordersummary) (contract)
- [`dbo.Procedures.dbo.fn_OrderTotal`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbofn_ordertotal) (contract)
- [`dbo.Procedures.dbo.usp_GetOrder`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbousp_getorder) (contract)
- [`dbo.Procedures.sales.usp_Refund`](../Database/dbo.Procedures.sql.mdmd.md#symbol-salesusp_refund) (contract)
<!-- LIVE-DOC:END Dependencies -->

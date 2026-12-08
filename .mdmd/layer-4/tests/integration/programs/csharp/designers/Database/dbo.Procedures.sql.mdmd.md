# `tests/integration/programs/csharp/designers/Database/dbo.Procedures.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/designers/Database/dbo.Procedures.sql`
- Entry: opening [`dbo.usp_GetOrder`](#symbol-dbousp_getorder)
- Entry: opening [`dbo.Sales by Year`](#symbol-dbosales-by-year)
- Entry: opening [`sales.usp_Refund`](#symbol-salesusp_refund)
- Entry: opening [`dbo.fn_OrderTotal`](#symbol-dbofn_ordertotal)
- Entry: opening [`dbo.tvf_OpenOrders`](#symbol-dbotvf_openorders)
- File Bytes: 651
- Generated At: 2026-12-08T20:42:27.800Z

## Authored
### Purpose
Creates the procedures and functions the fixture's designer files call; part of the made fixture of the designer readers (`tests/integration/live-docs/designers.test.ts`).

### Notes
- Written on 2026-12-04 by builder `designers`, asked for in [the day's record, turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1): the owner shows the tool on .NET Framework code where requests reach SQL Server through designer files, and the census of that day found 137 places naming the database in designer files no reader read. [The measurement](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md) tells how the forms were read on real files and what an independent review broke.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The procedures and functions the designer files call.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `dbo.usp_GetOrder` {#symbol-dbousp_getorder}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Database/dbo.Procedures.sql#L2)

#### `dbo.Sales by Year` {#symbol-dbosales-by-year}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Database/dbo.Procedures.sql#L4)

#### `sales.usp_Refund` {#symbol-salesusp_refund}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Database/dbo.Procedures.sql#L6)

#### `dbo.fn_OrderTotal` {#symbol-dbofn_ordertotal}
- Type: sql-function
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Database/dbo.Procedures.sql#L8)

#### `dbo.tvf_OpenOrders` {#symbol-dbotvf_openorders}
- Type: sql-function
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Database/dbo.Procedures.sql#L10)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.Orders.dbo.Consignments`](./dbo.Orders.sql.mdmd.md#symbol-dboconsignments)
<!-- LIVE-DOC:END Dependencies -->

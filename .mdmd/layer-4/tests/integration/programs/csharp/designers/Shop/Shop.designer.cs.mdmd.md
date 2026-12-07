# `tests/integration/programs/csharp/designers/Shop/Shop.designer.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/designers/Shop/Shop.designer.cs`
- File Bytes: 1724
- Generated At: 2026-12-07T05:04:58.845Z

## Authored
### Purpose
The code LINQ to SQL's designer generates from `Shop.dbml`, cut to its mapping: `Table` and `Function` attributes written qualified and through the file's `using`, a composable function, and a table name whose only object is a procedure; part of the made fixture of the designer readers (`tests/integration/live-docs/designers.test.ts`).

### Notes
- Written on the evening of 2026-12-04 by builder `designers`, on root's ruling after [the day's record, turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1), when LINQ to SQL's attributes were read by the C# reader; [the measurement, section 8](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md#8-the-second-milestone) tells what a second independent review broke and how it was mended.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ShopDataContext (class)` {#symbol-shopdatacontext-class}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L10)
- Extends: `DataContext`

#### `ShopDataContext (constructor)` {#symbol-shopdatacontext-constructor}
- Type: constructor
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L12)

#### `Orders` {#symbol-orders}
- Type: property
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L14)

#### `MethodName` {#symbol-methodname}
- Type: method
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L17)
- Returns: `ISingleResult`, [`Order`](#symbol-order)

#### `OrderTotal` {#symbol-ordertotal}
- Type: method
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L24)

#### `Order` {#symbol-order}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L31)

#### `OrderId (property overload 1)` {#symbol-orderid-property-overload-1}
- Type: property
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L34)

#### `OrderDetail` {#symbol-orderdetail}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L38)

#### `OrderId (property overload 2)` {#symbol-orderid-property-overload-2}
- Type: property
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L40)

#### `OrderSummary` {#symbol-ordersummary}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L44)

#### `OrderId (property overload 3)` {#symbol-orderid-property-overload-3}
- Type: property
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L46)

#### `Mistake` {#symbol-mistake}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L50)

#### `Id` {#symbol-id}
- Type: property
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Shop.designer.cs#L52)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `dbo.OnlyAProcedure` (contract, database-object)
- [`dbo.Orders.dbo.Consignments`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboconsignments) (contract)
- [`dbo.Orders.dbo.Order Details`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboorder-details) (contract)
- [`dbo.Orders.dbo.vw_OrderSummary`](../Database/dbo.Orders.sql.mdmd.md#symbol-dbovw_ordersummary) (contract)
- [`dbo.Procedures.dbo.fn_OrderTotal`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbofn_ordertotal) (contract)
- [`dbo.Procedures.dbo.usp_GetOrder`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbousp_getorder) (contract)
<!-- LIVE-DOC:END Dependencies -->

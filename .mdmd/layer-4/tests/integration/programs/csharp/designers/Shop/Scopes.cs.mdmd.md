# `tests/integration/programs/csharp/designers/Shop/Scopes.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/designers/Shop/Scopes.cs`
- File Bytes: 1081
- Generated At: 2026-12-08T20:42:27.810Z

## Authored
### Purpose
Where a LINQ to SQL attribute is LINQ to SQL's as the compiler binds it: a project's own `TableAttribute` in an enclosing namespace, found before the file's `using`, and aliases of the namespace and of the attribute; part of the made fixture of the designer readers (`tests/integration/live-docs/designers.test.ts`).

### Notes
- Written on the evening of 2026-12-04 by builder `designers`, on root's ruling after [the day's record, turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1), when LINQ to SQL's attributes were read by the C# reader; [the measurement, section 8](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md#8-the-second-milestone) tells what a second independent review broke and how it was mended.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Where a LINQ to SQL attribute is LINQ to SQL's, as the compiler binds its name (the second review of 2026-12-04):
a project's own TableAttribute in an enclosing namespace is found before a using's; a using inside one namespace
opens nothing in its sibling; an alias of the namespace or of the attribute is LINQ to SQL's.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TableAttribute` {#symbol-tableattribute}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Scopes.cs#L13)
- Extends: `Attribute`

#### `Name` {#symbol-name}
- Type: property
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Scopes.cs#L15)

#### `Cache` {#symbol-cache}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Scopes.cs#L20)

#### `Summary` {#symbol-summary}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Scopes.cs#L26)

#### `Detail` {#symbol-detail}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Scopes.cs#L29)

#### `Totals` {#symbol-totals}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Scopes.cs#L31)

#### `OrderTotal` {#symbol-ordertotal}
- Type: method
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Scopes.cs#L34)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.Orders.dbo.Order Details`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboorder-details) (contract)
- [`dbo.Orders.dbo.vw_OrderSummary`](../Database/dbo.Orders.sql.mdmd.md#symbol-dbovw_ordersummary) (contract)
- [`dbo.Procedures.dbo.fn_OrderTotal`](../Database/dbo.Procedures.sql.mdmd.md#symbol-dbofn_ordertotal) (contract)
<!-- LIVE-DOC:END Dependencies -->

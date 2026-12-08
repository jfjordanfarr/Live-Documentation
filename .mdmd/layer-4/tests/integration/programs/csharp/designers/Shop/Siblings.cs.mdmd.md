# `tests/integration/programs/csharp/designers/Shop/Siblings.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/designers/Shop/Siblings.cs`
- File Bytes: 418
- Generated At: 2026-12-08T20:42:27.816Z

## Authored
### Purpose
A `using System.Data.Linq.Mapping` inside one namespace block opens nothing in its sibling, whose `[Table]` is another attribute; part of the made fixture of the designer readers (`tests/integration/live-docs/designers.test.ts`).

### Notes
- Written on the evening of 2026-12-04 by builder `designers`, on root's ruling after [the day's record, turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1), when LINQ to SQL's attributes were read by the C# reader; [the measurement, section 8](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md#8-the-second-milestone) tells what a second independent review broke and how it was mended.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A using inside one namespace opens nothing in its sibling: the second block's [Table] is Shop.Functions' own
attribute (NotLinq.cs), and names no database object.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Shipment` {#symbol-shipment}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Siblings.cs#L8)

#### `Draft` {#symbol-draft}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/designers/Shop/Siblings.cs#L16)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.Orders.dbo.Consignments`](../Database/dbo.Orders.sql.mdmd.md#symbol-dboconsignments) (contract)
- [`NotLinq.TableAttribute`](./NotLinq.cs.mdmd.md#symbol-tableattribute)
<!-- LIVE-DOC:END Dependencies -->

# `tests/integration/programs/csharp/procedures/Database/sales.GetOrder.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/Database/sales.GetOrder.sql`
- Entry: opening [`sales.GetOrder`](#symbol-salesgetorder)
- File Bytes: 121
- Generated At: 2026-12-07T05:04:59.320Z

## Authored
### Purpose
A procedure (or table) of the made procedures fixture: the namesake in another schema, joined only by a name that writes `sales.`. It exists so that a C# file of the fixture has something real to join to, by the rule that file holds.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `sales.GetOrder` {#symbol-salesgetorder}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/sales.GetOrder.sql#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.Parcels`](./dbo.Parcels.sql.mdmd.md#symbol-dboparcels)
<!-- LIVE-DOC:END Dependencies -->

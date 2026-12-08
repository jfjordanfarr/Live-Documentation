# `tests/integration/fixtures/sql-schemas/archive.PurgeOrders.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/sql-schemas/archive.PurgeOrders.sql`
- Entry: opening [`archive.PurgeOrders`](#symbol-archivepurgeorders)
- File Bytes: 182
- Generated At: 2026-12-08T20:42:27.308Z

## Authored
### Purpose
A module's DDL: `TRUNCATE TABLE` binds a one-part name by the caller's default schema, not the module's, so its `Orders` is `dbo.Orders` though the procedure is archive's.

### Notes
- Written on 2026-11-21 ([the account](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/sql-findings.md)) after an independent review found that the SQL reader linked a one-part name to an object of that name in every schema, and read `SisterDb..Orders` as a linked server's name. Each answer here is T-SQL's order of binding as Microsoft documents it, applied to the parts and modules ScriptDom reads.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
TRUNCATE TABLE is DDL, which binds a one-part name by the caller's default schema even inside an archive procedure.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `archive.PurgeOrders` {#symbol-archivepurgeorders}
- Type: procedure
- Source: [source](../../../../../../tests/integration/fixtures/sql-schemas/archive.PurgeOrders.sql#L2)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`tables.dbo.Orders`](./tables.sql.mdmd.md#symbol-dboorders)
<!-- LIVE-DOC:END Dependencies -->

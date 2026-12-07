# `tests/integration/fixtures/left-unlinked/workspace/Db/install.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/left-unlinked/workspace/Db/install.sql`
- Entry: opening [`dbo.usp_Purge`](#symbol-dbousp_purge)
- Entry: opening [`dbo.usp_Count`](#symbol-dbousp_count)
- File Bytes: 150
- Generated At: 2026-12-07T05:04:58.036Z

## Authored
### Purpose
One of the two scripts that create `dbo.usp_Purge` in the inspect command's case for what a doc says its file left unlinked, and the only one that creates `dbo.usp_Count`, so that its caller has one line and one name left unlinked ([the record of 2026-12-04](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/left-unlinked/README.md)).

### Notes
- Its twin is `upgrade.sql`; neither says which of them the database holds, which is why no line is drawn to either.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `dbo.usp_Purge` {#symbol-dbousp_purge}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/fixtures/left-unlinked/workspace/Db/install.sql#L1)

#### `dbo.usp_Count` {#symbol-dbousp_count}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/fixtures/left-unlinked/workspace/Db/install.sql#L6)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`tables.dbo.Orders`](../../../sql-schemas/tables.sql.mdmd.md#symbol-dboorders)
<!-- LIVE-DOC:END Dependencies -->

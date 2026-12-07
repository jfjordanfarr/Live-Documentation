# `tests/integration/fixtures/left-unlinked/workspace/Db/upgrade.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/left-unlinked/workspace/Db/upgrade.sql`
- Entry: opening [`dbo.usp_Purge`](#symbol-dbousp_purge)
- File Bytes: 146
- Generated At: 2026-12-07T05:04:58.038Z

## Authored
### Purpose
The second of the two scripts that create `dbo.usp_Purge` in the inspect command's case for what a doc says its file left unlinked: an upgrade that creates the procedure again, as real schemas' upgrade scripts do ([the record of 2026-12-04](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/left-unlinked/README.md)).

### Notes
- No path of the inspect command reaches it from its caller; the case asserts that.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `dbo.usp_Purge` {#symbol-dbousp_purge}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/fixtures/left-unlinked/workspace/Db/upgrade.sql#L4)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`tables.dbo.Orders`](../../../sql-schemas/tables.sql.mdmd.md#symbol-dboorders)
<!-- LIVE-DOC:END Dependencies -->

# `tests/integration/fixtures/left-unlinked/workspace/App/Orders.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/left-unlinked/workspace/App/Orders.cs`
- File Bytes: 570
- Generated At: 2026-12-07T05:04:58.034Z

## Authored
### Purpose
The caller of the inspect command's case for what a doc says its file left unlinked: it runs one procedure two scripts create (`dbo.usp_Purge`), drawn to neither and written in its doc's `Left Unlinked` section with the reason, and one procedure a single script creates (`dbo.usp_Count`), drawn as a line, so that the two are read side by side ([the record of 2026-12-04](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/left-unlinked/README.md)).

### Notes
- Read by `tests/integration/live-docs/inspect-cli.test.ts`; its two calls are the C# reader's plainest form, a command's constructor with `CommandType.StoredProcedure`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Orders` {#symbol-orders}
- Type: class
- Source: [source](../../../../../../../../tests/integration/fixtures/left-unlinked/workspace/App/Orders.cs#L6)

#### `Purge` {#symbol-purge}
- Type: method
- Source: [source](../../../../../../../../tests/integration/fixtures/left-unlinked/workspace/App/Orders.cs#L8)
- Parameters: `connection`: `SqlConnection`

#### `Count` {#symbol-count}
- Type: method
- Source: [source](../../../../../../../../tests/integration/fixtures/left-unlinked/workspace/App/Orders.cs#L14)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`install.dbo.usp_Count`](../Db/install.sql.mdmd.md#symbol-dbousp_count) (contract)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Left Unlinked -->
### Left Unlinked
- names several scripts create, left unlinked
  - `dbo.usp_Purge`
<!-- LIVE-DOC:END Left Unlinked -->

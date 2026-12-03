# `tests/integration/programs/csharp/procedures-review/App/Calls/OwnSqlHelper.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Calls/OwnSqlHelper.cs`
- Generated At: 2026-12-03T12:53:33.306Z

## Authored
### Purpose
The workspace's own class named SqlHelper, whose third parameter is a trace's category, and a call to it as if it were Microsoft's: the reader knows SqlHelper by its name. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SqlHelper` {#symbol-sqlhelper}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/OwnSqlHelper.cs#L11)

##### `SqlHelper` — Summary
The workspace's own class named `SqlHelper`, not Microsoft's: its third parameter is a trace's category, and
its body runs nothing.

#### `ExecuteNonQuery` {#symbol-executenonquery}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/OwnSqlHelper.cs#L13)
- Parameters: `commandType`: [`CommandType`](../Commands/OwnCommandTypes.cs.mdmd.md#symbol-commandtype-enum)

#### `OwnSqlHelperCaller` {#symbol-ownsqlhelpercaller}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/OwnSqlHelper.cs#L20)

##### `OwnSqlHelperCaller` — Summary
Calls the workspace's own `SqlHelper`, as it would Microsoft's.

#### `Report` {#symbol-report}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/OwnSqlHelper.cs#L22)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvOwnHelper`](../../Database/dbo.RvOwnHelper.sql.mdmd.md#symbol-dborvownhelper) (contract)
<!-- LIVE-DOC:END Dependencies -->

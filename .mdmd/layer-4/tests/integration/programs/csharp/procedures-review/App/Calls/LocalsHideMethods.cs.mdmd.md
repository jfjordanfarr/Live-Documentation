# `tests/integration/programs/csharp/procedures-review/App/Calls/LocalsHideMethods.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Calls/LocalsHideMethods.cs`
- Generated At: 2026-12-03T12:53:33.302Z

## Authored
### Purpose
A local function and a local delegate named as the class's wrappers: a call with no receiver reaches the local one, and the reader takes it for the wrapper. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LocalsHideMethods` {#symbol-localshidemethods}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/LocalsHideMethods.cs#L12)

##### `LocalsHideMethods` — Summary
A local function, and a local delegate, with the name of the class's wrapper: a call with no receiver reaches the
local one, which only writes a trace, and not the wrapper.

#### `Started` {#symbol-started}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/LocalsHideMethods.cs#L16)

#### `Stopped` {#symbol-stopped}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/LocalsHideMethods.cs#L26)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvLocalDelegate`](../../Database/dbo.RvLocalDelegate.sql.mdmd.md#symbol-dborvlocaldelegate) (contract)
- [`dbo.RvLocalFunction`](../../Database/dbo.RvLocalFunction.sql.mdmd.md#symbol-dborvlocalfunction) (contract)
<!-- LIVE-DOC:END Dependencies -->

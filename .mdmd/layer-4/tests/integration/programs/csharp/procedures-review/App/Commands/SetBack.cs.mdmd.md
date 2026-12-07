# `tests/integration/programs/csharp/procedures-review/App/Commands/SetBack.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Commands/SetBack.cs`
- File Bytes: 826
- Generated At: 2026-12-07T05:04:59.158Z

## Authored
### Purpose
A command set to a stored procedure, run, then set back to text and given a new text: the reader joins the later text too, against the rules' own trap that a text command names no procedure. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SetBack` {#symbol-setback}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/SetBack.cs#L10)

##### `SetBack` — Summary
A command set to a stored procedure, run, then set back to text and given a new text: by the rules' own contract a
command of type text names no procedure.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/SetBack.cs#L14)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvSetBackFirst`](../../Database/dbo.RvSetBackFirst.sql.mdmd.md#symbol-dborvsetbackfirst) (contract)
- [`dbo.RvSetBackText`](../../Database/dbo.RvSetBackText.sql.mdmd.md#symbol-dborvsetbacktext) (contract)
<!-- LIVE-DOC:END Dependencies -->

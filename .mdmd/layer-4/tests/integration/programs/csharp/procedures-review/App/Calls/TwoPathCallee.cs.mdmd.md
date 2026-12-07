# `tests/integration/programs/csharp/procedures-review/App/Calls/TwoPathCallee.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Calls/TwoPathCallee.cs`
- File Bytes: 817
- Generated At: 2026-12-07T05:04:59.153Z

## Authored
### Purpose
A helper that gives its text to a command only when the type is text and otherwise writes it to a trace, called with CommandType.StoredProcedure: the reader counts the assignment whatever path it is on. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TwoPathCallee` {#symbol-twopathcallee}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/TwoPathCallee.cs#L10)

##### `TwoPathCallee` — Summary
A helper that gives its text to the command only when the type is text, and otherwise writes it to a trace: given
`CommandType.StoredProcedure`, the name never reaches a command.

#### `Prepare` {#symbol-prepare}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/TwoPathCallee.cs#L12)
- Parameters: `command`: `IDbCommand`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvTwoPath`](../../Database/dbo.RvTwoPath.sql.mdmd.md#symbol-dborvtwopath) (contract)
<!-- LIVE-DOC:END Dependencies -->

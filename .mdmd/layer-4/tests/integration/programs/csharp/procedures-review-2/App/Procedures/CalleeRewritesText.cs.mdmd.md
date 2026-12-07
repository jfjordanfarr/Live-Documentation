# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/CalleeRewritesText.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/CalleeRewritesText.cs`
- File Bytes: 920
- Generated At: 2026-12-07T05:04:59.006Z

## Authored
### Purpose
A helper that sets a command's type and text from its parameters, then puts a schema before the text: the call's name runs as `archive.SaveViaArchive`, never as `dbo.SaveViaArchive`. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a text replaced before the command runs, in the helper: it sets the text from its parameter, then puts a schema before it. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CalleeRewritesText` {#symbol-calleerewritestext}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/CalleeRewritesText.cs#L10)

##### `CalleeRewritesText` — Summary
A helper that sets a command's type and text from its parameters, then puts a schema before the text: the call's
name runs as `archive.SaveViaArchive`, never as `dbo.SaveViaArchive`.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/CalleeRewritesText.cs#L14)
- Parameters: `type`: `CommandType`

#### `Save` {#symbol-save}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/CalleeRewritesText.cs#L24)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.SaveViaArchive`](../../Database/dbo.SaveViaArchive.sql.mdmd.md#symbol-dbosaveviaarchive) (contract)
<!-- LIVE-DOC:END Dependencies -->

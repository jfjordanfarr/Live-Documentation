# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverwrittenText.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverwrittenText.cs`
- File Bytes: 560
- Generated At: 2026-12-07T05:04:59.033Z

## Authored
### Purpose
A command's text given and then given again before the command runs: only the second is ever sent. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a text replaced before the command runs: every text given is read as run. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OverwrittenText` {#symbol-overwrittentext}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverwrittenText.cs#L7)

##### `OverwrittenText` — Summary
A command's text given and then given again before the command runs: only the second is ever sent.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverwrittenText.cs#L9)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.FirstTextOverwritten`](../../Database/dbo.FirstTextOverwritten.sql.mdmd.md#symbol-dbofirsttextoverwritten) (contract)
- [`dbo.SecondTextRun`](../../Database/dbo.SecondTextRun.sql.mdmd.md#symbol-dbosecondtextrun) (contract)
<!-- LIVE-DOC:END Dependencies -->

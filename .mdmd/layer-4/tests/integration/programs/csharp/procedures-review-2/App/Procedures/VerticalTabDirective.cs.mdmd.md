# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/VerticalTabDirective.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/VerticalTabDirective.cs`
- File Bytes: 580
- Generated At: 2026-12-07T05:04:59.044Z

## Authored
### Purpose
A vertical tab before the directive's hash: C# counts it as whitespace, so the section is skipped. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a directive after whitespace C# allows and the guard does not: a vertical tab. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `VerticalTabDirective` {#symbol-verticaltabdirective}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/VerticalTabDirective.cs#L7)

##### `VerticalTabDirective` — Summary
A vertical tab before the directive's hash: C# counts it as whitespace, so the section is skipped.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/VerticalTabDirective.cs#L9)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.VerticalTabProc`](../../Database/dbo.VerticalTabProc.sql.mdmd.md#symbol-dboverticaltabproc) (contract)
- [`dbo.VerticalTabRun`](../../Database/dbo.VerticalTabRun.sql.mdmd.md#symbol-dboverticaltabrun) (contract)
<!-- LIVE-DOC:END Dependencies -->

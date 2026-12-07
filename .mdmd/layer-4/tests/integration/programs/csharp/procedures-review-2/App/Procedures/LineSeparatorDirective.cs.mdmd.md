# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/LineSeparatorDirective.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/LineSeparatorDirective.cs`
- Unread Lines: 12
- File Bytes: 605
- Generated At: 2026-12-07T05:04:59.026Z

## Authored
### Purpose
The directives stand after a line separator (U+2028), which C# counts as a line's end, so the section is skipped. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Holds at 4fd9fd166: attacked, not broken: directives after a line separator (U+2028). The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LineSeparatorDirective` {#symbol-lineseparatordirective}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/LineSeparatorDirective.cs#L7)

##### `LineSeparatorDirective` — Summary
The directives stand after a line separator (U+2028), which C# counts as a line's end, so the section is skipped.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/LineSeparatorDirective.cs#L9)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.LineSeparatorRun`](../../Database/dbo.LineSeparatorRun.sql.mdmd.md#symbol-dbolineseparatorrun) (contract)
<!-- LIVE-DOC:END Dependencies -->

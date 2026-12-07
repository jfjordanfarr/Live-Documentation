# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/NoBreakSpaceDirective.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/NoBreakSpaceDirective.cs`
- File Bytes: 606
- Generated At: 2026-12-07T05:04:59.028Z

## Authored
### Purpose
A no-break space (Unicode class Zs) before the directive's hash: C# counts it as whitespace, so the section is skipped. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a directive after whitespace C# allows and the guard does not: a no-break space. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `NoBreakSpaceDirective` {#symbol-nobreakspacedirective}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/NoBreakSpaceDirective.cs#L7)

##### `NoBreakSpaceDirective` — Summary
A no-break space (Unicode class Zs) before the directive's hash: C# counts it as whitespace, so the section is skipped.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/NoBreakSpaceDirective.cs#L9)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.NoBreakSpaceProc`](../../Database/dbo.NoBreakSpaceProc.sql.mdmd.md#symbol-dbonobreakspaceproc) (contract)
- [`dbo.NoBreakSpaceRun`](../../Database/dbo.NoBreakSpaceRun.sql.mdmd.md#symbol-dbonobreakspacerun) (contract)
<!-- LIVE-DOC:END Dependencies -->

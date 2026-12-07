# `tests/integration/programs/csharp/procedures-review-2/Binary/Site/Report.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/Binary/Site/Report.cs`
- File Bytes: 570
- Generated At: 2026-12-07T05:04:59.084Z

## Authored
### Purpose
`SqlCommand` here is `Lib.Data.SqlCommand`, the workspace's own, which this project reaches through the built `Lib.dll` its project file names by a hint path rather than by a project reference. It runs nothing. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a workspace SqlCommand the project reaches through a built assembly named by a hint path, not a project reference. Since 2026-12-04 the reader sees Lib through that hint path and links `SqlCommand` to Lib's `LoggedCommand.cs`, as the compiler does; the line to `dbo.BinaryCommandProc` this case forbids is still drawn, by the procedure rule's reading of the command's text, which does not ask what `SqlCommand` binds to. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Report` {#symbol-report}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/Binary/Site/Report.cs#L10)

##### `Report` — Summary
`SqlCommand` here is `Lib.Data.SqlCommand`, the workspace's own, which this project reaches through the
built `Lib.dll` its project file names by a hint path rather than by a project reference. It runs nothing.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/Binary/Site/Report.cs#L12)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`LoggedCommand.SqlCommand`](../Lib/LoggedCommand.cs.mdmd.md#symbol-sqlcommand-class)
- [`dbo.BinaryCommandProc`](../../Database/dbo.BinaryCommandProc.sql.mdmd.md#symbol-dbobinarycommandproc) (contract)
<!-- LIVE-DOC:END Dependencies -->

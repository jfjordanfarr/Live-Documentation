# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/ReplacedSelectCommand.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/ReplacedSelectCommand.cs`
- File Bytes: 724
- Generated At: 2026-12-07T05:04:59.037Z

## Authored
### Purpose
A data adapter made with a text, whose select command is then replaced by a new command: the type set afterwards is the new command's, and the first text is never run. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a data adapter's select command replaced: the type set on the new command is read onto the old text. Broken at 4fd9fd166: a miss: the new select command's text, given the type through adapter.SelectCommand. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ReplacedSelectCommand` {#symbol-replacedselectcommand}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ReplacedSelectCommand.cs#L10)

##### `ReplacedSelectCommand` — Summary
A data adapter made with a text, whose select command is then replaced by a new command: the type set afterwards
is the new command's, and the first text is never run.

#### `Fill` {#symbol-fill}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/ReplacedSelectCommand.cs#L12)
- Parameters: `connection`: `SqlConnection`; `table`: `DataTable`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.AdapterNewCommand`](../../Database/dbo.AdapterNewCommand.sql.mdmd.md#symbol-dboadapternewcommand) (contract)
- [`dbo.AdapterTextReplaced`](../../Database/dbo.AdapterTextReplaced.sql.mdmd.md#symbol-dboadaptertextreplaced) (contract)
<!-- LIVE-DOC:END Dependencies -->

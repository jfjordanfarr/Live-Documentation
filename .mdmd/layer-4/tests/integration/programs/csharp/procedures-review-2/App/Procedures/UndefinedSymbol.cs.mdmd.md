# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/UndefinedSymbol.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/UndefinedSymbol.cs`
- File Bytes: 610
- Generated At: 2026-12-07T05:04:59.042Z

## Authored
### Purpose
The file undefines `DEBUG` before its first token, so no configuration compiles its `#if DEBUG` section. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a section under a symbol the file itself undefines (#undef DEBUG, then #if DEBUG), which no configuration compiles. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `UndefinedSymbol` {#symbol-undefinedsymbol}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/UndefinedSymbol.cs#L8)

##### `UndefinedSymbol` — Summary
The file undefines `DEBUG` before its first token, so no configuration compiles its `#if DEBUG` section.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/UndefinedSymbol.cs#L10)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.UndefinedSymbolProc`](../../Database/dbo.UndefinedSymbolProc.sql.mdmd.md#symbol-dboundefinedsymbolproc) (contract)
- [`dbo.UndefinedSymbolRun`](../../Database/dbo.UndefinedSymbolRun.sql.mdmd.md#symbol-dboundefinedsymbolrun) (contract)
<!-- LIVE-DOC:END Dependencies -->

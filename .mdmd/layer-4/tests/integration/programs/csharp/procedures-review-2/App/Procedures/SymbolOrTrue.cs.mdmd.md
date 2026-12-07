# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/SymbolOrTrue.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/SymbolOrTrue.cs`
- File Bytes: 614
- Generated At: 2026-12-07T05:04:59.040Z

## Authored
### Purpose
`DEBUG || true` is true whatever a build defines, so its `#else` is compiled by no configuration. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: the #else of a condition that names a symbol and is true whatever it is (#if DEBUG || true). Broken at 4fd9fd166: a miss: the dead #else's second declaration of the variable makes the live text another command's. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SymbolOrTrue` {#symbol-symbolortrue}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/SymbolOrTrue.cs#L7)

##### `SymbolOrTrue` — Summary
`DEBUG || true` is true whatever a build defines, so its `#else` is compiled by no configuration.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/SymbolOrTrue.cs#L9)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.SymbolOrTrueElse`](../../Database/dbo.SymbolOrTrueElse.sql.mdmd.md#symbol-dbosymbolortrueelse) (contract)
- [`dbo.SymbolOrTrueIf`](../../Database/dbo.SymbolOrTrueIf.sql.mdmd.md#symbol-dbosymbolortrueif) (contract)
<!-- LIVE-DOC:END Dependencies -->

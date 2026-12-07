# `tests/integration/programs/csharp/procedures-review/App/Folding/StaticReadonly.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Folding/StaticReadonly.cs`
- File Bytes: 800
- Generated At: 2026-12-07T05:04:59.173Z

## Authored
### Purpose
A static readonly field its static constructor changes, given as a command's text: not a constant, and not folded, rightly. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `StaticReadonly` {#symbol-staticreadonly}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/StaticReadonly.cs#L8)

##### `StaticReadonly` — Summary
A `static readonly` field is not a constant: its static constructor may give it another value.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/StaticReadonly.cs#L18)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvStaticReadonly`](../../Database/dbo.RvStaticReadonly.sql.mdmd.md#symbol-dborvstaticreadonly) (contract)
<!-- LIVE-DOC:END Dependencies -->

# `tests/integration/programs/csharp/procedures-review/App/Wrappers/MutualRecursion.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Wrappers/MutualRecursion.cs`
- Generated At: 2026-12-03T12:53:33.336Z

## Authored
### Purpose
Two wrappers that hand a name to each other, one of which runs it: the one asked about second is cached as no wrapper, so which call joins depends on the order of the calls. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `MutualRecursion` {#symbol-mutualrecursion}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Wrappers/MutualRecursion.cs#L10)

##### `MutualRecursion` — Summary
Two wrappers that hand the name to each other unchanged, one of which runs it: a call to either runs the procedure
it is given, whichever of them is asked about first.

#### `Start` {#symbol-start}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Wrappers/MutualRecursion.cs#L14)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvRecursionPong`](../../Database/dbo.RvRecursionPong.sql.mdmd.md#symbol-dborvrecursionpong) (contract)
<!-- LIVE-DOC:END Dependencies -->

# `tests/integration/programs/csharp/procedures-review-2/Binary/Lib/Lib.csproj`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/Binary/Lib/Lib.csproj`
- Entry: tooling
- File Bytes: 593
- Generated At: 2026-12-07T05:04:59.080Z

## Authored
### Purpose
A classic project of the binary-reference case: Lib is built to Lib.dll, which Site references by a hint path. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
The reader reads ProjectReference alone, so it does not see that Site can reach Lib's own SqlCommand.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Lib` {#symbol-lib}
- Type: library
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/Binary/Lib/Lib.csproj#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `System`
- `System.Data`
<!-- LIVE-DOC:END Dependencies -->

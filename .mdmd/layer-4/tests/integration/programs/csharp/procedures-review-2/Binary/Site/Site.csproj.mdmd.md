# `tests/integration/programs/csharp/procedures-review-2/Binary/Site/Site.csproj`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/Binary/Site/Site.csproj`
- Entry: tooling
- Generated At: 2026-12-03T18:11:50.030Z

## Authored
### Purpose
A classic project of the binary-reference case: Site reaches Lib's built Lib.dll by a hint path, not a project reference. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
The reader reads ProjectReference alone, so it does not see that Site can reach Lib's own SqlCommand.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Site` {#symbol-site}
- Type: library
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/Binary/Site/Site.csproj#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `Lib`
- `System`
- `System.Data`
<!-- LIVE-DOC:END Dependencies -->

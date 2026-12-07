# `tests/integration/programs/csharp/procedures-review-2/Binary/Site/Site.csproj`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/Binary/Site/Site.csproj`
- Entry: tooling
- File Bytes: 686
- Generated At: 2026-12-07T05:04:59.086Z

## Authored
### Purpose
A classic project of the binary-reference case: Site reaches Lib's built Lib.dll by a hint path, not a project reference. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Until 2026-12-04 the reader read ProjectReference alone, so it did not see that Site can reach Lib's own SqlCommand. Since then a `HintPath` that names the very file a project of the scan builds is a reference to that project (`dotnetProjects.ts`; AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/shared-bin/README.md): `..\Lib\bin\Debug\Lib.dll` is the file Lib.csproj builds, so this project file links to Lib and Report.cs's `SqlCommand` to Lib's, as the compiler binds it.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Site` {#symbol-site}
- Type: library
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/Binary/Site/Site.csproj#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `System`
- `System.Data`
- [`Lib`](../Lib/Lib.csproj.mdmd.md#symbol-lib)
<!-- LIVE-DOC:END Dependencies -->

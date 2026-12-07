# `tests/integration/programs/csharp/estate/Hub/Hub.csproj`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/estate/Hub/Hub.csproj`
- Entry: tooling
- File Bytes: 412
- Generated At: 2026-12-07T05:04:58.896Z

## Authored
### Purpose
The on-prem hub's project: a .NET Framework 4.8 WCF service host standing on the contracts library and `System.ServiceModel`.

### Notes
- Part of the estate, the owner's payment chain in miniature, written on 2026-09-27 so that the oracle and the adapters are measured on their world ([the estate's README](../../../../../../../../tests/integration/programs/csharp/estate/README.md)). Read by the project adapter as a library with one project reference and one assembly reference; the board names it a `service`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Hub` {#symbol-hub}
- Type: library
- Source: [source](../../../../../../../../tests/integration/programs/csharp/estate/Hub/Hub.csproj#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `System.ServiceModel`
- [`Contracts`](../Contracts/Contracts.csproj.mdmd.md#symbol-contracts)
<!-- LIVE-DOC:END Dependencies -->

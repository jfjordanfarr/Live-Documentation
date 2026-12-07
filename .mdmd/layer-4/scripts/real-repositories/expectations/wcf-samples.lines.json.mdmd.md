# `scripts/real-repositories/expectations/wcf-samples.lines.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/expectations/wcf-samples.lines.json`
- File Bytes: 5513
- Generated At: 2026-12-07T05:04:56.346Z

## Authored
### Purpose
The lines the standing run holds Microsoft's WCF samples to: samples side by side, each a solution of a client and its service, many declaring the same contract. Three generated clients whose contract several samples declare are read by hand as expected joined to their own sample's service and as no use to another sample's copy; two whose contract one file declares are read as true.

### Notes
Read on 2026-12-04, before the solution bound of a contract was built ([the service-proxies probe, fourth milestone](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md)). The clients were chosen among those the scan draws no line from by a type's name, since in most samples the generated client and every sample's service share one C# namespace and the C# reader draws lines between them by the type's name, which would hide the contract's line; that is a separate finding of the same record.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `repository` {#symbol-repository}
- Type: key

#### `sampled` {#symbol-sampled}
- Type: key

#### `lines` {#symbol-lines}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

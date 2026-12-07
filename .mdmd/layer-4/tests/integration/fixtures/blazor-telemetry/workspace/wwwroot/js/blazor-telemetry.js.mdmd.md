# `tests/integration/fixtures/blazor-telemetry/workspace/wwwroot/js/blazor-telemetry.js`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/blazor-telemetry/workspace/wwwroot/js/blazor-telemetry.js`
- File Bytes: 336
- Generated At: 2026-12-07T05:04:57.924Z

## Authored
### Purpose
Captures an interop script that reads telemetry attributes from `_Host.cshtml` and forwards them to the client telemetry sink, mirroring real Blazor Server patterns.

### Notes
- Mirrors the Razor telemetry script so the DOM heuristic is forced to discriminate between host shells; this keeps the LD-402 regression suite honest once additional Blazor fixtures arrive.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `telemetryElement` {#symbol-telemetryelement}
- Type: const
- Source: [source](../../../../../../../../../tests/integration/fixtures/blazor-telemetry/workspace/wwwroot/js/blazor-telemetry.js#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`_Host.telemetry-endpoint`](../../Pages/_Host.cshtml.mdmd.md#symbol-telemetry-endpoint)
<!-- LIVE-DOC:END Dependencies -->

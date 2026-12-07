# `tests/integration/fixtures/blazor-telemetry/workspace/Pages/_Host.cshtml`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/blazor-telemetry/workspace/Pages/_Host.cshtml`
- File Bytes: 537
- Generated At: 2026-12-07T05:04:57.917Z

## Authored
### Purpose
Models the Blazor Server host page that renders hidden telemetry attributes consumed by the fixture’s JavaScript so we can validate markup-to-script pathfinding.

### Notes
- Keeps the markup minimal (layout, script include, and `data-` attributes) so changes in Roslyn-generated scaffolding do not mask the heuristics under test.
- The `telemetry-endpoint` element carries `data-telemetry-endpoint` and `data-telemetry-instrumentation-key`, the configuration values `blazor-telemetry.js` reads at runtime. Its id is the page's one public symbol; the markup adapter publishes it since 2026-09-27, so the heading that used to fake the anchor here is gone.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `telemetry-endpoint` {#symbol-telemetry-endpoint}
- Type: variable
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `js/blazor-telemetry.js`
- [`_Host.cshtml`](./_Host.cshtml.cs.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Left Unlinked -->
### Left Unlinked
- paths no file in the workspace holds, left unlinked
  - `js/blazor-telemetry.js`
<!-- LIVE-DOC:END Left Unlinked -->

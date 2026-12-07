# `tests/integration/fixtures/razor-appsettings/workspace/Pages/Index.cshtml`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/razor-appsettings/workspace/Pages/Index.cshtml`
- File Bytes: 435
- Generated At: 2026-12-07T05:04:58.190Z

## Authored
### Purpose
Renders the Razor telemetry page that exposes the instrumentation key for client scripts to bootstrap Application Insights.

### Notes
- Keeps markup intentionally sparse (hidden field and script loader) to isolate DOM dependency detection in tests.
- The hidden input `app-insights-key` surfaces the current instrumentation key so the page's script can read it. Its id is the page's public symbol, published by the markup adapter since 2026-09-27.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `app-insights-key` {#symbol-app-insights-key}
- Type: variable
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Index.cshtml`](./Index.cshtml.cs.mdmd.md)
- `~/js/telemetry.js`
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Left Unlinked -->
### Left Unlinked
- paths no file in the workspace holds, left unlinked
  - `~/js/telemetry.js`
<!-- LIVE-DOC:END Left Unlinked -->

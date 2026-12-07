# `tests/integration/programs/csharp/webforms/src/Web.config`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/webforms/src/Web.config`
- Entry: tooling
- File Bytes: 245
- Generated At: 2026-12-07T05:04:59.378Z

## Authored
### Purpose
Capture the Web.config appSettings that the WebForms benchmark relies on so Live Docs and the inspect CLI can trace configuration values back to their origin during cross-language ripple analysis.

### Notes
The fallback inference suite expects these keys to flow into `Globals.cs`, `Default.aspx.cs`, and `Default.aspx`, so the doc must remain in place to validate Web.config awareness in the analyzer.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `EnableWidget` {#symbol-enablewidget}
- Type: setting
- Source: [source](../../../../../../../../tests/integration/programs/csharp/webforms/src/Web.config#L4)

#### `ClientConfig` {#symbol-clientconfig}
- Type: setting
- Source: [source](../../../../../../../../tests/integration/programs/csharp/webforms/src/Web.config#L5)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

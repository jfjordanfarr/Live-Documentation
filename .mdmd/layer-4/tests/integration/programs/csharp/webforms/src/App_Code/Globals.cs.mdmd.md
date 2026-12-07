# `tests/integration/programs/csharp/webforms/src/App_Code/Globals.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/webforms/src/App_Code/Globals.cs`
- File Bytes: 552
- Generated At: 2026-12-07T05:04:59.368Z

## Authored
### Purpose
Provides configuration helpers for the WebForms benchmark, funneling app settings into the code-behind and scripts.

### Notes
Keep the keys synchronized with the Web.config fixture; renaming them breaks the hidden-field wiring the tests rely on.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Globals` {#symbol-globals}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/webforms/src/App_Code/Globals.cs#L5)

#### `GetWidgetToggle` {#symbol-getwidgettoggle}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/webforms/src/App_Code/Globals.cs#L10)

#### `GetClientConfig` {#symbol-getclientconfig}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/webforms/src/App_Code/Globals.cs#L12)

#### `GetSetting` {#symbol-getsetting}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/webforms/src/App_Code/Globals.cs#L14)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Web.ClientConfig`](../Web.config.mdmd.md#symbol-clientconfig)
- [`Web.EnableWidget`](../Web.config.mdmd.md#symbol-enablewidget)
<!-- LIVE-DOC:END Dependencies -->

# `packages/explorer/src/client/panels/icon-button.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/panels/icon-button.ts`
- File Bytes: 2616
- Generated At: 2026-12-09T01:05:32.687Z

## Authored
### Purpose
Creates named SVG action buttons for the Local Map’s compact controls.

### Notes
The caller supplies application-owned SVG drawing markup and a human-readable name; the helper supplies the button type, tooltip and accessible label. Action state and behavior remain with the caller. Shared glyphs cover release, directories, Pin, Centre and More, keeping the tray, membrane and projected 3D controls recognizable. A caller that changes an action's label or pressed state keeps the button itself, preserving keyboard focus.

Introduced for the owner’s [October 14 pin-management request](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-11--pin-management-approved-ancestor-disclosure-and-directory-hubs).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Builds accessible SVG icon buttons and exports the shared control glyphs
(close, pin, centre, structure, flow, file, folder, and menu) used across
the Local Map chrome.

Glyphs are static application-owned SVG paths rather than graph data, so the
Explorer keeps identical iconography across cards, trays, and 3D overlays
without violating its content security policy.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `iconButton` {#symbol-iconbutton}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L12)
- Returns: `HTMLButtonElement`

##### `iconButton` — Summary
A named, keyboard-accessible icon action. SVG content is supplied by the application, never by graph data.

#### `CLOSE_ICON` {#symbol-close_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L22)

##### `CLOSE_ICON` — Summary
The shared release glyph.

#### `DIRECTORY_ICON` {#symbol-directory_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L25)

##### `DIRECTORY_ICON` — Summary
A directory has containment, rather than the exposed-symbol marker of a file.

#### `FILE_ICON` {#symbol-file_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L28)

##### `FILE_ICON` — Summary
A file: a page with its corner turned.

#### `PIN_ICON` {#symbol-pin_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L31)

##### `PIN_ICON` — Summary
Retain the file or symbol's connections.

#### `CENTRE_ICON` {#symbol-centre_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L34)

##### `CENTRE_ICON` — Summary
Bring the named item to the centre of the map.

#### `STRUCTURE_ICON` {#symbol-structure_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L40)

##### `STRUCTURE_ICON` — Summary
Structure, how a picture is arranged by its folders, in the 2D map and the 3D map alike (2026-12-05, owner Turn 5):
a calm 2×2 grid of rounded squares.

#### `FLOW_ICON` {#symbol-flow_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L46)

##### `FLOW_ICON` — Summary
Flow, how a picture is arranged by the connections among its files, in the 2D map and the 3D map alike (2026-12-05,
owner Turn 5, Candidate 3): two open-ring pins joined by a horizontal-tangent S-curve Bézier wire.

#### `MORE_ICON` {#symbol-more_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L49)

##### `MORE_ICON` — Summary
The item's additional commands.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

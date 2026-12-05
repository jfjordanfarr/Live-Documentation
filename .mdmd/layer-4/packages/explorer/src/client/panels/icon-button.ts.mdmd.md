# `packages/explorer/src/client/panels/icon-button.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/panels/icon-button.ts`
- Generated At: 2026-12-05T04:01:21.063Z

## Authored
### Purpose
Creates named SVG action buttons for the Local Map’s compact controls.

### Notes
The caller supplies application-owned SVG drawing markup and a human-readable name; the helper supplies the button type, tooltip and accessible label. Action state and behavior remain with the caller. Shared glyphs cover release, directories, Pin, Centre and More, keeping the tray, membrane and projected 3D controls recognizable. A caller that changes an action's label or pressed state keeps the button itself, preserving keyboard focus.

Introduced for the owner’s [October 14 pin-management request](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-11--pin-management-approved-ancestor-disclosure-and-directory-hubs).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `iconButton` {#symbol-iconbutton}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L2)
- Returns: `HTMLButtonElement`

##### `iconButton` — Summary
A named, keyboard-accessible icon action. SVG content is supplied by the application, never by graph data.

#### `CLOSE_ICON` {#symbol-close_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L12)

##### `CLOSE_ICON` — Summary
The shared release glyph.

#### `DIRECTORY_ICON` {#symbol-directory_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L15)

##### `DIRECTORY_ICON` — Summary
A directory has containment, rather than the exposed-symbol marker of a file.

#### `FILE_ICON` {#symbol-file_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L18)

##### `FILE_ICON` — Summary
A file: a page with its corner turned.

#### `PIN_ICON` {#symbol-pin_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L21)

##### `PIN_ICON` — Summary
Retain the file or symbol's connections.

#### `CENTRE_ICON` {#symbol-centre_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L24)

##### `CENTRE_ICON` — Summary
Bring the named item to the centre of the map.

#### `STRUCTURE_ICON` {#symbol-structure_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L30)

##### `STRUCTURE_ICON` — Summary
Structure, how a picture is arranged by its folders, in the 2D map and the 3D map alike (2026-12-04): a folder and the
two it holds, on the straight elbows of a file tree.

#### `FLOW_ICON` {#symbol-flow_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L37)

##### `FLOW_ICON` — Summary
Flow, how a picture is arranged by the connections among its files, in the 2D map and the 3D map alike (2026-12-05,
replacing the 1-to-2 fan of 2026-12-04 that read as Share at 18 px): two staggered stages connected by directional
left-to-right streams and a stepped forward wire, with arrowheads showing flow direction.

#### `MORE_ICON` {#symbol-more_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/icon-button.ts#L40)

##### `MORE_ICON` — Summary
The item's additional commands.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

# `packages/explorer/src/client/persistence/navigation.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/persistence/navigation.ts`
- File Bytes: 1227
- Generated At: 2026-12-09T01:05:32.731Z

## Authored
### Purpose

Normalizes stored and linked view names at the application boundary, separating navigation from the Local Map’s 2D/3D representation and its 3D layout.

### Notes

- Added for the owner’s [three-view decision](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-4). Old graph/force addresses mean Local Map in 3D; old membrane/circuit addresses mean Local Map in 2D. Both URL snapshots and browser storage use these rules.
- `readSpatialLayout` (2026-10-14): anything but `structure` is the connections layout.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Normalizes view, 2D/3D perspective, and 3D layout names read from URLs or
browser storage so older shared links keep opening the right surface.

Maps retired view names (`graph`, `force`) to the 3D Local Map and treats
pre-rename `connections` layout values as `flow`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `readView` {#symbol-readview}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/navigation.ts#L12)
- Returns: [`ViewName`](../types.ts.mdmd.md#symbol-viewname)

##### `readView` — Summary
Read current and retired view names at the persistence boundary.

#### `readPerspective` {#symbol-readperspective}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/navigation.ts#L17)
- Returns: [`LocalMapPerspective`](../types.ts.mdmd.md#symbol-localmapperspective)

##### `readPerspective` — Summary
Old Force Graph links are the Local Map in 3D; other old links open in 2D.

#### `readSpatialLayout` {#symbol-readspatiallayout}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/navigation.ts#L26)
- Returns: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout)

##### `readSpatialLayout` — Summary
The 3D Local Map's layout; anything but the declared structure is Flow, the connectivity layout, so that an address or
saved place written before 2026-12-04, when Flow was called "connections", opens as what it meant.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.LocalMapPerspective`](../types.ts.mdmd.md#symbol-localmapperspective) (type-only)
- [`types.SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`types.ViewName`](../types.ts.mdmd.md#symbol-viewname) (type-only)
<!-- LIVE-DOC:END Dependencies -->

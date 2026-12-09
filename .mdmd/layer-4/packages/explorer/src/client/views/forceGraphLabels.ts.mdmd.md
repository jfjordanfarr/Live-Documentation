# `packages/explorer/src/client/views/forceGraphLabels.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphLabels.ts`
- File Bytes: 10212
- Generated At: 2026-12-09T01:05:32.844Z

## Authored
### Purpose
Places readable identity labels beside projected 3D spheres, giving the subject and retained exploration priority while keeping labels apart and inside the usable viewport.

### Notes
Created for the owner’s [October 23 choice](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-23/2026-10-23.1.record.md#turn-5) to prioritize names and reveal more as space permits. Placement is pure screen geometry; the renderer supplies measured text, projected spheres, priorities and interface obstacles. A previously usable side stays preferred so camera motion does not needlessly flip a name around its sphere. Crowded names wait for space rather than shrinking their type. A name also avoids the projected discs of equal or higher-priority spheres, so contextual text cannot masquerade as the identity of a more important body. Ten CSS pixels between name rectangles give the dense neighbourhood room to read, selected during the [October 24 visual pass](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-24/2026-10-24.1.record.md#turn-12).

Since 2026-11-07 a name may stand beside a sphere that is no longer drawn: a popped directory's name takes the radius its skin had as its own, about the centroid of what it released, so that it no longer lands on the bubble it released and the names of directories popped one inside another stand apart at their skins' sizes, and it keeps nothing clear of it (`clear`, zero), since the names of what it released stand within it.

Since the correction verified in [November 10, Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-10/2026-11-10.1.record.md#turn-3), the view supplies visible body extents separately from eligible names. A name clears its own outer ring and the visible extents of equal or higher-priority bodies, including bodies whose names remain undisclosed by distance or crowding. Placement checks those bodies only while trying a name, so many bodies with few names do not cause a body-against-body pass. Remembered sides must still clear new geometry; a popped directory's zero clearance reserves no body at its old centre.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pure screen-space label placement, hover-attention priority, and fallback
nearest-sphere hit testing for the 3D Local Map.

Places higher-priority names first while keeping labels apart, inside the
viewport, and clear of visible sphere bodies; crowded names wait for a closer
view rather than shrinking below readable type.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LabelBox` {#symbol-labelbox}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L11)

##### `LabelBox` — Summary
Screen-space placement for readable names beside the 3D Local Map's spheres.

#### `SpatialLabelBody` {#symbol-spatiallabelbody}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L14)

##### `SpatialLabelBody` — Summary
A projected body's visible extent, including any ring, whether or not its name is eligible.

#### `SpatialLabel` {#symbol-spatiallabel}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L29)
- Extends: [`SpatialLabelBody`](#symbol-spatiallabelbody)

##### `SpatialLabel` — Summary
A measured name beside its projected body; lower priorities are placed first.

#### `LabelAttentionInput` {#symbol-labelattentioninput}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L35)

##### `LabelAttentionInput` — Summary
Inputs that decide whether a 3D node participates in label placement and at what priority.

#### `LabelAttentionState` {#symbol-labelattentionstate}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L47)

##### `LabelAttentionState` — Summary
Resolved hover-attention label state; `priority: null` excludes faded non-partners from label placement.

#### `spatialLabelAttention` {#symbol-spatiallabelattention}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L59)
- Returns: [`LabelAttentionState`](#symbol-labelattentionstate)
- Parameters: `input`: [`LabelAttentionInput`](#symbol-labelattentioninput)

##### `spatialLabelAttention` — Summary
Resolve a node's label attention state and placement priority.
While a sphere or hub is hovered with an active attention set, faded non-partners are excluded (`priority: null`)
from both label candidates and blocking bodies so lit partners reliably claim label slots.

#### `placeSpatialLabels` {#symbol-placespatiallabels}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L89)
- Parameters: `previous`: `ReadonlyMap`

##### `placeSpatialLabels` — Summary
Place names near their spheres, keeping text readable and leaving crowded names for a closer view.

#### `fallbackSpatialLabelBox` {#symbol-fallbackspatiallabelbox}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L146)
- Returns: [`LabelBox`](#symbol-labelbox)
- Parameters: `label`: [`SpatialLabel`](#symbol-spatiallabel)

##### `fallbackSpatialLabelBox` — Summary
Fallback placement for the active action-bar target when all 8 un-clamped sides were blocked by panels, bodies, or
viewport edges (2026-12-01): clamps each candidate inside the viewport and picks the spot with the least overlap
against `obstacles` (such as the action bar itself), ensuring an action strip never floats over an unnamed dot.

#### `MIN_SPATIAL_HIT_RADIUS` {#symbol-min_spatial_hit_radius}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L173)

##### `MIN_SPATIAL_HIT_RADIUS` — Summary
Minimum CSS-pixel screen-space hit radius (28 px diameter) for tiny distant 3D spheres and shells (2026-12-01).

#### `ProjectedHitCandidate` {#symbol-projectedhitcandidate}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L176)

##### `ProjectedHitCandidate` — Summary
A projected visible 3D node considered by the screen-space hit fallback.

#### `pickNearestProjectedNode` {#symbol-picknearestprojectednode}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLabels.ts#L192)

##### `pickNearestProjectedNode` — Summary
Screen-space hit fallback when direct 3D mesh/wrapper raycast misses a tiny distant sphere or shell edge (2026-12-01):
picks the nearest frontmost visible node within `Math.max(minRadius, node.radius)` CSS pixels of `(px, py)`.
Prefers non-shell spheres over translucent shells (matching `pickedAt`), then smallest distance past the visual
surface, then frontmost depth.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

# `packages/explorer/src/client/views/localView/directory-conduits.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/directory-conduits.ts`
- Generated At: 2026-12-04T13:34:47.810Z

## Authored
### Purpose
Pure aggregation, visibility selection, logarithmic width scaling, tooltips, and routing for 2D macro-conduits touching closed directory boxes.

### Notes
Added on 2026-11-25 ([Turn 2](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-2) and [Turn 3](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-3)) so closed directories reveal inter-folder macro-architecture without pretending to be direct file-to-file wires: rendered in a dedicated `.directory-conduit` layer beneath file wires, quiet in Flow and revealed on closed-box hover/focus in Folder Grid.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ConduitEndpointKind` {#symbol-conduitendpointkind}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L22)

##### `ConduitEndpointKind` — Summary
Whether one end of a macro conduit is a closed directory box or an open file card.

#### `DirectoryConduit` {#symbol-directoryconduit}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L25)

##### `DirectoryConduit` — Summary
One aggregated Offers → Uses macro conduit with at least one closed directory endpoint.

#### `DirectoryConduitOptions` {#symbol-directoryconduitoptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L41)

##### `DirectoryConduitOptions` — Summary
Optional node visibility filter so conduits honor display filters (e.g. hidden tests/assets).

#### `ConduitRect` {#symbol-conduitrect}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L46)

##### `ConduitRect` — Summary
Axis-aligned rectangle of a rendered box or card in the overlay's layout coordinates.

#### `conduitKey` {#symbol-conduitkey}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L58)

##### `conduitKey` — Summary
Stable key identifying one directed macro conduit.

#### `computeDirectoryConduits` {#symbol-computedirectoryconduits}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L71)
- Returns: [`DirectoryConduit`](#symbol-directoryconduit)[]
- Parameters: `openFileIds`: `ReadonlySet`; `options`: [`DirectoryConduitOptions`](#symbol-directoryconduitoptions)

##### `computeDirectoryConduits` — Summary
Aggregates graph links into `Offers` → `Uses` macro conduits touching rendered closed
directory boxes.

Graph link convention: `link.target` is the offering (provider) file and `link.source` is
the using (consumer) file. Internal links within the same closed directory box are excluded.
Results are deterministically sorted by `count` descending, then `filePairs` descending,
then `fromId` and `toId` ascending.

#### `visibleDirectoryConduits` {#symbol-visibledirectoryconduits}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L178)
- Parameters: `restingFiles`: `ReadonlySet`

##### `visibleDirectoryConduits` — Summary
Chooses which conduits are rendered and which are actively lit for the current layout mode:
- **Folder Grid (`"grid"`)**: 100% calm at rest (`0` conduits shown); hovering/focusing a
  closed directory box reveals and lights all conduits touching that box (both sibling boxes
  and visible open cards).
- **Flow (`"flow"`)**: quietly shows `dir ↔ dir` macro conduits between closed sibling boxes
  at rest; hovering/focusing a closed box lights all conduits touching that box (including
  conduits to visible open cards).

#### `conduitStrokeWidth` {#symbol-conduitstrokewidth}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L212)

##### `conduitStrokeWidth` — Summary
Scales conduit stroke width logarithmically between `1.8 px` and `4.5 px`.

#### `conduitDescription` {#symbol-conduitdescription}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L218)
- Parameters: `conduit`: [`DirectoryConduit`](#symbol-directoryconduit); `kind`: [`ConduitEndpointKind`](#symbol-conduitendpointkind)

##### `conduitDescription` — Summary
Human-readable tooltip / accessible description for one macro conduit.

#### `conduitRoute` {#symbol-conduitroute}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L236)
- Parameters: `fromRect`: [`ConduitRect`](#symbol-conduitrect); `toRect`: [`ConduitRect`](#symbol-conduitrect); `tuning`: [`BezierTuning`](../../types.ts.mdmd.md#symbol-beziertuning)

##### `conduitRoute` — Summary
Computes a clean non-intrusive SVG path (`Offers` → `Uses`) between two rendered rectangles
in the overlay's layout frame without cutting across either box's face:
- Left-to-right across columns: horizontal cubic Bézier from provider right edge to consumer left edge.
- Right-to-left (reverse): arches cleanly above the higher box from provider right edge to consumer left edge.
- Vertically stacked / horizontally overlapping: bows cleanly out into the gutter beside the column.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.BezierTuning`](../../types.ts.mdmd.md#symbol-beziertuning) (type-only)
- [`branch-routing.RoutePoint`](./branch-routing.ts.mdmd.md#symbol-routepoint) (type-only)
- [`branch-routing.curveTo`](./branch-routing.ts.mdmd.md#symbol-curveto)
- [`directory-state.under`](./directory-state.ts.mdmd.md#symbol-under)
- [`types.ExplorerLinkPayload`](../../../shared/types.ts.mdmd.md#symbol-explorerlinkpayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->

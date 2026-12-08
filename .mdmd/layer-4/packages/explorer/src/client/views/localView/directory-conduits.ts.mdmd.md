# `packages/explorer/src/client/views/localView/directory-conduits.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/directory-conduits.ts`
- File Bytes: 24503
- Generated At: 2026-12-08T20:42:24.226Z

## Authored
### Purpose
Pure aggregation, visibility selection, logarithmic width scaling, tooltips, and routing for 2D macro-conduits touching closed directory boxes.

### Notes
Added on 2026-11-25 ([Turn 2](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-2) and [Turn 3](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-3)) so closed directories reveal inter-folder macro-architecture without pretending to be direct file-to-file wires: rendered in a dedicated `.directory-conduit` layer beneath file wires, quiet in Flow and revealed on closed-box hover/focus in Folder Grid.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Aggregated closed-directory conduits for the 2D Local Map (2026-11-25).

Aggregates cross-folder dependency links touching currently rendered closed directory
boxes into macro-architectural conduits (`Offers` provider → `Uses` consumer), letting a
reader see how collapsed folders connect to sibling folders and open file cards without
opening dozens of files.

Pure-function module: no DOM. Conduits are rendered separately from file-to-file wires
(`.directory-conduit`, never `.connection-path`) so macro-conduits never impersonate direct
file wires and never pollute file-wire assertions.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ConduitEndpointKind` {#symbol-conduitendpointkind}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L23)

##### `ConduitEndpointKind` — Summary
Whether one end of a macro conduit is a closed directory box or an open file card.

#### `DirectoryConduit` {#symbol-directoryconduit}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L26)

##### `DirectoryConduit` — Summary
One aggregated Offers → Uses macro conduit with at least one closed directory endpoint.

#### `DirectoryConduitOptions` {#symbol-directoryconduitoptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L42)

##### `DirectoryConduitOptions` — Summary
Optional node visibility filter so conduits honor display filters (e.g. hidden tests/assets).

#### `ConduitRect` {#symbol-conduitrect}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L47)

##### `ConduitRect` — Summary
Axis-aligned rectangle of a rendered box or card in the overlay's layout coordinates.

#### `conduitKey` {#symbol-conduitkey}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L59)

##### `conduitKey` — Summary
Stable key identifying one directed macro conduit.

#### `computeDirectoryConduits` {#symbol-computedirectoryconduits}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L72)
- Returns: [`DirectoryConduit`](#symbol-directoryconduit)[]
- Parameters: `openFileIds`: `ReadonlySet`; `options`: [`DirectoryConduitOptions`](#symbol-directoryconduitoptions)

##### `computeDirectoryConduits` — Summary
Aggregates graph links into `Offers` → `Uses` macro conduits touching rendered closed
directory boxes.

Graph link convention: `link.target` is the offering (provider) file and `link.source` is
the using (consumer) file. Internal links within the same closed directory box are excluded.
Results are deterministically sorted by `count` descending, then `filePairs` descending,
then `fromId` and `toId` ascending.

#### `VisibleConduitOptions` {#symbol-visibleconduitoptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L172)

##### `VisibleConduitOptions` — Summary
Options controlling which conduits stand at rest in Flow mode.

#### `visibleDirectoryConduits` {#symbol-visibledirectoryconduits}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L189)
- Parameters: `restingFiles`: `ReadonlySet`; `options`: [`VisibleConduitOptions`](#symbol-visibleconduitoptions)

##### `visibleDirectoryConduits` — Summary
Chooses which conduits are rendered and which are actively lit for the current layout mode:
- **Folder Grid (`"grid"`)**: 100% calm at rest (`0` conduits shown); hovering/focusing a
  closed directory box reveals and lights all conduits touching that box (both sibling boxes
  and visible open cards).
- **Flow (`"flow"`)**: quietly shows `dir ↔ dir` macro conduits between closed sibling boxes
  at rest (and `dir ↔ file` conduits when `includeOpenFileConduits` is set); hovering/focusing
  a closed box lights all conduits touching that box.

#### `conduitStrokeWidth` {#symbol-conduitstrokewidth}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L225)

##### `conduitStrokeWidth` — Summary
Scales conduit stroke width logarithmically between `1.8 px` and `4.5 px`.

#### `conduitDescription` {#symbol-conduitdescription}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L231)
- Parameters: `conduit`: [`DirectoryConduit`](#symbol-directoryconduit); `kind`: [`ConduitEndpointKind`](#symbol-conduitendpointkind)

##### `conduitDescription` — Summary
Human-readable tooltip / accessible description for one macro conduit.

#### `ConduitRouteOptions` {#symbol-conduitrouteoptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L243)

##### `ConduitRouteOptions` — Summary
Options for {@link conduitRoute}.

#### `RoutedConduit` {#symbol-routedconduit}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L260)

##### `RoutedConduit` — Summary
Result of {@link conduitRoute}.

#### `conduitRoute` {#symbol-conduitroute}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L347)
- Returns: [`RoutedConduit`](#symbol-routedconduit)
- Parameters: `fromRect`: [`ConduitRect`](#symbol-conduitrect); `toRect`: [`ConduitRect`](#symbol-conduitrect); `tuning`: [`BezierTuning`](../../types.ts.mdmd.md#symbol-beziertuning); `options`: [`ConduitRouteOptions`](#symbol-conduitrouteoptions)

##### `conduitRoute` — Summary
Computes a clean non-intrusive SVG path (`Offers` → `Uses`) between two rendered rectangles
in the overlay's layout frame without cutting across either box's face.

Strictly enforces Offers → Uses left-right discipline (2026-12-06): every route departs the
provider's Offers hip/hub pin heading `+x` and enters the consumer's Uses hip/hub pin heading `+x`,
threading reserved pass-through lanes across skipped columns and using clear horizontal alleys for
any reverse cycle or same-column fallback.

#### `isSameSideViolation` {#symbol-issamesideviolation}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L474)
- Parameters: `fromRect`: [`ConduitRect`](#symbol-conduitrect); `toRect`: [`ConduitRect`](#symbol-conduitrect)

##### `isSameSideViolation` — Summary
Returns true if a routed conduit violates strict Offers → Uses left-right discipline in layout space:
either departing from the provider's Uses (left) edge or arriving at the consumer's Offers (right) edge.

#### `sampleSvgPath` {#symbol-samplesvgpath}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L486)
- Returns: [`RoutePoint`](./branch-routing.ts.mdmd.md#symbol-routepoint)[]

##### `sampleSvgPath` — Summary
Samples an SVG path string (`M`, `L`, `C`, `Q`) into a polyline for geometric crossing measurement.

#### `countConduitCrossings` {#symbol-countconduitcrossings}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-conduits.ts#L550)
- Parameters: `routes`: `ReadonlyArray`

##### `countConduitCrossings` — Summary
Counts geometric polyline crossings across a set of routed conduits (skipping intersections within
10 px of a shared pin/endpoint so fan-out/fan-in bundles at one hip pin are never miscounted).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`graph-helpers.filePathOf`](../../graph-helpers.ts.mdmd.md#symbol-filepathof)
- [`types.BezierTuning`](../../types.ts.mdmd.md#symbol-beziertuning) (type-only)
- [`branch-routing.Clearance`](./branch-routing.ts.mdmd.md#symbol-clearance) (type-only)
- [`branch-routing.Passage`](./branch-routing.ts.mdmd.md#symbol-passage) (type-only)
- [`branch-routing.RoutePoint`](./branch-routing.ts.mdmd.md#symbol-routepoint) (type-only)
- [`branch-routing.curveTo`](./branch-routing.ts.mdmd.md#symbol-curveto)
- [`branch-routing.threadedRoute`](./branch-routing.ts.mdmd.md#symbol-threadedroute)
- [`directory-state.under`](./directory-state.ts.mdmd.md#symbol-under)
- [`types.ExplorerLinkPayload`](../../../shared/types.ts.mdmd.md#symbol-explorerlinkpayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->

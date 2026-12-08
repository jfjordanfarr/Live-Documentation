# `packages/explorer/src/client/views/localView/exit-portals.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/exit-portals.ts`
- File Bytes: 31175
- Generated At: 2026-12-08T20:42:24.279Z

## Authored
### Purpose
Pure viewport-edge ray intersection, clustering, obstacle avoidance, and clickable DOM border pills for off-screen connected partners on the 2D Local Map.

### Notes
Added on 2026-11-25 ([Turn 2](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-2) and [Turn 3](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-3)) so active paths and hovered/focused cards whose wires exit the viewport offer one-click object-constant panning to the off-screen partner while staying clear of `.map-cut-sign` pills and honoring WCAG SC 2.5.3 Label in Name.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Off-screen directional exit portals ("Halo pips") for the 2D Local Map (2026-11-25).

While a wire neighborhood is actively focused (an explicit FROM/TO path, a hovered or
keyboard-focused symbol row, a hovered/focused returning connection, a peeked/pinned wire
answer, or a hovered/focused Flow card), any partner card lying outside the viewport frame
projects a small clickable pill onto the frame border along the ray from the on-screen
endpoint toward the off-screen partner. Clicking a portal pans smoothly to bring the
partner into view.

Pure geometry functions (`layoutToFrame`, `boundsToFrame`, `rayBoxIntersect`,
`computeExitPortals`) touch no DOM and are unit-tested independently of the browser layer
(`createExitPortals`). At rest (no active path and no active focus), zero portals render.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `PortalPoint` {#symbol-portalpoint}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L24)

##### `PortalPoint` — Summary
A 2D point in CSS pixels (either layout coordinates or frame-local screen coordinates).

#### `PortalRect` {#symbol-portalrect}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L30)

##### `PortalRect` — Summary
An axis-aligned rectangle in frame-local pixel coordinates.

#### `PortalFrame` {#symbol-portalframe}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L38)

##### `PortalFrame` — Summary
The usable viewport frame inside `#view-map`.

#### `PortalRole` {#symbol-portalrole}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L50)

##### `PortalRole` — Summary
The semantic role of the off-screen partner relative to the on-screen card:
- `"offers"`: the off-screen partner offers/provides symbols used by the on-screen card (`--role-offers`).
- `"uses"`: the off-screen partner uses/consumes symbols offered by the on-screen card (`--role-uses`).

#### `FocusedWireEndpoint` {#symbol-focusedwireendpoint}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L56)

##### `FocusedWireEndpoint` — Summary
One focused wire candidate whose endpoints are given in unscaled layout coordinates
(before the camera transform and optional mirroring).

#### `ExitPortalInput` {#symbol-exitportalinput}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L74)

##### `ExitPortalInput` — Summary
Input parameters for pure exit-portal projection and clustering.

#### `ExitPortalMember` {#symbol-exitportalmember}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L102)

##### `ExitPortalMember` — Summary
One off-screen partner represented inside an exit portal (or cluster).

#### `ExitPortal` {#symbol-exitportal}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L112)

##### `ExitPortal` — Summary
A clustered, obstacle-cleared exit portal ready for rendering on one frame edge.

#### `DEFAULT_OFF_SCREEN_MARGIN` {#symbol-default_off_screen_margin}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L139)

##### `DEFAULT_OFF_SCREEN_MARGIN` — Summary
Default pixel margin past the viewport edge before a partner counts as off-screen.

#### `DEFAULT_EDGE_INSET` {#symbol-default_edge_inset}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L141)

##### `DEFAULT_EDGE_INSET` — Summary
Default inset (px) inside the viewport frame where exit portal pills sit.

#### `DEFAULT_CLUSTER_RADIUS` {#symbol-default_cluster_radius}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L143)

##### `DEFAULT_CLUSTER_RADIUS` — Summary
Default clustering distance (px) along an edge for merging nearby exit portals.

#### `DEFAULT_MAX_PER_EDGE` {#symbol-default_max_per_edge}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L145)

##### `DEFAULT_MAX_PER_EDGE` — Summary
Default maximum number of exit portal pills allowed on a single viewport edge.

#### `DEFAULT_OBSTACLE_CLEARANCE` {#symbol-default_obstacle_clearance}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L147)

##### `DEFAULT_OBSTACLE_CLEARANCE` — Summary
Default clearance (px) maintained around visible border obstacles such as `.map-cut-sign`.

#### `DEFAULT_CORNER_PADDING` {#symbol-default_corner_padding}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L149)

##### `DEFAULT_CORNER_PADDING` — Summary
Default corner padding (px) keeping exit portal pills clear of viewport corners.

#### `PORTAL_HOVER_GRACE_MS` {#symbol-portal_hover_grace_ms}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L152)

##### `PORTAL_HOVER_GRACE_MS` — Summary
Grace window (ms) holding hover-triggered portals clickable as the pointer travels to the viewport edge.

#### `layoutToFrame` {#symbol-layouttoframe}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L170)
- Returns: [`PortalPoint`](#symbol-portalpoint)
- Parameters: `point`: [`PortalPoint`](#symbol-portalpoint); `transform`: [`MapTransform`](./types.ts.mdmd.md#symbol-maptransform)

##### `layoutToFrame` — Summary
Projects a point in unscaled layout coordinates into frame-local pixel coordinates.

#### `boundsToFrame` {#symbol-boundstoframe}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L184)
- Returns: [`PortalRect`](#symbol-portalrect)
- Parameters: `bounds`: [`Bounds`](./layout-measure.ts.mdmd.md#symbol-bounds); `transform`: [`MapTransform`](./types.ts.mdmd.md#symbol-maptransform)

##### `boundsToFrame` — Summary
Projects a layout bounding box into frame-local pixel coordinates.

#### `rayBoxIntersect` {#symbol-rayboxintersect}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L229)
- Parameters: `origin`: [`PortalPoint`](#symbol-portalpoint); `target`: [`PortalPoint`](#symbol-portalpoint); `frame`: [`PortalFrame`](#symbol-portalframe)

##### `rayBoxIntersect` — Summary
Intersects the ray from `origin` toward `target` with the inset frame box
`[inset, width - inset] × [inset, height - inset]`.

Returns the first boundary edge hit and its exact frame-local `(x, y)` coordinates,
or `null` if the frame is too small or the ray is degenerate.

#### `portalLabels` {#symbol-portallabels}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L412)
- Parameters: `primary`: [`ExitPortalMember`](#symbol-exitportalmember)

##### `portalLabels` — Summary
Builds WCAG SC 2.5.3-compliant visible label and accessible name for one portal.

#### `computeExitPortals` {#symbol-computeexitportals}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L433)
- Returns: [`ExitPortal`](#symbol-exitportal)[]
- Parameters: `input`: [`ExitPortalInput`](#symbol-exitportalinput)

##### `computeExitPortals` — Summary
Pure geometry pipeline: projects focused wires whose one end is visible and whose partner
lies off-screen onto the inset viewport edges, clusters nearby hits along each edge, caps
each edge to `maxPerEdge` pips, and routes clear of visible border obstacles.

#### `ExitPortals` {#symbol-exitportals}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L627)

##### `ExitPortals` — Summary
DOM controller for the 2D Local Map's off-screen directional exit portals.

#### `createExitPortals` {#symbol-createexitportals}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/exit-portals.ts#L642)
- Returns: [`ExitPortals`](#symbol-exitportals)
- Parameters: `portal`: [`ExitPortal`](#symbol-exitportal)

##### `createExitPortals` — Summary
Mounts the exit-portal overlay inside `#view-map` at `z-index: 31` and wires click/grace behavior.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`camera-intent.VIEW_EDGES`](./camera-intent.ts.mdmd.md#symbol-view_edges)
- [`camera-intent.ViewEdge`](./camera-intent.ts.mdmd.md#symbol-viewedge) (type-only)
- [`edge-signs.FramePlace`](./edge-signs.ts.mdmd.md#symbol-frameplace) (type-only)
- [`layout-measure.Bounds`](./layout-measure.ts.mdmd.md#symbol-bounds) (type-only)
- [`types.MapTransform`](./types.ts.mdmd.md#symbol-maptransform) (type-only)
<!-- LIVE-DOC:END Dependencies -->

# `packages/explorer/src/client/views/forceGraphChamber.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphChamber.ts`
- File Bytes: 57839
- Generated At: 2026-12-08T20:42:23.333Z

## Authored
### Purpose
Renders the 3D Local Map's optional World-Primitive architectural chamber (`<= 4` non-pickable Three.js draw calls, zero shadow maps, zero hardcoded hues): a back-face-culled (`THREE.BackSide`) open-top room matching the entered World Map piece's shape primitive (`cube`, `tile`, or `drum`), height-aware analytical floor contact shadows, and grouped exterior doorway apertures with volumetric sun/moon light shafts.

### Notes
Introduced during the 2026-12-07 3D activation-energy pass ([Turn 8](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-8), [variations probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/3d-chamber-variations/README.md)) and settled in [Turn 9](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-9) ([door-pull probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/3d-door-pull/README.md)). Retires `drafting`, `plinth`, and `open-horizon` to settle on `terrarium` / `off`, blending Plinth-matte floor firmness (`0.90/0.92`), calm dark border contrast (`0.15`), smooth elevated contact shadows (`FrontSide`, culling cleanly during `125°` under-floor look-up), and wall-anchored clerestory doorways with hover highlighting and exact quad picking (`pickAperture`) to step back outside to the World Map. Emits zero apertures or shafts when a graph carries no external doorways, and tags all four meshes `userData.spatialBatch = { kind: "chamber", entries: [] }` so pixel-exact sphere and wire test oracles isolate cleanly.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Terrarium architectural chamber for the 3D Local Map (2026-12-07).

Grounds the 3D Local Map inside the same shape primitive chosen in the World Map (`"cube"`, `"tile"`, or `"drum"`),
with calm Plinth-matte surfaces and interactive wall-anchored exterior doorways:
1. **Back-face-culled walls + matte floor (1 draw call):** `THREE.BackSide` open-top cuboid or 48-segment drum whose
   front walls automatically vanish as the camera orbits — and whose floor slab automatically culls away when looking
   up from beneath `floorY` while the two back walls and floor base seam remain legible.
2. **Analytical height-aware contact shadows (1 draw call):** instanced Gaussian floor shadows under visible spheres
   and shells, shifted opposite the World Map sky vector with a soft minimum penumbra so small elevated spheres read
   as cohesive shadows rather than freckles, clipped to the floor footprint and rendered `FrontSide` so they vanish
   cleanly when looking up from underneath. Zero shadow maps.
3. **Interactive wall-anchored exterior doorway apertures (1 draw call, 0 when no doorways):** clustered exterior
   doorway openings anchored flush on the interior walls (with open-ceiling sky rays anchored as upper-wall
   clerestory openings so zero floating ceiling ovals ever appear), automatically back-face culled on vanished front
   walls, with hover highlighting and exact quad picking to step back out to the World Map.
4. **Volumetric doorway light shafts (1 draw call, 0 when no doorways):** soft Fresnel-feathered volumetric beams
   linking each wall aperture to its sunlit/moonlit doorway cluster, brightening gently when its door is hovered.

Strictly `<= 4` draw calls, zero hardcoded hues (every colour derived from `activePalette()`), every renderable a
non-pickable `THREE.Mesh` tagged `userData.spatialBatch = { kind: "chamber", entries: [] }` so pixel-exact sphere
and wire test oracles isolate cleanly, and zero per-orbit CPU work once layout settles.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ChamberShape` {#symbol-chambershape}
- Type: type (type-only)
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L50)

#### `ChamberStyle` {#symbol-chamberstyle}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L53)

##### `ChamberStyle` — Summary
Visual state for the 3D Local Map's Terrarium architectural chamber.

#### `CHAMBER_STYLES` {#symbol-chamber_styles}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L56)

##### `CHAMBER_STYLES` — Summary
All supported chamber visual states.

#### `CHAMBER_SHAPES` {#symbol-chamber_shapes}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L59)

##### `CHAMBER_SHAPES` — Summary
All supported World Map room shape primitives.

#### `DEFAULT_CHAMBER_STYLE` {#symbol-default_chamber_style}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L62)
- Returns: [`ChamberStyle`](#symbol-chamberstyle)

##### `DEFAULT_CHAMBER_STYLE` — Summary
Default chamber style (Terrarium with calm matte floor and wall-anchored exterior doorways).

#### `DEFAULT_CHAMBER_SHAPE` {#symbol-default_chamber_shape}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L65)
- Returns: [`ChamberShape`](./forceGraphLighting.ts.mdmd.md#symbol-chambershape)

##### `DEFAULT_CHAMBER_SHAPE` — Summary
Default World Map room primitive when no board shape is active.

#### `MAX_CHAMBER_SHADOWS` {#symbol-max_chamber_shadows}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L68)

##### `MAX_CHAMBER_SHADOWS` — Summary
Maximum instanced analytical contact shadows drawn on the floor.

#### `MAX_CHAMBER_APERTURES` {#symbol-max_chamber_apertures}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L71)

##### `MAX_CHAMBER_APERTURES` — Summary
Maximum grouped doorway apertures and light shafts drawn per scene.

#### `normalizeChamberStyle` {#symbol-normalizechamberstyle}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L74)
- Returns: [`ChamberStyle`](#symbol-chamberstyle)

##### `normalizeChamberStyle` — Summary
Normalize any persisted or legacy chamber style string cleanly to `"terrarium"` or `"off"`.

#### `ChamberBody` {#symbol-chamberbody}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L85)

##### `ChamberBody` — Summary
One settled visible sphere or shell body contributing to chamber bounds and floor shadows.

#### `ChamberDoorwayPoint` {#symbol-chamberdoorwaypoint}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L98)

##### `ChamberDoorwayPoint` — Summary
One visible doorway point (free sphere or interior shell file) sourcing an exterior wall aperture & shaft.

#### `ChamberSceneInput` {#symbol-chambersceneinput}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L109)

##### `ChamberSceneInput` — Summary
Settled scene geometry summary fed from `forceGraphBatches` when positions or membership change.

#### `ChamberBounds` {#symbol-chamberbounds}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L117)

##### `ChamberBounds` — Summary
Computed architectural room dimensions in world coordinates.

#### `ChamberDoorwayCluster` {#symbol-chamberdoorwaycluster}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L133)

##### `ChamberDoorwayCluster` — Summary
One spatially clustered doorway locus producing a wall-anchored aperture and light shaft.

#### `ChamberAperture` {#symbol-chamberaperture}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L145)

##### `ChamberAperture` — Summary
One computed wall-anchored architectural doorway aperture and its light-shaft target.

#### `ChamberPickedAperture` {#symbol-chamberpickedaperture}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L171)

##### `ChamberPickedAperture` — Summary
Closest visible wall aperture hit by a pointer raycast.

#### `ChamberShadow` {#symbol-chambershadow}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L181)

##### `ChamberShadow` — Summary
One analytical contact shadow instance on the chamber floor.

#### `ChamberPaletteTokens (interface)` {#symbol-chamberpalettetokens-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L191)

##### `ChamberPaletteTokens (interface)` — Summary
Palette-derived chamber colour tokens (zero hardcoded hues).

#### `SpatialChamberState` {#symbol-spatialchamberstate}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L204)

##### `SpatialChamberState` — Summary
Read-only diagnostic state exposed via `scene.userData.spatialChamber.getState()`.

#### `SpatialChamber` {#symbol-spatialchamber}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L219)

##### `SpatialChamber` — Summary
Controller returned by {@link createSpatialChamber} and owned by `SpatialRenderer`.

#### `chamberPaletteTokens (function)` {#symbol-chamberpalettetokens-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L243)
- Returns: [`ChamberPaletteTokens`](#symbol-chamberpalettetokens-interface)
- Parameters: `palette`: [`Palette`](../palette.ts.mdmd.md#symbol-palette); `sky`: [`WorldSky`](./forceGraphLighting.ts.mdmd.md#symbol-worldsky)

##### `chamberPaletteTokens (function)` — Summary
Derive every chamber surface, hairline, shadow, aperture, and light-shaft colour strictly from `palette` and `sky`.

#### `computeChamberBounds` {#symbol-computechamberbounds}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L277)
- Returns: [`ChamberBounds`](#symbol-chamberbounds)
- Parameters: `shape`: [`ChamberShape`](./forceGraphLighting.ts.mdmd.md#symbol-chambershape)

##### `computeChamberBounds` — Summary
Compute calm, generously margined architectural room bounds enclosing all visible bodies, shaped to match the active
World Map piece primitive (`"cube"`, `"tile"`, or `"drum"`).

#### `clusterDoorwayLoci` {#symbol-clusterdoorwayloci}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L376)
- Returns: [`ChamberDoorwayCluster`](#symbol-chamberdoorwaycluster)[]
- Parameters: `bounds`: [`ChamberBounds`](#symbol-chamberbounds)

##### `clusterDoorwayLoci` — Summary
Deterministically coalesce visible doorway nodes into at most `maxClusters` grouped architectural window loci so
repositories with dozens of CLI scripts or routes produce clean, legible wall openings rather than beam clutter.

#### `computeChamberApertures` {#symbol-computechamberapertures}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L559)
- Returns: [`ChamberAperture`](#symbol-chamberaperture)[]
- Parameters: `bounds`: [`ChamberBounds`](#symbol-chamberbounds); `style`: [`ChamberStyle`](#symbol-chamberstyle)

##### `computeChamberApertures` — Summary
Compute wall-anchored Terrarium doorway apertures and their volumetric shaft geometry for every grouped doorway
cluster. Rays that exit through the open ceiling are anchored flush on the nearest upper interior wall as crisp
interactive clerestory apertures (zero floating ceiling ovals). Returns empty when `clusters` is empty or `"off"`.

#### `computeContactShadows` {#symbol-computecontactshadows}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L654)
- Returns: [`ChamberShadow`](#symbol-chambershadow)[]
- Parameters: `bounds`: [`ChamberBounds`](#symbol-chamberbounds); `style`: [`ChamberStyle`](#symbol-chamberstyle)

##### `computeContactShadows` — Summary
Compute up to `maxShadows` height-aware analytical contact shadows on the chamber floor (`y = bounds.floorY`),
projected opposite the World Map sky vector with a soft minimum penumbra so small elevated spheres read smoothly.

#### `createSpatialChamber` {#symbol-createspatialchamber}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L841)
- Returns: [`SpatialChamber`](#symbol-spatialchamber)
- Parameters: `scene`: `Scene`; `initialShape`: [`ChamberShape`](./forceGraphLighting.ts.mdmd.md#symbol-chambershape)

##### `createSpatialChamber` — Summary
Create the 4-draw-call Terrarium architectural chamber (`shell`, `shadows`, `apertures`, `shafts`) attached directly
to `scene`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Palette`](../palette.ts.mdmd.md#symbol-palette) (type-only)
- [`palette.activePalette`](../palette.ts.mdmd.md#symbol-activepalette)
- [`palette.channels`](../palette.ts.mdmd.md#symbol-channels)
- [`palette.groundKey`](../palette.ts.mdmd.md#symbol-groundkey)
- [`forceGraphLighting.ChamberShape`](./forceGraphLighting.ts.mdmd.md#symbol-chambershape) (type-only)
- [`forceGraphLighting.WorldSky`](./forceGraphLighting.ts.mdmd.md#symbol-worldsky) (type-only)
- [`forceGraphLighting.spatialLightRig`](./forceGraphLighting.ts.mdmd.md#symbol-spatiallightrig-function)
- `three` - `BackSide`, `BufferAttribute`, `BufferGeometry`, `Camera`, `Color`, `CylinderGeometry`, `DoubleSide`, `DynamicDrawUsage`, `FrontSide`, `InstancedBufferAttribute`, `InstancedMesh`, `Matrix4`, `Mesh`, `PlaneGeometry`, `Quaternion`, `Raycaster`, `Scene`, `ShaderMaterial`, `Vector3`
<!-- LIVE-DOC:END Dependencies -->

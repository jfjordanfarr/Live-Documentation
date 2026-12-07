# `packages/explorer/src/client/views/forceGraphChamber.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphChamber.ts`
- File Bytes: 60515
- Generated At: 2026-12-07T19:31:20.100Z

## Authored
### Purpose
Renders the 3D Local Map's optional World-Primitive architectural chamber (`<= 4` non-pickable Three.js draw calls, zero shadow maps, zero hardcoded hues): a back-face-culled (`THREE.BackSide`) open-top room matching the entered World Map piece's shape primitive (`cube`, `tile`, or `drum`), height-aware analytical floor contact shadows, and grouped exterior doorway apertures with volumetric sun/moon light shafts.

### Notes
Introduced during the 2026-12-07 3D activation-energy pass ([record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-8), [probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/3d-chamber-variations/README.md)) so the 3D Local Map shares spatial grounding and primitive geometry with the World Map while imposing minimal authorial voice. Supports four live-switchable variations (`terrarium` default, `drafting`, `plinth`, `open-horizon`, plus `off`), emits zero apertures or shafts when a graph carries no external doorways, and omits detached aperture frames for open-top `terrarium` skylights. All four meshes tag `userData.spatialBatch = { kind: "chamber", entries: [] }` so pixel-exact sphere and wire test oracles isolate cleanly.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ChamberShape` {#symbol-chambershape}
- Type: type (type-only)
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L47)

#### `ChamberStyle` {#symbol-chamberstyle}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L50)

##### `ChamberStyle` — Summary
Visual variation for the 3D Local Map's architectural chamber.

#### `CHAMBER_STYLES` {#symbol-chamber_styles}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L53)

##### `CHAMBER_STYLES` — Summary
All supported chamber visual variations in comparison order.

#### `CHAMBER_SHAPES` {#symbol-chamber_shapes}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L56)

##### `CHAMBER_SHAPES` — Summary
All supported World Map room shape primitives.

#### `DEFAULT_CHAMBER_STYLE` {#symbol-default_chamber_style}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L59)
- Returns: [`ChamberStyle`](#symbol-chamberstyle)

##### `DEFAULT_CHAMBER_STYLE` — Summary
Default chamber style (calm, physically collimated World Map optics; evaluated across Graphite Vivid & Paper).

#### `DEFAULT_CHAMBER_SHAPE` {#symbol-default_chamber_shape}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L62)
- Returns: [`ChamberShape`](./forceGraphLighting.ts.mdmd.md#symbol-chambershape)

##### `DEFAULT_CHAMBER_SHAPE` — Summary
Default World Map room primitive when no board shape is active.

#### `MAX_CHAMBER_SHADOWS` {#symbol-max_chamber_shadows}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L65)

##### `MAX_CHAMBER_SHADOWS` — Summary
Maximum instanced analytical contact shadows drawn on the floor.

#### `MAX_CHAMBER_APERTURES` {#symbol-max_chamber_apertures}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L68)

##### `MAX_CHAMBER_APERTURES` — Summary
Maximum grouped doorway apertures and light shafts drawn per scene.

#### `ChamberBody` {#symbol-chamberbody}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L74)

##### `ChamberBody` — Summary
One settled visible sphere or shell body contributing to chamber bounds and floor shadows.

#### `ChamberDoorwayPoint` {#symbol-chamberdoorwaypoint}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L87)

##### `ChamberDoorwayPoint` — Summary
One visible doorway point (free sphere or interior shell file) sourcing an exterior aperture & shaft.

#### `ChamberSceneInput` {#symbol-chambersceneinput}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L96)

##### `ChamberSceneInput` — Summary
Settled scene geometry summary fed from `forceGraphBatches` when positions or membership change.

#### `ChamberBounds` {#symbol-chamberbounds}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L104)

##### `ChamberBounds` — Summary
Computed architectural room dimensions in world coordinates.

#### `ChamberDoorwayCluster` {#symbol-chamberdoorwaycluster}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L120)

##### `ChamberDoorwayCluster` — Summary
One spatially clustered doorway locus producing an exterior aperture and shaft.

#### `ChamberAperture` {#symbol-chamberaperture}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L130)

##### `ChamberAperture` — Summary
One computed architectural doorway aperture and its light-shaft target.

#### `ChamberShadow` {#symbol-chambershadow}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L154)

##### `ChamberShadow` — Summary
One analytical contact shadow instance on the chamber floor.

#### `ChamberPaletteTokens (interface)` {#symbol-chamberpalettetokens-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L164)

##### `ChamberPaletteTokens (interface)` — Summary
Palette-derived chamber colour tokens (zero hardcoded hues).

#### `SpatialChamberState` {#symbol-spatialchamberstate}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L177)

##### `SpatialChamberState` — Summary
Read-only diagnostic state exposed via `scene.userData.spatialChamber.getState()`.

#### `SpatialChamber` {#symbol-spatialchamber}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L190)

##### `SpatialChamber` — Summary
Controller returned by {@link createSpatialChamber} and owned by `SpatialRenderer`.

#### `chamberPaletteTokens (function)` {#symbol-chamberpalettetokens-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L210)
- Returns: [`ChamberPaletteTokens`](#symbol-chamberpalettetokens-interface)
- Parameters: `palette`: [`Palette`](../palette.ts.mdmd.md#symbol-palette); `sky`: [`WorldSky`](./forceGraphLighting.ts.mdmd.md#symbol-worldsky)

##### `chamberPaletteTokens (function)` — Summary
Derive every chamber surface, hairline, shadow, aperture, and light-shaft colour strictly from `palette` and `sky`.

#### `computeChamberBounds` {#symbol-computechamberbounds}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L244)
- Returns: [`ChamberBounds`](#symbol-chamberbounds)
- Parameters: `shape`: [`ChamberShape`](./forceGraphLighting.ts.mdmd.md#symbol-chambershape)

##### `computeChamberBounds` — Summary
Compute calm, generously margined architectural room bounds enclosing all visible bodies, shaped to match the active
World Map piece primitive (`"cube"`, `"tile"`, or `"drum"`).

#### `clusterDoorwayLoci` {#symbol-clusterdoorwayloci}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L343)
- Returns: [`ChamberDoorwayCluster`](#symbol-chamberdoorwaycluster)[]
- Parameters: `bounds`: [`ChamberBounds`](#symbol-chamberbounds)

##### `clusterDoorwayLoci` — Summary
Deterministically coalesce visible doorway nodes into at most `maxClusters` grouped architectural window loci so
repositories with dozens of CLI scripts or routes produce clean, legible architectural openings rather than beam clutter.

#### `computeChamberApertures` {#symbol-computechamberapertures}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L568)
- Returns: [`ChamberAperture`](#symbol-chamberaperture)[]
- Parameters: `bounds`: [`ChamberBounds`](#symbol-chamberbounds); `style`: [`ChamberStyle`](#symbol-chamberstyle)

##### `computeChamberApertures` — Summary
Compute exterior wall or skylight apertures and their volumetric shaft geometry for every grouped doorway cluster.
Returns an empty list when `clusters` is empty or `style === "off"`.

#### `computeContactShadows` {#symbol-computecontactshadows}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L690)
- Returns: [`ChamberShadow`](#symbol-chambershadow)[]
- Parameters: `bounds`: [`ChamberBounds`](#symbol-chamberbounds); `style`: [`ChamberStyle`](#symbol-chamberstyle)

##### `computeContactShadows` — Summary
Compute up to `maxShadows` height-aware analytical contact shadows on the chamber floor (`y = bounds.floorY`).
In `"terrarium"`, shadows project strictly opposite the World Map sky vector; other styles use a gentle contact bias.

#### `createSpatialChamber` {#symbol-createspatialchamber}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L888)
- Returns: [`SpatialChamber`](#symbol-spatialchamber)
- Parameters: `scene`: `Scene`; `initialStyle`: [`ChamberStyle`](#symbol-chamberstyle); `initialShape`: [`ChamberShape`](./forceGraphLighting.ts.mdmd.md#symbol-chambershape)

##### `createSpatialChamber` — Summary
Create the 4-draw-call World-Primitive architectural chamber (`shell`, `shadows`, `apertures`, `shafts`) attached
directly to `scene`.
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
- `three` - `BackSide`, `BufferAttribute`, `BufferGeometry`, `Color`, `CylinderGeometry`, `DoubleSide`, `DynamicDrawUsage`, `FrontSide`, `InstancedBufferAttribute`, `InstancedMesh`, `Matrix4`, `Mesh`, `PlaneGeometry`, `Quaternion`, `Scene`, `ShaderMaterial`, `Vector3`
<!-- LIVE-DOC:END Dependencies -->

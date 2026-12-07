# `packages/explorer/src/client/views/forceGraphLighting.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphLighting.ts`
- File Bytes: 26316
- Generated At: 2026-12-07T19:31:20.219Z

## Authored
### Purpose
Derives the 3D Local Map's palette-faithful three-light rig, Paper warm stage bounce, World Map sky (`sun`/`moon`) doorway catchlight, and O(N) settled cluster-centroid bounce lighting with shared GLSL chunks for both free and shell-interior spheres.

### Notes
Added on 2026-12-07 ([Turn 2](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-2), [3d-lighting probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/3d-lighting/README.md)) to cure Paper 3D phase-contrast eyestrain and give spatial orientation at zero extra draw calls while clamping bounce light strictly under hover/selection dimming.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `WorldSky` {#symbol-worldsky}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L32)

##### `WorldSky` — Summary
Whether the World Map sky above the 3D Local Map shines daytime sunlight or nighttime moonlight.

#### `ChamberShape` {#symbol-chambershape}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L35)

##### `ChamberShape` — Summary
Shape primitive of the World Map piece this 3D Local Map inhabits (matching `board.ts` shapes).

#### `MAX_CLUSTER_LIGHTS` {#symbol-max_cluster_lights}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L38)

##### `MAX_CLUSTER_LIGHTS` — Summary
Maximum number of prominent cluster bounce light sources evaluated per fragment.

#### `CLUSTER_EMIT_OPACITY_FLOOR` {#symbol-cluster_emit_opacity_floor}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L41)

##### `CLUSTER_EMIT_OPACITY_FLOOR` — Summary
Minimum sphere opacity required to emit cluster bounce light; dimmed spheres never emit.

#### `worldSkyFromDataset` {#symbol-worldskyfromdataset}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L47)
- Returns: [`WorldSky`](#symbol-worldsky)

##### `worldSkyFromDataset` — Summary
Translate the document's `data-world-sky` attribute (`"dark"` vs. `"light"`/absent) into a `WorldSky`.

#### `DoorwayCandidateSymbol` {#symbol-doorwaycandidatesymbol}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L52)

##### `DoorwayCandidateSymbol` — Summary
Minimal symbol shape checked for external World Map doorways.

#### `DoorwayCandidateEntry` {#symbol-doorwaycandidateentry}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L58)

##### `DoorwayCandidateEntry` — Summary
Minimal canonical entry shape checked for external doorways (CLI commands, declared programs, package entries).

#### `DoorwayCandidateNode` {#symbol-doorwaycandidatenode}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L64)

##### `DoorwayCandidateNode` — Summary
Minimal node shape checked for external World Map doorways.

#### `ExternalDoorwayOptions` {#symbol-externaldoorwayoptions}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L70)

##### `ExternalDoorwayOptions` — Summary
Context options for {@link hasExternalDoorway}.

#### `hasExternalDoorway` {#symbol-hasexternaldoorway}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L83)
- Parameters: `node`: [`DoorwayCandidateNode`](#symbol-doorwaycandidatenode); `options`: [`ExternalDoorwayOptions`](#symbol-externaldoorwayoptions)

##### `hasExternalDoorway` — Summary
Whether a node carries at least one external World Map doorway:
- Non-SQL `openings` (`route`, hosted `service-contract`, hosted `address`, or non-SQL attached openings).
- Canonical non-tooling `entries` (`reason` in `"command" | "declared" | "module" | "program"`).
- Database objects (`SQL_OBJECT_KINDS`: tables, views, procedures, functions, sequences, SQL types) return `false`
  in regular service/library rooms because SQL foundations sit at the basal floor, EXCEPT when `roomShape === "drum"`
  (inside a database drum piece, its SQL tables/procedures ARE that drum's exterior openings).

#### `SpatialLightRig (interface)` {#symbol-spatiallightrig-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L135)

##### `SpatialLightRig (interface)` — Summary
Scene light rig parameters derived strictly from the active palette and World Map sky.

#### `spatialLightRig (function)` {#symbol-spatiallightrig-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L162)
- Returns: [`SpatialLightRig`](#symbol-spatiallightrig-interface)
- Parameters: `palette`: [`Palette`](../palette.ts.mdmd.md#symbol-palette); `sky`: [`WorldSky`](#symbol-worldsky)

##### `spatialLightRig (function)` — Summary
Compute the 3D scene's Three.js light rig and shader lighting tokens from the active palette and World Map sky.
Every hue is read strictly from `palette` (never hardcoded).

#### `ClusterLightBody` {#symbol-clusterlightbody}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L205)

##### `ClusterLightBody` — Summary
One luminous body (free sphere or shell file dot) contributing optical power to cluster bounce estimation.

#### `ClusterBounceLight` {#symbol-clusterbouncelight}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L222)

##### `ClusterBounceLight` — Summary
One prominent cluster-emitted bounce light source uploaded to sphere shaders.

#### `computeClusterLights` {#symbol-computeclusterlights}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L263)
- Returns: [`ClusterBounceLight`](#symbol-clusterbouncelight)[]

##### `computeClusterLights` — Summary
Extract up to `maxLights` (default 6) prominent cluster-emitted bounce light sources from visible bodies in O(N) time.

Uses deterministic spatial-grid binning followed by greedy consolidation of nearby heavy bins so each major cluster
becomes one clean area-light centroid rather than fragmenting across adjacent grid cells. Dimmed bodies
(`opacity <= 0.35`) contribute zero emission. Intended to run ONLY when layout settles or membership/appearance
changes — never on camera orbit frames.

#### `SpatialLightingUniforms` {#symbol-spatiallightinguniforms}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L406)

##### `SpatialLightingUniforms` — Summary
Shared shader uniforms consumed identically by `ContainedSphereMaterial` and `MeshLambertMaterial`.

#### `createSpatialLightingUniforms` {#symbol-createspatiallightinguniforms}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L419)
- Returns: [`SpatialLightingUniforms`](#symbol-spatiallightinguniforms)

##### `createSpatialLightingUniforms` — Summary
Allocate one shared set of lighting uniforms for all sphere materials in a spatial scene.

#### `applySpatialLightingUniforms` {#symbol-applyspatiallightinguniforms}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L434)
- Returns: [`SpatialLightRig`](#symbol-spatiallightrig-interface)
- Parameters: `uniforms`: [`SpatialLightingUniforms`](#symbol-spatiallightinguniforms); `palette`: [`Palette`](../palette.ts.mdmd.md#symbol-palette); `sky`: [`WorldSky`](#symbol-worldsky)

##### `applySpatialLightingUniforms` — Summary
Update palette- and sky-dependent lighting uniforms in linear light space.

#### `uploadClusterLights` {#symbol-uploadclusterlights}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L447)
- Parameters: `uniforms`: [`SpatialLightingUniforms`](#symbol-spatiallightinguniforms)

##### `uploadClusterLights` — Summary
Upload computed or overridden cluster bounce light sources into the shared shader uniforms.

#### `SPATIAL_LIGHTING_VERTEX_PARS` {#symbol-spatial_lighting_vertex_pars}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L469)

##### `SPATIAL_LIGHTING_VERTEX_PARS` — Summary
Vertex shader declarations for per-instance doorway illumination.

#### `SPATIAL_LIGHTING_VERTEX` {#symbol-spatial_lighting_vertex}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L474)

##### `SPATIAL_LIGHTING_VERTEX` — Summary
Vertex shader hand-off for per-instance doorway illumination.

#### `SPATIAL_LIGHTING_FRAGMENT_PARS` {#symbol-spatial_lighting_fragment_pars}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L478)

##### `SPATIAL_LIGHTING_FRAGMENT_PARS` — Summary
Fragment shader uniform and varying declarations shared by `ContainedSphereMaterial` and `MeshLambertMaterial`.

#### `SPATIAL_LIGHTING_FRAGMENT` {#symbol-spatial_lighting_fragment}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L497)

##### `SPATIAL_LIGHTING_FRAGMENT` — Summary
Fragment shader spatial perspective lighting, evaluated in linear light right before `MARBLE_SHINE`,
`HOLLOW_SPHERE_FRAGMENT`, and `CHANGED_RIM_FRAGMENT` so hollow outlines stay unlit and history/doc rims stay crisp.

Uses Three's view-space `normal`, `vViewPosition` (`-fragViewPos`), and `viewMatrix` so analytic per-sample
`ContainedSphereMaterial` spheres and native `MeshLambertMaterial` spheres shade identically.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`openings.OPENING_KINDS`](../../../../engine/src/live-docs/openings.ts.mdmd.md#symbol-opening_kinds)
- [`openings.SQL_OBJECT_KINDS`](../../../../engine/src/live-docs/openings.ts.mdmd.md#symbol-sql_object_kinds)
- [`Palette`](../palette.ts.mdmd.md#symbol-palette) (type-only)
- [`palette.channels`](../palette.ts.mdmd.md#symbol-channels)
- [`palette.groundKey`](../palette.ts.mdmd.md#symbol-groundkey)
- `three` - `Color`, `Vector3`, `Vector4`
<!-- LIVE-DOC:END Dependencies -->

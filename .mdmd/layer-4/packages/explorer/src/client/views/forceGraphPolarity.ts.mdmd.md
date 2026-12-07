# `packages/explorer/src/client/views/forceGraphPolarity.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphPolarity.ts`
- File Bytes: 21018
- Generated At: 2026-12-07T22:16:46.101Z

## Authored
### Purpose
Computes deterministic apical/basal vertical polarity (cycle-safe SpringRank plus exterior doorway weighting) and outward radial `X-Z` doorway pull for 3D Flow files and macro/directory shells, leaving 3D Structure, tests, docs, and Kuiper isolates neutral.

### Notes
Added on 2026-12-07 ([Turn 2](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-2), [3d-flow-polarity probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/3d-flow-polarity/README.md)) to test biological/fungal-hyphae emergent flow structure (`hyphae` default, with `gentle`/`outward`/`off` selectable in Tuning).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SpatialNodePolarity` {#symbol-spatialnodepolarity}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L35)

##### `SpatialNodePolarity` — Summary
Per-node apical/basal and outward radial polarity profile for 3D Flow.

#### `FlowPolarityPreset` {#symbol-flowpolaritypreset}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L45)

##### `FlowPolarityPreset` — Summary
Named 3D Flow polarity profile presets compared during the 2026-12-07 polarity sweep.

#### `DEFAULT_DOOR_PULL` {#symbol-default_door_pull}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L48)

##### `DEFAULT_DOOR_PULL` — Summary
Default continuous Door Pull multiplier for 3D Flow perimeter tug (`0` disables outward door pull).

#### `MAX_DOOR_PULL` {#symbol-max_door_pull}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L51)

##### `MAX_DOOR_PULL` — Summary
Maximum continuous Door Pull multiplier exposed by the Explorer tuning control.

#### `FlowPolaritySettings` {#symbol-flowpolaritysettings}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L54)

##### `FlowPolaritySettings` — Summary
Dimensionless force parameters governing 3D Flow apical/basal stratification and outward doorway pull.

#### `FLOW_POLARITY_PRESETS` {#symbol-flow_polarity_presets}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L70)

##### `FLOW_POLARITY_PRESETS` — Summary
Concrete parameter presets for baseline (`off`) and the three explored 3D Flow polarity regimes.

#### `NEUTRAL_POLARITY` {#symbol-neutral_polarity}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L78)

##### `NEUTRAL_POLARITY` — Summary
Neutral zero-polarity profile shared by directory hubs, isolates, tests, docs, and Structure mode.

#### `PolarityNodeInput` {#symbol-polaritynodeinput}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L81)

##### `PolarityNodeInput` — Summary
Minimal node shape read by {@link computeFilePolarities}.

#### `PolarityLinkInput` {#symbol-polaritylinkinput}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L91)

##### `PolarityLinkInput` — Summary
Minimal directed or bidirectional link shape read by {@link computeFilePolarities} and {@link aggregateShellPolarities}.

#### `PolarityShellInput` {#symbol-polarityshellinput}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L106)

##### `PolarityShellInput` — Summary
One macro or directory shell aggregating constituent file polarities.

#### `exteriorDoorWeight` {#symbol-exteriordoorweight}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L134)

##### `exteriorDoorWeight` — Summary
Exterior doorway weight for a file's documented symbols and canonical non-tooling entry points (`0`..`1`).

- True non-SQL served external openings (`route`, hosted `service-contract`, or other non-SQL `openings`): `1.0`
- Canonical non-tooling user/app entry doors (`command`, `program`, `declared`): `0.85`
- Hosted `address` endpoint bindings: `0.65`
- Canonical package library `module` entry surfaces: `0.55`
- Database objects (`SQL_OBJECT_KINDS`: tables, views, procedures, functions, sequences, SQL types) and
  unhosted shared-library `contracts`: `0` (basal foundations).

#### `computeFilePolarities` {#symbol-computefilepolarities}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L211)

##### `computeFilePolarities` — Summary
Compute deterministic apical/basal and outward polarity for every code file in a graph.

- Directory hubs (`directoryPath !== undefined`), synthetic shells (`shellFiles !== undefined`), tests,
  related documents, assets, and unsupported files receive zero polarity (omitted from the map).
- Disconnected isolated code files with no exterior doors receive zero polarity.
- Result is invariant to node and link input ordering.

#### `aggregateShellPolarities` {#symbol-aggregateshellpolarities}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L316)
- Parameters: `filePolarities`: `ReadonlyMap`

##### `aggregateShellPolarities` — Summary
Aggregate per-file polarities onto emergent community shells, directory shells, or wrapped islands.

When inter-shell bundled `macroLinks` are supplied (as in Scan-root 3D Flow emergent communities),
macro-level directed flow between communities is solved by the same SpringRank relaxation and blended
with constituent file polarities and doorway presence so entry/controller communities rise apically and
outward while shared core/data-model communities anchor basally.

#### `characteristicFieldRadius` {#symbol-characteristicfieldradius}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPolarity.ts#L442)
- Parameters: `radii`: `ArrayLike`

##### `characteristicFieldRadius` — Summary
Characteristic natural radius of a spatial field, derived solely from fixed sphere radii, link gap,
charge, and gravity (never live positions, preserving exact energy conservation).

Combines sphere packing volume with the 3D electrostatic charge-gravity equilibrium radius
`sqrt(sumCharge / (3 * meanGravity))` over connected nodes (excluding isolated Kuiper-belt specks so
outer isolates never distort the main component's vertical span or doorway shell radius).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`openings.ADDRESS_KIND`](../../../../engine/src/live-docs/openings.ts.mdmd.md#symbol-address_kind)
- [`openings.ROUTE_KIND`](../../../../engine/src/live-docs/openings.ts.mdmd.md#symbol-route_kind)
- [`openings.SERVICE_CONTRACT_KIND`](../../../../engine/src/live-docs/openings.ts.mdmd.md#symbol-service_contract_kind)
- [`openings.SQL_OBJECT_KINDS`](../../../../engine/src/live-docs/openings.ts.mdmd.md#symbol-sql_object_kinds)
- [`types.isCodeArchetype`](../types.ts.mdmd.md#symbol-iscodearchetype)
- [`types.ExplorerEntryPoint`](../../shared/types.ts.mdmd.md#symbol-explorerentrypoint) (type-only)
- [`types.ExplorerPublicSymbol`](../../shared/types.ts.mdmd.md#symbol-explorerpublicsymbol) (type-only)
<!-- LIVE-DOC:END Dependencies -->

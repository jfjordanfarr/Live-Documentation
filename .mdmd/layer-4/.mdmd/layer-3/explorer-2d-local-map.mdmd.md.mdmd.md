# `.mdmd/layer-3/explorer-2d-local-map.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/explorer-2d-local-map.mdmd.md`
- File Bytes: 14541
- Generated At: 2026-12-08T22:05:34.864Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-08. Canonical specification for the 2D Local Map: Structure and Flow layouts, Network Simplex placement, directory membranes, wire bundling and laces, performance-budget hub folding, doorway beams, three zoom looks, tap reading, mirroring, and open 2D debt. Part of the split Explorer architecture alongside [Explorer Shell](../../../layer-3/explorer-shell.mdmd.md) and [3D Local Map](../../../layer-3/explorer-3d-local-map.mdmd.md). Standing visual and interaction rules live in [Visual Foundations](../../../layer-2/design-system/visual-foundations.mdmd.md) and [Interaction and Accessibility](../../../layer-2/design-system/interaction-and-accessibility.mdmd.md)._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Explorer 2D Local Map` {#symbol-explorer-2d-local-map}
- Type: heading
- Source: [source](../../../layer-3/explorer-2d-local-map.mdmd.md#L1)

##### `Explorer 2D Local Map` — Summary
_Current as of 2026-12-08. Canonical specification for the 2D Local Map: Structure and Flow layouts, Network Simplex placement, directory membranes, wire bundling and laces, performance-budget hub folding, doorway beams, three zoom looks, tap reading, mirroring, and open 2D debt. Part of the split Explorer architecture alongside Explorer Shell and 3D Local Map. Standing visual and interaction rules live in Visual Foundations and Interaction and Accessibility._

#### `1. Modes: Structure and Flow (Including on Pinned Files) (heading)` {#symbol-1-modes-structure-and-flow-including-on-pinned-files}
- Type: heading
- Source: [source](../../../layer-3/explorer-2d-local-map.mdmd.md#L5)

##### `1. Modes: Structure and Flow (Including on Pinned Files) (heading)` — Summary
The 2D Local Map shares the unified **Structure** / **Flow** toolbar toggle with 3D and the World Map (`STRUCTURE_ICON` / `FLOW_ICON`). Only an explicit `From → To` path disables Structure (because a path is inherently an ordered chain):

#### `2. Layered Layout Pipeline (Flow) (heading)` {#symbol-2-layered-layout-pipeline-flow}
- Type: heading
- Source: [source](../../../layer-3/explorer-2d-local-map.mdmd.md#L12)

##### `2. Layered Layout Pipeline (Flow) (heading)` — Summary
All 2D layout math lives in pure Vitest-tested modules under `packages/explorer/src/client/views/localView/`:

#### `3. Cards, Tap Reading, Doorways, and Three Zoom Looks` {#symbol-3-cards-tap-reading-doorways-and-three-zoom-looks}
- Type: heading
- Source: [source](../../../layer-3/explorer-2d-local-map.mdmd.md#L25)

#### `4. Performance-Budget Hub Folding and Hip Pins (HUB_LIMIT = 48) (heading)` {#symbol-4-performance-budget-hub-folding-and-hip-pins-hub_limit--48}
- Type: heading
- Source: [source](../../../layer-3/explorer-2d-local-map.mdmd.md#L36)

##### `4. Performance-Budget Hub Folding and Hip Pins (HUB_LIMIT = 48) (heading)` — Summary
Pinning a high-degree hub (such as DNN Platform's `Globals.cs`, used by ~650 files) folds surrounding consumers by directory instead of freezing the page (`branches.ts`, `directory-conduits.ts`, upgraded 2026-12-06):

#### `5. Mirroring, Transient Routes, and Camera Framing` {#symbol-5-mirroring-transient-routes-and-camera-framing}
- Type: heading
- Source: [source](../../../layer-3/explorer-2d-local-map.mdmd.md#L44)

#### `6. Performance Measurements and Known Open Debt` {#symbol-6-performance-measurements-and-known-open-debt}
- Type: heading
- Source: [source](../../../layer-3/explorer-2d-local-map.mdmd.md#L53)

##### `6. Performance Measurements and Known Open Debt` — Summary
_Migrated from retired `Work/explorer-holds-a-large-map.md` and `Work/stranger-follows-a-request.md` (2026-12-07)._
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`interaction-and-accessibility.mdmd`](../layer-2/design-system/interaction-and-accessibility.mdmd.md.mdmd.md)
- [`visual-foundations.mdmd`](../layer-2/design-system/visual-foundations.mdmd.md.mdmd.md)
- [`explorer-3d-local-map.mdmd`](./explorer-3d-local-map.mdmd.md.mdmd.md)
- [`explorer-shell.mdmd`](./explorer-shell.mdmd.md.mdmd.md)
- [`openings.mdmd`](./openings.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->

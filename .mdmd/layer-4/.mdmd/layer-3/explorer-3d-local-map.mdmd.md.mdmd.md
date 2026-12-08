# `.mdmd/layer-3/explorer-3d-local-map.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/explorer-3d-local-map.mdmd.md`
- File Bytes: 15737
- Generated At: 2026-12-08T22:05:34.867Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-08. Canonical specification for the 3D Local Map: direct Three.js renderer, conservative physics with Barnes-Hut gravity, Structure Hand and frosted-marble veiled membranes, Flow Leiden communities, hollow unsupported spheres, progressive reveal, backing marks, and WebGL fallback. Part of the split Explorer architecture alongside [Explorer Shell](../../../layer-3/explorer-shell.mdmd.md) and [2D Local Map](../../../layer-3/explorer-2d-local-map.mdmd.md). Visual tokens and interaction rules live in [Visual Foundations](../../../layer-2/design-system/visual-foundations.mdmd.md) and [Interaction and Accessibility](../../../layer-2/design-system/interaction-and-accessibility.mdmd.md)._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Explorer 3D Local Map` {#symbol-explorer-3d-local-map}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L1)

##### `Explorer 3D Local Map` — Summary
_Current as of 2026-12-08. Canonical specification for the 3D Local Map: direct Three.js renderer, conservative physics with Barnes-Hut gravity, Structure Hand and frosted-marble veiled membranes, Flow Leiden communities, hollow unsupported spheres, progressive reveal, backing marks, and WebGL fallback. Part of the split Explorer architecture alongside Explorer Shell and 2D Local Map. Visual tokens and interaction rules live in Visual Foundations and Interaction and Accessibility._

#### `1. Renderer and Visual Encoding` {#symbol-1-renderer-and-visual-encoding}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L5)

##### `1. Renderer and Visual Encoding` — Summary
The 3D Local Map renders directly with Three.js (`forceGraphRenderer.ts`, `forceGraphBatches.ts`, `containedSphere.ts`), replacing the earlier `3d-force-graph` wrapper (removed October 2026) and keeping every rendering primitive self-contained with zero runtime style injection:

#### `2. Layouts: Structure and Flow` {#symbol-2-layouts-structure-and-flow}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L18)

##### `2. Layouts: Structure and Flow` — Summary
Both layouts share the `Structure` / `Flow` toolbar buttons and icons with 2D and the World Map, with **Structure** as the default on fresh visits:

#### `Structure (default) (heading)` {#symbol-structure-default}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L22)

#### `Flow (connectivity & emergent Leiden communities) (heading)` {#symbol-flow-connectivity--emergent-leiden-communities}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L27)

#### `3. Progressive Discovery (0 Hops) and Frosted-Marble Veiled Membranes (DRAWN_FILES = 4096) (heading)` {#symbol-3-progressive-discovery-0-hops-and-frosted-marble-veiled-membranes-drawn_files--4096}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L32)

#### `4. Conservative Physics, Barnes-Hut Approximation, and Pacing` {#symbol-4-conservative-physics-barnes-hut-approximation-and-pacing}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L39)

##### `4. Conservative Physics, Barnes-Hut Approximation, and Pacing` — Summary
All 3D motion runs through one pure, headless-reproducible engine (`forceGraphPhysics.ts`, `forceGraphLayout.ts`, `forceGraphOctree.ts`), shared by the browser and `npm run layout:lab spatial`:

#### `5. Camera, 2D↔3D Transitions, and WebGL Resilience` {#symbol-5-camera-2d3d-transitions-and-webgl-resilience}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L50)

#### `6. Known Open Items` {#symbol-6-known-open-items}
- Type: heading
- Source: [source](../../../layer-3/explorer-3d-local-map.mdmd.md#L59)

##### `6. Known Open Items` — Summary
_Migrated from retired `Work/explorer-holds-a-large-map.md` and `Work/stranger-follows-a-request.md` (2026-12-07)._
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`interaction-and-accessibility.mdmd`](../layer-2/design-system/interaction-and-accessibility.mdmd.md.mdmd.md)
- [`visual-foundations.mdmd`](../layer-2/design-system/visual-foundations.mdmd.md.mdmd.md)
- [`explorer-2d-local-map.mdmd`](./explorer-2d-local-map.mdmd.md.mdmd.md)
- [`explorer-shell.mdmd`](./explorer-shell.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->

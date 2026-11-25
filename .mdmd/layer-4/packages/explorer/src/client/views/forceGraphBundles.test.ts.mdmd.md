# `packages/explorer/src/client/views/forceGraphBundles.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/forceGraphBundles.test.ts`
- Generated At: 2026-11-25T03:35:21.723Z

## Authored
### Purpose
Unit tests for 3D hierarchical edge-bundling skeleton paths, live directory centroids, anti-hairpin clamping, quadratic Bézier evaluation, and directional taper multipliers.

### Notes
Added alongside `forceGraphBundles.ts` on 2026-11-25 ([Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-3)) to verify pure curve and taper math independently of WebGL.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`forceGraphBundles.BUNDLE_STRENGTH`](./forceGraphBundles.ts.mdmd.md#symbol-bundle_strength)
- [`forceGraphBundles.BundleableNode`](./forceGraphBundles.ts.mdmd.md#symbol-bundleablenode) (type-only)
- [`forceGraphBundles.CURVE_SEGMENTS`](./forceGraphBundles.ts.mdmd.md#symbol-curve_segments)
- [`forceGraphBundles.MAX_BUNDLE_OFFSET_RATIO`](./forceGraphBundles.ts.mdmd.md#symbol-max_bundle_offset_ratio)
- [`forceGraphBundles.Point3`](./forceGraphBundles.ts.mdmd.md#symbol-point3) (type-only)
- [`forceGraphBundles.bezierControlPoint`](./forceGraphBundles.ts.mdmd.md#symbol-beziercontrolpoint)
- [`forceGraphBundles.buildDirectorySkeleton`](./forceGraphBundles.ts.mdmd.md#symbol-builddirectoryskeleton)
- [`forceGraphBundles.bundleMidpointFor`](./forceGraphBundles.ts.mdmd.md#symbol-bundlemidpointfor)
- [`forceGraphBundles.computeDirectoryCentroids`](./forceGraphBundles.ts.mdmd.md#symbol-computedirectorycentroids)
- [`forceGraphBundles.directoryAncestors`](./forceGraphBundles.ts.mdmd.md#symbol-directoryancestors)
- [`forceGraphBundles.directorySkeletonPath`](./forceGraphBundles.ts.mdmd.md#symbol-directoryskeletonpath)
- [`forceGraphBundles.evalSpatialCurve`](./forceGraphBundles.ts.mdmd.md#symbol-evalspatialcurve)
- [`forceGraphBundles.intermediateDirectories`](./forceGraphBundles.ts.mdmd.md#symbol-intermediatedirectories)
- [`forceGraphBundles.nodeDirectoryOf`](./forceGraphBundles.ts.mdmd.md#symbol-nodedirectoryof)
- [`forceGraphBundles.updateDirectoryCentroids`](./forceGraphBundles.ts.mdmd.md#symbol-updatedirectorycentroids)
- [`forceGraphBundles.wireTaperMultiplier`](./forceGraphBundles.ts.mdmd.md#symbol-wiretapermultiplier)
- [`forceGraphBundles.writeBundleControlPoint`](./forceGraphBundles.ts.mdmd.md#symbol-writebundlecontrolpoint)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

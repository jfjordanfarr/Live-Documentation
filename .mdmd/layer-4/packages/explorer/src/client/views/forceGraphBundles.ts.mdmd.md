# `packages/explorer/src/client/views/forceGraphBundles.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphBundles.ts`
- Generated At: 2026-11-25T03:46:38.163Z

## Authored
### Purpose
Pure 3D hierarchical edge-bundling, quadratic Bézier curve evaluation, and directional wire-taper math shared by the 3D WebGL wire renderer, frustum culler, and pointer picker.

### Notes
Introduced on 2026-11-25 ([Turn 2](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-2) and [Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-3)) to tame cross-folder wire chaos in 3D without fragmenting the one-instance-per-link GPU batch or weakening endpoint clarity: cross-directory background reference wires bundle gently along live directory-tree skeleton centroids (`BUNDLE_STRENGTH = 0.6`, clamped by `MAX_BUNDLE_OFFSET_RATIO = 0.65` to avoid hairpins), while hovered 1-stars and active paths un-bundle straight and taper `1.45×` (Offers) to `0.55×` (Uses).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CURVE_SEGMENTS` {#symbol-curve_segments}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L13)

##### `CURVE_SEGMENTS` — Summary
Number of quadratic Bézier segments per 3D wire ribbon (shared by GPU geometry, frustum culling and CPU picking).

#### `BUNDLE_STRENGTH` {#symbol-bundle_strength}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L16)

##### `BUNDLE_STRENGTH` — Summary
Default bundling strength β ∈ [0, 1] for cross-directory background reference wires in Bundled routing.

#### `MAX_BUNDLE_OFFSET_RATIO` {#symbol-max_bundle_offset_ratio}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L23)

##### `MAX_BUNDLE_OFFSET_RATIO` — Summary
Maximum ratio of pull-target offset |M - chordMid| to chord length |P1 - P0|.
Long cross-folder highways bundle freely through their directory skeleton, while short wires between adjacent
spheres whose ancestor centroid lies far away cannot blow up into wide hairpin loops.

#### `BundleableNode` {#symbol-bundleablenode}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L26)

##### `BundleableNode` — Summary
Minimal node fields read to place a node in the directory hierarchy.

#### `Point3` {#symbol-point3}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L34)

##### `Point3` — Summary
A 3D point in layout world coordinates.

#### `nodeDirectoryOf` {#symbol-nodedirectoryof}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L44)
- Parameters: `node`: [`BundleableNode`](#symbol-bundleablenode)

##### `nodeDirectoryOf` — Summary
Resolve a 3D node's directory path: a directory hub or shell stands for its own directory; a source file or related
document belongs to its parent directory (empty string `""` for scan root).

#### `directoryAncestors` {#symbol-directoryancestors}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L60)

##### `directoryAncestors` — Summary
Every ancestor of `directory`, from `directory` itself up to the scan root `""`.

#### `directorySkeletonPath` {#symbol-directoryskeletonpath}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L74)

##### `directorySkeletonPath` — Summary
Shortest path through the directory tree from `dirA` up to `LCA(dirA, dirB)` and down to `dirB`.
Same directory returns `[dirA]`.

#### `intermediateDirectories` {#symbol-intermediatedirectories}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L105)

##### `intermediateDirectories` — Summary
The directory centroids averaged to form the bundle pull target `M` for a cross-directory wire `(dirA, dirB)`:
- Same directory: empty array (no bundling).
- Separated by one or more ancestor hops (e.g. sibling folders `a/x -> a -> a/y`, or deeper cross-branch paths):
  every strictly intermediate directory along the skeleton path (for siblings, their LCA).
- Direct parent-child (`a -> a/x`, path length 2): both endpoint directories, pulling wires into a shared corridor
  midpoint between parent and child clusters.

#### `DirectorySkeleton` {#symbol-directoryskeleton}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L115)

##### `DirectorySkeleton` — Summary
Precomputed integer-indexed directory skeleton for zero-allocation per-frame centroid updates and bundle control
point evaluation in `forceGraphBatches.ts`.

#### `buildDirectorySkeleton` {#symbol-builddirectoryskeleton}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L138)
- Returns: [`DirectorySkeleton`](#symbol-directoryskeleton)
- Parameters: `linkEnds`: `ArrayLike`

##### `buildDirectorySkeleton` — Summary
Build a {@link DirectorySkeleton} once per graph membership change (`setData`), indexing every node's directory and
ancestor chain and precomputing each link's intermediate skeleton directory indices.

#### `updateDirectoryCentroids` {#symbol-updatedirectorycentroids}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L218)
- Parameters: `skeleton`: [`DirectorySkeleton`](#symbol-directoryskeleton); `positions`: `ArrayLike`

##### `updateDirectoryCentroids` — Summary
Recompute every directory's live 3D centroid from current node `positions` (flat `[x0, y0, z0, ...]`).
Each placed node contributes to its own directory and every ancestor directory up to the scan root.

#### `writeBundleControlPoint` {#symbol-writebundlecontrolpoint}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L255)
- Parameters: `skeleton`: [`DirectorySkeleton`](#symbol-directoryskeleton)

##### `writeBundleControlPoint` — Summary
Compute and write the clamped midpoint pull target `M` for `linkIndex` into `out[outOffset..outOffset+2]`.
Returns `true` when the link spans distinct directories with populated centroids, `false` otherwise.

#### `bezierControlPoint` {#symbol-beziercontrolpoint}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L317)
- Returns: [`Point3`](#symbol-point3)

##### `bezierControlPoint` — Summary
Compute the effective quadratic Bézier control point `Q` matching the GPU ribbon shader:
`Q = mid + 2 * strength * (curveMid - mid)`, so the curve midpoint at `t = 0.5` is `mix(mid, curveMid, strength)`
and the entire quadratic Bézier curve lies strictly inside the convex hull `{P0, Q, P1}`.

#### `evalSpatialCurve` {#symbol-evalspatialcurve}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L344)
- Returns: [`Point3`](#symbol-point3)
- Parameters: `p0`: [`Point3`](#symbol-point3); `p1`: [`Point3`](#symbol-point3); `curveMid`: [`Point3`](#symbol-point3)

##### `evalSpatialCurve` — Summary
Evaluate the 3D wire curve at parameter `t ∈ [0, 1]`, matching the GPU ribbon shader exactly:
straight chord when `strength <= 0`, quadratic Bézier pulled toward `curveMid` by `strength` otherwise.

#### `wireTaperMultiplier` {#symbol-wiretapermultiplier}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L376)

##### `wireTaperMultiplier` — Summary
Width multiplier along a directional 3D wire at parameter `t ∈ [0, 1]`:
- `taper = +1`: `t = 0` (`Offers`) is `1.60×`, tapering smoothly to `0.40×` at `t = 1` (`Uses`).
- `taper = -1`: `t = 0` (`Uses`) is `0.40×`, widening smoothly to `1.60×` at `t = 1` (`Offers`).
- `taper =  0`: uniform `1.0×`.

#### `computeDirectoryCentroids` {#symbol-computedirectorycentroids}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L381)

##### `computeDirectoryCentroids` — Summary
High-level pure helper returning a map of live 3D centroids for every directory represented in `nodes`.

#### `bundleMidpointFor` {#symbol-bundlemidpointfor}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBundles.ts#L407)
- Returns: [`Point3`](#symbol-point3)
- Parameters: `centroids`: `ReadonlyMap`

##### `bundleMidpointFor` — Summary
High-level pure helper returning the unclamped directory-skeleton pull target `M` for `(dirA, dirB)`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

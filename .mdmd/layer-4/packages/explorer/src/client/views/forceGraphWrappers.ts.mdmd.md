# `packages/explorer/src/client/views/forceGraphWrappers.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphWrappers.ts`
- File Bytes: 22655
- Generated At: 2026-12-08T20:45:16.645Z

## Authored
### Purpose
Builds the wrappers of the 3D Local Map's Group Wrappers experiment: which groups are wrapped, which spheres wear a ring, the padded convex hull of a wrapped body's members, a group's or a directory shell's, every wrapper merged into one geometry centred on the seeds' live places, the pick of the wrapper a ray meets first, and the pace of a wrapper's burst when it is popped open.

### Notes
Since 2026-11-18 `ringedSpheres` decides the rings: with Group Wrappers Off, every sphere with connections the picture leaves out, the owner's choice of 2026-11-02 and that picture's only sign of more; with any wrapper on, none. The wrappers had replaced the ring on a group's seed and the shells had taken in the files beyond the hops that a ring stood for, but two cases still wore it beside the membranes, a file with a document beyond the hops shown and a file beside the only file of its directory beyond the hops; the owner, on November 17: "I don't understand why we still have ringed nodes anywhere ever? Didn't we replace ringed nodes with membranes?" ([Turn 12 of the November 16 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-12)), under their rule of one sign for one act. The lone file now stands as itself ([`forceGraphShells.ts`](forceGraphShells.ts.mdmd.md)) and a document beyond the hops shown has no sign. A kind that is switched off was never counted: the switches are applied before the graph is built ([Turn 9 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-9)).

Since 2026-11-06 a `GroupShape` may carry the units a directory shell shows within its skin (`units`, `BodyUnit`), and `HULL_REACH` says how far a hull may reach beyond a padded sphere, so that a shell's packing keeps its hull within its true size ([the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/Screenshots/shell-mesh/README.md)).

Built on 2026-11-05 at the owner's request to push forward the shrink-wrap of hidden groups, "a meshing optimization that would also be as fun as popping bubble wrap or balloons" ([Turn 10 of the November 5 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-10)), from their proposal of November 4 ([Turn 16 of the November 3 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-16--november-4)) and the [throwaway probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/Probes/cluster-wrap/README.md) that drew one padded convex hull as a skin, a cage and a cloud. The owner favoured the cloud for reducing visible line density and the skin for "that itch to click it and pop it open", and wondered about a combination ([Turn 17](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-17--november-4)); the cage's mesh lines were noise and are not offered. The view draws and picks what this module builds, behind the tuning's Group Wrappers choice, off by default ([the design](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)).

Only a disconnected group the scope shows by its seed alone, of two files or more, is wrapped (`wrappedSeeds` over `SpatialScope.groups`, with its files from `groupFiles`). No wire leaves such a group, so a wrapper can hide no route: the owner's "Dangerous and true" on a cloud concealing a connecting route ([Turn 18](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-18--november-4)). A ring's hidden neighbourhood inside a connected component is not a disjoint bag of files, and which wrapper would own a file two frontier spheres both reach was a design question the records left open, so experiment 1 wrapped none; experiment 2's directory shells (`forceGraphShells.ts`) hold such files by directory since 2026-11-05.

Until experiment 2 `groupShapeOf` eased each group alone with `easeSpatialLayout` to give its hidden shape; it was deleted on 2026-11-05, since that layout cost a second and a half before this repository's first picture, and a group is now drawn over the phantom packing `forceGraphShells.ts` builds. `wrapperHull` stands each member's sphere, padded by `wrapperPadding`, in for a 42-vertex geodesic polyhedron whose inscribed sphere is the padded sphere, and takes Three's quickhull over all of them, so the hull holds every padded sphere whole; normals are area-weighted means, so the hull shades as one smooth surface. A convex hull bridges a group's hollows: an outer envelope, not a concave shrink-wrap. `mergeWrappers` copies each seed's place (a caller may hand one object back for every seed: the first build drew every hull at the last seed's place) and writes each vertex's group and its seed-relative position in units of its hull's radius, so the cloud's pattern spans a small wrapper as it spans a large one; at world scale it drew a fine weave over this repository's largest group. Measurements are in [the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/Screenshots/group-wrappers/README.md).

Since 2026-11-05 (experiment 2, [Turn 11 of the November 5 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11)) the hull is also drawn over the directory shells inside the groups a picture shows in part. `wrapperHull` takes the farthest-reaching members first and adds more only while one might reach past the hull, and takes a body's `outline` in place of its members when it has one, so that a shell of thousands is wrapped over its subdirectories' balls.

Since the second round of 2026-11-06 a `GroupShape` carries its body's radius, the margin its hull pads by, whether it is veiled and how many files it holds, and a `BodyUnit` its depth, its bubble and whether it is veiled ([the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/Screenshots/shell-leaves/README.md)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Wrappers in the 3D Local Map, the experiment behind the tuning's Group Wrappers (2026-11-05): a padded hull drawn over
many files the picture does not show, so that they read as one shape a click can pop open and the files then fill.
The owner proposed a mesh "which shrink-wraps the shape of the cluster it engulfs" on November 4 ([Turn 16 of the
November 3 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-16--november-4))
and asked to push it forward on November 5 ([Turn 10](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-10)).
Two things are wrapped: every disconnected group the picture shows only by its seed, its wrapper centred on the seed,
and, since experiment 2 of that day, the directory shells inside the groups it shows in part (`forceGraphShells.ts`),
each a body of its own. Both are drawn over a phantom packing of their files inside a body sized by their count, not
over a layout: experiment 1 laid every wrapped group out hidden, which cost a second and a half before this
repository's first picture, and the owner's correction of Turn 11 asked for wrappers inside the connected structure.

A convex hull bridges the hollows between members: it is an outer envelope, not a concave shrink-wrap. It encloses
every member's sphere padded by `padding`, each sphere stood in for by a geodesic polyhedron whose inscribed sphere is
the padded sphere, so that the hull of the polyhedra holds the spheres whole.

Pure-function module: no DOM, no GPU. The page draws and picks what these functions build.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `GROUP_WRAPPERS` {#symbol-group_wrappers}
- Type: unknown
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L24)

#### `GroupWrappers` {#symbol-groupwrappers}
- Type: type (type-only)
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L24)

#### `wrappedSeeds` {#symbol-wrappedseeds}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L28)
- Parameters: `groups`: `ReadonlyMap`

##### `wrappedSeeds` — Summary
The seeds of the groups wrapped: those the scope shows only by their seed, of two files or more, in id order.

#### `ringedSpheres` {#symbol-ringedspheres}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L40)
- Parameters: `beyond`: `ReadonlyMap`; `look`: [`GroupWrappers`](../types.ts.mdmd.md#symbol-groupwrappers)

##### `ringedSpheres` — Summary
The spheres that wear a ring, the sign that more is connected to a sphere than the picture shows (the owner's choice
of 2026-11-02), given each shown sphere's count of connected spheres left out. With the wrappers Off, every sphere
with a count: the ring is that picture's only sign of more. With any wrapper on, none (2026-11-18): the wrappers and
shells are the sign of what a picture holds back, the only file of a directory beyond the hops stands as itself, and a document beyond the
hops shown has no sign (a kind that is switched off was never counted: the switches are applied before the graph is built), so that a ring beside a membrane would be a second sign for one act. The owner: "Didn't we replace ringed nodes
with membranes? Where do ringed nodes come from?" (Turn 12 of the November 16 record, linked from this file's Live Doc).

#### `GroupMember` {#symbol-groupmember}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L46)
- Extends: [`Placed`](./forceGraphLayout.ts.mdmd.md#symbol-placed)

##### `GroupMember` — Summary
One member of a wrapped body: where it stands relative to the body's centre, and its sphere's radius.

#### `GroupShape` {#symbol-groupshape}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L52)

##### `GroupShape` — Summary
A wrapped body's members, each relative to its centre: a group's seed, or a shell's own place.

#### `VeiledDotSample` {#symbol-veileddotsample}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L78)

##### `VeiledDotSample` — Summary
One representative file sphere inside a veiled directory or cluster bag, normalized to the bag's unit sphere (2026-12-06).

#### `VeiledBagContents` {#symbol-veiledbagcontents}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L90)

##### `VeiledBagContents` — Summary
Exact semantic composition and sampled 3D interior spheres of a veiled directory or cluster bag (2026-12-06).

#### `BodyUnit` {#symbol-bodyunit}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L100)
- Extends: [`GroupMember`](#symbol-groupmember)

##### `BodyUnit` — Summary
One unit a body shows within its skin: a file, or a bubble of the files of a directory below it (2026-11-06).

#### `wrapperPadding` {#symbol-wrapperpadding}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L119)

##### `wrapperPadding` — Summary
The space a wrapper keeps around each member's sphere: one and a half times the radius of a file with no symbols.

#### `WrapperHull (interface)` {#symbol-wrapperhull-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L124)

##### `WrapperHull (interface)` — Summary
A group's hull, relative to its seed: vertex positions and smooth normals, its triangles, and the radius from the seed that holds it.

#### `HULL_REACH` {#symbol-hull_reach}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L170)

##### `HULL_REACH` — Summary
How far beyond a padded sphere's radius its hull may reach, as a share of that radius: the polyhedron standing in for
the sphere holds it whole, so its corners stand out by one over its inscribed sphere's radius (2026-11-06).

#### `wrapperHull (function)` {#symbol-wrapperhull-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L179)
- Returns: [`WrapperHull`](#symbol-wrapperhull-interface)
- Parameters: `shape`: [`GroupShape`](#symbol-groupshape)

##### `wrapperHull (function)` — Summary
The convex hull of a body's padded spheres, relative to its centre. Each vertex's normal is the area-weighted mean of
its triangles' outward normals, so that the hull shades as one smooth surface. Triangles wind outward.

#### `hullExit` {#symbol-hullexit}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L249)
- Parameters: `hull`: [`WrapperHull`](#symbol-wrapperhull-interface)

##### `hullExit` — Summary
How far from its centre a wrapper's skin stands along a direction (2026-11-27): where a ray from the centre leaves the
hull, which, the hull being convex, is the nearest of the face planes the ray crosses outward. A wire to a bubble ends
there, on the skin the eye sees; until then it ended on the sphere that holds the whole body, which stands well off a
skin whose packing does not fill it, and a wire stopped in empty space short of its bubble (the zero-hop trial's
pictures: some 50 pixels short of `engine/src`, some 30 short of the estate's `Portal`). In the hull's own units; the
direction need not be of unit length. Undefined for no direction, or when the centre does not stand inside the hull,
where the caller keeps the holding sphere.

#### `WrapperRange` {#symbol-wrapperrange}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L280)

##### `WrapperRange` — Summary
Where one group stands in the merged geometry.

#### `WrapperGeometry` {#symbol-wrappergeometry}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L293)

##### `WrapperGeometry` — Summary
Every wrapper in one geometry: world positions, normals, each vertex's group and its seed-relative position, and the triangles.

#### `mergeWrappers` {#symbol-mergewrappers}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L311)
- Returns: [`WrapperHull`](#symbol-wrapperhull-interface), [`Placed`](./forceGraphLayout.ts.mdmd.md#symbol-placed), [`WrapperGeometry`](#symbol-wrappergeometry)

##### `mergeWrappers` — Summary
Merge the hulls of the groups wrapped into one geometry, each centred on its seed's live position: the wrappers are the
seeds `wrappedSeeds` names, each drawn when its hull and its seed's position are known, in the seeds' order. `scale`
grows a group's hull about its seed, as a pop does (one when absent).

#### `wrapperAt` {#symbol-wrapperat}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L349)
- Parameters: `geometry`: [`WrapperGeometry`](#symbol-wrappergeometry); `origin`: [`Placed`](./forceGraphLayout.ts.mdmd.md#symbol-placed); `direction`: [`Placed`](./forceGraphLayout.ts.mdmd.md#symbol-placed)

##### `wrapperAt` — Summary
The nearest wrapper a ray meets, and how far along the ray: each group's bounding sphere first, then its triangles,
either side, as the wrappers are drawn double-sided. `skip` leaves a group out, as one bursting open is.

#### `burstProgress` {#symbol-burstprogress}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L388)

##### `burstProgress` — Summary
How far a wrapper has burst open `elapsed` milliseconds after its pop: from zero to one over `duration`, eased out, so
that it grows by a tenth and fades as the files fill it; at once under reduced motion.

#### `BURST` {#symbol-burst}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphWrappers.ts#L395)

##### `BURST` — Summary
How long a wrapper takes to burst open, and how much it grows as it does.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning) (type-only)
- [`types.GROUP_WRAPPERS`](../types.ts.mdmd.md#symbol-group_wrappers)
- [`types.GroupWrappers`](../types.ts.mdmd.md#symbol-groupwrappers) (type-only)
- [`forceGraphLayout.Placed`](./forceGraphLayout.ts.mdmd.md#symbol-placed) (type-only)
- `three` - `Vector3`
- `three/addons/math/ConvexHull.js` - `ConvexHull`
<!-- LIVE-DOC:END Dependencies -->

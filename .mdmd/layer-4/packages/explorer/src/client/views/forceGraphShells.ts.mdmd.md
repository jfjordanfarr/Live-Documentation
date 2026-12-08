# `packages/explorer/src/client/views/forceGraphShells.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphShells.ts`
- File Bytes: 92280
- Generated At: 2026-12-08T22:05:37.401Z

## Authored
### Purpose
Builds the directory shells of the 3D Local Map's Group Wrappers experiment: which hidden files each directory's shell holds at the Shell Depth, which a pop releases and which stand lone, the bundled wires between shown files and shells with their counts in both directions, the counts of what is left out, and each wrapped body's phantom packing, the deterministic arrangement its skin is drawn over, with what a shell's skin shows within it.

### Notes
Built on 2026-11-05 as experiment 2 of the shrink-wrap work, after the owner corrected experiment 1's rule that only a disconnected group may be wrapped: "The idea is to abstract a crapton of nodes into fewer ungulfing "nodes" (meshes that wrap those nodes)" ([Turn 11 of the November 5 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11)), and, of what to wrap, "obscuring nodes which aren't part of the hop chain in the current pin set" ([Turn 17 of the November 3 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-17--november-4)). The rule here, directory shells as bodies, is one of several the owner may compare ([the design](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)); reach-depth cells from the frontier and communities of the reference graph are named there and not built.

`partitionHidden` cuts each hidden file's directory to the depth, one deeper below a popped directory, and names a shell for the deepest directory holding all its files, so that a pop always opens onto more than one thing; a directory with fewer than two hidden files makes no shell, its file lone unless a pop opened its parent. Since 2026-11-18 a lone file stands for itself in `shellPicture` as a released file does, an end of its own wires, so that what is left out of a picture with shells is only its documents beyond the hops shown; until then it was not drawn and its shown neighbour wore a ring for it beside the shells, which the owner asked about on November 17: "Didn't we replace ringed nodes with membranes? Where do ringed nodes come from?" ([Turn 12 of the November 16 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-12)). The view draws it dimmed one past the hops; `ringedSpheres` in [`forceGraphWrappers.ts`](forceGraphWrappers.ts.mdmd.md) draws no ring while the wrappers are on. Its work is memoised by directory: the T3 sample hides 19,398 files. `shellPicture` reads each link's ends once and bundles one wire per pair of ends, a shown pair being the picture's own wire and a pair inside one shell the shell's business. `bodyShape` packs a shell's own files one by one and each subdirectory as one ball at whose centre its files stand, the balls being the hull's `outline`, so that the skin's lumps are subdirectories and a large shell is wrapped at the cost of its few subdirectories. Measurements and their disappointments are in [the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/Screenshots/directory-shells/README.md).

Until 2026-11-06 a shell's body was its files' volume without their padding, the rule that settled fastest of three measured, and the view drew the hull scaled down to it while a pop released the files at the packing's larger size; the owner saw "a vast difference between the skinned mesh and what emerges from it on click" ([Turn 3 of the November 6 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-3)). Since then a shell's body is its true size (`shellRadius` in `forceGraphLayout.ts`, its files' padded spheres at the packing's density), `bodyShape` packs its units inside it, a subdirectory's ball its own shell's size, pulls the first `SHOWN_UNITS` apart (`relaxApart`) and keeps each so far inside that its hull's polyhedron stays within the body (`HULL_REACH`), and hands the view those units (`GroupShape.units`) for the skin to show within it, where a pop leaves them. `packingRadius` now sizes the wrapped islands' packings alone. The pictures and the numbers are in [the evidence of November 6](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/Screenshots/shell-mesh/README.md).

Since the second round of 2026-11-06, at the owner's wish to see "a bundle of nodes engulfed rather than just one which suddenly appears to multiply into many" ([Turn 4 of the November 6 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-4)), `bodyShape` builds a body from the leaves: `bubbleOf` makes each directory a bubble of its own files and its subdirectories' bubbles, built first, a chain of single directories collapsed into what it holds and a lone subdirectory file that file; `packBall` packs a bubble's units apart by the collision's gap (`bodyGaps`), a greedy placement for a few units and a relaxation through a dense grid for many; and the body lists every file's place, the radius it keeps, and what its skin shows, every file and inner bubble, those past `DRAWN_FILES` veiled. A wrapped group is one bubble about its seed. `phantomShape`, `packingRadius`, `SHOWN_UNITS` and the relaxation inside a fixed size went with this; nesting makes large shells larger, which [the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/Screenshots/shell-leaves/README.md) measures.

The third round of 2026-11-07 fixed what the second left, without touching the nesting the owner still weighs. Packing every body a picture named in the frame that named it stalled the T3 sample's first picture one to two seconds, most of it in the 2,135 small bubbles of its largest shell: `packBall` now places up to 48 spheres testing each candidate place against the neighbours that can reach it and only when it would reach less far than the best yet, which chooses exactly the places it chose before (its tests pin three packings to the last digit), and `bodySteps` builds a body a bubble at a time, so that the view spreads a large picture's packing over frames (`bodyShape` runs the steps at once). `innerShape` takes the body a pop's bubble becomes from the popped body's packing instead of packing it again, since a bubble's packing depends only on what it holds. `pictureVeils` bounds the whole picture by `DRAWN_FILES` as one body is bounded, veiling the smallest bodies' interiors first (`veiledUnits`, the one veiled bubble such a skin shows); labels keep the true counts. The numbers are in [the evidence of November 7](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-07/Screenshots/shell-faults/README.md).

Later on 2026-11-07 the owner, delighted by the shells' cells, asked "can we also get the bag-of-cells look for the "structure" part too?" ([Turn 8 of the November 6 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-8)). `structureCells` names the Structure layout's bubbles: every directory hub the picture shows none of whose children it shows, holding every file and document under it the picture does not show, and, since the owner's "Make no embryos which appear to have only one cell" of the same day, a hub of one such file as `lone`, that file standing in the hub's place. The bodies are packed by `bodySteps` as a shell's are, seeded by the hub's id. `releaseOf` is the pop's release shared by both layouts: every file where the packing held it and each bubble of the skin's own level as the body of its directory, named as a shell or, in Structure, as its hub (`innerShape` now takes the seed). The pictures and numbers are in [the evidence of the bag of cells](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-07/Screenshots/structure-cells/README.md).

On 2026-11-08 `structureSpokes` gave the structure layout's spokes their lengths: each hub shown with children shown is packed with them about it, the hub the fixed centre of `packBall`, a bubble at its body's size and an open child hub at the extent of its own children, packed first; each child's distance from its hub is its spoke's rest length and its place where it is born. A first try packed every bubble with its own hub at its centre, so that one packing would serve the skins, the spokes and the pops alike; a ball centred on a small hub must be twice as wide as its largest child, and nested so this repository's tests bubble grew from 545 units to 5,748, so the skins keep their packing free of their hubs and a pop's children move from where the skin showed them to where their spokes rest.

Since 2026-11-18 `nextStepFiles` builds the horizon of Beyond the Hops, a trial for the owner's eye and not the default ([the design](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md)): only the files of `hidden` one step past what stands, the shown and the released, are held, carried over every pop until nothing more reaches the edge; `shellPicture` uses it when its source's `reach` is the next step. The owner wondered whether things more than a configured number of hops away should be hidden completely, "membranes kind of form and break and re-form as new hops were taken" ([Turn 10 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-10)). The reckoning only grows, so that it always ends: a file a step brought to the edge stays there for the picture even when a later step folds the released file that reached it back into a shell.

(Withdrawn the same afternoon; see the next note.) Since 2026-11-22 `pictureVeils` veils whole groups, the ones a picture shows only by their seed, the smallest first, and after the directory shells as far as they are, which keep the largest-first order chosen for a pin's neighbourhood. With nothing asked every group is as far as every other, and the largest first had veiled this repository's main body, 707 files, as the one blank ball of its first picture; the owner, shown it: "Oh man I know that annoys the heck out of me." The budget is as it was, 1,024. Three matched pictures, the old order, the new and one with nothing veiled, with frame times on the graphics card and on a slowed machine, are in [the veil order's folder](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/veil-order/README.md): the new order draws 1,024 files where the old drew 446 and no frame took longer; the picture with nothing veiled took no longer either, and whether the budget should stand for the start is left open there.

The afternoon of 2026-11-22: `DRAWN_FILES` is 2,048, root's ruling on the morning's figures, an interim number; and `pictureVeils` veils the largest first again among bodies as far, keeping one body to the last, the start's main body, the largest whole group standing at what was asked about, which only a start's seeds do. The smallest first lasted a few hours: shown round a pin it veiled twenty-eight bodies where the largest first veils one ([the pinned pictures](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/veil-order-pinned/README.md)). On a map of ten thousand files the main body alone passes the budget and is veiled whatever the order ([the DNN sample](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/budget-frames/README.md)); where a budget buys frames was not reached.

On 2026-12-05, after the owner observed that seeing a hard empty sphere inside the largest veiled shell felt jarring and chose showing subdirectories as nested cell bags down to a visible-size floor ([the nested cell bags evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/Screenshots/nested-cell-bags/README.md)), `veiledUnits` and `assembled` were updated to walk a veiled directory body's (or veiled child directory's) already-packed `BodyNode` tree breadth-first up to `VEILED_BAG_DEPTH` (4), `VEILED_MAX_BAGS` (40), `VEILED_MIN_RADIUS_SHARE` (0.10 of the outer body's radius), and `VEILED_MIN_COVERED_SHARE` (0.25 of each container's files). Bags that admit visible child bags render translucent (`veiled: false`) so they never occlude their interior, while leaf bags remain milky (`veiled: true`); flat folders, mostly-flat folders, and emergent Flow groups without subdirectories keep the single `depth: -1` veiled sphere fallback, and zero extra file dots are drawn.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Directory shells in the 3D Local Map, experiment 2 of the shrink-wrap work behind the tuning's Group Wrappers
(2026-11-05): the files a picture leaves out of a group it partly shows are gathered, by directory, into shells, each
one body of the simulation standing for many files, a padded hull a click pops open into its files and the shells of
its subdirectories, a balloon full of balloons. The owner, correcting the first experiment's rule that only a
disconnected group may be wrapped: "The idea is to abstract a crapton of nodes into fewer ungulfing "nodes" (meshes that
wrap those nodes)" ([Turn 11 of the November 5 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11)),
and on November 4, of what to wrap, "If you think of it more from an optimization perspective (obscuring nodes which
aren't part of the hop chain in the current pin set, etc.) the problem of what to wrap and not wrap may resolve more
cleanly" ([Turn 17 of the November 3 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-17--november-4)).

The rule here is one of several the owner may compare: a hidden file belongs to the shell of its directory cut to the
Shell Depth under the scan root, a directory of fewer than two such files makes none and its one file stands as
itself where the shell would stand (2026-11-18), and a popped directory's files are shown while its subdirectories
become shells of their own. A shell's wires are its members' references bundled,
one wire for each pair of a shown file or shell with a shell, its count the references between them in both
directions, so that a route through hidden files still shows as a route through a shell. A shell is drawn over a
phantom packing of its members, a deterministic arrangement inside its body, never a layout of the files themselves:
the picture simulates the shown files and the shells, never the files the shells hold. Since November 6 the body is
the shell's true size and the skin shows within it the units a pop releases, its own files and its subdirectories'
balloons, where the pop leaves them; the owner had found the first shells "a replacement for the ring around a single
node rather than a computed mesh which is a stand-in for many many many nodes underneath it"
([Turn 3 of the November 6 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-3)).

Pure-function module: no DOM, no GPU. The page draws, picks and pops what these functions describe.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `shellId` {#symbol-shellid}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L37)

##### `shellId` — Summary
The id of a directory's shell, outside the files' and the hubs' namespaces.

#### `shellDirectory` {#symbol-shelldirectory}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L40)

##### `shellDirectory` — Summary
The directory a shell stands for, or undefined for an id that is not a shell's.

#### `depthOf` {#symbol-depthof}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L43)

##### `depthOf` — Summary
How many directories deep a path is: none for the scan root, one for `packages`, two for `packages/explorer`.

#### `directoryAt` {#symbol-directoryat}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L46)

##### `directoryAt` — Summary
A directory cut to its first `depth` directories; a shallower directory is itself.

#### `DirectoryShell` {#symbol-directoryshell}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L51)

##### `DirectoryShell` — Summary
One shell: its id, its directory, and the hidden files it holds, in id order.

#### `ShellPartition` {#symbol-shellpartition}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L61)

##### `ShellPartition` — Summary
How the hidden files of a picture are held.

#### `partitionHidden` {#symbol-partitionhidden}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L108)
- Returns: [`ShellPartition`](#symbol-shellpartition)
- Parameters: `hidden`: `ReadonlyArray`; `popped`: `ReadonlySet`

##### `partitionHidden` — Summary
Partition the hidden files by directory: a file belongs to the shell of its directory cut to `depth`, or, where that
directory is open, of its directory cut one deeper, until a directory not open; a file whose own directory is open is
released into the picture. A directory of fewer than two such files makes no shell: its file stands lone, unless a
pop opened its parent, when it is released with the popped directory's own files, so that a pop loses nothing it held.
A shell stands for the deepest directory holding all its files, so that a pop always opens onto more than one thing:
this repository's `packages/engine` shell, whose hidden files all lie under `src`, is `engine/src`, and a pop of it
opens `src` and the chain above it. Files are given by id with their path.

#### `ShellCandidate` {#symbol-shellcandidate}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L154)

##### `ShellCandidate` — Summary
A file the shells read: its id and path, and its kind, since a document is never held.

#### `ShellPicture (interface)` {#symbol-shellpicture-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L161)
- Extends: [`ShellPartition`](#symbol-shellpartition)

##### `ShellPicture (interface)` — Summary
What a picture's shells are: the partition, the bundled wires and the counts of what is left out.

#### `PinnedDirectory` {#symbol-pinneddirectory}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L184)

##### `PinnedDirectory` — Summary
A directory asked about whole at zero hops (a trial, 2026-11-27): the files of it the picture holds in its bubble.

#### `ShellSource` {#symbol-shellsource}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L191)
- Constraints: [`ShellCandidate`](#symbol-shellcandidate)

##### `ShellSource` — Summary
What the shells of a picture are read from.

#### `nextStepFiles` {#symbol-nextstepfiles}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L238)
- Parameters: `shown`: `ReadonlySet`; `beside`: `ReadonlyMap`; `popped`: `ReadonlySet`

##### `nextStepFiles` — Summary
The files of `hidden` one step past what stands in the picture, the horizon (a trial, 2026-11-18): those with a
connected neighbour among the files shown or released. When `expandPops` is true (one hop or more), a pop releases a
shell's files, which then stand, and the files one step past them join the edge, and so on over every directory popped,
until nothing more is brought to it; nothing two steps past what stands is held. When `expandPops` is false (zero
hops, 2026-12-01), only files one step past `shown` are held so a neighbour shell's pop releases only what that shell
held and pulls nothing past the zero-hop wire horizon. Documents are never held, as a shell never holds one. In the
order of `hidden`.

Once a step has brought a file to the edge it stays there for that picture, even if a later step folds the released
file that reached it back into a shell (a directory's lone file, released by its parent's pop, becomes a shell when a
second file of it reaches the edge), so that the reckoning only grows and always ends; such a file stands beside the
shell that holds its neighbour.

#### `shellPicture (function)` {#symbol-shellpicture-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L263)
- Returns: [`ShellPicture`](#symbol-shellpicture-interface)
- Parameters: `source`: [`ShellSource`](#symbol-shellsource)
- Constraints: [`ShellCandidate`](#symbol-shellcandidate)

##### `shellPicture (function)` — Summary
The shells of a picture: the hidden files partitioned by directory (documents left hidden: a shell holds files), each
reference between a shown, released or lone file and a held file, or between files of two shells, bundled into one
wire per pair of ends, and the counts of what is left out. A lone file stands for itself as a released file does, so
that its references to shown files are the picture's own wires and those to a shell's files are bundled to the shell.

#### `BodyGaps (interface)` {#symbol-bodygaps-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L319)

##### `BodyGaps (interface)` — Summary
The room a body keeps between two of its units' surfaces, and between its units and its skin, in a tuning's units.

#### `bodyGaps (function)` {#symbol-bodygaps-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L327)
- Returns: [`BodyGaps`](#symbol-bodygaps-interface)

##### `bodyGaps (function)` — Summary
A body's gaps for a tuning: the collision's gap between units, half of it to the skin (2026-11-06, second round).

#### `packBall` {#symbol-packball}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L355)

##### `packBall` — Summary
Pack spheres into a ball, apart by `gap` between their surfaces, about the origin (2026-11-06, second round): they start
on a Fibonacci ball, the largest nearest the centre, and are pulled toward the centre and pushed apart in turn, the
lighter of two moving the more, then only pushed apart until no two are closer than the gap by more than a hundredth
of it; one named `centre` stands at the origin throughout, as a wrapped group's seed does. A ball of mixed spheres
settles at about the density of spheres poured into a jar. The places depend only on the spheres given, not on their
order. Returns each sphere's place and the radius from the origin that holds them all.

#### `BodyBuilding` {#symbol-bodybuilding}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L625)
- Returns: `Generator`

##### `BodyBuilding` — Summary
A body's building, a step at a time: each step one bubble packed (2026-11-07, third round).

#### `DRAWN_FILES` {#symbol-drawn_files}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L700)

##### `DRAWN_FILES` — Summary
The most files a body draws within its skins (2026-11-06, second round), and a picture within all of them: over it,
the outside-in fair allocator (`allocatePictureUnits`, 2026-12-06) shares the budget across bodies and veils only
the deepest or below-clickable-target chambers as frosted-marble leaves; labels keep the true counts. Raised to 4,096
on 2026-12-06 after hardware GPU (RTX 3090, 55.6–60.2 fps) and 4×-throttled SwiftShader benchmarks showed 4,096 is
the sweet spot (opening medium repositories 100% while matching 2,048 within 1.5% on SwiftShader and avoiding the
6,144 frame-time cliff).

#### `bodyShape` {#symbol-bodyshape}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L711)
- Returns: [`GroupShape`](./forceGraphWrappers.ts.mdmd.md#symbol-groupshape)
- Parameters: `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning); `file`: `N`
- Constraints: [`SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode)

##### `bodyShape` — Summary
A body's packing of its files, as the tuning sizes them, built from the leaves (2026-11-06, second round). A directory
shell is the bubble of its directory (`bubbleOf`): every file a sphere inside the innermost bubble that holds it. A
wrapped group is one bubble of its files about its seed, which stands at the centre. The result names every file's
place about the body's centre (`members`), the spheres the hull is taken over, the body's own units (`outline`), its
radius, the margin the hull pads them by, and what its skin shows within it (`units`): every inner bubble and every
file but a group's seed, opened breadth-first from the body itself while the files shown stay within `DRAWN_FILES`,
a bubble that would pass it drawn veiled with nothing shown inside it. Nothing depends on the order the files are given in.

#### `bodySteps` {#symbol-bodysteps}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L725)
- Returns: [`BodyBuilding`](#symbol-bodybuilding)
- Parameters: `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning); `file`: `N`
- Constraints: [`SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode)

##### `bodySteps` — Summary
`bodyShape` a bubble at a time (2026-11-07, third round): the page builds a large picture's bodies over frames, a few
bubbles a frame, rather than all in the frame that names them, a stall of one to two seconds on the T3 sample. The
result is `bodyShape`'s, whatever the steps are spread over.

#### `communityBodySteps` {#symbol-communitybodysteps}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L759)
- Returns: [`BodyBuilding`](#symbol-bodybuilding)
- Parameters: `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning); `file`: `N`
- Constraints: [`SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode)

##### `communityBodySteps` — Summary
Pack an emergent community's files into nested chambers derived purely from its coarsened Leiden sub-communities
(zero directory boundaries, zero 1-cell embryos, 2026-12-06): each multi-file sub-community (`>= 2` files) forms an
inner chamber packed via `enclose`, while loose files stand directly as file spheres inside the outer skin. Yields
once per inner chamber so packing spreads smoothly over frames just like `bodySteps`.

#### `communityBodyShape` {#symbol-communitybodyshape}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L806)
- Returns: [`GroupShape`](./forceGraphWrappers.ts.mdmd.md#symbol-groupshape)
- Parameters: `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning); `file`: `N`
- Constraints: [`SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode)

##### `communityBodyShape` — Summary
Synchronous companion to `communityBodySteps` for unit tests and headless layout checks.

#### `CommunityShell` {#symbol-communityshell}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L821)

##### `CommunityShell` — Summary
One emergent community shell drawn in Scan-root 3D Flow (macro community or popped sub-community).

#### `CommunityPicture (interface)` {#symbol-communitypicture-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L832)

##### `CommunityPicture (interface)` — Summary
Visible emergent shells, released files, and bundled reference wires for Scan-root 3D Flow.

#### `communityPicture (function)` {#symbol-communitypicture-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L843)
- Returns: [`CommunityPicture`](#symbol-communitypicture-interface)
- Parameters: `link`: [`FileConnection`](./fileConnections.ts.mdmd.md#symbol-fileconnection)

##### `communityPicture (function)` — Summary
Partition emergent communities into visible shells (unpopped macro communities, plus coarsened multi-file
sub-community shells of popped macro communities), released files, and bundled reference wires. Strictly enforces
zero 1-cell embryos: any singleton or loose file is released directly as a free sphere.

#### `innerShape` {#symbol-innershape}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L922)
- Returns: [`GroupShape`](./forceGraphWrappers.ts.mdmd.md#symbol-groupshape)
- Parameters: `shape`: [`GroupShape`](./forceGraphWrappers.ts.mdmd.md#symbol-groupshape)

##### `innerShape` — Summary
The body a bubble inside this one would be as the shell of its directory (2026-11-07, third round): what a pop makes
of each bubble it releases. Since a bubble's packing depends only on what it holds, this is the shape `bodyShape`
would build for the bubble's files, taken from the packing already made instead of packing again; undefined when no
bubble directly inside the body is that directory's. Its seed is the shell's id, or, in the Structure layout, the
directory's hub's (`seed`, 2026-11-07).

#### `VEILED_BAG_DEPTH` {#symbol-veiled_bag_depth}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L933)

##### `VEILED_BAG_DEPTH` — Summary
Maximum nesting depth of directory cell bags drawn inside a veiled body or veiled directory (2026-12-05): four levels
(`0..3`) let deep wrapper chains (e.g. `1.1.1/Sources/WebPortal/DesktopModules`) open onto their major sub-chambers
while the visible-size floor naturally stops shallower trees earlier.

#### `VEILED_MIN_RADIUS_SHARE` {#symbol-veiled_min_radius_share}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L939)

##### `VEILED_MIN_RADIUS_SHARE` — Summary
Visible-size floor for nested directory cell bags inside a veiled body (2026-12-05), as a share of the outer body's
radius: smaller subdirectories would read as noise from outside the outer membrane.

#### `VEILED_MAX_BAGS` {#symbol-veiled_max_bags}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L942)

##### `VEILED_MAX_BAGS` — Summary
Maximum number of nested directory cell bags emitted for one veiled body (or across veiled subtrees of one body), bounding WebGL draw cost.

#### `VEILED_MIN_COVERED_SHARE` {#symbol-veiled_min_covered_share}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L948)

##### `VEILED_MIN_COVERED_SHARE` — Summary
Minimum share of a container directory's files its admitted child bags must cover before replacing its milky veil with
nested bags (2026-12-05), so a mostly-flat folder with one tiny subdirectory never renders as a nearly empty shell.

#### `FAIR_MIN_TARGET_SHARE` {#symbol-fair_min_target_share}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L956)

##### `FAIR_MIN_TARGET_SHARE` — Summary
Minimum ratio of a subdirectory's radius to its outer body's radius to split deeper sub-chambers inside an over-budget
body (2026-12-06): smaller chambers project below distinct clickable target size from outside the body, so they either
draw their files flat when within budget or wrap cleanly into one veiled frosted-marble leaf without spawning
micro-balloons.

#### `FAIR_MAX_BODY_BALLOONS` {#symbol-fair_max_body_balloons}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L959)

##### `FAIR_MAX_BODY_BALLOONS` — Summary
Maximum inner directory balloons emitted inside a single over-budget body so large repositories stay crisp rather than turning into glass haze (2026-12-06).

#### `MAX_VEILED_DOT_SAMPLES` {#symbol-max_veiled_dot_samples}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L962)

##### `MAX_VEILED_DOT_SAMPLES` — Summary
Maximum deterministic interior file samples stored per veiled leaf bag for CPU marble atlas baking (2026-12-06).

#### `veiledUnits` {#symbol-veiledunits}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1089)
- Returns: [`BodyUnit`](./forceGraphWrappers.ts.mdmd.md#symbol-bodyunit)[]

##### `veiledUnits` — Summary
What a body's skin shows when its individual files are not drawn (2026-11-06; nested directory cell bags, 2026-12-05;
frosted-marble veiled composition, 2026-12-06): when the body was assembled from a directory or community tree with
chambers large enough to read from outside (`VEILED_MIN_RADIUS_SHARE`), it shows those chambers as nested cell bags
up to `VEILED_BAG_DEPTH` levels and `VEILED_MAX_BAGS` bags, with intermediate container bags translucent and leaf
bags veiled; otherwise it falls back to one veiled frosted-marble bubble filling its skin, never an empty skin.

#### `PictureBodySpec` {#symbol-picturebodyspec}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1112)

##### `PictureBodySpec` — Summary
One wrapped body handed to the scene-wide outside-in fair budget allocator (`allocatePictureUnits`, 2026-12-06).

#### `PictureBodyAllocation` {#symbol-picturebodyallocation}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1120)

##### `PictureBodyAllocation` — Summary
Allocation result for one body: the exact units to render, how many file dots it drew, and whether any chamber is veiled.

#### `allocatePictureUnits` {#symbol-allocatepictureunits}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1390)
- Parameters: `bodies`: `ReadonlyArray`

##### `allocatePictureUnits` — Summary
Scene-wide outside-in fair budget allocator (2026-12-06): allocates the global `limit` (default `DRAWN_FILES`)
fairly across bodies in hop-priority tiers using max-min water-filling, then opens each over-budget body outside-in
breadth-first down to its deepest / below-clickable-target chambers `{maxDepth + 1}`. Guarantees
`sum(drawnFiles) <= limit`, determinism regardless of input order, and zero overlapping bags.

#### `poppedAfter` {#symbol-poppedafter}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1552)
- Parameters: `popped`: `ReadonlySet`

##### `poppedAfter` — Summary
The pops of a picture after `directory` is popped open, or wrapped again with every pop beneath it.

#### `releaseOf` {#symbol-releaseof}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1565)
- Parameters: `shape`: [`GroupShape`](./forceGraphWrappers.ts.mdmd.md#symbol-groupshape); `place`: [`Placed`](./forceGraphLayout.ts.mdmd.md#symbol-placed)

##### `releaseOf` — Summary
What a body's pop releases, about the place the body stood (2026-11-05; the third round's bodies, 2026-11-07): each of
its files where its packing held it, and each bubble of its own skin where the skin showed it, as the body of its
directory, its packing taken from the popped body's (`innerShape`). A bubble is named by `bubbleId`: a directory
shell's id in the Flow layout, the directory's hub's in the Structure layout, where the bubbles are hubs.

#### `StructureCell` {#symbol-structurecell}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1577)

##### `StructureCell` — Summary
One bubble of the Structure layout: a directory's hub drawn as the body of what stands under it, by the hub's id.

#### `structureCells` {#symbol-structurecells}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1599)
- Parameters: `nodes`: `ReadonlyArray`; `links`: `ReadonlyArray`; `shown`: `ReadonlySet`

##### `structureCells` — Summary
The bubbles of the Structure layout with Group Wrappers on (2026-11-07, the bag of cells): every directory hub the
picture shows none of whose children it shows, a hub at the frontier of the hops or one not opened, is drawn as the
body of everything under its directory, built from the leaves as a shell's body is, and keeps the hub's place, its
containment wire to its parent and its actions; a hub whose children the picture shows stays a hub with its spokes.
The owner, of the shells of the Connections layout, "I LOOOOOOOOVE seeing the cells in these embryos", and then "can
we also get the bag-of-cells look for the "structure" part too?" (Turn 8 of the November 6 record, linked from this file's
Live Doc).
The tree is read from the containment links, a hub's to its child hubs and to its own files and documents; a bubble
holds what under it the picture does not show, so that nothing is drawn twice. In directory order.

No bubble shows one cell (the owner, November 7: "Make no embryos which appear to have only one cell"): a hub at the
frontier with one file under it is no bubble; that file stands in the hub's place, on the hub's wire to its parent
(`lone`), as a bubble's packing holds a subdirectory of one file as that file.

#### `Spoke` {#symbol-spoke}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1636)

##### `Spoke` — Summary
Where a child of the structure layout stands about its hub: the hub's id, its spoke's rest length, its place about the
hub. In a hand (2026-12-02) the place is in the hub's own frame, whose z leads away from the hub's parent, `away`:
the spoke holds how far the child stands from its hub, and a lift of the motion (`FieldLift`) how far in front from
the parent's side, so that the formation turns with the hub's line to its parent.

#### `HAND_OPENING` {#symbol-hand_opening}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1648)

##### `HAND_OPENING` — Summary
How far round from the axis a hand opens (2026-12-02): 75 degrees, 150 across, short of the hub's own plane. Opened to
the plane, the repulsion of a hand of 128 pressed the members at its rim 37 units behind it in the headless twin of
the owner's picture, 29 of them behind the hub; at 75 degrees the rim's height in front of the hub holds them.

#### `packHand` {#symbol-packhand}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1690)

##### `packHand` — Summary
A hub's members as a hand (2026-12-02, the owner: "spread them like hands, trying to use only like 180 degrees of the
space and extruding items out farther as needed to space things out"; designers know it as a cone tree, Robertson,
Mackinlay and Card, 1991): about a hub of `hubRadius` at the origin, in the half of space where z is not negative, z
leading away from the hub's parent. Each member, the largest first, stands as near the hub as it can clear the hub
and every member placed by `gap` between their surfaces, in whichever direction allows the nearest, the one nearest
the axis of those as near: so the nearest tier fills first, from the axis out to the hub's own plane, and the next
stands farther out as the count grows. Returns each member's place and the radius about the hub that holds them all.

#### `structureSpokes` {#symbol-structurespokes}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShells.ts#L1720)
- Parameters: `links`: `ReadonlyArray`; `shown`: `ReadonlySet`

##### `structureSpokes` — Summary
The spokes of the structure layout's bag of cells (2026-11-08, hand formation chosen by the owner 2026-12-02): each
hub with a shown parent stands its children in front of it, away from its parent (`packHand`), each child's place in
the hub's frame (`Spoke`). The root hub, with no shown parent, packs its children in a ball (`packBall`) with itself
at the centre. A child is as large as it stands: a file its sphere, a bubble its body, and an open subdirectory hub
the reach of its own formation, packed first, so that what an open subdirectory spreads around it has its room.

The skins keep their own packing, free of their hubs: a ball centred on a small hub must be twice as wide as its
largest child, and nested so, the bubble of this repository's tests grew tenfold (545 units to 5,748, tried on
2026-11-08). So a pop releases its children where the skin showed them, and they move from there to where their
spokes rest. By the child's id; the containment links read are those between shown nodes.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`graph-helpers.isDocumentArchetypeLike`](../graph-helpers.ts.mdmd.md#symbol-isdocumentarchetypelike)
- [`types.ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning) (type-only)
- [`fileConnections.FileConnection`](./fileConnections.ts.mdmd.md#symbol-fileconnection) (type-only)
- [`forceGraphLayout.Placed`](./forceGraphLayout.ts.mdmd.md#symbol-placed) (type-only)
- [`forceGraphLayout.SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode) (type-only)
- [`forceGraphLayout.seededDirection`](./forceGraphLayout.ts.mdmd.md#symbol-seededdirection)
- [`forceGraphLayout.spatialNodeRadius`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnoderadius)
- [`forceGraphScope.EmergentCommunityShell`](./forceGraphScope.ts.mdmd.md#symbol-emergentcommunityshell) (type-only)
- [`forceGraphScope.EmergentSubCommunityShell`](./forceGraphScope.ts.mdmd.md#symbol-emergentsubcommunityshell) (type-only)
- [`forceGraphWrappers.BodyUnit`](./forceGraphWrappers.ts.mdmd.md#symbol-bodyunit) (type-only)
- [`forceGraphWrappers.GroupMember`](./forceGraphWrappers.ts.mdmd.md#symbol-groupmember) (type-only)
- [`forceGraphWrappers.GroupShape`](./forceGraphWrappers.ts.mdmd.md#symbol-groupshape) (type-only)
- [`forceGraphWrappers.VeiledBagContents`](./forceGraphWrappers.ts.mdmd.md#symbol-veiledbagcontents) (type-only)
- [`forceGraphWrappers.VeiledDotSample`](./forceGraphWrappers.ts.mdmd.md#symbol-veileddotsample) (type-only)
- [`directory-bands.parentDirectory`](./localView/directory-bands.ts.mdmd.md#symbol-parentdirectory)
<!-- LIVE-DOC:END Dependencies -->

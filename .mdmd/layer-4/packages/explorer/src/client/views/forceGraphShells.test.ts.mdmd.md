# `packages/explorer/src/client/views/forceGraphShells.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/forceGraphShells.test.ts`
- File Bytes: 72784
- Generated At: 2026-12-07T05:04:53.766Z

## Authored
### Purpose
Checks the directory shells' pure rules: the partition by depth and its chain naming, a pop that releases a directory's own files and makes its subdirectories shells without losing a file, the bundled wires and their counts in both directions, a lone file standing for itself with its wires and what is left out (since 2026-11-18, [Turn 12 of the November 16 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-12)), and the phantom packing, deterministic, inside its packing and within its hull; since 2026-11-06, a shell's true size and the packing of its units inside it, its own files apart, its subdirectories' balloons each its own shell's size, at most `SHOWN_UNITS` shown.

### Notes
Written on 2026-11-05 with the experiment ([the design](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)). The fixtures are small trees whose expected shells can be read by eye; the packing cases cover a body smaller than the outer layer, one just over it and one of 300 files, so that the hull's first take over the outer members alone is exercised against every member.

Since the second round of 2026-11-06 the packing cases are properties: a ball's spheres apart by the gap within a hundredth of it, held by its extent and the same in any order; a body's every file once, every unit inside its bubble and siblings apart, a chain collapsed, a lone subdirectory file that file, a bubble the body its shell has after a pop, a veiled bubble past the limit, and a group packed about its seed ([the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/Screenshots/shell-leaves/README.md)).

Since 2026-11-18 the horizon's cases, over a chain of directories one step apart: a ring forms beside what is shown, a pop breaks a shell and forms the ring beyond it, a second pop likewise with a lone file where one file is reached, nothing two steps away is held, and Everything gives today's partition exactly ([Turn 10 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-10)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`local-storage.getDefaultTuning`](../persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`fileConnections.FileConnection`](./fileConnections.ts.mdmd.md#symbol-fileconnection) (type-only)
- [`forceGraphData.directoryNodeId`](./forceGraphData.ts.mdmd.md#symbol-directorynodeid)
- [`forceGraphData.spatialGraphOf`](./forceGraphData.ts.mdmd.md#symbol-spatialgraphof)
- [`forceGraphEmphasis.bodyChanges`](./forceGraphEmphasis.ts.mdmd.md#symbol-bodychanges-function)
- [`forceGraphLayout.SpatialLink`](./forceGraphLayout.ts.mdmd.md#symbol-spatiallink) (type-only)
- [`forceGraphLayout.framedOffset`](./forceGraphLayout.ts.mdmd.md#symbol-framedoffset)
- [`forceGraphLayout.linkPulls`](./forceGraphLayout.ts.mdmd.md#symbol-linkpulls)
- [`forceGraphLayout.shellRadiusOf`](./forceGraphLayout.ts.mdmd.md#symbol-shellradiusof)
- [`forceGraphLayout.spatialNodeRadius`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnoderadius)
- [`forceGraphScope.StartableNode`](./forceGraphScope.ts.mdmd.md#symbol-startablenode) (type-only)
- [`forceGraphScope.connectedNeighbours`](./forceGraphScope.ts.mdmd.md#symbol-connectedneighbours)
- [`forceGraphScope.emergentCommunities`](./forceGraphScope.ts.mdmd.md#symbol-emergentcommunities)
- [`forceGraphScope.spatialScope`](./forceGraphScope.ts.mdmd.md#symbol-spatialscope-function)
- [`forceGraphShells.DRAWN_FILES`](./forceGraphShells.ts.mdmd.md#symbol-drawn_files)
- [`forceGraphShells.HAND_OPENING`](./forceGraphShells.ts.mdmd.md#symbol-hand_opening)
- [`forceGraphShells.MAX_VEILED_DOT_SAMPLES`](./forceGraphShells.ts.mdmd.md#symbol-max_veiled_dot_samples)
- [`forceGraphShells.ShellPartition`](./forceGraphShells.ts.mdmd.md#symbol-shellpartition) (type-only)
- [`forceGraphShells.VEILED_BAG_DEPTH`](./forceGraphShells.ts.mdmd.md#symbol-veiled_bag_depth)
- [`forceGraphShells.VEILED_MAX_BAGS`](./forceGraphShells.ts.mdmd.md#symbol-veiled_max_bags)
- [`forceGraphShells.VEILED_MIN_COVERED_SHARE`](./forceGraphShells.ts.mdmd.md#symbol-veiled_min_covered_share)
- [`forceGraphShells.VEILED_MIN_RADIUS_SHARE`](./forceGraphShells.ts.mdmd.md#symbol-veiled_min_radius_share)
- [`forceGraphShells.allocatePictureUnits`](./forceGraphShells.ts.mdmd.md#symbol-allocatepictureunits)
- [`forceGraphShells.bodyGaps`](./forceGraphShells.ts.mdmd.md#symbol-bodygaps-function)
- [`forceGraphShells.bodyShape`](./forceGraphShells.ts.mdmd.md#symbol-bodyshape)
- [`forceGraphShells.bodySteps`](./forceGraphShells.ts.mdmd.md#symbol-bodysteps)
- [`forceGraphShells.communityBodyShape`](./forceGraphShells.ts.mdmd.md#symbol-communitybodyshape)
- [`forceGraphShells.communityBodySteps`](./forceGraphShells.ts.mdmd.md#symbol-communitybodysteps)
- [`forceGraphShells.communityPicture`](./forceGraphShells.ts.mdmd.md#symbol-communitypicture-function)
- [`forceGraphShells.directoryAt`](./forceGraphShells.ts.mdmd.md#symbol-directoryat)
- [`forceGraphShells.innerShape`](./forceGraphShells.ts.mdmd.md#symbol-innershape)
- [`forceGraphShells.nextStepFiles`](./forceGraphShells.ts.mdmd.md#symbol-nextstepfiles)
- [`forceGraphShells.packBall`](./forceGraphShells.ts.mdmd.md#symbol-packball)
- [`forceGraphShells.packHand`](./forceGraphShells.ts.mdmd.md#symbol-packhand)
- [`forceGraphShells.partitionHidden`](./forceGraphShells.ts.mdmd.md#symbol-partitionhidden)
- [`forceGraphShells.poppedAfter`](./forceGraphShells.ts.mdmd.md#symbol-poppedafter)
- [`forceGraphShells.releaseOf`](./forceGraphShells.ts.mdmd.md#symbol-releaseof)
- [`forceGraphShells.shellDirectory`](./forceGraphShells.ts.mdmd.md#symbol-shelldirectory)
- [`forceGraphShells.shellId`](./forceGraphShells.ts.mdmd.md#symbol-shellid)
- [`forceGraphShells.shellPicture`](./forceGraphShells.ts.mdmd.md#symbol-shellpicture-function)
- [`forceGraphShells.structureCells`](./forceGraphShells.ts.mdmd.md#symbol-structurecells)
- [`forceGraphShells.structureSpokes`](./forceGraphShells.ts.mdmd.md#symbol-structurespokes)
- [`forceGraphShells.veiledUnits`](./forceGraphShells.ts.mdmd.md#symbol-veiledunits)
- [`forceGraphWrappers.WrapperHull`](./forceGraphWrappers.ts.mdmd.md#symbol-wrapperhull-interface) (type-only)
- [`forceGraphWrappers.wrapperHull`](./forceGraphWrappers.ts.mdmd.md#symbol-wrapperhull-function)
- [`types.ExplorerGraphPayload`](../../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerNodePayload`](../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

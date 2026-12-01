# `packages/explorer/src/client/views/forceGraphZeroHops.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/forceGraphZeroHops.test.ts`
- Generated At: 2026-12-01T16:33:58.342Z

## Authored
### Purpose
Holds the rule of the 3D Local Map at zero hops, a trial of 2026-11-27, over a graph of twelve files drawn by hand: what was asked about drawn as itself, what is one step away as a bubble for each directory at the Shell Depth or a lone file, one wire to each and nothing else; a group's seed asked about drawn as any file, never as its whole group; a directory asked about drawn as one bubble of its files, which a pop opens one level without recutting the bubbles around it. It also holds that one to four hops are unchanged and that a saved state or a shared link carrying zero comes back as zero.

### Notes
- Written for the owner's complaint of 2026-11-27, that the 3D map never offered zero hops and that one hop around a pinned directory drew a web of spheres and wires ([Turn 3 of the November 27 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-3)); the root's [probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/glows-and-zero-hops/README.md) found three rules for three subjects at zero, and the trial makes them one.
- The pictures are composed as the view composes them, the scope, the horizon and the shells in turn, and every expected set is written out by hand from the drawing at the top of the file, never computed by the functions under test. The browser's twin, on this repository's bundle with an oracle of its own, is [`force-graph-zero-hops.spec.ts`](../../../../../tests/e2e/force-graph-zero-hops.spec.ts.mdmd.md).
- The case "one hop and more are as before" compares the scope a question asks for with the scope a layout's start asks for, for every file of the graph at one to four hops: the question's flag is the one change to the scope, and it must change nothing there.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`layout-presets.LAYOUT_RANGES`](../layout-presets.ts.mdmd.md#symbol-layout_ranges)
- [`layout-presets.readLayoutSettings`](../layout-presets.ts.mdmd.md#symbol-readlayoutsettings)
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.compressSnapshot`](../persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`compressed-url-state.decompressSnapshot`](../persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`local-storage.getDefaultTuning`](../persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`types.GROUP_WRAPPERS`](../types.ts.mdmd.md#symbol-group_wrappers)
- [`types.GroupWrappers`](../types.ts.mdmd.md#symbol-groupwrappers) (type-only)
- [`types.SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`fileConnections.FileConnection`](./fileConnections.ts.mdmd.md#symbol-fileconnection) (type-only)
- [`forceGraphLayout.easeSpatialLayout`](./forceGraphLayout.ts.mdmd.md#symbol-easespatiallayout)
- [`forceGraphLayout.linkPulls`](./forceGraphLayout.ts.mdmd.md#symbol-linkpulls)
- [`forceGraphScope.StartableNode`](./forceGraphScope.ts.mdmd.md#symbol-startablenode) (type-only)
- [`forceGraphScope.connectedNeighbours`](./forceGraphScope.ts.mdmd.md#symbol-connectedneighbours)
- [`forceGraphScope.hopsDrawn`](./forceGraphScope.ts.mdmd.md#symbol-hopsdrawn)
- [`forceGraphScope.isConnectionsReferenceVisibleAtRest`](./forceGraphScope.ts.mdmd.md#symbol-isconnectionsreferencevisibleatrest)
- [`forceGraphScope.leastHopsDrawn`](./forceGraphScope.ts.mdmd.md#symbol-leasthopsdrawn)
- [`forceGraphScope.pinnedDirectories`](./forceGraphScope.ts.mdmd.md#symbol-pinneddirectories)
- [`forceGraphScope.spatialScope`](./forceGraphScope.ts.mdmd.md#symbol-spatialscope-function)
- [`forceGraphScope.startHops`](./forceGraphScope.ts.mdmd.md#symbol-starthops)
- [`forceGraphScope.startOf`](./forceGraphScope.ts.mdmd.md#symbol-startof)
- [`forceGraphScope.wiresFromAsked`](./forceGraphScope.ts.mdmd.md#symbol-wiresfromasked)
- [`forceGraphScope.withoutUnreachedSeeds`](./forceGraphScope.ts.mdmd.md#symbol-withoutunreachedseeds)
- [`forceGraphShells.PinnedDirectory`](./forceGraphShells.ts.mdmd.md#symbol-pinneddirectory) (type-only)
- [`forceGraphShells.shellPicture`](./forceGraphShells.ts.mdmd.md#symbol-shellpicture-function)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

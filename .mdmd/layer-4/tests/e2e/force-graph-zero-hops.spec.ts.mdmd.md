# `tests/e2e/force-graph-zero-hops.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-zero-hops.spec.ts`
- Generated At: 2026-11-27T19:07:19.784Z

## Authored
### Purpose
Holds, in the browser on this repository's bundle, what the 3D Local Map draws at zero hops, a trial of 2026-11-27: for a file, for a file that is its group's seed and for a directory, opened by a shared link that carries zero, the free spheres, the bubbles with the files each holds and the wires, read from the scene's own buffers; the directory's bubble opened one level by a click and wrapped again by its name; every wire to a bubble ending on its skin, within three pixels on screen, around the directory at zero hops and around the hub at one hop; the lone files one step away named at rest; and one to four hops around a file drawing what they drew before zero was offered.

### Notes
- Written for the owner's complaint of 2026-11-27 about the 3D map around a pinned directory ([Turn 3 of the November 27 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-3)). The pictures and counts the trial was judged by are in [its evidence](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/zero-hops-trial/README.md).
- The zero-hop expectation is computed from the bundle's references alone, the subject's neighbours grouped by their directory cut to the Shell Depth, without the page's scope or shells, so that the page is checked against an independent reading of the rule. One to four hops are compared with the pure scope and shells as the page ran them before the trial, the expectation the shells' spec already uses, since the claim there is that nothing changed.
- The subject is held to be the figure: a file's neighbours drawn at less than half its strength, and the directory's bubble named at full strength among neighbours named dimmed. The pure rule is held by [`forceGraphZeroHops.test.ts`](../../packages/explorer/src/client/views/forceGraphZeroHops.test.ts.mdmd.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`tuning-levers.FEWEST_HOPS_IN_STRUCTURE`](../../packages/explorer/src/client/panels/tuning-levers.ts.mdmd.md#symbol-fewest_hops_in_structure)
- [`tuning-levers.FEWEST_HOPS_WITHOUT_WRAPPERS`](../../packages/explorer/src/client/panels/tuning-levers.ts.mdmd.md#symbol-fewest_hops_without_wrappers)
- [`tuning-levers.TUNING_HELP`](../../packages/explorer/src/client/panels/tuning-levers.ts.mdmd.md#symbol-tuning_help)
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.UrlStateSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`local-storage.getDefaultTuning`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`types.SpatialLayout`](../../packages/explorer/src/client/types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`forceGraphData.directoryNodeId`](../../packages/explorer/src/client/views/forceGraphData.ts.mdmd.md#symbol-directorynodeid)
- [`forceGraphData.spatialGraphOf`](../../packages/explorer/src/client/views/forceGraphData.ts.mdmd.md#symbol-spatialgraphof)
- [`forceGraphLayout.linkPulls`](../../packages/explorer/src/client/views/forceGraphLayout.ts.mdmd.md#symbol-linkpulls)
- [`forceGraphScope.connectedNeighbours`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-connectedneighbours)
- [`forceGraphScope.spatialScope`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-spatialscope-function)
- [`forceGraphScope.structureSeeds`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-structureseeds)
- [`forceGraphScope.withoutUnreachedSeeds`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-withoutunreachedseeds)
- [`forceGraphShells.shellPicture`](../../packages/explorer/src/client/views/forceGraphShells.ts.mdmd.md#symbol-shellpicture-function)
- [`forceGraphShells.structureCells`](../../packages/explorer/src/client/views/forceGraphShells.ts.mdmd.md#symbol-structurecells)
- [`types.ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- [`force-graph-observation.wireEndsAtSkins`](./force-graph-observation.ts.mdmd.md#symbol-wireendsatskins)
- [`search-bar.currentSnapshot`](./search-bar.ts.mdmd.md#symbol-currentsnapshot)
- [`still-picture.loadGraph`](./still-picture.ts.mdmd.md#symbol-loadgraph)
<!-- LIVE-DOC:END Dependencies -->

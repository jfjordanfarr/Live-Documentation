# `tests/e2e/force-graph-wrappers.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-wrappers.spec.ts`
- File Bytes: 20513
- Generated At: 2026-12-07T20:55:19.122Z

## Authored
### Purpose
Checks in the browser that Group Wrappers stays off by default and, chosen as Skin, wraps every group of two files or more at this repository's archipelago, names the group on hover, pops it open into its files on a click that pins its seed, and wraps it again when the pin is released.

### Notes
Written on 2026-11-05 with the experiment ([the design](../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)). The wrappers are read from the record the wrappers' mesh keeps of what it drew (`userData.spatialWrappers`), and the groups expected are computed from the bundle by the same pure scope the page uses, so the count follows the repository; the research of November 5 counted 42 groups of two files or more among 95. The choice is seeded as a saved Tuning choice, which also exercises its persistence. The journey case waits for the picture to settle before hovering, since the camera follows the first unfold; the archipelago with wrappers settled in about sixteen seconds on this machine's software renderer, against under two without, because each wrapped seed keeps its wrapper's room. Motion stays off in the suite: the burst runs only on a pop and its end is awaited, not measured.

Since 2026-11-05 the pinned group holds its hidden files in directory shells, which the check of the other groups' wrappers leaves aside, and the release focuses whichever of the seed's names is shown, since beside the shells the subject's focus name and its name label need not both be placed.

Since the second round of 2026-11-06 a case counts the spheres within each wrapped group's skin, its seed among them, against the group's size, each within the skin ([the evidence](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/Screenshots/shell-leaves/README.md)).

Since 2026-11-16 ([Turn 10 of the November 15 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-10)) the key's rows read *Wrapped group* and *More connected*, and the hover case reads from the seed's name what a press does, "Open this group and pin this file", which the key's row said until that day.

Since 2026-11-18 no sphere of the archipelago under Skin wears a ring, and the owner's picture of November 17, this repository pinned on `archetype.ts` at one hop with both kinds of document shown, wears none under Skin or Cloud and keeps its rings and the key's row with the wrappers Off; that case fails on the build before the mend ([Turn 12 of the November 16 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-12)).

Since 2026-11-22 the case of the skin's files holds the new order of the picture's budget: the smallest whole groups are veiled first, so this repository's main body, the largest group, draws every one of its files, each veiled group is one veiled ball, and a veiled group's name, read under a resting pointer, ends with the count of the files its veil hides. Until then it held the largest veiled first, which veiled the main body ([the matched pictures](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/veil-order/README.md)).

The same afternoon the budget became 2,048, at which this repository's archipelago veils nothing, and the order the largest first with the start's main body last: the case now holds that nothing is veiled here and the main body's files are drawn, writes the order out for the day the repository passes the budget, and leaves the order itself to the unit tests of `pictureVeils`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`local-storage.getDefaultTuning`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`types.GroupWrappers`](../../packages/explorer/src/client/types.ts.mdmd.md#symbol-groupwrappers) (type-only)
- [`forceGraphData.spatialGraphOf`](../../packages/explorer/src/client/views/forceGraphData.ts.mdmd.md#symbol-spatialgraphof)
- [`forceGraphLayout.linkPulls`](../../packages/explorer/src/client/views/forceGraphLayout.ts.mdmd.md#symbol-linkpulls)
- [`forceGraphScope.EmergentCommunityShell`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-emergentcommunityshell) (type-only)
- [`forceGraphScope.emergentCommunities`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-emergentcommunities)
- [`forceGraphScope.spatialScope`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-spatialscope-function)
- [`forceGraphScope.startHops`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-starthops)
- [`forceGraphScope.startOf`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-startof)
- [`forceGraphShells.DRAWN_FILES`](../../packages/explorer/src/client/views/forceGraphShells.ts.mdmd.md#symbol-drawn_files)
- [`forceGraphWrappers.wrappedSeeds`](../../packages/explorer/src/client/views/forceGraphWrappers.ts.mdmd.md#symbol-wrappedseeds)
- [`types.ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- [`still-picture.loadGraph`](./still-picture.ts.mdmd.md#symbol-loadgraph)
<!-- LIVE-DOC:END Dependencies -->

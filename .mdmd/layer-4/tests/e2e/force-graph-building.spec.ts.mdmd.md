# `tests/e2e/force-graph-building.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-building.spec.ts`
- Generated At: 2026-12-04T12:55:13.779Z

## Authored
### Purpose
Browser cases for the 3D Local Map while it builds, on this repository's archipelago, clicking the largest group's seed. With the pointer kept still, nothing hovers or fades while the map builds or after it, the map shows its sign and waiting cursor, and the pointer's first move hovers. A press on a sphere or on the pinned seed's name while the map builds does nothing, and nothing is replayed once it has built. A drag that starts on a sphere turns the camera. Under reduced motion the sign stands still.

### Notes
- Written on November 15, 2026, for the owner's decision ([Turn 4 of that day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-4)); the journey is the original finding's, a click on a seed with the pointer kept still.
- The build is made long enough to act inside by settings that exist, two hops and Reveal Frames at its most (240), so that the second hop enters a sphere or two a frame; wrappers are off so the software renderer draws it quickly enough. There is no test-only hook.
- A sphere faded by a hover is drawn at a fifth of its strength (0.15 for a full one), below the frontier's 0.3, which is how a fade is read from the drawn opacities.

Since 2026-11-18 the first case aims the pointer's first move at a sphere whose place on the screen holds between two readings. The picture is built at that moment and not yet at rest, and the camera still follows it, so a place read once was stale by the time the pointer arrived: beside a second worker the largest sphere of one reading had left the pointer's place by more than its radius before the next frame picked, in 14 of 16 runs, and the case had been red in three of the day's five whole runs. The building's sign changed only as it should in every one of those runs (begun, shown, gone, and no second building), so the product's rule was never at fault. The pointer still moves once, which is the promise: its first move hovers ([the proof](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#work-notes-the-building-case-proven-and-mended)).

A review on 2026-11-19 asked whether the two readings could fall inside one frame and so agree while the picture moved, and briefly awaited two frames between them. Measured beside a second worker, they cannot here: one reading takes 93 to 150 ms against a frame of about 25 ms, so a pair spans 6 to 8 frames, and none of 46 pairs fell inside one frame. The wait was taken out again, and the comment at the readings says why.

Since 2026-11-19 ([Turn 22 of the November 18 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-22)) a hover's fade comes only once the pointer has rested, so the case waits for it on the page's state rather than reading it at once; the pointing hand still shows at once. `steadySphere` now takes only a sphere the pointer can reach, since the largest steady sphere was once found under the search bar; and the last step may aim again, up to four times, but only when its own precondition failed: the sphere left the pointer's place within 450 ms of the move, before its rest of 350 ms could ripen (a sphere of the drifting picture drifted 12 to 50 px in 1.2 s, measured that day). A sphere that stayed under the pointer and showed no pointing hand, or no fade, fails the case at once; four void aims fail it as a picture that never held still. On the branch before these changes the step failed in three runs of four. With the rest broken on purpose (`restedOn` never ripening, in a bundle built aside and never committed) the step failed in each of four runs, never passed: once "the rest never faded" (aim not recorded), once at the fourth aim after three void, and twice with all four aims void while the window was 600 ms, which is why it is now 450. That the picture so often carries the chosen sphere off within half a second is the precondition's weakness, not the rule's.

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
- [`compressed-url-state.decompressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`forceGraphData.spatialGraphOf`](../../packages/explorer/src/client/views/forceGraphData.ts.mdmd.md#symbol-spatialgraphof)
- [`forceGraphLabels.MIN_SPATIAL_HIT_RADIUS`](../../packages/explorer/src/client/views/forceGraphLabels.ts.mdmd.md#symbol-min_spatial_hit_radius)
- [`forceGraphLayout.linkPulls`](../../packages/explorer/src/client/views/forceGraphLayout.ts.mdmd.md#symbol-linkpulls)
- [`forceGraphScope.spatialScope`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-spatialscope-function)
- [`forceGraphScope.startHops`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-starthops)
- [`forceGraphScope.startOf`](../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-startof)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- [`still-picture.loadGraph`](./still-picture.ts.mdmd.md#symbol-loadgraph)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-explorer.mdmd.md`](../../../layer-3/live-documentation-explorer.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

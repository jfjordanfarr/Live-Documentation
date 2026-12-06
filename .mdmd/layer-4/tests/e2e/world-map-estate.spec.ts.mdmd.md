# `tests/e2e/world-map-estate.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/world-map-estate.spec.ts`
- Generated At: 2026-12-06T07:26:01.981Z

## Authored
### Purpose
Keeps the estate sample on its own board, the owner's target shape: seven things in two regions, the declared crossing, a call in the air and the library the services stand on; its labels off each other at rest and with the built-on layer showing; Portal's pinned panel at 1280×800 at most half the viewport tall, scrolling inside and narrower than half the view, its names at least 12 px in the panel's own face and each with its link; and the gateway and the hub opened into the Local Map on their folders, where nothing collides and nothing is cut off.

### Notes
- Written on 2026-09-29 with the design audit ([Turn 48](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-48)), over the bundle `scripts/live-docs/visualize-sample.ts` builds into `samples/estate/`. The Playwright suite builds both bundles first, since the same session found stale bundles passing ([Turn 13 of the September 29 session](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-29.2.SUMMARIZED.md#turn-13)), so this spec runs on fresh output.
- The panel's test was added on 2026-10-30 for the October 23 review's finding, accepted at [Turn 3](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3), that the pinned panel was cramped and covered the map. Portal is measured because its evidence is longer than the cap at that size, so the test fails if the cap goes: before the change the panel stood 486 px tall with its names at 11 px monospace.
- Since 2026-11-12 the panel case unfolds portal's files, now folded behind their count, before it measures, so that the panel is again longer than its cap; `measured.scrolls`, with the height and `overflowY` checks, still proves that such a panel scrolls inside. A new case holds the hub's pinned panel clear of the hub and of the things wired to it, where [the first visit](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md) found it over the chain it explained.
- Since 2026-11-19 a case holds that the `payments` box's accessible name says it opens `PaymentService`, the folder every blind tester met unnamed until it was opened ([Turn 22 of the November 18 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-22)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`design-audit.TextBox`](./design-audit.ts.mdmd.md#symbol-textbox) (type-only)
- [`design-audit.describeFaults`](./design-audit.ts.mdmd.md#symbol-describefaults)
- [`design-audit.outlines`](./design-audit.ts.mdmd.md#symbol-outlines)
- [`design-audit.overlapsAmong`](./design-audit.ts.mdmd.md#symbol-overlapsamong)
- [`design-audit.textBoxes`](./design-audit.ts.mdmd.md#symbol-textboxes)
- [`design-audit.textOverShapes`](./design-audit.ts.mdmd.md#symbol-textovershapes)
- [`design-audit.truncations`](./design-audit.ts.mdmd.md#symbol-truncations)
- [`search-bar.currentSnapshot`](./search-bar.ts.mdmd.md#symbol-currentsnapshot)
- [`still-picture.LOCAL_MAP`](./still-picture.ts.mdmd.md#symbol-local_map)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-explorer.mdmd.md`](../../../layer-3/live-documentation-explorer.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

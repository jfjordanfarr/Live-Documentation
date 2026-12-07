# `tests/e2e/map-targets.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/map-targets.spec.ts`
- File Bytes: 14720
- Generated At: 2026-12-07T05:04:57.391Z

## Authored
### Purpose
Holds the owner's rule of 2026-12-01 on the 2D map, that anything a person can press is not so small or thin that it cannot reasonably be clicked or tapped ([the December 1 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-01/2026-12-01.1.record.md)), as the design system words it: 24 by 24 CSS px, or, where controls stand closer than that, clear of every other control by a 24 px circle, which is the first clause of WCAG 2.2's spacing exception and not the whole of it ([Targets](../../../layer-2/design-system/interaction-and-accessibility.mdmd.md#8-targets)). It reads what a press lands on from the browser's own hit test, on this repository's client directory opened and on the estate's file pinned whole, and (since the directories' mend of the same day) on the estate's PaymentService opened, with its label's controls and a closed directory's box in the frame, at the reading and connections looks, so that a press area laid out of flow beside a control's box counts and a control covered by the map does not.

### Notes
Written on 2026-12-03 when the December 1 pass's press areas, made by growing controls' boxes to 24 px, were found to be the cause of most of that night's browser reds ([the measurement](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/gate-red/README.md)); the boxes went back and the press areas became out-of-flow regions. December 1's own audit counted drawn boxes, which cannot see such a region; that count is kept here as an annotation beside the hit test's. It also fails a press area that reaches over words a person can select, since a hit box laid over a symbol's name had swallowed a text-selection drag on 2026-12-02. On the boxes of December 1 it fails four controls: a card's counts within reach of "+N connections outside this view", and a header's More within reach of its name at the connections look.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.UrlStateSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`still-picture.AT_READING_SIZE`](./still-picture.ts.mdmd.md#symbol-at_reading_size)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->

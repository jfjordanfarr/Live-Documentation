# `tests/e2e/local-map-framing.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/local-map-framing.spec.ts`
- File Bytes: 13162
- Generated At: 2026-12-07T05:04:57.243Z

## Authored
### Purpose
The browser checks of how the 2D Local Map frames itself on arrival, written after the picture was right by eye on 2026-10-30 ([the captures](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/Screenshots/README.md#the-2d-arrival-framing)): a directory opened with no subject is framed whole and centred with its membrane inside the frame; the root overview, taller than the frame, starts at the top with the sign of more below, and the sign follows a pan; a picture wider than the frame by more than two paddings starts at the left with the sign at the right; and a fit beside the open reader keeps the subject out from under it. They keep the repairs of the October 23 review's findings 2, 9 and 13.

### Notes
- The frame is read from the edge signs' element, which the controller sizes to the map layer less what the reader covers; the picture from the branch root, which the renderer sizes to the picture. Both are plain bounding boxes, so the checks hold under any camera.
- The rule for a picture framed whole is restated in the spec (`expectFramedWhole`) rather than imported, so that a change to the rule fails here first; `framePadding` is imported since the padding is a shared quantity, not a rule under test.
- The return from 3D, the hold and the settle, is checked in `local-map-branches.spec.ts`, where the 3D setup already stands.

Since [November 5](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-1) the reader case opens the evidence reader from More → Inspect, since a card's name reads its descriptions.

Since 2026-11-12 a case presses the 2D map's Fit current scope on `packages/explorer/src/client` at 1440 by 900: the arrival is at reading size with the picture past the frame; the press is the first control of the toolbar, eases the camera, and frames the picture whole and centred inside the padding with no edge sign, smaller than the arrival and still short of the farthest zoom, the address unchanged; nothing frames back on its own; and Return to reading size, the former Reset Zoom, brings the arrival's scale back ([the first-visit review](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md), finding 5). It fails on a build without a 2D Fit, or whose Fit leaves the picture cut or at the zoom-out limit.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`layout-measure.framePadding`](../../packages/explorer/src/client/views/localView/layout-measure.ts.mdmd.md#symbol-framepadding)
- [`still-picture.LOCAL_MAP`](./still-picture.ts.mdmd.md#symbol-local_map)
- [`still-picture.dragBy`](./still-picture.ts.mdmd.md#symbol-dragby)
- [`still-picture.localMapSettled`](./still-picture.ts.mdmd.md#symbol-localmapsettled)
<!-- LIVE-DOC:END Dependencies -->

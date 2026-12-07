# `tests/e2e/force-graph-rest-draws.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-rest-draws.spec.ts`
- File Bytes: 9826
- Generated At: 2026-12-07T05:04:56.950Z

## Authored
### Purpose
Holds that a still 3D picture is not drawn again: with the estate sample's 3D start at rest and no pointer over it, the renderer draws nothing for five seconds while the page's own frames go on, on the browser the suite launches and on one that draws WebGL in software.

### Notes
- Written on 2026-12-03 from [the measurement of where a 3D frame goes in software](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/3d-in-software/README.md), which found zero draws at rest in every run and listed the case as not yet written; root asked for it in [the same evening's notes](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/2026-12-03.1.record.md#work-notes-after-turn-15-a-pin-on-a-hub-drawn-as-its-path-among-counted-folders-merged-as-a-trial-and-a-3d-frame-in-software-costs-triangles). In software a frame of this repository's 3D start costs 130 to 180 ms on this machine, so a picture drawn again at every frame would hold the page to a few frames a second while nothing moved.
- What keeps the picture still is `drawSpatialGraphOnChange` in `forceGraphBatches.ts`, which draws only when the camera, the canvas's size, the clear colour or the picture's revision has changed. The case reads the draws by wrapping the renderer's own `render`, so it counts what the page asked to be drawn and not what the browser chose to present. Seen failing on 2026-12-03 against a working copy in which that function drew every frame: 45 draws in the five seconds on the card and 64 in software, where both cases pass with none.
- The second case launches its own browser with Playwright's defaults, which draw in software (SwiftShader), so it runs as a machine without a graphics card does even where the suite's launch takes the card.
- The third case, of 2026-12-04, holds the settle's side of the same rule (`views/forceGraphShown.ts`): a change of place under a quarter of a pixel is held back and counted in `data-motion-undrawn`, and the frame that says rest draws the picture where the motion left it. It reads the settle after a file's sphere is carried a little and let go, since the start's own settle has its camera still easing from the arrival's framing, which draws every frame and would hide a missing rest draw. Seen failing that day without the rest draw: 0.22 px between the last picture drawn and the motion's places. The measurement behind the rule is in [the probes' record of that evening](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/3d-in-software/README.md#the-settle-after-its-draws-were-mended-evening).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `chromium`, `expect`, `test`
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
<!-- LIVE-DOC:END Dependencies -->

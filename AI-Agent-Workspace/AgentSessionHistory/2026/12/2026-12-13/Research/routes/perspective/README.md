# Where was helpers.ts when the reader pressed 2D?

In the full run the [screenshot](failure.png) still shows the room. The [test](../../../../../../../../tests/e2e/local-map-branches.spec.ts#L149) found a 149.078 px difference between the recorded sphere and the title beneath it. The report gives 209 ms for four apparently still frames, 1,972 ms for the press of 2D and 108 ms for the title measurement. It has no coordinates for the instant the button accepted the press.

The source stays on screen under a cover while the next view gets ready. The animation layer only appears afterwards. Waiting for that layer to be absent after half a second can finish during the initial hold. The sphere's position then stays perfectly steady while the button is disabled. On release, the camera moves. Playwright waits until the button can be clicked.

[The 7× replay](7-0-0-0.tsv) shows the effect at 1600 × 1000 on the gate bundle. Times are milliseconds since recording began.

| ms | Observation | Position in px |
| ---: | --- | --- |
| 3,731 | Original forward sampler stops during the hold | 795.175, 891.500 |
| 3,884 | Fourth steady frame, 2D button disabled | 795.175, 891.500 |
| 5,100 | The forward animation starts | 795.175, 891.500 |
| 6,471 | The button is enabled | 795.175, 891.500 |
| 7,265 | Click capture, sphere | 797.521, 740.939 |
| 7,657 | Same click after the handler, title | 797.521, 740.940 |
| 8,081 | After reading the box, room still held | 797.521, 740.940 |

That makes a 150.578 px error using the earlier measurement, but under 0.002 px at the actual press and throughout the return. [All nine visits](samples.tsv) stayed within 0.002 px at transfer. At normal speed an extra 2,300 ms before reading the box let the transition finish but did not displace the title here. In another control, waiting for the button to be enabled before the four still frames reduced the earlier error to 0.433 px at 7×. These are reproductions of a timing error. The original run did not record each frame.

The revised test accounts for the initial hold going into 3D and reads the focus point in the capture phase of the real click on 2D. It checks the live title every frame during the hold and return animation, requires an animated frame, and keeps the three-pixel limits, final framing and Back and Forward checks. It measures the endpoints of the transition. The intermediate drawing itself has separate [tests](../../../../../../../../tests/e2e/force-graph-focus.spec.ts#L255).

The revised case passed normally and in a temporary copy with Chromium's `Emulation.setCPUThrottlingRate` set just before recording. At 3×, 7× and 12× it saw 57, 22 and ten animated return frames respectively, each under 0.002 px drift. All three kept the original 30-second test timeout and ten-second transition limit.

## Repeat

Run from the repository root. The four numbers for a visit give Chromium's CPU slowdown factor after setup, extra milliseconds before the 2D press, extra milliseconds before reading the box, and whether the forward sampler must wait for an enabled button. The [replay](read.cjs) measures both anchor comparisons on the same visit. Durations and frame counts vary.

```sh
npm run e2e:bundles
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/routes/perspective
out="$(mktemp -d)"
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node scripts/browser-lane.mjs --label perspective --max-seconds 270 -- \
  node --import tsx "$study/read.cjs" "$out" \
  1-0-0-0 3-0-0-0 7-0-0-0 12-0-0-0 1-0-1700-0 3-0-0-1 7-0-0-1 1-1800-0-1 1-0-2300-1
node scripts/browser-lane.mjs --label anchor --max-seconds 120 -- \
  node_modules/.bin/playwright test --config tests/e2e/playwright.config.ts tests/e2e/local-map-branches.spec.ts:149
```

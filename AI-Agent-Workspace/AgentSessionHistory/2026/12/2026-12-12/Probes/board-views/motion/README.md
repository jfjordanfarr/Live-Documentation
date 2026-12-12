# What stays in view as the board turns?

Start with the payments estate. Pin Gateway, visit Hub, return to Gateway, then look straight down and back up. The inspector stays in the lower left. In the [earlier overhead view](down-before.jpg) it hides the bottom of the board. In the [new one](assigned-to-gateway.jpg) you can see the contracts below Gateway. Watch [Portal near the top on the way back](returning.jpg).

The camera alone cannot tell us whether we can still read a name. The [first arrangement of the routes](assigned-to-portal.jpg) passes a text collision check. Yet GET sits above Portal and POST below it. Both belong to Gateway. On the [revised board](assigned-to-gateway.jpg) both sit below Gateway. We ask for a row of separation from another system's port, measured from the nearest edge of the name. A roomier choice can still move a route beside another piece during a turn. Selecting the route or port gives its full name in the panel, even if it has no clear place on the map. Only the selected ends then compete for label space. Counting even the faded ports made Hub's address disappear on a phone.

## Motion and the cost in detail

The [replay](motion.mjs) uses the same script and browser clock as the motion sheet, stepping 16 ms at a time. It runs the delivery board, the payments estate and a crowded [package exercise](../../../../../../../../tests/e2e/package-board.ts) at two sizes. The last is an old sketch, used only for its layout. The script asks the map to pin a piece or connection, tilt or release the pin. It advances 18 frames per pin change, 35 per tilt. This measures geometry during the transition. It gives no evidence about real-time frame rates or how easily someone can point at a target.

Count a name once per frame while its piece is in focus or directly involved. Count it as lost if clipped, touching another label by more than a pixel on each axis, or behind a control or the evidence panel. The shape column checks the piece's bounding rectangle against the viewport, controls and panel separately. A jump is a one-frame change in the offset of a name from its piece, in CSS pixels, while the piece is active on both frames. Observations include repeated frames. They count duration as well as frequency.

| Case | Active observations | Lost names, before → after | Obscured shapes | Largest jump | Missing subtitles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Delivery, 1280 × 800 | 572 | 0 → 0 | 0 → 0 | 31.39 → 1.10 | 0 → 0 |
| Estate, 1280 × 800 | 622 | 50 → 0 | 44 → 0 | 106.59 → 1.41 | 0 → 0 |
| Package exercise, 1280 × 800 | 1,248 | 117 → 11 | 127 → 0 | 140.85 → 21.17 | 0 → 9 |
| Delivery, 390 × 844 | 572 | 2 → 0 | 0 → 0 | 99.63 → 0.17 | 29 → 572 |
| Estate, 390 × 844 | 622 | 0 → 0 | 0 → 0 | 83.10 → 13.71 | 236 → 622 |
| Package exercise, 390 × 844 | 1,248 | 435 → 0 | 146 → 0 | 155.42 → 0.26 | 673 → 1,248 |

- Compare the phone [before](phone-before.jpg) and [after](phone-after.jpg). The long axis now runs down the screen with a slight tilt. The kinds and counts stay in the inspector. This gives up the ability to read them all at once. The repository board title, cloud tint and wording changed during the same round. Its earlier picture records a draft of the delivery board.
- The [step results](steps.tsv) include the trials. In the package exercise the [first tilt](interim-frame.jpg) used direct interpolation of pan offsets. It lost names for 28 observations on desktop. Interpolating the projected centre instead reduced that to 11 but clipped Portal for nine frames on the estate return. Going back to the original view while the pin and turn stay the same recovered Portal. A little space below the initial view avoids a first pan on the package exercise. Going from 64 to 100 px reduced the 11 misses to nine while spending more space. A larger side margin of 50 px instead of 28 also gave nine misses but lost 14 subtitles.
- A previous position stays available to a label. The placement weighs travel against wire crossings and loss of the second line. Making that loss cost 16 px instead of 40 px left out 360 subtitles in 1,248 observations on the package exercise. With the higher cost, nine are lost. [Scripts is still covered](still-covered.jpg) in frames 12–16 of the tilt and 16–21 of the return. Other paths and other board dimensions can give different results.

## Telling the ends apart

Compare [square](offering-square.jpg) and [diamond](offering-diamond.jpg) offers with the colour removed. The diamond's angled sides coincide with the piece edges in some views. The square also resembles a package token under Built on, which can be a source of confusion. The package token is rounded and separate from the wall. Unused offers retain their corners when dashed, [before](dash-before.jpg) and [after](dash-after.jpg). [The key](door-key.jpg) uses the same marks. In [Rosewood Jade](../../colour-roles/rosewoodJade-dark-colour.png) the hollow buildings now use the outline of the round pieces, visible on the floor at night. See the [colour tests](../../colour-roles/README.md).

## Run the replay

Run from the repository root, against a built Explorer including the estate sample. Replace the first address with the site under test. The output directory receives the per-frame data and summary JSON for each board and width. Set `PICTURES=some` for endpoints and every third tilt frame, or `PICTURES=all` for every frame.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/board-views/motion
PICTURES=some node scripts/browser-lane.mjs --label board-tilt --max-seconds 240 -- node --import tsx "$study/motion.mjs" http://127.0.0.1:8999/ AI-Agent-Workspace/tmp/board-tilt
```

The measured builds used the 1,985-file scan from earlier that day and the current board and client at each trial, compiled separately. The old counts are observations of those builds. Running again measures the checkout and scan in use. No production setting switches between trials.

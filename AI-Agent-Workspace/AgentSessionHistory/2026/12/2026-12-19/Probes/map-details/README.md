# Reading the 2D map in a small space

These checks used the normal Explorer built from the December 19 development tree, served locally in Chromium. The [keyboard walk](../keyboard/README.md) and [follow a file](../../Screenshots/follow-a-file/README.md) have the wider context. The card renderer, data, settings and connection paths are the Explorer's own.

## When the next file is offscreen

From the client folder at 1366 × 768, use Tab and Enter to skip to the map. Tab to Pin download.ts, press Enter, Tab twice to Centre, press Enter, resize to 390 × 844, Tab again. This journey already had the correction that kept the keyboard on download.ts when the Centre button disappeared.

- [Before](before.png) the names of two offscreen files crossed row outlines and obscured the start of downloadFactsJson.
- [With space reserved for the card](compact.png) the total of four files remains. The nearest file's name and the number of others are still available from the button's accessible name and its tooltip.
- [Hover](hover.png) at (23, 382) kept both buttons at the original coordinates. The first box was x 10, y 369.08, width 34.13 and height 26 CSS pixels. The other was x 10, y 474.88, width and height 26.
- [Press](follow.png) at that same point reached sources-view.ts. Its upper exit shows a whole filename, while the controls along the bottom leave Help free.

The keyboard test in `tests/e2e/pure-gpu-zoom.spec.ts` presses the corresponding commands from Fit, then checks the narrow geometry. The placement tests in `views/localView/exit-portals.test.ts` also exercise dense clusters.

## Browser zoom

On the Paper palette, change actual Chromium tab zoom, Fit the client folder, click the name of palette.ts, then take the pointer outside the card. [Measurements](browser.json) and [150% view](browser-1.5.png) cover 100%, 125% and 150% on a 1366 × 768 display. At every setting the 27 cards and nine closed folders had a caption each. No caption crossed its tile or another caption. The click held the right file in all three cases and the three directly joined files and three directly joined folders remained lit. In a tight space a caption can still be cut short. Hover gives the full file name.

## Map zoom cost

The [comparison](timing.json) ran on 112 cards and one folder in `client/views/localView/` with tests visible. It compares the December 18 Explorer with the working December 19 renderer before the compact exits change. Both used Fit in 1366 × 768 Chromium. The script sends five −90 and five +90 wheel events with a 73 ms wait after each, followed by 410 ms at rest. The mouse stays near the top left. Chromium's Performance counters measure aggregate work and requestAnimationFrame records gaps between callbacks. The driver also spends time sending inputs, so elapsed time can vary. These are small samples on one host. Callback counts are not measured display frame rates.

| Map | Captions at Fit | Chromium task time | Longest callback gap | Gaps over 50 ms |
| --- | ---: | ---: | ---: | ---: |
| Dec 18 | 0 | 851 ms | 33 ms | 0 |
| Dec 19 | 113 | 1,541 ms | 50 ms | 0 |
| Dec 19 | 113 | 1,893 ms | 67 ms | 2 |
| Dec 18 | 0 | 1,066 ms | 34 ms | 0 |

Drawing names costs real time. The [additional trials](timing-paint.json) repeated this exercise with the changed renderer (`final`), requested compositing of captions (`composited`) or cards (`card-composited`), changed caption width only in steps of 1/7 octave (`fixed-width`), or stepped both width and scale at 1/7 octave (`quantized`) and 1/16 octave with compositing (`composited-band`). None returned the longest gap to 34 ms. The chosen version keeps 11 px captions and uses measured card boxes already available to the map. It avoids reserving a separate compositing layer for each caption. The extra cost remains a concern on weak machines.

To repeat from the checkout root, supply two already built Explorer directories and a fresh results directory. The [script](zoom.cjs) serves them locally on ports 19951 and 19952 and creates an isolated test extension to change Chromium's tab zoom.

```sh
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/map-details
node scripts/browser-lane.mjs --label map-zoom --max-seconds 120 -- \
  node --import tsx "$probe/zoom.cjs" "$before" "$after" "$out"
```

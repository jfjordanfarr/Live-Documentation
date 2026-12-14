# Which thing did the browser press?

In the 3D overview, the name of one cluster crossed the wrapper of a different group. Pressing the name opened its cluster. The [test](../../../../../../../../tests/e2e/force-graph-press-twice.spec.ts) expected a pin on the file behind it.

[Full view before pressing](original-start.jpg) · [Detail](original-point.png) · [Pointer events and geometry](pointer.txt)

| First press at 1440 × 900 | What the 3D map picked | What the browser delivered |
| --- | --- | --- |
| (973.625, 414.776) | Go depot’s `compiler-edges.json` | The button “forceGraphView.ts · 93” [opened that cluster](original1.jpg). Zero pins. |
| Four pixels higher | The same file | The canvas received the press and [pinned the file](aside1.jpg). The next press on the file removed the pin. |
| (812.289, 339.091) | `Run.ps1` | The canvas received both presses. One pin, then none. |

The first point lies two pixels inside the top of the label, at (160.625, 110.776) in the detail. Rounding the coordinates up or down gave the same file beneath it. The independent ray through the drawing met the Go wrapper alone. Its file's sphere was disabled, with slot 270 outside the 257 drawn instances. The projected radius of the stored transform cannot measure a visible sphere there.

The test sorts the file positions by distance from the camera. Of 278 candidates, the 3D picker agreed with 264 identities. The browser found the canvas uppermost at only 238 of those positions. The first of these was `Run.ps1`. Check both conditions in choosing a file and again before each press. Keep the comparisons of pins, subject, discovery, reader and scene on return. The application already honoured what was on top.

## Repeat

On the December 14 UTC run beginning at `eab66a3b9`, the [three browser reports](gate.tsv) showed 989 passes, seven skips and [one failure](gate.txt) at the first pin assertion. Three repeats of line 66 on one worker failed at the same assertion. Both runs of [the comparison](probe.cjs) agreed on the candidate counts, all fifteen pointer events including positions to 0.01 px and the five outcomes.

Use the repository's browser bundles at the tested revision. The exact overlap depends on the scan, layout and font. The replay records the page as it is.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/gate-time/press
out=$(mktemp -d AI-Agent-Workspace/tmp/press-XXXXXX)
TSX_TSCONFIG_PATH=./tsconfig.base.json node scripts/browser-lane.mjs --label seed-proof --max-seconds 210 -- \
  node --import tsx "$study/probe.cjs" "$out" > "$out/pointer.txt"
```

With the browser target included, all five tests passed on three repeats under four workers. The seed case took 17.8, 17.4 and 14.6 seconds. The timing and state assertions were unchanged.

The [full repeat](repeat.tsv) on `a402c1b69` finished at 04:16 UTC on December 14. The first press case passed in 17.8 seconds. [Timing by group](repeat.txt) covers 525, 451 and 14 passes, with seven skips in the first group. The run took 34 minutes 14 seconds including the non-browser checks and bundles. The change was to the test's choice of a pressable target. The earlier failing point still opens the label.

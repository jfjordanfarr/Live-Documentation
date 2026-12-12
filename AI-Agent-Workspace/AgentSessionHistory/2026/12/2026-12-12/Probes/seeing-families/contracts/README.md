# Opening Contracts beside PaymentService

[Before pressing Contracts](before.jpg) · [the lost files](lost.jpg) · [trying Fit](fit.jpg) · [releasing the neighbours as the files slow](open.jpg) · [the same at phone width](narrow.jpg)

In 3D Flow, pin PaymentService.cs and open Contracts. Four types spread out from one bubble. Try to wrap them again from the menu of the largest type. At the first browser gate this failed because PaymentRequest.cs was behind the sidebar. The pin held still. App.config travelled over 5,000 pixels off to the left. A separate replay with the service explicitly selected kept PaymentRequest.cs but still lost App.config and part of the Data bubble.

Let the files already in the picture steady the opening. Then let them move. The service held its place and all seven names fit on the desktop. On the phone the four types lost their labels. The [test](../../../../../../../../tests/e2e/others.spec.ts) checks every sphere out to its rim at desktop width, opens the menu on a real sphere, wraps the directory and compares its original positions.

## Why let go?

Tether controls how firmly the simulation holds files near their positions. After opening Contracts, change Tether from 0.020 to 0.021 with one Right press. A permanent stronger hold can make a file move hundreds of pixels on that tiny adjustment. The last two rows release the hold while the files are finding their positions. The earlier release works with the simulation's existing measure of when the files slow down.

| Opening rule | Spheres in view | Pin moved (px) | App.config moved (px) | Farthest move on Right (px) |
| --- | ---: | ---: | ---: | ---: |
| Free from the start | 4 | 0 | 5,093 | 25.2 |
| Free with automatic Fit | 7 | 858 | 714 | 7.2 |
| Hold neighbours at 0.02 | 6 | 0 | 212 | 84.0 |
| Hold at 0.1 | 6 | 0 | 168 | 259.7 |
| Hold at 0.4 | 6 | 0 | 95 | 300.8 |
| Hold at 1.5 as for Display filters | 7 | 0 | 41 | 305.8 |
| Release at rest | 7 | 0 | 130 | 5.8 |
| Release at the first slowdown | 7 | 0 | 130 | 4.9 |

The full **Connected group** can replace the whole picture. That [still settles freely](../settling/README.md). A return to a known arrangement uses the cached positions in both cases.

I repeated the opening in the updated offline Explorer. Look at [64 ms](spreading.jpg), then [the result](settled.jpg). Across adjacent 16 ms samples, the largest movement fell from 666 px for App.config to 68 px for PaymentRequest.cs. App.config itself moved at most 13 px per step. The four files still cross the picture quickly. In both the desktop and [phone](narrow.jpg) replays, all seven spheres cleared the edges throughout the opening. Wrapping the group restored all four original positions. Reopening restored the same seven positions.

## Repeating the check

Chromium, 1600 × 1000 and 390 × 844. The table uses the same Payments snapshot at `3c1d3492b` for each trial. Its 3D view, layout and force sources match `dc4e10905`. The trials varied the hold on surviving neighbours in `wakeFilterToggle`. For the Fit control, a change in open directories also triggered the camera adjustment for **Connected group**. The [measurements](measures.tsv) give the sphere centres, projected radii and signed clearances from canvas edges and the bottom control strip, rounded to hundredths of a pixel. Negative clearance indicates clipping. Distances compare the ends of a move. The file includes 58 consecutive samples at 16 ms for the original and revised openings. A name or another sphere may still cover a point inside that rectangle.

The [replay](replay.cjs) also folds and reopens the group unless given `once` after the width and selection. Run from the repository root with the [current brief](../../path-choices/README.md) built. Its scan has since gained named references.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families/contracts
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node scripts/browser-lane.mjs --label contracts --max-seconds 150 -- node --import tsx "$study/replay.cjs" dist/Branches/Estate.html AI-Agent-Workspace/tmp/contracts 1600 pin
```

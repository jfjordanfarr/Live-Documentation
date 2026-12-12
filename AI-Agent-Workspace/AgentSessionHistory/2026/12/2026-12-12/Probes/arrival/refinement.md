# Keeping three pins together while the layout changes

At 1440 × 900 the [original opening](pins-before.jpg) on the 1,995-file scan initially fit `storedForm.ts`, `export.ts` and `headCheck.ts`. When the background layout arrived, the camera held the newest file, `headCheck.ts`, at the bottom right. That moved the whole picture down 337 px. Counting their outer rings, `export.ts` extended 124 px beyond the bottom of the usable view and `storedForm.ts` extended 40 px beyond it.

The [measurements](frames.tsv) start when the first camera move ends. Each row records a change observed on an animation frame. The card edges are rounded screen coordinates before adding rings. The visible map spans y=50–830.

| Camera during the rearrangement | Final scale | Lowest card edge during rearrangement | Lowest edge at rest |
| --- | ---: | ---: | ---: |
| Follow the newest file | 18.38% | 953 | 953 |
| Follow it, then fit the pins again | 24.89% | 955 | 809 |
| Hold still, then [fit the pins again](pins-refit.jpg) | 24.89% | 809 | 809 |
| [Hold still when the group fits](pins-after.jpg) | 18.43% | 809 | 617 |

The last two keep all three files in view. The third adds a second camera move and loses more of the surrounding files. The fourth keeps the tall card on the left still while the two others change places. It also worked with [390 px of width](pins-narrow.jpg), reduced motion, the default search and no Worker API. The pin labels identify the files at this scale. The rows still need a closer look.

To check a manual move, the script queues one real layout update, presses Zoom In and uses the wheel before releasing the update. The camera holds the chosen scale 0.208313 and translation (96.9126, −106.337) throughout the rearrangement. This deliberately leaves the top 44.5 px of the first card outside the frame.

## The test ring

The [Java models folder](folder.jpg) is 390 px tall. Its first opening and Fit now both place it at y=245–635, centred on y=440. Before the correction it occupied y=244–634. The bottom of `Report.java` at 621.28125 plus a 14 px allowance reached past the folder to 635.28125. The extra height put the measured centre more than half a pixel off. The actual ring's CSS inset is −8 px from the padding edge and its stroke is inside that box. The camera now reserves 8 px from the card border. The browser test checks all four sides against the CSS and checks visibility separately.

## Replay

Run from the workspace root on the day branch. The [script](frames.cjs) saves the current pictures and card movements. The original run used the build at `dc4e10905`. The two middle trials kept that data and changed the camera in a private browser copy. Both trials and all later runs use the revised ring allowance. The new browser assertion added one repository reference to the rebuilt scan.

```bash
npm run e2e:bundles
node scripts/browser-lane.mjs --label pin-frames --max-seconds 150 -- node --import tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/arrival/frames.cjs AI-Agent-Workspace/tmp/pin-frames
```

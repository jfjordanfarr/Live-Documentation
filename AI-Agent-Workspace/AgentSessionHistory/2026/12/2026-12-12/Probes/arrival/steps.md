# Keeping a pair of files in view

On the Payments sample, follow `Portal/Scripts/portal.js` to `Database/Oracle/CENTRAL.ACCOUNT.sql`. At [step 8](step-8.jpg) both cards say App.config. Hub names the PaymentHub address. PaymentService names PaymentService. Press Next. At [step 9](step-9.jpg) the second App.config is now on the left, with the file implementing the service on its right. Previous brings back both configuration files.

The frame belongs to a position in the strip. It gives priority to the preceding step in that order, then includes the following one where it can. This also works when the picture is mirrored or someone else opens the step. In a smaller window, Previous may let the file you just left go. The file or named row gets a thin line around its name. The first trial outlined the whole title button, which made it look like keyboard focus.

## What fit

The [measurements](titles.csv) compare the same two Flow paths in offline Chromium before and after on the 1,991-file scan and 38-file estate. Open the first step and use Next to the end, waiting for the cards to settle. The second route goes from `packages/explorer/src/client/index.ts` to `packages/explorer/src/client/views/localView/layout-worker.ts`. The file names of [step 4](worker-4.jpg) fit together. At step 5 the previous card, `branch-renderer.ts`, rises out of the frame but the wire to the worker stays visible.

| Window | Complete header pairs before | After | Current header alone after |
| --- | ---: | ---: | ---: |
| 1280 × 800 | 0/15 | 14/15 | 17/17 |
| 1440 × 900 | 1/15 | 14/15 | 17/17 |
| 390 × 844 | 0/15 | 0/15 | 17/17 |

Repeating on the refreshed 1,993-file repository scan (SHA-256 of `explorer-data.json` was `49f316e27d74b7303245f47455fa3f3822f2155dd551f786ea751a9de774c1c6`) and the same estate gave the same card positions to the nearest pixel in all 57 pictures, including six fresh openings.

Count the first 35 layout pixels across the full card width below the report and above the lower controls. The CSV gives rounded screen pixels. This tests room for the title, not legibility of every character. Reopening step 9 in Payments and step 4 on the repository in fresh browsers reproduced all card boxes to the pixel at all three sizes. The two equal names in Payments were distinguishable by their paths and the selected text. A separate [phone test](address.jpg) followed the edge button to the named payment address, read it and returned.

## What moved

[Phone sequence](step-phone.jpg) at 0, 128, 240, 304, 368 and 592 ms from pressing Next. On the phone, part of the wire and at least 112 px of one of its cards span the interval when both headers are cut. Above the drawing, the strip already shows the destination. The buttons at the edges change as files enter and leave.

The [16 ms samples](step-motion.csv) use the [stepped browser clock](../../../../../../../scripts/motion-sheet/stepped-clock.ts). At 1280 px width the trip and return each took 480 ms, at 390 px each took 592 ms. Scale held at 1. The camera travelled in one direction each time, at most 48 px horizontally per sample on desktop and 32 px on the phone. At desktop width at least one whole title stayed on screen throughout. On the phone each direction had 14 samples with neither title whole.

The [browser tests](../../../../../../../tests/e2e/camera-tracking-and-stepping.spec.ts) also turn during a step and step during a turn. When the reader is open, the step uses the space beside it. The first trial measured before the reader appeared, leaving the right half of the selected card underneath it on reload and Forward.

## Reading at rest

Compare [the first crop](pixels/before.png) to [an aligned stop](pixels/round.png) at actual size. The type and the active mark around `branch-renderer.ts` both looked soft at a 100% zoom. The trials used the same card without changing its size. In Chromium, changing the transform from translate3d to [translate](pixels/flat.png) kept the camera’s fractional offset. Rounding the [screen origin](pixels/screen.png) left the layer at −84.1875 CSS px vertically. Rounding the camera’s translation itself to device pixels gave the clearest result on this display.

In the [replay](pixels.cjs), step 4 of the worker path opens at 1280 × 800. Press Next, then Previous. Interrupt a second Next with Previous after 112 ms. Apply six horizontal wheel events of 0.2 px each, then eight vertical events of −1 px. At each density both builds panned 1.2 CSS px and zoomed to 1.01207. The path returned to the same position before the wheel events.

| Device pixels per CSS pixel | Before | Aligned | Largest position difference | Largest difference in travel per 16 ms |
| ---: | --- | --- | ---: | ---: |
| 1 | [Crop](pixels/base-1.png) | [Crop](pixels/after-1.png) | 0.471 | 0.090 |
| 1.25 | [Crop](pixels/base-1.25.png) | [Crop](pixels/after-1.25.png) | 0.300 | 0.026 |
| 1.5 | [Crop](pixels/base-1.5.png) | [Crop](pixels/after-1.5.png) | 0.426 | 0.030 |
| 2 | [Crop](pixels/base-2.png) | [Crop](pixels/after-2.png) | 0.400 | 0.060 |

Values are approximate device pixels on the axis with the largest difference, read from Chromium’s computed transform over 169 samples per run. The improvement is most obvious at 1. It is harder to see in the higher density crops. Run from the repository root on each build after `npm run e2e:bundles`, first with `base` at `eae420cec`, then with `after` at the camera change. Keep both sets of samples in the same output folder. The original comparison used an isolated edit of the camera on the same scan. The product build reproduced its 676 transform samples exactly.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/arrival
node scripts/browser-lane.mjs --label pixels --max-seconds 300 -- node --import tsx "$study/pixels.cjs" AI-Agent-Workspace/tmp/pixels base
```

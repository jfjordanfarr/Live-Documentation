# Leaving 3D by the actual 2D button

The [private comparison](../exit/README.md) suggested skipping the extra drawing needed to animate a switch when WebGL already holds up the page. Here the real compiled Explorer ran without bundle edits on the same scan. The trigger was two successive submitted draws that each took over 500 ms to reach the next frame, measured on the page. No renderer identification was part of that decision.

## Four physical trips

Each visit ran in a fresh browser, two cores, software rendering requested and CPU throttled 4×, at 1280 × 800. The three 3D starts reported ANGLE SwiftShader. A fourth visit switched back from 3D early enough that the replay saw no WebGL renderer at the end. It recorded a cover present at the click.

Input starts at pointer-down and runs through the first animation frame after observing 2D active, its button enabled, and no hold or transition left. The handler timestamp is the click listener in capture phase. Capture is the Explorer's own switch-capture timer, included in the handler-to-ready time. All durations are milliseconds.

| Trip | Slow signal at click | Input to handler | Capture | Handler to ready | Total | Tab to next frame |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [structure](structure.json) | yes | 420 | 11 | 1532 | 1952 | 13 |
| [flow](flow.json) | yes | 1429 | 7 | 902 | 2331 | 8 |
| [small](small.json) | no | 258 | 479 | 3113 | 3371 | 14 |
| [reverse](reverse.json) | no | 342 | 1 | 174 | 516 | 19 |

- The two README links used the [same input points and times as before](../exit/README.md), with no screenshot until after all measurements. The original builds' 2D buttons were still disabled over six seconds after each press. The new [Structure result](structure-after.jpg) shows the opened client folder with one pin, and the [Flow result](flow-after.jpg) shows the scan root in 2D with no pins. Both came back directly, and both links decoded to those same held items. Waiting for dispatch still cost up to 1.43 seconds here.
- The nine-file sample began with [helpers.ts pinned in Structure](small-before.jpg). The 2D press at (639, 760) kept the ordinary hold and transition. In [2D](small-after.jpg) the same file is pinned and all three cards are in view. Its address still holds and selects src/helpers.ts.
- With the [client folder held in 2D](reverse-before.jpg), a press at (692, 760) requested 3D. The 2D press followed at (615, 760) 299 ms later, reaching the button during the hold. The [returned picture](structure-after.jpg) kept the cards where they stood and the same held folder. The two final client folder JPEGs matched byte for byte, so both links open the same capture. No later switch appeared by the end of observation.

In all four results, Tab reached 3D again from 2D. No page errors or console errors except missing favicon requests on the loopback server. These tests measure leaving. WebGL work still takes time and an individual submission can delay input. One visit per case.

## Replay

The [viewer and data checksums](SHA256SUMS) identify the private site. This used Explorer build `444e302c718657e55f5c49cc261b254980d1b6a93c82c1bb3070b0a5af667f3d` from `packages/explorer/dist/assets`, using `withExplorerAssets` to obtain the current HTML for the site and its TypeScript Rosetta sample. The data files came from the [earlier scan](../README.md).

Run `node summary.mjs` here to reproduce the table. For a new measurement, serve the built site on loopback with the Rosetta sample included. From the checkout root, through the browser lane, run `node --import tsx /path/to/replay.mjs http://127.0.0.1:18469/ /path/to/output`. The [script](replay.mjs) reads the [same four addresses](replay-views.json). This run waited 28.1 s and held the lane alone for 85.3 s.

Each event records the name, browser timestamp, time received, target, slow flag, whether a cover or transition was present, and up to two subsequent frame times. Each state records the time, active view, 3D building phase, slow flag, 2D disabled state, cover or transition class and card count.

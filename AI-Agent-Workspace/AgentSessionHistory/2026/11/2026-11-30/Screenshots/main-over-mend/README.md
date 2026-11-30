# The old build above the mended one

This is a record of 2026-11-30. It is historical, not a current document. It holds the root's own motion sheets of the 2D map before and after the day's cost mend, drawn by `npm run motion:sheet` ([its section in internal tooling](../../../../../../../.mdmd/layer-2/internal-tooling.mdmd.md#motion-sheet)) at the owner's word of [Turn 1](../../2026-11-30.1.record.md#turn-1): a speed-up of the 2D map comes with a check of its motion. How a sheet is read is in [the first sheets' README](../motion-sheets/README.md#how-to-read-the-sheets).

The sheets here were captured twice. The first set, 16:22 to 16:33 UTC, was of the mend's first round and was shown to the owner at 16:36 UTC. The files now in this folder are the second set, 17:54 to 18:01 UTC, of both rounds together; what the first set showed is kept in words below.

## How these were made

- **The two builds.** `main`, drawn above: the Explorer as built at 14:30 UTC from the code `main` carries (`d435c9361`). `mend`, drawn below: the day's branch at `7618fede4` (the sheets of Close and the landing at `bd5df7bd2`, the same product code), which holds both rounds of the cost mend: the page measured once a render with the other order starts priced from that measurement; the card reading's rooms put on the layout grid; the wires drawn once in the frame that ends a move.
- **One data, two codes.** The mended build's map has more files than the old one's, and the day's first comparison said every frame differed by 237 pixels for that reason alone. The old build's code is served with the mended build's data, which the command now does by default (`--data shared`).
- **Commands,** each through the browser lane with the label `root`: `npm run motion:sheet -- --only <scenario> --against <old build> --against-label main --label mend --out <this folder>`, for `open-directory`, `pin-member`, `close-directory` and `landing`. Each sheet's last lines give the machine's load (0.9 to 2.5).
- **The browser** is the suite's, which draws without a graphics card. The owner's browser will draw each frame faster; the script and layout costs are the same work.

## The numbers, real clock

Milliseconds from the press, one capture of each, the second set. `numbers.json` holds them with the loads.

| | The press's one task, `main` | `mend` | First new picture, `main` | `mend` | Pictures the 450 ms move was given, `main` | `mend` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Open a directory | 3,854 | 1,923 | 4,092 | 2,128 | 3 | 4 |
| Pin a member | 4,195 | 2,117 | 4,551 | 2,348 | 1 | 2 |
| Close the directory | 3,078 | 1,668 | 3,284 | 1,887 | 3 | 2 |

The landing on two retained files, cold: the longest wait with nothing new on screen was 4,839 ms on `main` and 3,371 ms on `mend`; the longest single task 3,883 and 2,389 ms.

The first set, of the first round alone and at loads of 2.1 to 3.5: Open 4,206 and 2,002 ms; Pin 4,409 and 2,525; Close 3,751 and 1,739; the landing's longest wait 4,776 and 3,514.

## What the root's eye sees

- **The wait is about halved, and nothing else a person sees has changed.** On every real-clock sheet the mended row's first new picture stands about two seconds to the left of the old row's. After it, both rows show the same thing: the move in one to four pictures, a pause, then the camera's ease.
- **The move is still a stutter.** One to four pictures for a slide written for about twenty-seven. Neither round touched what a frame of the move costs, and the sheets say so plainly.
- **The first round left the motion the same to the pixel.** On the stepped clock, once the motion builder had made it repeatable, the old build above the first round read: Open and Pin, "all 16 frames identical; places identical"; Close, 3 of 16 frames differing by 19, 15 and 4 pixels on two sidebar checkboxes, which one build shows against itself. Those sheets were captured in scratch and are not kept; the day's record holds their lines.
- **The second round moves the picture by less than a hundredth of a pixel, and the browser turns that into a pixel of text here and there.** The stepped sheets in this folder, the old build above both rounds:
  - *Open:* frames 2 to 15 the same to the pixel. Frame 1 differs by 1,934 pixels, the wires as a load draws them, which differ between two loads of one build. Frame 16, the settled picture, differs in 164,223 pixels of 1,980,000, none by more than 13 levels of 255: shading at the edges of letters and lines.
  - *Pin:* 8 of 16 frames differ, by 4,164 to 29,859 pixels, the tracked cards within 0.01 px of each other. Measured from the frames themselves: the largest difference in a pixel is 15 to 164 levels of 255, and at most 320 pixels in a frame differ by more than 64.
  - *Close:* 9 of 16 frames differ; the settled picture in 140,462 pixels, 6,008 of them by more than 64 levels.
  - *Why.* Putting the rooms on the layout grid moved some written values once, by at most 0.002 px (the cost builder's control: a row's line height by 0.001 to 0.002, 21 names' widths by 0.1). The camera holds the card under the hand in place by reading it from the page each frame, so its own place then differs by up to 0.01 px, in seven frames of Pin and of Close. The browser sets text on whole pixels, and a hundredth of a pixel of camera can tip a line of text to the next pixel; the motion builder had shown the same thing between two runs of one build before it made the clock repeatable. In Close's frames the camera reads `translate(-559.888px, -3198.87px)` on one build and `-3198.86px` on the other at rest, and a hundredth apart in six frames before it. The root laid Open's settled frame of each build side by side at full size and could not tell them apart; of Close's settled frame it looked at the difference picture, which marks the edge of every letter and line, as text set one pixel over does.
  - *What this is not.* It is not a change in how anything moves: every card's place agrees within 0.01 px in every frame.
- **The landing ends with a jump, on both builds.** In `landing.real.main-over-mend.png`, after the camera's ease back has come to rest, each build draws one more, different picture with no motion before it. The sheet's note under that picture now says what it is: "no card moved; look reading to connections". It is older than today's work.
  - *Corrected the same day.* This line first said the late picture was "a different arrangement". It is not: no card changes place. [The investigation that followed](../../Probes/landing-jump/README.md) shows the map changing from the reading look to the connections look when the ease ends (names grow bold, descriptions shrink to a line), behind a task of 0.6 to 0.8 s that outlasts the change's 160 ms cross-fade, so the fade is never shown. At a sheet's cell size the root read the changed cards as moved cards.
- **Pin's path is hard to follow even at sixteen frames.** On the stepped sheet nearly every card and wire changes place, and a mass of amber wires crosses the picture for the first third of the move. That is the design of what Pin brings in, not its speed, and belongs with direction's second item.

## What these sheets cannot show

How the motion looks in the owner's browser. And the stepped sheets' counts of differing pixels do not say how much each pixel differs: the sizes given above were measured from the kept frames with a script of the root's own, and the command is to report them itself.

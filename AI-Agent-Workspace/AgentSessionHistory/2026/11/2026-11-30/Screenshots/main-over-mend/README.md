# The old build above the mended one, after the cost mend's first round

This is a record of 2026-11-30. It is historical, not a current document. It holds the root's own motion sheets of the 2D map before and after the first round of its cost mend, drawn by `npm run motion:sheet` ([its section in internal tooling](../../../../../../../.mdmd/layer-2/internal-tooling.mdmd.md#motion-sheet)) at the owner's word of [Turn 1](../../2026-11-30.1.record.md#turn-1): a speed-up of the 2D map comes with a check of its motion. How a sheet is read is in [the first sheets' README](../motion-sheets/README.md#how-to-read-the-sheets).

## How these were made

- **The two builds.** `main`, drawn above: the Explorer as built at 14:30 UTC from the code `main` carries (`d435c9361`). `mend`, drawn below: the day's branch at `22ff45745`, which holds the first round of the cost mend (the page measured once a render, the other order starts priced from that measurement).
- **One data, two codes.** The mended build's map has twelve more files than the old one's, and the first comparison said every frame differed by 237 pixels for that reason alone. The old build was then given the mended build's `explorer-data.json`, `explorer-history.json` and `explorer-history-words/`, so that only the code differs. Every sheet here was captured after that.
- **Commands,** each through the browser lane with the label `root`, between 16:22 and 16:33 UTC: `npm run motion:sheet -- --only <scenario> --against <old build> --against-label main --label mend`, for `open-directory`, `pin-member`, and `close-directory,landing`. Two builders were building and testing on the same machine; each sheet's last lines give the load (2.1 to 3.5).
- **The browser** is the suite's, which draws without a graphics card. The owner's browser will draw each frame faster; the script and layout costs are the same work.

## The numbers, real clock

Milliseconds from the press, one capture of each. `numbers.json` holds them with the loads.

| | The press's one task, `main` | `mend` | First new picture, `main` | `mend` | Pictures the 450 ms move was given, `main` | `mend` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Open a directory | 4,206 | 2,002 | 4,453 | 2,223 | 2 | 4 |
| Pin a member | 4,409 | 2,525 | 4,669 | 2,786 | 2 | 2 |
| Close the directory | 3,751 | 1,739 | 3,982 | 1,961 | 2 | 3 |

The landing on two retained files, cold: the longest wait with nothing new on screen was 4,776 ms on `main` and 3,514 ms on `mend`; the longest single task 3,826 and 2,567 ms.

## What the root's eye sees

- **The wait is about halved, and nothing else has changed.** On every real-clock sheet the mended row's first new picture stands about two seconds to the left of the old row's. After it, both rows show the same thing: the move in two to four pictures, a pause, then the camera's ease.
- **The move is still a stutter.** Two, three or four pictures for a slide written for about twenty-seven. The first round did not touch what a frame costs, and the sheets say so plainly.
- **Open's path is the same to the pixel.** `open-directory.stepped.main-over-mend.png`: "all 16 frames identical; places identical".
- **Pin and Close cannot yet be compared to the pixel.** Their stepped sheets say 9 and 12 of 16 frames differ, by 7,000 to 31,000 pixels of 1,980,000, with the tracked cards' places within 0.1 px. A control, the old build against itself on Pin, says 8 of 16 frames differ (2,363 to 20,053 pixels) with places identical. So the old build disagrees with itself as much as with the mend. By eye, at the sheets' size, the rows are alike in every frame. The motion builder's second round is finding what is not repeatable; the cost builder's second round puts the room measurement's readings on the layout grid, which may be the cause seen from the other side.
- **The landing ends with a jump, on both builds.** In `landing.real.main-over-mend.png`, after the camera's ease back has come to rest, the old build draws one more, different picture at +8,650 ms and the mended build at +7,200 ms, with no motion before it. The continuing search was off. It is older than today's work.
  - *Corrected the same day.* This line first said the late picture was "a different arrangement". It is not: no card changes place. [The investigation that followed](../../Probes/landing-jump/README.md) shows the map changing from the reading look to the connections look when the ease ends (names grow bold, descriptions shrink to a line), behind a task of 0.6 to 0.8 s that outlasts the change's 160 ms cross-fade, so the fade is never shown. At a sheet's cell size the root read the changed cards as moved cards.
- **Pin's path is hard to follow even at sixteen frames.** On the stepped sheet nearly every card and wire changes place, and a mass of amber wires crosses the picture for the first third of the move. That is the design of what Pin brings in, not its speed, and belongs with direction's second item.

## What these sheets cannot show

How the motion looks in the owner's browser; anything about the cost mend's second round; and, for Pin and Close, whether the path is the same to the pixel.

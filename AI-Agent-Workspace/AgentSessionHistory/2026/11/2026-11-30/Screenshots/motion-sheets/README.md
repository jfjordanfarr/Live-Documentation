# Motion sheets of 2026-11-30

This is a record of 2026-11-30. It is historical, not a current document. It holds the first sheets drawn by `npm run motion:sheet` ([its section in internal tooling](../../../../../../../.mdmd/layer-2/internal-tooling.mdmd.md#motion-sheet)), made because the owner asked that the 2D map's speed-up come with a way of checking the motion ([Turn 1](../../2026-11-30.1.record.md#turn-1)). Each sheet is a PNG with a JSON log of the same name beside it; the pictures the sheets are made of are not kept.

## How these were made

- **Page.** `dist/explorer` built from commit `2f62333a6` (the day's opening commit, before any mend of the 2D map), served by `http-server` on a free port.
- **Browser.** Playwright's Chromium, launched as the browser suite launches it (`tests/e2e/browser-launch.ts`), at 1,800 by 1,100, the window of the browser case the scenario follows. The suite's headless browser puts the page together on the processor; the owner's browser uses a graphics card and will give other frame costs. The script and layout costs are the same.
- **Tuning.** The arrival held at reading size, as the case `an encasing membrane counts what it hides…` holds it, and the continuing search off, as the suite has it.
- **Command.** `node scripts/browser-lane.mjs --label motion -- npm run motion:sheet -- --only open-directory --clock real` and the same with `--plant stall:1000` and `--plant flash@3`, one lane hold each, about 15 s each. The machine's one-minute load was 2.8 to 2.9 during them; another builder was using the lane between holds.

## How to read a real-clock sheet

Each cell is what the browser had on screen at that time, counted in ms from the press. A cell drawn dimmed and marked "held" had no new picture since the cell before it. A dashed cell is a run of more than four held cells folded into one, with its length written across it. The line under the grid gives the press's task, when the first new picture came, how many pictures the move was given and how far apart, the longest gap, and the load.

## The pictures

### `open-directory.real.png`: Open on `live-docs`, as built today

The numbers: the press's task held the page 3,895 ms, of which the page's own layout was 3,357 ms. The first new picture came at 4,105 ms. The move, which runs for 450 ms, was given 3 pictures, at most 138 ms apart. The move's last frame then took about 300 ms more with nothing drawn (the 0.25 s fold at +4,450). After that came the camera's ease to its new fit, drawn about every 30 ms.

What my eye sees, as an impatient first-time user would see it:

- I press Open and nothing happens for four seconds. There is no sign that the press was taken.
- The cards then jump. The first new picture already has the opened directory's new cards drawn, still at the old places. The next picture, 138 ms later, is about half way. The one after is nearly at the end. That is three pictures, which reads as a stutter, not as a movement that keeps my bearings.
- Then a quarter-second pause, then a smooth slide of the whole picture, which is the camera settling. The smoothest motion on the sheet is the one that tells me least.

### `open-directory.real.stall1000.png`: the stall proof

A stall of 1,000 ms was planted: the capture's own frame loop busy-waits in the page's second frame after the press. No product code changed. The sheet shows it as "held 1.05 s" after the first picture of the move, and then the move arrives almost at its end in one jump. That is what a freeze looks like on this clock.

The log's proof (`builds[0].proof`):

- The pictures stood still for 1,134 ms over the 1,000 ms stall.
- The hold began 46 ms after the stall began. That gap is the picture of the frame before the stall, which the browser finishes drawing while the stalled frame's script has already started.
- The hold ended 180 ms after the stall ended. That is the stalled frame's own drawing: the style, layout and paint of the moved map.
- The page's long-task observer reported one task of 1,151 ms covering the stall.

On an earlier capture of the same plant in scratch, the numbers were 1,102 ms, 37 ms and 138 ms.

The tolerance that follows: a stall shows as a hold equal to its length plus at most the drawing of the frames on either side of it, as measured on the same picture. Here that is 0 to 200 ms. A stall shorter than one frame's drawing cannot be told apart from a slow frame.

### `open-directory.real.flash.png`: the flash proof

A one-frame flash was planted. In the page's third frame after the press, the capture's frame loop lays a magenta band across the window, and in the next frame it takes it away.

The log's proof:

- Exactly one presented picture shows the band, at 4,235 ms. The band's frame began at 4,067 ms, so it was shown 168 ms after its frame began.
- The pictures before it (4,006 and 4,115 ms) and after it (4,512 ms onward) do not show the band. That was measured as the share of magenta pixels in a strip across the band: 1.0 in that one picture, 0 in its neighbours.

The sheet shows the band in two cells: the cell at +4,250 and the folded 0.25 s after it. That is true and not a fault of the sheet. On this map the next picture came only 277 ms later, so one frame of the page stayed on screen that long. On the earlier scratch capture the band was likewise in exactly one picture, shown 149 ms after its frame began.

## What these sheets cannot show

- How the move looks in the owner's browser, which draws with a graphics card.
- What a frame costs in the owner's browser.
- Anything finer than the browser's own presentation: a picture is what the screencast was handed.
- The JPEG pictures are the screencast's own, at quality 80. They are good enough to see the band and the cards' places. They are not the stepped clock's PNGs, which are the ones to compare to the pixel.
- The browser also presents a few pictures of its own when the screencast starts, about half a second before the press. The capture waits until nothing new has come for 400 ms before it presses, so the first cells show the page at rest.

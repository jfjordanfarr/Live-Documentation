# Motion sheets of 2026-11-30

This is a record of 2026-11-30. It is historical, not a current document. It holds the first sheets drawn by `npm run motion:sheet` ([its section in internal tooling](../../../../../../../.mdmd/layer-2/internal-tooling.mdmd.md#motion-sheet)). The command was made because the owner asked that the 2D map's speed-up come with a way of checking the motion ([Turn 1](../../2026-11-30.1.record.md#turn-1)).

Each sheet is a PNG with a JSON log of the same name beside it, and `numbers.json` collects every sheet's numbers. The pictures the sheets are made of are not kept. These are the "before" sheets: the build of the day's opening commit, before any mend of the 2D map.

## How these were made

- **Page.** `dist/explorer` and the estate sample, built from commit `2f62333a6` (the day's opening commit) and served by `http-server` on a free port.
- **Browser.** Playwright's Chromium, launched as the browser suite launches it (`tests/e2e/browser-launch.ts`), at 1,800 by 1,100, the window of the browser case the press scenarios follow. The suite's headless browser puts the page together on the processor. The owner's browser uses a graphics card and will give other frame costs; the script and layout costs are the same.
- **Tuning.** The presses run with the arrival held at reading size, as the case `an encasing membrane counts what it hides…` holds it. The landing and the arrival run on the arrival that ships. The continuing search is off in every sheet, as the suite has it.
- **Commands.** All went through the browser lane, `node scripts/browser-lane.mjs --label motion -- npm run motion:sheet -- …`, in five holds of 15 to 123 s, none cut:
  - `--only open-directory,pin-member,close-directory`;
  - `--only landing,arrival,open-directory-estate`;
  - `--only open-directory --clock real --plant stall:1000`;
  - the same with `--plant flash@3`;
  - `--only open-directory --against dist/explorer --against-label again --label first`.

  The machine's one-minute load was 1.1 to 4.6 during them, and is given under each sheet. Another builder was using the lane between holds.

## How to read the sheets

**A real-clock sheet** (`*.real*.png`). Each cell is what the browser had on screen at that time, counted in ms from the act.

- A cell dimmed and marked **held** had no new picture since the cell before.
- A cell marked **little change** had only pictures that changed under 0.3% of their pixels, such as a loading spinner's turn or the last pixels of a camera's ease.
- A **dashed** cell is a run of more than four such cells folded into one, with its length written across it.
- The line under the grid gives the act's task, when the first new picture came, how many pictures the move was given and how far apart, the longest gap, the longest task, and the load.

**A stepped-clock sheet** (`*.stepped*.png`). Sixteen frames on a clock the capture moves by hand, the act just after frame 1. These pictures show the motion's own path, the same on any machine.

## The pictures

### `open-directory.real.png`: Open on `live-docs`

- **Numbers.** The press's task held the page 3,605 ms, of which the page's own layout was 3,066 ms. The first new picture came at 3,829 ms. The 450 ms move was given 3 pictures, at most 113 ms apart. Then came the camera's ease to its new fit, drawn about every 30 ms.
- **What my eye sees.** I press Open and nothing happens for three and a half seconds; there is no sign that the press was taken. Then the cards jump. The first picture already has the opened directory's new cards at the old places, the next is about half way, and the one after is near the end. That reads as a stutter, not as a movement that keeps my bearings. After a short pause the whole picture slides smoothly: that is the camera settling, and it is the smoothest motion on the sheet and the one that tells me least.

### `open-directory.stepped.png`: the same press on the stepped clock

- **What it shows.** The move's own path, every 32 ms. `graph.ts` slides down and to the left and fades as its neighbours give way, and the opened directory's compact cards come in from the right. The camera's ease follows to 480 ms.
- **What it means.** Nothing on this sheet is wrong. The path is continuous. What a person is shown of it is the three pictures of the real-clock sheet.

### `pin-member.real.png` and `pin-member.stepped.png`: a compact member's Pin

- **Numbers.** The press's task was 3,854 ms (layout 3,240 ms). The first new picture came at 4,068 ms. The move was given 2 pictures, 157 ms apart, and three pictures came in all.
- **What my eye sees.** Four seconds of nothing. Then a picture with amber wires across the top: those are the pinned file's wires, which flash on and fade. Then one picture half way, with cards overlapping. Then the end: a picture so unlike the one before that I cannot tell which card I pinned.
- **The stepped clock.** It shows a path that would keep me oriented: the amber wires come and fade, the pinned card stays where it was at the bottom left, and the others slide round it. Of that path I am shown one middle picture.

### `close-directory.real.png` and `close-directory.stepped.png`: Close on `live-docs`

- **Numbers.** The press's task was 3,052 ms (layout 2,590 ms). The first new picture came at 3,251 ms, and the move was given 3 pictures at most 119 ms apart.
- **What my eye sees.** The same as the Open: a three-second wait, three jumps, then a smooth slide of the camera, about 300 ms long, and its last pixels.
- **The stepped clock.** The rows of the closed directory's cards collapse into the kept cards in a continuous path.

### `landing.real.png`: the link opened cold

There is no stepped sheet: a load cannot be stepped.

- **Numbers.** White at the act, then the browser's grey, then the empty Explorer at 200 ms. Then 4.9 s of "little change" while the loading mark turns. The longest task was 3,998 ms, and the page's layout 3,201 ms.
- **What my eye sees.**
  1. The map appears at about 5.3 s at reading size, then holds nearly still for about 1.2 s. That is the arrival's rest.
  2. It eases back to the neighbours from 6.75 to 7.5 s, a picture every 50 ms, which reads well.

  The empty Explorer with a small turning mark for almost five seconds is what a stranger meets.
- **An earlier capture.** A capture of the same landing in scratch, earlier in the day, held 1.25 s after the ease. Its last picture showed the cards rearranged once more with no motion between, which is a jump. This capture did not show it. Whether that rearrangement comes every time is not settled by two captures.

### `arrival.real.png` and `arrival.stepped.png`: `pathfind.ts` arriving

- **The real clock.** The page appears at 100 ms and the map at about 1.55 s. The subject fades in at reading size and rests 1.5 s. It then eases back to its neighbours from 3.3 to 4.4 s, a picture every 50 ms. The longest task was 841 ms.
- **What my eye sees.** The ease back is the best motion of the day's sheets. In its middle, two looks are drawn over each other for a few pictures (doubled text): that is the look's cross-fade. The trial of 2026-11-27 noted it too.
- **The stepped clock** starts from the pointer leaving the subject. It shows the 350 ms lead and the 700 ms ease, frame by frame.

### `open-directory-estate.real.png` and `open-directory-estate.stepped.png`: the small map

- **Numbers.** Open on the estate sample's `PaymentService`, with `PaymentService.cs` retained. The press's task was 309 ms (layout 256 ms) and the first new picture came at 353 ms. The move was given 21 pictures at most 38 ms apart.
- **What my eye sees.** A short wait, then a smooth slide of `PaymentService.cs` downward, then the camera's ease out to the opened directory. This is the control: on a small map the same code moves smoothly. The jumps on this repository's map come from the cost of its frames and of its layout.

### `open-directory.real.stall1000.png`: the stall proof

A stall of 1,000 ms was planted. The capture's own frame loop busy-waits in the page's second frame after the press; no product code changed.

- **The sheet.** The stall shows as a hold of about 1.1 s after the move's first picture. Then the move arrives near its end in one jump. That is what a freeze looks like on this clock.
- **The log's proof** (`builds[0].proof`):
  - The pictures stood still for 1,109 ms over the 1,000 ms stall.
  - The hold began 39 ms after the stall began: the picture of the frame before, which the browser finishes drawing while the stalled frame's script has started.
  - The hold ended 148 ms after the stall ended: the stalled frame's own drawing.
  - The long-task observer reported a task of 1,112 ms covering it.
- **Earlier captures.** Two captures of the same plant before this one gave 1,102 and 1,134 ms, 37 and 46 ms, and 138 and 180 ms.
- **The tolerance that follows.** A stall shows as a hold equal to its length plus the drawing of the frames on either side of it, here 0 to 200 ms. A stall shorter than one frame's drawing cannot be told from a slow frame.

### `open-directory.real.flash.png`: the flash proof

A one-frame flash was planted. In the page's third frame after the press, the capture's frame loop lays a magenta band across the window, and in the next frame it takes it away.

- **The log's proof.** Exactly one presented picture shows the band, at 3,913 ms; the band's frame began at 3,776 ms, so it was shown 137 ms after its frame began. The pictures before it (3,711 and 3,812 ms) and after it (4,158 ms onward) do not show the band. This was measured as the share of magenta in a strip across the band: 1.0 in that one picture and 0 in its neighbours.
- **Earlier captures.** Two earlier captures each showed the band in exactly one picture, 149 and 168 ms after its frame began.
- **Why the band shows in more than one cell.** On this map one frame of the page stays on screen until the next picture comes, here for about 245 ms. So the band is in more than one cell of the sheet, and that is true, not a fault of the sheet.

### `open-directory.real.again-over-first.png` and `open-directory.stepped.again-over-first.png`: one build against itself

The same build was captured twice, the second capture drawn above the first, to show what `--against` draws and how much two captures of one build differ.

- **The real clock.** The two rows agree in shape: a wait of 3.2 and 3.4 s, 4 pictures for the move each, at most 210 and 223 ms apart. The real clock varies with the machine by about this much between runs.
- **The stepped clock.** The line under it reads "1 of 16 frames differ (frame 1: 245 px); places identical". Frames 2 to 16 agree to the pixel. Frame 1, the page at rest before the press, differed in one wire drawn about a pixel apart: the page's own state at rest after a load, not the capture's.
- **A fault found and mended.** Until the capture moved its fake clock to the start of a frame before the act, the same build differed from itself by up to 49 px in a card's place. The act had been falling at different places within a 16 ms frame.

## Is the stepped clock repeatable? (second round, the same day)

The root compared `main`'s build above the first round of the cost mend. Pin's stepped frames differed as much between `main` and itself as between `main` and the mend. This round made the instrument repeatable where the cause was the capture's own, and named the causes that are the product's.

`npm run motion:sheet -- --repeatable` now captures one build three times and compares the second and third runs with the first. It exits non-zero on any differing frame. The logs here (`*.stepped.repeat-<n>-over-1.json`) are of the day's build after the cost mend's first round (`22ff45745`), the estate sample as built from `2f62333a6`. Each holds every frame's differing regions, the cards and wires at rest compared, and the camera at every frame.

| Scenario | Before this round (run 2 / run 3 against run 1) | After |
| --- | --- | --- |
| `open-directory` | 0 / 1 frames differ (frame 1, 2,685 px) | 1 / 0 frames (frame 1, 245 px): the product's wires at rest, below |
| `pin-member` | 8 / 9 frames, up to 62,014 px; places 0.1 px apart | 0 / 0 frames |
| `close-directory` | 13 / 8 frames, up to 146,591 px; the camera 0.01 px apart in up to 12 frames | 0 / 2 frames (19 and 4 px on the sidebar's checkboxes, below) |
| `arrival` | not measured | 9 / 9 frames, frames 1 to 9, falling from about 10,000 to 3,000 px: the product's wires at rest, below |
| `open-directory-estate` | not measured | 10 / 7 frames: frame 1 (1,030 and 821 px, wires at rest) and 4 to 27 px on a toolbar button in later frames, below |

**Causes that were the capture's own, now mended:**

1. **Pin and Close: the prepare steps ran on the real clock.** The presses that bring the page to Pin's and Close's start ran in whatever frames the machine gave them. The camera's hold on the held card reads that card's place in 64ths of a pixel each frame. So after the Open the camera stood a few thousandths of a pixel apart from run to run, and every one of 101 cards at rest was 0.002 px apart in one comparison. The act's own move then tipped the same rounding into hundredths (the camera's transform `translate(-213.157px, -3254.1px)` against `-3254.09px`), and text was drawn a pixel differently. The prepare presses are now made on the stepped clock.
2. **Pin: an outline still changing when the clock stopped.** The opened directory's outline was still changing colour after the prepare's Open. Each run stopped the clock at a different point of it: frames 1 to 7 differed in 7,636 falling to 2,360 px, all on that outline. The capture now waits for every animation of a finite length to end before it stops the clock.

**Causes that are the product's own** (product code not touched):

- **Wires at rest after a load.** Every card's box agreed to a thousandth of a pixel, and so did the camera. But the wires drawn at the load differed:
  - 381 wires in Open's comparison, 51 in the arrival's, 27 in the estate's.
  - Their paths are written to a hundredth, and a few thousandths of difference beneath tips that rounding. The self-loops of `window.ts` were written at 3349.48 in one run and 3349.47 in the other. The estate's back-route of `App.config` to `PaymentService.cs`, written unrounded, began at 1862.99497 in one run and 1862.99218 in the other: 0.0028 px apart.

  So the noise is in the wires' geometry and not in the cards' boxes or the camera. It lasts until the wires are next drawn: in Open, the act's move redraws them and frames 2 to 16 agree; in the arrival, they are not redrawn until the ease ends, so frames 1 to 9 differ. This may be the single-precision noise the cost builder is mending in the room measurement. The logs' `comparison.wires` list every differing wire with both values.

**Small and not explained:**

- Close: 19 and 4 px on the sidebar's Show Tests and Show Assets checkboxes in frames 4 and 5 of one comparison of four.
- The estate: 4 to 27 px on a toolbar button's orange outline in later frames.

Neither shows in `document.getAnimations()` when the clock stops.

**The sheets.**

- **`close-directory.stepped.repeat-3-over-1.png`** shows the new difference display: a third row, `difference`, under the two runs. It holds the lower run's picture darkened, every differing pixel in magenta, and each region outlined in yellow, drawn at least 10 px a side so that a difference of 4 px is found on a small cell. Under each differing frame are its pixel count and its largest region. Identical frames are marked "same pixels".
- **`arrival.stepped.repeat-2-over-1.png`** shows the wires at rest, outlined across the map until the ease redraws them.
- **`pin-member.stepped.repeat-2-over-1.png`** shows Pin repeatable.

**A pitfall the root found.** Two builds carry different data when the repository changed between their builds. One graph had twelve more files, and every stepped frame of an Open differed by 237 px. With `--against`, the command now serves the `--against` build's code with the `--bundle` build's data, unless `--data own` is given, and the sheet's heading says which.

## The last picture, and a move told from a change of look (third round, the same day)

Two faults, both found by [the landing-jump probe](../../Probes/landing-jump/README.md).

**The real clock stopped in a race with the last picture.**
- *The fault.* The capture ended once 800 ms had passed with no new picture and the page answered that it was at rest. But that answer waits for the page's thread, so it came back just as the page's last long task ended, and the screencast was stopped in a race with the picture that task draws. Two of the probe's five sheets lost their last picture.
- *The mend.* After the page's answer, the screencast runs one more quiet period, counted from the answer, and the capture ends only if no picture came in it.
- *The proof.* `landing.real.run-1.json` to `run-5.json`, with run 2's sheet kept (the others are not, the logs carrying what they show): five landings, search off, one lane hold (`--only landing --clock real --runs 5`), load 2.2 to 3.0, build of `06c700a06`.

| Run | The look changes to connections (frame ran, ms) | First picture after it (ms) | Pictures after it | Ended |
| --- | ---: | ---: | ---: | --- |
| 1 | 6,764 | 7,472 | 5 | still |
| 2 | 6,587 | 7,225 | 6 | still |
| 3 | 6,586 | 7,247 | 7 | still |
| 4 | 7,943 | 8,502 | 7 | still |
| 5 | 6,580 | 7,114 | 8 | still |

All five show the late picture. It came 535 to 708 ms after the frame that changed the look ran, which is the switch's long task. An earlier set of five in scratch, before the notes were finished, also showed it five times.

**A change of look read as a change of place.** A real-clock sheet now writes a note under every new picture after the act:
- "moved N px" when a card moved since the cell's last new picture; "no card moved" when none moved more than a pixel;
- "look X to Y" when the look changed.

The move is the larger of two measures between the two pictures:
- a tracked card's whole displacement;
- any drawn card's largest move within one frame (every card is read in each frame).

Each picture is matched to the last frame whose rendering was done before it was presented, not the last whose callbacks ran. The browser draws one frame while the page runs the next, and on an Open the first picture (the old places) was at first read as the next frame's 1,879 px move. Only cards seen in the window, before or after, count, and the page as the act found it is logged as a frame of its own.

**Read uncharitably, `landing.real.run-2.png`:**
- **The ease back to the neighbours** (+5,350 to +6,000). The cells say "moved", 5 to 478 px. One cell in the middle (+5,850) says "no card moved"; I did not look into why.
- **The look change** (+7,300). The cell says "no card moved; look reading to connections". At this cell size the picture still looks like a rearrangement, so the words are what tell a reader it is not.
- **The first picture of the map** (+3,900). It says "moved 3669 px; look none to reading". The log shows cards already drawn in a frame before stood up to 3,669 px elsewhere; I did not look into why. It is true of the page's frames, though "moved" is a large word for cards no presented picture showed there.

`--cell <px>` and `--across <n>` size the sheet's cells when the text on the cards must be read. The default stays 300 px, six across.

## How much a pixel differs, and two notes that named an unseen move (fourth round, the same day)

**The fault.** The comparison counted differing pixels and said nothing of their size. In [the root's comparison of `main` over the mend](../main-over-mend/README.md), Open's settled frame differed in 164,223 pixels, none by more than 13 levels of 255, and Close's in 140,462, of which thousands by more than 64; the sheet gave both the same words.

**The mend.** Every count now comes with its size: the largest difference of any colour channel, and how many pixels differ by more than 32 of 255, called strong.
- *Where.* The note under a difference cell, the line under the sheet, the printed line and the log (`comparison.pixels` holds `count`, `largest` and `strong` for each frame; `comparison.strongLevel` the level).
- *The difference row.* Strong pixels are magenta and their regions outlined bold in yellow; faint pixels are a dim blue and their regions thin and dashed. Strong and faint tiles form regions of their own, so one strong pixel in a field of faint ones is outlined as the one small place it is. A frame whose differences are all faint is dimmed and marked "faint only".
- *`--repeatable`.* It still fails on any differing frame, and now says how strongly for each comparison.
- *Why 32.* Measured on these pictures: the shading between two builds stopped at 13 (Open) and 15 (Pin's first frame), and the root could not tell Open's two settled frames apart side by side at full size. The edges of Close's letters, set a fraction of a pixel over, differed by up to 125. 32 is more than twice the largest shading and well under a moved letter's edge, and lies between the defaults of the common screenshot comparers, which flag a grey difference above about 26 levels (pixelmatch) and about 53 (Playwright).

**The sheets**, `main`'s build of this morning (`--against`, its code with this build's data) above the day's tip (`ac89f3866`), and the tip against itself:

| Sheet | What it now says |
| --- | --- |
| `open-directory.stepped.main-over-tip.png` | "1 of 16 frames differ, every one faintly (frame 16: 164,223 px, all faint (none by more than 13 of 255))". Frame 16's cell is dimmed and marked "faint only", its pixels dim blue, its regions dashed |
| `close-directory.stepped.main-over-tip.png` | "13 of 16 frames differ, 7 strongly"; frame 16 "140,462 px, 31,139 strongly (by more than 32 of 255, up to 125); 21 strong regions": the lines of text in magenta, boxed in yellow. Frames 3, 4, 5, 7, 8 and 10 differ by 15 to 19 px, all faint (the sidebar's checkboxes, which the second round left unexplained); frames 6, 9 and 14 by 1 to 5 strong pixels among thousands of faint ones |
| `arrival.stepped.repeat-3-over-1.fourth-round.png` | The tip against itself (`--repeatable --only open-directory,arrival`): Open's runs 2 and 3 differ in frame 1 by 147 px, all faint (none by more than 28); the arrival's run 2 in frames 1 to 9, all faint (none by more than 25). Run 3 is different in kind: frames 1 to 9 differ by 8,111 to 121,247 px, up to 132 levels, across the text of `pathfind.ts`'s card, while every card's place and the camera agree. Not looked into; the wires at rest differ as in the second round |
| `landing.real.fourth-round.png` | The mended notes, below |

The Close sheet and the Pin comparison were drawn before the faint outlines were made darker (`#566070`, from `#7d8796`), which the root's eye may judge on the arrival's sheet; Pin's is not kept. Read uncharitably, the faint-only cells of Close and Pin were busy with pale dashed boxes, which drew the eye more than their size deserved.

**The two notes of the third round, explained and mended.**
1. *"no card moved" in the middle of the ease* (`landing.real.run-2.png`, +5,850). The cell's picture was presented at 5,802.7 ms; the frame it shows ran at 5,765.4 and its rendering was read as done at 5,804.9, 2.2 ms after the browser had already presented it. The reading is made in the page's next task, which may come after the presentation. So both this picture and the one before were matched to the frame before, and nothing had moved between a frame and itself. A new picture is now matched to at least the frame after the one the picture before it showed; re-derived from the kept log, that cell reads "moved 154 px".
2. *"moved 3669 px; look none to reading" on the map's first picture.* The frame that placed the cards put `graph.ts` 3,669 px below the window, and the picture of it (+3,700) shows the map with no card in view; the next frame placed the cards at reading size. No one saw a card move: the cards came into view. A move now counts only where a card is seen in the window both before and after it, and a card seen now and not before is counted as "came into view". The same log showed a second fault: a frame read behind a task of 541 ms had logged the next frame's places as its own. The cards are now read for the newest frame whose callbacks have run, and frames passed over are logged `unread`.

In `landing.real.fourth-round.png` (one of two landings, the other in scratch) the map's first picture reads "no card moved; 1 card came into view; look none to reading", and the ease's cells read "moved" 2 to 278 px with the cards that came into view, none "no card moved" between them. Of 217 and 221 frames, 2 and 1 were unread.

## What these sheets cannot show

- How the motion looks in the owner's browser, which draws with a graphics card, or what a frame costs there.
- Anything finer than the browser's own presentation: a picture is what the screencast was handed, as JPEG at quality 80. That is good enough to see the band and the cards' places. The stepped clock's PNGs are the ones to compare to the pixel.
- On the real clock, a change under 0.3% of the picture counts as little change. A small thing that moves alone, such as one card's badge, is drawn as a little change, not as a new picture. The log keeps every picture with its share.
- The motion's path apart from the machine on the real clock, and the machine's time on the stepped clock.
- The browser presents a few pictures of its own when the screencast starts. The capture waits until nothing new has come for 400 ms before it presses, so the first cells show the page at rest.

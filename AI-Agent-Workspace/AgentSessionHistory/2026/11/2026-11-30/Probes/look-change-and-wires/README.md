# The change of look shown, the stillness before it, the wires and a label's words: measurements of 2026-11-30

_A historical record of 2026-11-30, not a current document. A builder measured these for the root between 19:10 and 20:30 UTC, and in a second round from 20:40 on the day's branch at `c44c31e57` (the last two sections), in a worktree reset to `ac89f3866`, on the development machine in the suite's headless Chromium, through the browser lane, with two other builders' runs on the machine (the one-minute load is given with each number). It is the evidence under four mends of the 2D Local Map asked of it that evening, after [the landing's jump](../landing-jump/README.md) was explained; the owner's request behind the day's work is [Turn 1](../../2026-11-30.1.record.md#turn-1)._

## The instruments

All run from the repository's root after `npm run build` and `npm run live-docs:visualize`, through the browser lane (`node scripts/browser-lane.mjs --label <who> -- <command>`).

- **The motion sheet's real clock** (`npm run motion:sheet -- --only landing --clock real --runs 5`): five cold landings on the link that retains `graph.ts` and `staticBuilder.ts`, every presented picture and every frame the page is given, logged.
- [fade-seen.mjs](fade-seen.mjs) `<log.json>...` reads those logs: the stillness (the longest time between two new pictures from the arrival's ease on, which ends with the first picture of the new look), the new pictures presented while the class `local-look-fading` was on in the new look (a floor: a fade's picture presented after the page saw the class go is not counted), and the long tasks inside the stillness.
- [look-wheel.mts](look-wheel.mts) `<out> [label] [runs] [built site]`: on the same picture, the Zoom In button back to the reading look, then the wheel out a notch at a time at the window's middle until the look changes, once to the connections look and once on to the overview, each crossing logged in the motion sheet's form for fade-seen.mjs. It also counts the map's elements and those in wrappers wholly outside the window.
- [cells-words.mts](cells-words.mts) `[built site] [loads]`: every writing of a directory label's `--cells-words`, with the look, the camera and the words' text and type at that moment.

The sheets and logs themselves were drawn in the builder's scratch folder and are not kept; the numbers below are copied from them.

## The change of look shown (the first mend)

**Before** (the worktree's build of `ac89f3866` with nothing changed, load 2.0 to 2.2): the stillness after the ease was 1,314, 1,347, 1,457, 1,235 and 1,392 ms, and no new picture was presented while the fade ran, in five landings of five. Inside each stillness stood the four tasks [the landing's record](../landing-jump/README.md) names: the change (590 to 720 ms), the frame callbacks it scheduled (110 to 160), the fade's end with its forced restyle (150 to 180) and the browser's frame (400 to 500).

**What was tried, and why it did not do.** The brief's form was to start the fade's 200 ms timer at the first animation frame after the change. A CSS animation's clock starts at the frame that styles it, so the timer alone could only keep the class on after the animations had ended. Holding the animations at their start and playing them from the first frame after the change, then from the second, each gave one picture of the fade, at its start (five landings of five each, load 2.1 to 3.4): the frame after the change's own was itself held 0.4 s, by the browser's commit waiting on the change's painting, so the fade ran out inside it. Which frame is held depends on the browser's pipeline, not on the page.

**The mend.** The animations the change starts are held at their start once the frame that first draws the new look has made its layout (a ResizeObserver's first delivery, `afterLayout` in `layout-measure.ts`), and the frames move them on: each animation frame after that one moves them by the time since the frame before, at most 33 ms. The class goes when that clock passes the fade's time. On a machine that draws every frame the fade runs in its own 160 ms; on one whose frames take 0.4 s it still runs over five or six frames.

**After** (load 1.7 to 2.6): **five new pictures were presented while the fade ran, in each of five landings**, 85 to 290 ms apart (run 1: at 7,284, 7,569, 7,683, 7,780 and 7,869 ms from the load); the page was given eight frames with the class on. The stillness before the first of them was 1,107, 1,101, 1,119, 1,040 and 1,077 ms: the fade's end and its restyle now come after the first picture of the new look, not before it.

**On the stepped clock** (`--only arrival --clock stepped --against <the before build>`, frames 80 ms apart): every card's place is the same in all sixteen frames and at rest. Frames 11 and 12 differ by 77,000 and 137,000 pixels: in the build before, the cards' names already stand at the new look's size in frame 11; in the mended build frame 11 shows them part way and frame 12 nearly there. From frame 13 on the two builds differ by the same 800 pixels in every frame, the wires of the third mend below (that build carried it).

**What a person sees now.** The camera comes to rest with the reading look's small grey prose; about a second later (on this machine) the names grow from their held reading size to the connections look's, in five pictures over about 0.6 s, the descriptions fading as they go; then rest.

## The stillness before it (the second mend)

**The mend.** What a change of the ladder or the look owes the frame that first draws it is done in that frame after the browser's own style and layout (`afterChange` in `controller.ts`, on `afterLayout`), each part once: the handles' parent paths cut afresh (`syncHandleParents`), then the wires drawn again. These had been done in the change's own task (the handles), the frame after (the ladder's wires), at the arrival's last tick (its wires) and at the fade's end (its wires), each reading the page while its style was dirty and so forcing the browser to restyle and lay out the whole map there and then.

**The landing, five runs each** (the stillness, then the long tasks inside it):

| Build | Stillness, ms | Long tasks inside it |
| --- | --- | --- |
| Before (load 2.0 to 2.2) | 1,314, 1,347, 1,457, 1,235, 1,392 | four: 590 to 720, 110 to 160, 150 to 180, 400 to 500 ms |
| The first mend (load 1.7 to 2.6) | 1,107, 1,101, 1,119, 1,040, 1,077 | three: 597 to 632, 99 to 109, 435 to 488 |
| The second mend on it (load 1.7 to 2.0) | 1,056, 1,030, 1,074, 1,058, 1,079 | two: 574 to 628, 505 to 526 |

Five pictures of the fade in each landing after the second mend, as after the first (six in one).

**A wheel's zoom across each change of look** ([look-wheel.mts](look-wheel.mts), one run of each build, the notch that crossed at 0):

| Crossing | Build | Stillness, ms | Pictures of the fade | Long tasks inside the stillness |
| --- | --- | --- | --- | --- |
| Reading to connections | Before (load 1.7) | 877 | none seen | 525, 363, 184 |
| | Both mends (load 2.5) | 796 | 8 | 523, 276, 67 |
| Connections to overview | Before (load 1.8) | 1,259 | none | 964, 314, 76, 172 |
| | Both mends (load 2.5) | 1,342 | 11 | 1,153, 239, 321 |

(The before build's reading-to-connections log counts two pictures in the fade's window; the page saw the class in one frame only, and the fade's animations had run out inside the change's task, so neither shows it.)

**What it is worth, said plainly.** The forced restyles are gone, and with them a task of 100 to 160 ms at a landing's end; the browser still restyles the whole map once in the change's own frame, which is most of the stillness. The landing's stillness is about 50 ms shorter than after the first mend alone and about 300 ms shorter than before (most of that is the fade's end, now after the first picture of the new look). The wheel's two runs are one each, at different loads, and the overview crossing came out 80 ms longer: within what a load of 1.8 against 2.5 moves. The settled picture is the same: the recorder below found every value but the wires the same at the connections and overview looks.

**Measured, not built (the brief's 2(b) and 2(c)).**

- *Keeping the class until the next change (2(b)).* The class's removal now falls after the fade, among the fade's own frames, which ran 80 to 200 ms each on the landing (the long tasks between the fade's first picture and the frame that saw the class gone: 87 to 199 ms, two or three of them, in each of ten landings with the first mend or both). The real clock does not single out the removal's restyle; the landing's record measured it by profile at 117 to 180 ms. That is what keeping the class would save, at the price of the class's rules standing outside a fade (the held file name's `::before` and `::after`, its `overflow`), which no one has studied.
- *What a restyle spends on cards nobody sees (2(c)).* On the landing at rest in the connections look, 42 of the map's 72 wrappers stand wholly outside the window, and they hold 7,594 of the map's 19,184 elements (40 %). After the wheel's crossing to the connections look about the middle: 54 wrappers and 10,586 elements (55 %); at the overview look, 23 wrappers and 3,424 elements (18 %). A restyle's cost goes roughly with the elements it touches, so `content-visibility: auto` held through the change could take up to these shares off it. On 2026-11-06 the browser's skipping of off-frame cards did not pay in software drawing; this is the share of the style work, a different question, and nothing was built.

## The wires a function of the layout alone (the third mend)

**The mend.** `createAnchorMeasurer` and `pictureReading` in `connections.ts` read with the camera at identity, inside the existing `withTransformReset`: the branch wires' whole drawing runs inside one reset (after the picture's extents are measured, since that measurement may bring the camera back to its farthest zoom), and the directory conduits read their boxes inside one. Nothing divides by the camera's scale any more.

**Recorded** with [the day's recorder](../first-draw-pricing/picture-record.mts) on five settled pictures at the far looks (the landing on `graph.ts` at the connections and the overview looks, the folder grid, the estate sample and the tidepool sample at the overview; 185 cards, 376 wires), compared with [its compare.mjs](../first-draw-pricing/compare.mjs):

- **The mended build twice** (loads 1.5 to 2.3): every written value the same and every screen reading the same, the wires' paths at the overview among them.
- **The build before against the mended build** (loads 2.3 to 2.9 and 1.5 to 2.1): every value but the wires the same in all five pictures (so the second mend, which the mended build also carried, left the settled picture as it was). Every wire of the landing's two pictures moved: 512 at the connections look, by at most 0.00073 px, and 216 at the overview look, by at most 0.0074 px. The estate's 69 wires did not move. What moved is the camera's noise leaving the paths: a path the build before wrote as `M 1162.0000408749997 3891.000056999999` the mended build writes `M 1162 3891`; where a held dot's own transform stands in the reading, its single-precision value remains (`4165.404052734375`), the same at every load.

**The motion sheet against itself** (`npm run motion:sheet -- --repeatable --only open-directory,arrival,open-directory-estate`, load about 2): on this repository's map, Open and the arrival now say "every wire the same at rest" in both comparisons, where the day's earlier sheets listed 381 and 51 wires differing at a load. Open's run 3 still differs in frame 1 by 147 pixels, and the arrival's run 3 in frames 8 and 9 by 6 and 7, with places, cards, wires and camera the same; not traced. **The estate sample is not mended:** 27 wires still differ at rest from load to load, by up to 0.02 px, and frame 1 by 1,390 to 1,927 pixels. Their values stand off the layout's grid by more than single precision (`636.997345934983` against `637.001110604648`), so something other than the camera still transforms their boxes when they are last read there: an ancestor outside the map's viewport, an entrance animation, or a move's frame. That cause was not found in the hour.

**What it costs** ([the day's profile.mts](../first-draw-pricing/profile.mts) `open-frames close-frames`, the move's frames after an Open and a Close on the two-file picture): `drawConnections` 103 and 96 ms in all after the mend (load 1.9) against 117 and 117 ms before (load 1.6); the time in `getBoundingClientRect`, where a forced layout falls, 34 and 29 ms against 41 and 36. The reading at identity forces no style or layout the reading through the camera did not; the one reset it adds is a millisecond of its own. A draw at rest was not timed apart from these.

## A directory label's `--cells-words` (the fourth question): the data, not the timing

**The question.** The cost builder's records found the `packages/explorer/src/client/views/localView` label's `--cells-words` at 130.438 in some builds and 123.203 in others, with no code it depends on changing ([its record](../first-draw-pricing/README.md)). The root's guess was the moment of its first writing: the reading look against the connections look's bold names, or a font not yet ready.

**What [cells-words.mts](cells-words.mts) found.** Every writing of the value on the two-file picture, in seven loads of the mended build (load about 2): each label is written once, at the first draw, in the reading look, with the camera untransformed, in the page's one face ("Segoe UI", 13 px, weight 400; the page loads no font of its own). The localView label read 130.438 in all seven, its words being "+100 files, 1 directory". Read the same way with other counts in the same words: "+98 files, 1 directory" and "+99 files, 1 directory" both 123.203, "+100 files, 1 directory" 130.437. `packages/engine/src/tooling`'s label, "+34 files, 1 directory", reads 123.203 too.

**The cause.** The value is the drawn width of the count's words, and the count is the data's. `localView` held 100 files and the fixtures directory until `ea5c54273` (16:26 UTC that day) added `layout-grid.ts` and its test; the label then hides 100 files where it had hidden 98, a digit more, 7.2 units wider. A build's data is generated from the Live Docs of the tree it was built in, so builds made before and after that commit's Live Docs differ here with no code changed. Nothing in `writeHandleNeeds` is at fault, and nothing was changed: the value is exact for the words it measures, and the words are refilled, and the value cleared, whenever the count changes.

**For whoever compares two builds.** Compare them on the same data: the motion sheet's `--data shared` does this; the day's recorder serves each build with its own.

## How many pictures the fade needs (second round)

The root measured after merging the first round: the fade seen in six pictures, the map done about 2.5 s after the camera rested where before it was done in about 1.5 s, each of the fade's 33 ms steps a frame of 150 to 370 ms on its machine. The cap was measured against a third of the fade's time (67 ms for 200, 120 for 360), the clock now in `frame-clock.ts`. Five real-clock landings each, search off, the two builds one after the other in one hold; [fade-seen.mjs](fade-seen.mjs) now also gives the time from the ease's last picture to the fade's last.

| Cap | Load | Stillness, ms | Pictures of the fade | Ease's last picture to the fade's last, ms |
| --- | --- | --- | --- | --- |
| 33 ms (the first round) | 1.7 to 2.3 | 1,189, 1,087, 1,154, 1,141, 1,113 | 5, 5, 5, 6, 5 | 1,762, 1,694, 1,781, 1,852, 1,738 |
| A third of the fade | 1.6 to 1.8 | 1,127, 1,141, 1,060, 1,226, 1,375 | 4, 4, 4, 4, 4 | 1,641, 1,595, 1,528, 1,737, 1,903 |

The four pictures at a third are the new look at its start and three steps. On this run the fade's frames came about 100 ms apart, faster than the root's 150 to 370, so the saving is smaller here (about 150 ms) than it would be there (about four slow frames).

**By eye**, one landing of each drawn large (`--cell 900 --across 2`): [33 ms](sheets/fade-cap/landing.real.png) and [a third](sheets/fade-cap-third/landing.real.png), their last rows. At 33 ms the names grow over 7,050, 7,350, 7,450, 7,550, 7,650 and 7,800 ms. At a third they stand at the reading size at 7,450, larger at 7,800, larger again at 7,900 and bold at their full size at 7,950; the prose fades through the same pictures. That reads as the names growing, in coarser steps, and not as a jump. **Taken:** a third of the fade's time, at least three steps, never more than three slow frames.

## Move Clock, a trial lever for the owner's eye (second round)

The 450 ms move between two arrangements keeps its time and drops its pictures where frames are slow; the fade keeps its pictures and takes the time. Which a move should do is the owner's to choose by trying it, so Tuning has a lever beside Move: **Move Clock**, *On Time* (the default, the move as it was) or *Every Frame* (`startMove` in `branch-renderer.ts` on the frame clock, started at the press, so that a frame that comes promptly shows the move's own time and the first frame after the press's long task shows one step of it, at most a third of its length, not its end). It is carried in stored settings and links when it is Every Frame, as the other trial levers are, and `npm run motion:sheet` takes `--move-clock` to set it.

**The stepped clock** (frames 32 ms apart), each against the build before this round (`c44c31e57`'s):

- *On Time:* "all 16 frames identical; places identical; at rest every card the same; every wire the same at rest; the camera the same" ([the sheet](sheets/move-clock/open-directory.stepped.before-over-on-time.png)).
- *Every Frame:* places, cards at rest, wires and camera the same; every frame, the one before the act included, differs by the same 36 pixels in one 16 by 32 spot of the sidebar at (64, 480), which is not the map and does not change with the move; not traced further ([the sheet](sheets/move-clock/open-directory.stepped.before-over-every-frame.clock-every-frame.png)). A first form of the clock that showed the move's start at the first frame after the press drew every frame one step behind (up to 790,000 pixels a frame); started at the press, it draws the move's frames as On Time does where frames keep up.

**The real clock**, one capture of each, the move measured from the first frame after the press to the frame that ended it (the sheets' own table gives the press's task, and how many pictures the move was given and how far apart):

| Scenario | Move Clock | Load | Press's task, ms | Move ran, ms | Frames of the move | New pictures in it | Pictures apart at most (sheet), ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Open on this map | On Time | 1.3 | 1,832 | 427 | 3 | 5 | 113 |
| | Every Frame | 1.6 | 1,966 | 723 | 5 | 6 | 211 |
| Pin | On Time | 1.6 | 2,230 | 293 | 2 | 3 | 148 |
| | Every Frame | 2.2 | 2,184 | 465 | 3 | 4 | 195 |
| Close | On Time | 1.6 | 1,746 | 347 | 2 | 3 | 144 |
| | Every Frame | 2.0 | 1,836 | 663 | 4 | 5 | 157 |
| Open on the estate sample | On Time | 1.5 | 190 | 451 | 20 | 19 | 48 |
| | Every Frame | 2.1 | 162 | 338 | 16 | 17 | 30 |

On this repository's map Every Frame gives the move one or two frames more and takes 170 to 320 ms longer; on the light estate sample the two run alike, as they should where frames keep up (the difference in its time there is the press's task, which On Time counts and Every Frame caps). The sheets for the owner: `sheets/move-clock/<scenario>.real.clock-on-time.png` and `.clock-every-frame.png`, beside their logs.

## The search's adoptions read during the fade (third round)

**The red.** `tests/e2e/search-adoption-pricing.spec.ts`, the search builder's oracle of the day, failed on its case of this repository's two-file picture once the first two rounds were merged: 237 differences at one adoption, `seed 1`, every one a pin a pixel off (`125 kept against 126 read` on inbound file-level hubs, and symbol dots such as `compose.ts inbound composeCitedBy: 266 kept against 267 read`). The root's reading was the handles' paths, now cut after the change's layout.

**The cause, by a temporary record in the build** (every reading of the cards' rows, with the look, the fade's class, what the change still owed and how many animations stood paused; taken out after): the kept rows were read at the render before the Zoom Out (reading look, no fade, nothing owed); the read that disagreed was the oracle's own, at the adoption, in the connections look with `local-look-fading` on, 1,174 animations paused, and nothing owed (`owed=null`). So the handles were paid; the fade was not. Its held animations scale the dots and names with the individual `scale` property, which `laidOutBox` does not take back (it takes back the computed `transform`), and every dot and file-level hub reads a pixel off while the fade runs. Before the first round the fade ran out on the wall clock, mostly inside the change's own long task, and a search step rarely fell inside it; drawn over several frames, it is now there for the search's next idle moment.

**The mend.** What a change owes is paid before anyone measures the page. The continuing search does not step while a look fades (`searchAllowed` in `branch-renderer.ts`, beside the arrival's ease), and the fade's end resumes it; a render, which measures the page, ends a running fade first (`endLookFade` in `controller.ts`). The handles and wires owed move no card, so a measurement in their window reads the same rows. On a landing nothing measures in the fade's window (the search waits there already behind the arrival's ease), so the stillness won is not given back.

**A recorder with the search on**, [picture-record-search.mts](picture-record-search.mts): the day's recorder with the search left on (`RECORD_SEARCH=on`) and another build served (`RECORD_SITE`).

**Proof**, on `566b5e166` with the day's branch at `c4c3899bd` merged, bundles built afresh:

- `search-adoption-pricing`: all three cases green twice (4.2 and 4.8 minutes), where the two-file case had failed with 237 differences on the build before the mend.
- In one run, 75 passed in 12.9 minutes: `first-draw-pricing` (7), `camera-intent` (30), `look-change-cost` (2), `local-map-framing` (7), `local-map-overview` (5), `local-map-directories` (15), `local-map-search` (3), `local-map-motion` (6).
- The recorder, the day's tip (`c4c3899bd`, its Explorer built apart) against the mended build, the two-file picture and the landing at the connections and overview looks: every written value the same, search off and on. Every numeric screen reading is the same. The instrument's reading of the drawn names differs, by whether 72 names' plain text counts as shown, between runs of either build. Its count went 288 and 216 for the tip, 216 and 288 for the mend, so it is the instrument's noise and not the build's. The settled pictures after the Zoom Out presses differ in scattered pixels, the same to the eye. With the search on, neither build could be recorded at the overview after a press: both waited the recorder's three minutes for a search that does not run at the overview with files only.
- The landing's stillness was not measured again: the lane was held by other builders' queues past this round's time. By the code, nothing changed on the motion sheet's landing (the search off, no render during the fade).

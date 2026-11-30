# What the 2D map's continuing search costs after a picture arrives

_A historical record of 2026-11-30, not a current document. A builder measured it for the root between 19:10 and about 21:00 UTC on a worktree's build of `ac89f3866` and of the change below, in the browser suite's headless Chromium, through the browser lane, with two other builders' runs on the machine; every run carries the machine's one-minute load. It answers the root's brief after [the landing jump's investigation](../landing-jump/README.md#search-on-what-follows-the-jump) found about eleven steps of the search after a landing, each behind a task of 0.7 to 1.3 s ([the day's record](../../2026-11-30.1.record.md#turn-1))._

## In short

- **The search does not move the picture once. It moves it twelve times after a landing and fourteen after an Open.** On a landing on this repository's map with `graph.ts` and `staticBuilder.ts` retained, the search adopts twelve pictures (one seed and eleven joins) and the map is at rest 24 to 30 s after its first picture. After Open on `packages/engine/src/live-docs`, fourteen (one seed and thirteen joins), at rest 24 to 28 s after the press. `direction.md`'s "may move it once to a cheaper one" is not what happens on this map.
- **Every long task of the search was an adoption measuring the page again.** A trial priced and not adopted is arithmetic: 30 to 170 ms, and it asks the page for no laid-out size at all (counted: 0 reads in 115 trials). An adopted seed or join was laid out once more on the page (`tryAdoptPicture` → `pageMeasurer.measure`: the card reading's `measureRooms`, `measureDisclosureGroups`, every card's height and pins) and every card's rows were read again after it: 15,616 reads of the page's layout, a task of 0.6 to 1.6 s, each time.
- **What the measurement found was what the search already held.** On every adoption of the five landings and five Opens the measured price equalled the predicted price, but for two landings where one adoption, about half a second after the look changed at the arrival's end, measured 17 below its prediction and the next 17 above (cause not established).
- **One adoption in each act matters; the rest move a few cards a few pixels.** The landing's seed 3 lowers the price by 22.8 % and moves every one of 72 cards, by up to 7,819 px in the picture; the Open's seed 7 lowers it by 0.42 % and moves 48 of 101 cards by up to 1,314 px. The joins lower it by 0.001 to 0.03 % (32 to 716 in a price of 2.36 to 3.06 million) and move 0 to 8 cards by 0 to 280 px; two or three of the landing's and four of the Open's move no card at all, and are still drawn as a 450 ms move of the whole map.
- **The mend:** a seed's or a join's picture is adopted as the search priced it; the page is not measured again. The adoption's task falls to 140 to 410 ms (the move's own two readings of every row), the long tasks over 200 ms after the first picture from 14 to 19 to 5 to 7, and the map is at rest 14.4 to 14.8 s after a landing's first picture (24.1 to 29.5 before) and 16.2 to 17.7 s after an Open (23.6 to 28.3). The pictures adopted, their order and the price the map settles on are the same.

## The instruments

Run from the repository's root, after `npm run build` and `npm run live-docs:visualize`, through the lane:

```bash
node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json \
  AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/search-steps/search-steps.mts \
  --scenario landing|open|pin|one|dir-grid|estate|tidepool|rosetta [--runs N] [--profile] [--reads] [--site <built site>] [--tuning '<json>'] [--out <file.json>]
```

- [`search-steps.mts`](search-steps.mts) wraps the page's `requestIdleCallback`, so that every step of the search (one idle callback each) is recorded with its length, what it tried (read off the counters the root writes), whether it measured the page (`data-search-predicted` written), whether it adopted, and the price before and after; with `--reads`, how many times it read a laid-out size. Every move is recorded with the frames the page gave it and the largest move of any card, in the picture's units and on screen. With `--profile` the long tasks over 200 ms are named from a CPU profile (500 µs) through the bundle's source map. `landing` is the motion sheet's `landing` scenario (as shipped); `open` is that page at rest with the arrival held at reading size, as the motion sheet's `open-directory` holds it, then Open pressed. Added in the second round: `pin` (Open, then Pin on `document.ts`, the act), `one` (`graph.ts` alone), `dir-grid`, `estate`, `tidepool` and `rosetta` (the samples need `npm run e2e:bundles`), and a `SUMMARY` line per run: the first picture or the press's task, the page's layout, the time to rest, the adoptions with the largest move and the largest gain.
- [`settled-search.mts`](settled-search.mts) `<site> <out> <scenario...>` is the cost builder's [settled-picture recorder](../first-draw-pricing/picture-record.mts) with the search on, as shipped: `two` (the two retained files, then Open, Pin `document.ts`, Close), `landing` (`graph.ts` alone) and `dir-grid` (`live-docs` given by `dir=`), each read when the search has ended. Compare with [`compare.mjs`](../first-draw-pricing/compare.mjs).
- `npm run motion:sheet -- --bundle <site> --label <name> --only landing,open-directory --clock real --search on --out <folder>` for the sheets below.

## Item by item, before the mend

### The landing, five runs (load 1.2 to 3.5)

| Run | Load | At rest after the first picture | Long tasks over 200 ms after it | Adoptions and their tasks (ms) |
| ---: | ---: | ---: | ---: | --- |
| 1 | 1.2 | 27.1 s | 16 | 850, 1339, 865, 786, 878, 983, 837, 889, 924, 642, 665, 883 |
| 2 | 1.9 | 24.1 s | 14 | 1037, 1462, 965, 863, 759, 986, 973, 900, 617, 605, 589, 651 |
| 3 | 2.6 | 29.5 s | 19 | 1058, 1558, 1302, 1190, 1066, 1193, 1288, 1371, 758, 1295, 1002, 872 |
| 4 | 3.5 | 24.3 s | 15 | 1083, 1218, 830, 788, 766, 801, 849, 802, 990, 613, 616, 639 |
| 5 | 3.4 | 24.2 s | 16 | 883, 1117, 784, 771, 798, 798, 820, 1026, 636, 673, 691, 829 |

- **The long tasks, named.** Every run has the same kinds. The first picture's arrival frame (370 to 740 ms, `controller.ts`'s arrival tick and `drawConnections`). Twelve adoptions: `searchStep` → `tryAdoptPicture` → `layoutScene` → `pageMeasurer.measure` 0.4 to 0.7 s of each (`measureRooms` in `card-reading.ts` 0.23 to 0.38 s, `measureDisclosureGroups` 0.16 to 0.35 s), the rest `rowsOf`, `orderRows` and the move's start. The look's change at the arrival's end (600 to 850 ms, `parentFit` 410 to 560 ms: [the landing jump](../landing-jump/README.md)). Now and then a frame of the move or of the look's change over 200 ms (`drawConnections` 200 to 350 ms, or the browser's own frame).
- **The adoptions, the same in all five runs:** first a join on the ranked picture (gain 358) before the arrival's ease, then seed 3 (gain 698,076 to 698,093 of 3,061,641), then ten joins on seed 3 (gains 183 or 200, 710, 32, 716, 158, 50, 200, 200, 200, 534), settling at 2,360,565.
- **The moves:** 4 to 9 frames each, 100 to 170 ms apart at first and 50 to 80 ms later. Largest move of a card in the picture's units (on screen at the camera's scale then): 6 (6), 7,819 (2,921; all 72 cards), 0 or 4, 6 (2), 7 (2.3), 14 (4.7), 7 (2.3), 25 (8.4), 0, 154 (51.6), 0, 266 (89.1).
- **A trial not adopted touches the page only by writing the search's counters on the root's data attributes**, which no stylesheet reads: 115 such trials a landing, 0 reads of a laid-out size, the longest 81 to 166 ms.

### The Open of `live-docs`, five runs (load 1.4 to 4.9)

At rest 27.6, 28.3, 24.2, 23.6 and 26.9 s after the press; 14 or 15 long tasks over 200 ms after it. Fourteen adoptions in every run: three joins on seed 1 (gains 200, 310, 716), seed 7 (gain 10,851 of 2,576,503), ten joins on it (200, 310, 716, 158, 50, 200, 200, 534, 200, 200), settling at 2,562,884; each adoption's task 0.6 to 1.1 s. The moves after the press's own (1,374 px, 59 of 101 cards): 43, 6, 14, 1,314 (seed 7, 48 cards), 0, 6, 14, 7, 25, 0, 0, 266, 0, 280 px in the picture; with the arrival held at reading size the picture's units are the screen's.

## The mend, and the proof the settled picture is the same

`adoptPriced` in `branch-renderer.ts` adopts a seed's or a join's picture as the search priced it: the rows stood on the cards, the root's record written, the move started; the kept answers and rows stand for the next trials. A cycle's trial, whose feet change its cards, still goes through `tryAdoptPicture`. The oracle, written and run before the mend was trusted: `tests/e2e/search-adoption-pricing.spec.ts`, with the renderer's `adoptionOracle` switched on by `window.__localMapAdoptionOracle`, lays every adoption out once more on the page and compares scene, price and every endpoint's pin from the rows read again.

- **The oracle on the mended build:** three cases (the two retained files with Open, Pin and Close at the reading and the connections looks; `graph.ts` landed on with a neighbour pinned twice at both looks; the estate sample likewise), 105 adoptions, 8,508 card layouts, 44,089 wires, 33,128 pins, no difference, 248 s at two workers.
- **It can fail:** with one kept card height made a pixel taller in `answersMeasurer` (a scratch build, taken out again), the estate case was red with 246 differences, beginning `seed 1: picture size: [3604,2198] against [3604,2199]`, `height of Contracts/IPaymentService.cs: 313 against 314` and `price: 103902 against 103927`.
- **The settled pictures, unmended against mended, search on** (`settled-search.mts`, `two` at loads 2.2 and 2.0, `landing` and `dir-grid` at 3.2 and 2.0): the root's record (the start chosen, its price and signals, the search's counts) the same in all six pictures; every screen reading the same (0 px); every wire's path the same. The written values differ in three pictures, all in the card reading's even places of rows written to a hundredth: `two` after Pin and after Close, 24 rows' `--row-even-y-connections` `0.00` against `-0.00` on one card each; `landing`, three rows' `--row-even-y` `14.63` against `14.64`, `12.54` against `12.55`, `-14.63` against `-14.64` on one card. Those values are written by `markFirstPin` in `card-reading.ts` from the rows' order by arithmetic, where the measured adoption had written them from `CardReading.measure`; the two round at the last digit apart. Mended in the second round ([one rounding for a row's even place](#one-rounding-for-a-rows-even-place-the-second-round)): the settled record is now the same to the digit.

## After the mend (the same probe on the mended build)

- **Landing**, five runs at load 2.1 to 2.3: at rest 14.8, 14.5, 14.4, 14.4 and 14.6 s after the first picture; long tasks over 200 ms after it 5, 5, 6, 5, 7. The adoptions' tasks 140 to 410 ms, of which `showScene`'s two readings of every row (`rowOffsets` before the rows are stood, `rowMotions` after) are most. What is left over 200 ms: the arrival's frame (about 375 ms), the look's change (about 560 to 600 ms, `parentFit`), and two to four adoptions. The same twelve adoptions with the same prices and the same moves. Seed 3 is now adopted 1.6 s after the first picture, while the arrival rests at reading size and before its ease, where before it came after the ease; at the reading size its largest move on screen is 8,722 px.
- **Open**, three runs at load 2.3 to 2.8: at rest 17.7, 16.3 and 16.2 s after the press; long tasks over 200 ms 7, 3 and 2; the adoptions' tasks 200 to 250 ms; the same fourteen adoptions and moves.

## The two cadences, for the owner's choice (scratch builds, no default changed)

Both are built on the mend, each as a scratch build of a few lines that was then taken out of the source; neither is in any commit. Their numbers are from `search-steps.mts`, three landings and two Opens each, at load 1.9 to 2.6.

**What the sizes of the improvements say.** In price, the adoptions fall in two groups with nothing between: the seeds (22.8 % on the landing, 0.42 % on the Open) and the joins (0.001 to 0.03 %, 32 to 716 of 2.36 to 3.06 million). In pixels, likewise: the seeds move cards up to 7,819 and 1,314 px in the picture, the joins 0 to 280 px, six or seven of the twenty-four moving nothing.

**(a) The owner's threshold: an improvement below 0.1 % of the shown picture's price is not adopted.** The search still tries every trial, and a better picture below the threshold still counts as found, so the search ends where it does today.

| | Landing | Open |
| --- | --- | --- |
| Long tasks over 200 ms after the first picture (after the press) | 4 to 6 | 1 |
| At rest for good after it | 6.6 to 7.9 s | 6.1 to 6.3 s |
| Moves | one: seed 3, 7,819 px in the picture (8,722 on screen, before the arrival's ease) | the press's own, then one: seed 7, 1,314 px, 40 cards |

What it costs: the joins' gains are given up, 3,000 of 2.36 million on the landing (0.13 %), so the picture the map settles on is not today's: the boundary runs the joins would have lined up stay as seed 3 left them. The press's own move after the threshold's landing is 1,528 px, against 1,374, since it starts from that other picture.

**(b) The search runs quietly to its end and the picture moves once.** Every adoption is kept as the search's incumbent and its churn base, as today, so the search runs the same trials and ends on the same picture; nothing is drawn until the search has ended, and then one move goes from the picture shown to the last adopted.

| | Landing | Open |
| --- | --- | --- |
| Long tasks over 200 ms after the first picture (after the press) | 4 (the arrival's frame, the look's change, and the frames around it; none of the search's) | 0 |
| At rest for good after it | 7.5 to 7.8 s | 7.6 to 8.2 s |
| Moves | one, about 7 s after the first picture and after the ease: 7,819 px in the picture (2,921 on screen), all 72 cards | the press's own, then one about 5 s after it: 1,314 px, 53 cards |

What it costs: the person looks at a picture for about 5 to 7 s that then changes by the sum of every adoption at once; nothing tells them the search is still running.

**Today's, after the mend, for the same three numbers:** landing 5 to 7 long tasks, at rest 14.4 to 14.8 s, twelve moves (one of 7,819 px, the rest 0 to 266 px); Open 2 to 7, 16.2 to 17.7 s, fourteen moves after the press's own (one of 1,314 px, the rest 0 to 280 px). Before the mend: 14 to 19, 24.1 to 29.5 s, twelve moves; 14 or 15, 23.6 to 28.3 s, fourteen moves.

**The sheets.** Real clock, search on, `landing` and `open-directory`, one folder each: [before the mend](sheets/before/), [after it, as shipped now](sheets/mended/), [the threshold](sheets/threshold/), [quiet to the end](sheets/quiet/). Each folder holds the two sheets (`*.real.search.png`), their logs (`*.real.search.json`) and `numbers.json`. Drawn 20:05 to 20:40 UTC, one capture each, loads 2.0 (before), 1.8 to 2.0 (mended), 3.2 to 3.4 (threshold), 3.9 to 5.2 (quiet). The sheet folds runs of pictures that change under 0.3 % of the frame as "little change", so most of the joins' moves of a few pixels lie inside folded cells; `search-steps.mts` above counts them.

What the builder saw on them:

- **Before** (`before/landing`): the search's adoptions after the ease show as folded "little change" stretches broken by single moved cells, out to the end of the capture.
- **After the mend, as shipped now** (`mended/landing`): seed 3's rearrangement, the one large move, now runs from about 5.4 to 6.3 s, **while the camera eases back from reading size**: cells marked moved 934, 92, 18, 40, 30, 162, 226, 176, 369, 203, 164, 224, 117 px, cards rearranging and the picture shrinking at once. Before the mend it came after the ease, the search being busy measuring until then. Then the look's change at about 7.65 s, and the joins' small moves to about 14 s. This is a change of what a person sees that the mend brings, and it is the owner's eye to judge: two motions at once, or one after the other.
- **Threshold** (`threshold/landing`): the same rearrangement during the ease, then the look's change, then nothing.
- **Quiet** (`quiet/landing`): the ease alone (5.55 to 6.2 s, the camera only), the look's change at about 8.3 s, 4.15 s with nothing new, then one rearrangement at about 12.3 to 12.9 s in four pictures (cells marked moved 136, 1,520, 1,050, 13 px on screen). The one move comes after everything else has stopped, as a late surprise on a picture the person has begun to read.
- `before/open-directory`, looked at: the press's freeze (1.8 s), its move, a few small moves to 3.8 s, seed 7's rearrangement at 7.7 to 8.1 s (cells moved 217, 383, 166 px), then 8 s folded as little change. The other three Open sheets were drawn and not looked at by the builder; their logs' numbers: the press's task 1,767, 1,962 and 1,715 ms, the move given 3 pictures each, the longest gap 2,471, 2,194 and 4,759 ms (mended, threshold, quiet).

## A third cadence: the improvement found before the first picture (the second round, 20:20 to 21:25 UTC)

Since the mend a trial is arithmetic, and since this morning the first draw prices its starts after the first from the same kept answers, so more seeds tried before anything is shown cost arithmetic too. `orderStarts` (the seeds the first draw tries besides the ranked order; 2 as shipped) was set through the page's stored tuning, the trial lever the probe's `--tuning` writes, on the mended build, search on, three runs each. The search then tries the 32 seeds after the first draw's last, so a setting also moves the seeds the search tries. "First picture" is the first frame with cards, from the load (landing); the press's task is the long task the press ran in (Open). Loads 2.0 to 4.6 for the first nine rows, 1.4 to 1.7 for Open at 16.

| Setting | | First picture (ms) / press's task (ms) | Page's layout (ms) | At rest after it (s) | Adoptions; moving a card | Largest card move after the first picture (px) | The search's largest gain | Settles at |
| --- | --- | --- | ---: | ---: | --- | ---: | --- | ---: |
| 2 (as shipped) | landing | 2,484 to 3,305 | 1,426 to 1,865 | 15.3 to 16.9 | 12; 9 | 7,819 (seed 3) | seed 3, 698,076 (22.8 %) | 2,360,565 |
| 4 | landing | 2,837 to 3,054 | 1,631 to 1,749 | 13.5 to 15.6 | 10; 7 | 266 | a join, 716 (0.03 %, 14 px) | 2,360,565 |
| 8 | landing | 3,067 to 3,332 | 1,878 to 2,086 | 13.5 to 13.8 | 10; 7 | 266 | a join, 716 (0.03 %, 14 px) | 2,360,565 |
| 16 | landing | 3,255 to 4,192 | 2,162 to 2,858 | 17.0 to 19.2 | 16; 11 | 1,020 (seed 19) | seed 19, 2,579 (0.11 %) | 2,355,369 |
| 2 (as shipped) | Open | 1,897 to 2,225 | 1,391 to 1,681 | 16.8 to 17.8 | 14; 10 | 1,314 (seed 7) | seed 7, 10,851 (0.42 %) | 2,562,884 |
| 4 | Open | 1,805 to 2,067 | 1,330 to 1,520 | 15.3 to 16.3 | 13; 9 | 1,314 (seed 7) | seed 7, 11,567 (0.45 %) | 2,562,884 |
| 8 | Open | 2,117 to 2,454 | 1,626 to 1,948 | 13.5 to 14.6 | 10; 6 | 280 | a join, 716 (0.03 %, 14 px) | 2,562,884 |
| 16 | Open | 2,332 to 2,575 | 1,907 to 2,094 | 13.4 to 13.6 | 10; 6 | 280 | a join, 716 (0.03 %, 14 px) | 2,562,884 |

What it says:

- **Each seed the first draw adds costs about 40 to 60 ms of waiting** on this map (the page's layout from about 1.4 to 1.6 s at 2 to about 2.0 to 2.1 s at 16, at like loads); the loads vary too much to say more.
- **At 8, the large rearrangement after the picture is gone on both acts**: seed 3 and seed 7 are tried before the picture is drawn, and what the search adopts afterwards is joins that move cards at most 266 to 280 px (most a few px). The map rests 13.5 to 14.6 s after the picture: the joins still run, eleven or ten of them.
- **At 4 the landing is helped and Open is not** (Open's seed 7 still comes after the picture). **At 16 the landing gets worse**: the search's 32 seeds then start at 17 and find seed 19, a cheaper picture (2,355,369) that today's search never reaches, adopted as a move of 1,020 px some 2 s after the picture. That is a better picture, and a later surprise.
- **Over more pictures** (as shipped, one run each, `search-steps.mts --scenario one|dir-grid|estate|tidepool|rosetta|pin`): `graph.ts` alone, three adoptions, the largest seed 1's gain of 400 (0.03 %, 261 px); `live-docs` by `dir=`, none; the estate sample, three, the largest seed 1's 197 (0.19 %), moving cards up to 71 px; tidepool, none; Rosetta in TypeScript, none; Pin on `document.ts` after Open of the two-file picture, seven, the largest seed 1's join of 744 (0.02 %, 61 px), cards moving up to 280 px. So on the eight pictures measured, the search's largest adoption came at seed 1, 3 or 7, and only the two-file picture's seeds gained more than 0.2 %.

**The sheets at 8**, a scratch build whose stored default was 8 (`sheets/starts8/`; load 5.6 and 4.2, so its waits are long). This build's data holds one file more than the other sheets' (the new unit test of the round). Looked at, `starts8/landing`: the cards stand at about 5.3 s; the ease back at 7.0 to 7.9 s is the camera alone, every "moved" in it the camera's pull with cards coming into view; the look's change at about 9.2 s; then cells marked 1 to 19 px to about 14.4 s. No rearrangement of the picture's order is seen after it is shown. `starts8/open-directory` was drawn and not looked at: the press's task 2,209 ms, the move given 3 pictures, the longest gap 2,403 ms.

## One rounding for a row's even place (the second round)

The settled pictures after the mend differed from those before it in three pictures, all in a row's even place (above). Two writers in `card-reading.ts` write it: the reading's measure, from each row's measured top and each head's height, and `markFirstPin`, which the renderer calls when it stands a card's rows in another order without a reading (since the mend, every adoption of the search). They differed in three ways: `markFirstPin` laid its bands from zero where the measure laid them from the card's top; it read the heads back from `data-head-h`, written to a hundredth, where the measure used them whole; and each wrote `toFixed(2)` as it came, `-0.00` included.

Now both go through `evenPlaces` and `bandsFrom` in `card-reading.ts`, with a unit test of their own (`card-reading-even-places.test.ts`). The measure writes the first drawn row's top on its grid (`data-rows-top`) and each head whole (`data-head-even`, `data-head-even-connections`); `markFirstPin` lays its bands from that top with those heads; and the one rounding never writes `-0.00`.

**The proof** (`settled-search.mts`, `two`, `landing` and `dir-grid`, both builds served the same data file): the build before the mend (`ac89f3866`'s renderer and card reading over today's other files) against the mend with this rounding. Every written value is the same, the wires' paths included, and every screen reading: 6 settled pictures, 490 cards, 1,824 wires, 0 differences. An intermediate form that laid the bands from the first row's top but read the heads to a hundredth took away the `-0.00` and left the three values of `landing`. A comparison on two different data files (the round's new unit test adds a file to this repository's map) differed in every picture by a pixel of height: a lesson for the next comparison, not a difference of the code.

## Two of the cadences as trial levers (the third round, 21:20 to 22:05 UTC)

So that the owner can try them in their own browser, two cadences became levers in Tuning → 2D Layout, beside the search's other dials. Neither default moved.

- **Starts Before The Picture** (`orderStarts`): the existing Order Starts slider, renamed, 0 to 16, 2 by default.
- **Least Gain** (`searchLeastGain`): new, 0 to 1 per cent of the shown picture's price in steps of 0.05, 0 by default. The search adopts a trial only when it gains at least that share, its churn counted. A lesser gain is still counted as found, so the search's stopping is unchanged. Its help line: "The picture moves only for a gain this large, in per cent; small improvements are left undone." The judgment is `adopts` in `branch-search.ts`, with two Vitest cases: the threshold met exactly, refused below it, and zero judging as before.
- Both travel in a link, written only when not at their defaults, read as the defaults when absent (`SEARCH_DEFAULTS` in `layout-presets.ts`).
- `npm run motion:sheet` takes `--order-starts <n>` and `--least-gain <per cent>`.

**At their defaults, the picture is today's.** The settled record (`settled-search.mts`, search on, `two`, `landing`, `dir-grid`, the same data file), the day's tip `7aa0b21cc` against the levers' build: 6 pictures, 490 cards, 1,824 wires, 0 differences. `local-map-search` 3 passed and `first-draw-pricing` 7 passed. `search-adoption-pricing`: the one-file landing and the estate passed. **The two-file case is red, the same way on the day's tip without the levers**: three runs, two on the levers' build and one on the tip's client bundled alone, 22:00 to 22:30 UTC. Each found 237 differences at one adoption after a press, named `seed 1`. Every one is a pin 1 px off, 125 kept against 126 read: an inbound file-level hub (`inbound` with no symbol), and the card tops and boxes the pins move. The case was green at 21:20 UTC on the second round's tip, before the merge of `7aa0b21cc`. That merge brought the other builder's round (the look change, the wires read with the camera at identity, `layout-measure.ts`, `connections.ts`, `controller.ts`, Move Clock). So something it changed moves a file-level hub after the search has kept its rows. Not mended here: none of those files is this builder's.

**At 8 starts and a least gain of 0.1** (`search-steps.mts`, three runs each, load 1.3 to 1.8):

| | Long tasks over 200 ms after the first picture (after the press) | At rest for good after it | Moves after the picture | Settles at |
| --- | ---: | ---: | --- | ---: |
| Landing | 3 to 4: the arrival's frame and the look's change, none of the search's | 5.2 to 5.5 s | none: no adoption at all | 2,363,535 (today's 2,360,565; 0.13 % dearer) |
| Open | 0 | 5.5 s | the press's own move only (1,492 px, 57 of 101 cards); no adoption | 2,565,622 (today's 2,562,884; 0.11 % dearer) |

The search still runs its trials (80 a landing), each arithmetic and under 100 ms. Seeds 3 and 7 are tried before the picture. The joins it used to adopt after it all gain under 0.1 %, so none is adopted.

**The sheets**, `sheets/starts8-gain/` (`landing.real.search.starts8.gain0.1.png`, `open-directory.real.search.starts8.gain0.1.png`, loads 3.1 and 3.0).

- **The landing, looked at:** the cards stand at about 5.6 s. The cells marked moved from 7.0 to 7.7 s are the camera's ease back from reading size, with cards coming into view. The look changes at about 9.0 s. After that nothing changes. The sheet's log says "no move": no card moves on the map after the picture is shown; only the camera moves, as it does in every cadence.
- **The Open sheet** was drawn and not looked at. Its log: the press's task 2,399 ms, its move given 3 pictures, the longest gap 2,633 ms.

## Not done

- What remains of an adoption's task (140 to 410 ms) is the move's two readings of every row on the page (`rowOffsets` before the rows are stood and in `rowMotions` after); the remaining tasks over 200 ms after a landing are the arrival's frame and the look's change ([the landing jump](../landing-jump/README.md)).
- Why two landings of five measured one adoption 17 off its prediction before the mend was not established.
- **The `@alone` tag stays.** `tests/e2e/explorer-navigation.spec.ts` was run three times through the lane with `--workers 2` (20:44 to 20:57 UTC): green, red, green. The red was the tagged case, "a bundle whose docs declare one entry point lands on it": `#view-map.active .local-placed` not visible within 5 s. The runs were stopped after the red, which settles the question. Playwright ran the file's eight cases in one worker each time ("Running 8 tests using 1 worker"), since the configuration does not run one file's cases in parallel: the case went red with no second worker beside it, on a machine with other builders' runs.

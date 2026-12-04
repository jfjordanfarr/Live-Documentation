# Pin That Many Use: how many connected files a person reads at once

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `hub`) for the root (Claude Fable 5.2), on a worktree of `day/2026-12-04`. It proposes the number of connected files past which a pin's folders close (N, 24 since the trial of 2026-12-03); it changes nothing.

## How it was read

- **The driver,** [shot.mts](shot.mts), opens a static Explorer at 1,280 by 800 with one file pinned whole, Pin That Many Use set to every card or to folders, and waits for the picture to stand. It reads the picture as the shipped arrival leaves it, then presses Fit and reads it again. For each file card in the frame it reads the name's rendered size (its font times its box's scale on the screen, as the still-picture deck reads it) and counts the names at 9 px or more, the deck's `READING_PX`.
- **The pins** were chosen by [counts.cjs](counts.cjs), which counts each file's connected files (other than assets) in a built Explorer's data, and picks ones near 10, 20, 30 and 40.
- **The sites:** this repository (`live-docs:visualize --history none`, 1,681 files) and DNN Platform (the stored form a builder scanned on 2026-12-03, `9bc6b06f4f15`, 10,750 files).
- **The machine** was loaded throughout (load average 20 to 52 on 20 processors, other builders at work). Nothing here is a time.
- The raw lines are in [n-repository.txt](n-repository.txt) and [n-dnn.txt](n-dnn.txt).

## This repository

| Pin | Connected files | Every card: cards drawn | Arrival: names in frame, readable | After Fit: names in frame, readable, smallest |
| --- | ---: | ---: | --- | --- |
| `packages/engine/src/live-docs/history/codec.ts` | 9 | 10 | 10 of 10, 9.6 px | 10, none, 8.3 px |
| `packages/engine/src/live-docs/pathfind.ts` | 19 | 20 | 15 of 20 in frame, all readable | 20, none, 8.1 px |
| `packages/explorer/src/shared/staticExplorerData.ts` | 30 | 31 | 14 of 31 in frame, all readable | 31, none, 5.4 px |
| `packages/engine/src/live-docs/core.ts` | 40 | 41 | 18 of 41 in frame, all readable | 41, none, 7.1 px |

The same pins with folders (the default since today): 30 connected files draw 4 cards and 4 closed folders, every name and count at 16.7 px after Fit; 40 draw 8 cards and 5 closed folders, names and counts at 9.5 px at the arrival and 8.4 px after Fit.

## Reading

- **Fit never makes names readable here, at any number.** Ten cards after Fit stand at 8.3 px, under the deck's 9: Fit frames the whole picture, cards and their rows, and lands at the connections look's far end. So Fit, which the trial's first N was guessed from, cannot set N; yesterday's measure on dbatools found the same for another reason.
- **The arrival is what a person reads at once.** It frames the pin's neighbours at the connections look, every name readable, and holds 14 to 18 cards in the frame, whatever the number connected. Past about 15 the rest of the cards stand outside the frame, out of reach of a glance: at 19 connected files 5 are outside, at 30 17, at 40 23.
- **So a number about 16 is what is read at once on this repository,** against the trial's 24, at which a third of the cards stand outside the arrival's frame. DNN's pins are below.

## DNN Platform

| Pin | Connected files | Arrival: cards in frame, readable | After Fit: names readable, smallest |
| --- | ---: | --- | --- |
| `DNN Platform/Dnn.AuthServices.Jwt/Data/DataService.cs` | 19 | 9 of 20, 12.3 px | none of 20, 6.6 px |
| `DNN Platform/Library/Services/Mobile/RedirectionController.cs` | 29 | 15 of 30, 9.6 px | none of 30, 6.7 px |
| `DNN Platform/Library/Services/FileSystem/FileInfo.cs` | 39 | every card: the run passed its 75 s and was stopped (load average about 30) | |
| the same, folders | 39 | 5 of 9 cards and 15 closed folders, names 13.9 px, counts 13.8 px pressed over 26 by 39 px | 9 cards readable at 10.1 px; counts 9 to 10 px, pressed over 17 to 18 px |

DNN's cards are wider (longer names, C# overloads), so its arrival holds fewer of them: 9 at 19 connected files, 15 at 29.

## The day's pins before and after (the default as built)

From [before-after.txt](before-after.txt), each after Fit: this repository's `packages/explorer/src/client/types.ts`, 9 cards and 7 closed folders, every name and count at 13.3 px, each count pressed over at least 24 by 25 px; DNN's `Globals.cs`, 8 cards and 30 closed folders, names at 13.3 px, counts at 10.7 to 13.3 px pressed over 20 to 28 by 23 to 25 px. Before (the trial as of 2026-12-03, its Fit framing the pin's rows), the same pins after Fit drew names and counts about 2 px tall.

## What is proposed

Not changed: N stays 24 in the code, since it is the owner's picture to judge. The evidence proposes about 16: the most connected files whose cards the arrival frames whole and readable on this repository (14 to 18), and above what it frames on DNN (9 to 15). Fit cannot decide it: with every card a card, no number of connected files from 9 up left a name readable after Fit on either sample.

_Added by root at the merge on 2026-12-04: the four logs this record links were written as `.log`, which the repository ignores, so the builder's commit did not hold them; they are committed here as `.txt`, unchanged, from the builder's worktree._

## Second milestone, the same day: N, narrow boxes, the name first, a press that shows nothing, and the search after a press

Historical, by the same builder, on `day/2026-12-04` at `99ff5a9bf` merged. Root ruled N = 16 on the measurement above; it is applied.

### Counts in narrow boxes

[narrow.mts](narrow.mts) makes the hub's program of `hub-pins.spec.ts` with `src/app`'s ten folders named as DNN Platform's are (`Entities`, `Services`, `Utilities`, …), builds it with a given checkout, pins the hub, presses `src/app`'s count, then Fit, then one press out, and lists every count that stands outside its box or over another folder's name ([narrow-boxes.txt](narrow-boxes.txt)).

| Code | After the press | After Fit | One press out |
| --- | --- | --- | --- |
| Before the mend (`76f7f7543`) | 6 counts below their boxes | the same 6 | the same 6 |
| Room for two lines | none; 6 counts given way | the same | the same |
| Room for three lines (as committed) | none; all 14 drawn | the same | the same |

With folders of long names the boxes stood wide and the old code showed no fault, so the browser case uses the short names. The stills are [narrow-boxes-before.jpg](../../Screenshots/pin-that-many-use/narrow-boxes-before.jpg) and [narrow-boxes-after.jpg](../../Screenshots/pin-that-many-use/narrow-boxes-after.jpg). On DNN Platform's `Globals.cs` after Fit, every count now stands inside its box ([dnn-after-fit-counts-inside.jpg](../../Screenshots/pin-that-many-use/dnn-after-fit-counts-inside.jpg)); `Entities`' "+69 +15", wider than its box at the floor, gives way there.

### The search after a press

[timing.mts](timing.mts), this repository's `packages/explorer/src/client/types.ts`, each row one hold ([search-after-press.txt](search-after-press.txt) holds the later runs):

| Picture | Continuing search, first draw to end | Load average |
| --- | ---: | ---: |
| Every card (92 cards) | 164.7 s; 60.2 s; 67.6 s; 74.1 s | 41; 16; 17; 18 |
| Folded (9 cards) | 1.2 s; 0.8 s; 0.7 s; 0.9 s; 0.7 s; 0.8 s; 0.8 s | 10 to 40 |
| Folded, a count pressed after Fit, then zoomed in to the connections look | 1.0 s, 8 trials (twice) | 15 to 16 |

**What ran "past 90 s" after a press was no search at work.** Fit now lands at the overview look, where files only is drawn and the search waits for the rows' picture by design (`searchAllowed` in `branch-renderer.ts`); the root's `data-search-status` says `running` all the while, with no trial tried (sampled every 3 s for 90 s: tried 0, next 9). Zoomed in, it ended within a second. The fold makes the search about a hundred times shorter than every card on this pin. That the status reads `running` while it waits is what a test's settle helper reads; it is reported, not changed.

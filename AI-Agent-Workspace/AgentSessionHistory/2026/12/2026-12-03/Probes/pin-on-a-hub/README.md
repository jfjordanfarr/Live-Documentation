# A pin on a file that hundreds of others use: where the time goes

Historical: a measurement of 2026-12-03, made by a builder (Claude Opus 5.5) for the root (Claude Fable 5.2). The worktree was reset to `10ea92c6a`. It mends nothing.

## How it was read

**The site.** [pin.mts](pin.mts) works on a static Explorer, which `scripts/live-docs/visualize-sample.ts` built over dbatools at `067b215bf843`: 1,883 files, against the scanning page's 1,977, because the sample's copy honours the folder's own leave-out. It is the scanning page's client, minified, with its source map.

**The road.** The 2D map's first picture (`?view=local`) with the product's own settings, the continuing search as it ships, at 1,280 by 800:
1. Click the search, type the file's path.
2. Wait 1 s on the card or 3 s on the weak machine, then press Enter, which pins the first row.

**What is read:**
- **Typing.** It was in the profile too, and caused no long task worth the name: the longest was 0 ms on the card and 113 ms on the weak machine. Everything below is after Enter.
- **Long tasks.** The main thread's long tasks, from the page's own observer.
- **Where the time goes.** The CPU profile (DevTools protocol, 1 ms sampling), each sample given to the client source file nearest it on its stack, through the source map. The first long task after Enter is also given apart.
- **Standing still.** The first moment after which, for 2 s, no card's box changed, no long task ran and the camera did not move.
- **Stills.** On the weak run, a screenshot every 3 s.

**The weak machine.** As in [the scanning page's walk](../scanning-page-journey/README.md): `LIVE_DOCS_BROWSER_RENDERER=software` and the processor slowed four times. Each run was one hold of the lane, under five minutes.

## The table

Milliseconds after Enter. "Cards" is the cards drawn once the picture stands. The stage columns are profile time over the whole run, with the part inside the first long task in brackets.

| Pin (dbatools) | Cards | Stands still | Longest task | Long tasks, total | network-simplex.ts | branch-order.ts | branch-renderer.ts | card-reading.ts | card-factory.ts | connections.ts | branch-placement.ts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `Get-DbaCredential.ps1` | 22 | 3,917 | 912 | 1,461 | 130 (77) | 144 (104) | 412 (241) | 118 (114) | 147 (86) | 285 | 34 |
| `Get-DbaProcess.ps1` | 52 | 4,055 | 1,444 | 2,097 | 242 (133) | 183 (131) | 464 (337) | 330 (330) | 239 (176) | 148 | 32 |
| `Get-DbatoolsConfigValue.ps1` | 91 | 7,673 | 3,808 | 5,177 | 1,149 (558) | 740 (482) | 1,387 (1,181) | 569 (569) | 416 (378) | 182 | 144 |
| `Get-DbaDatabase.ps1` | 223 | 16,155 | 6,645 | 13,843 | 4,170 (1,199) | 2,560 (916) | 1,890 (1,825) | 1,135 (1,135) | 577 (506) | 463 | 433 |
| `Select-DefaultView.ps1` | 283 | 10,056 | 5,642 | 7,811 | 1,051 (583) | 1,109 (661) | 1,840 (1,813) | 1,265 (1,265) | 604 (591) | 256 | 173 |
| `Connect-DbaInstance.ps1` | 706 | 75,480 | 24,677 | 72,356 | 48,408 (10,165) | 7,707 (4,167) | 4,483 (4,366) | 2,861 (2,861) | 1,017 (987) | 827 | 1,479 |
| `Get-DbaDatabase.ps1`, weak | 223 | 61,929 | 29,328 | 57,478 | 18,013 (4,513) | 11,183 (3,937) | 8,876 (8,642) | 5,296 (5,296) | 2,654 (2,511) | 1,516 | 2,049 |

**Where `Get-DbaDatabase.ps1`'s time goes on the card, by function** (profile time):
- `network-simplex.ts` 3,976 ms (its functions' names do not survive the map).
- `branch-order.ts#countCrossings` 874 ms.
- `branch-renderer.ts#rowOffsets` 567 ms and `#naturalWidthOf` 283 ms.
- `card-factory.ts#drawClosedSkin` 387 ms.
- `card-reading.ts#node` 383 ms and `#measureRooms` 221 ms.
- Natives at the leaf: `getBoundingClientRect` 1,620 ms (layout forced from script), the browser's own work (program) 1,226 ms.

**After the first long task** the continuing search runs as about 40 further long tasks of 56 to 752 ms each, for another 9.5 s. Over the whole run, 2,971 of `network-simplex.ts`'s 4,170 ms fall after the first task, and 1,644 of `branch-order.ts`'s 2,560 ms.

The same pin measured twice on the card gave its longest task as 6,587 and 6,645 ms, and once as 3,999 ms, and its standing-still time as 16.4, 16.2 and 10.4 s. Read one run's numbers as about ±40 %.

## How it grows

From 91 to 706 cards (7.8 times):

| Stage | Grows by | Against the cards |
| --- | ---: | --- |
| `network-simplex.ts` | 42 times | far faster |
| `branch-order.ts` | 10 times | faster |
| `branch-placement.ts` | 10 times | faster |
| Standing still | 9.8 times | faster |
| The longest task | 6.5 times | about with them |
| `branch-renderer.ts` | 3.2 times | slower |
| `card-reading.ts` | 5.0 times | slower |
| `card-factory.ts` | 2.4 times | slower |

**What grows faster than the cards is the solver: the placement's network simplex, and the order's sweeps.** It runs both inside the first task and again for every candidate the continuing search prices. The making and measuring of the cards grows more slowly than the cards do.

- `countCrossings` (`branch-order.ts`) compares every pair of wires between two columns. Called alone with one hub's users wired to it, one call costs 0.64 ms at 220 wires and 5.95 ms at 700: 9.4 times for 3.2 times the wires. Measured in Node with a scratch benchmark, not kept.
- `placeBranches` (`branch-placement.ts`) adds a constraint for every pair of bands that share a column. That is quadratic in the bands, and is read from the code, not measured.

## What a person sees meanwhile

- **During the first long task:** nothing, because nothing is drawn. On the card that is 4.0 to 6.6 s for 223 cards and 24.7 s for 706; on the weak machine, 29.3 s for 223. A screenshot asked for in that time waits for the task to end, so what was on screen cannot be captured. It is the picture from before Enter, frozen.
- **The first still after it.** On the card, an earlier run of the same pin was taken at 7.9 s. Its picture was not kept, but it was looked at: an empty frame with one green line and the edge counts "^ 90", "˅ 95", "› 37", "‹ 1". The subject's card stood elsewhere, and came into view a moment later.
- **On the weak machine** the first still is at 31.8 s: [the pinned card at reading size](dbatools-222-weak-first-still-31.8s.jpg), the edge counts round it.
- **From then to 62 s** every still is the same picture. The continuing search moves cards beyond the frame and nothing in view changes. Nothing on the page says that it is working, at any point.

## Not measured

- **DNN Platform's largest pin**, `Globals.cs`, 629 users. A site was built (10,754 files), but the search's first row for the typed path was not the file: Enter left one card. That run is not kept.
- **The detail panel.** It did not open on this road, a pin from the search.
- **The scanning page itself.** Its client is the same and minified without a map; the noon walk's 10.1 s and 35.5 s on it are of the same order as these.
- **Run-to-run spread**, beyond the three runs of `Get-DbaDatabase.ps1` on the card.

## Second section, the same evening: oracles, two plain mends, and the solver counted

Historical too: a measurement of 2026-12-03, on a worktree reset to `eebbce83b`.

### What the solver and the orderer are given

These calls were written by a capture build of the page's own client, a working copy never committed, through `pin.mts --record`, card profile.

| Pin | Solves in the first arrangement | Their time | Largest system | Pivots, sum and most | Orders, first arrangement | Their time |
| --- | ---: | ---: | --- | --- | ---: | ---: |
| 91 cards | 11 | 400 ms | 862 nodes, 1,937 constraints | 2,702; 296 | 10 | 365 ms |
| 223 cards | 11 | 1,318 ms | 1,864 nodes, 4,276 constraints | 5,158; 525 | 10 | 1,080 ms |
| 706 cards | 11 | 14,181 ms | 8,238 nodes, 19,617 constraints | 34,107; 3,757 | 10 | 5,554 ms |

- **One arrangement** solves 11 systems and orders 10 times: two orders with no seed and 8 seeded, each with 4 sweeps.
- **The continuing search** at 223 cards then solved 35 more systems (3,225 ms, 18,308 pivots) and ordered 23 more times (1,805 ms) before the picture stood.
- **The largest system** grows from 1,864 nodes to 8,238 between 223 and 706 cards (4.4 times), and one solve's time by about 10 times.

These recordings are the fixtures of `packages/explorer/src/client/views/localView/hub-pins.test.ts`.

### Before and after `countCrossings` by inversions, the pin of 223 cards

| | Stands still | Longest task | Long tasks, total | branch-order.ts | network-simplex.ts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Card, before (three runs above) | 10.4 to 16.2 s | 4.0 to 6.6 s | 8.2 to 13.8 s | 1,553 to 2,560 ms | 2,478 to 4,170 ms |
| Card, after | 10.7 s | 4.2 s | 8.6 s | 1,391 ms | 2,659 ms |
| Weak, before | 61.9 s | 29.3 s | 57.5 s | 11,183 ms | 18,013 ms |
| Weak, after | 38.0 s | 16.8 s | 34.7 s | 5,623 ms | 10,594 ms |

- **What is the mend's.** It touches only the count, so the orderer's halving is the mend's own. The count is the same number, held to the pairwise comparison and to the recorded orders.
- **What is not.** The solver did not change, and it too ran faster on the weak run after. That is the machine: the load average stood between 24 and 36 through this evening's runs, with other builders at work. Read the weak row's totals as the load's as much as the mend's.

### The typed path on DNN

- **The fault.** `DNN Platform/Library/Common/Globals.cs` typed whole, then Enter, pinned another file. The space split the path into the words "dnn" and "platform/library/common/globals.cs"; a file named `Dnn…` scored 50 for the first word, and `Globals.cs`, named by neither word, scored only for its path.
- **The mend.** A query that holds a slash or a space is now read whole as well: a file or folder whose path, or its last whole segments, is what was typed stands first.
- **What it uncovered.** Since the mend Enter reaches a hub of about 650 files. That pin froze the page for **246.8 s in one task** on the card, 201.6 s of it the placement's network simplex. It is the largest pin measured, and is not in the fixtures.

## Third section, later that evening: how good the picture is before the optimum

Historical, a measurement of 2026-12-03 on `6a835fb33`.

**How it was read.** In Node, on the fixtures of `hub-pins.test.ts`, with a copy of `network-simplex.ts` in the builder's scratch folder (not kept). The copy was the same solve, with the price written after the feasible tree and after every pivot. Every solve gave its recorded answer. The times are Node's, at a load average of about 6 to 36.

### How much of the price is won, and when

For each first-arrangement solve: the share of the way from the feasible tree's price to the optimum won by each tenth of its pivots, averaged over the eleven solves, with the summed time to reach that tenth.

| Pin | Feasible tree's price against the optimum | 0 % | 10 % | 20 % | 30 % | 40 % | 50 % | 60 % | 70 % | 80 % | 90 % | 100 % |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 91 cards: won | 1.7 to 2.8 times | 0 % | 27 % | 40 % | 45 % | 56 % | 64 % | 79 % | 90 % | 95 % | 99 % | 100 % |
| 91 cards: time | | 48 ms | 74 | 95 | 112 | 136 | 160 | 183 | 206 | 229 | 246 | 267 |
| 223 cards: won | 2.3 to 2.4 times | 0 % | 4 % | 7 % | 13 % | 18 % | 34 % | 42 % | 57 % | 70 % | 84 % | 100 % |
| 223 cards: time | | 84 ms | 144 | 214 | 295 | 372 | 448 | 556 | 673 | 799 | 881 | 931 |
| 706 cards: won | 2.0 times | 0 % | 36 % | 46 % | 64 % | 71 % | 81 % | 84 % | 86 % | 89 % | 98 % | 100 % |
| 706 cards: time | | 276 ms | 1,341 | 1,958 | 2,858 | 3,594 | 4,406 | 5,268 | 6,103 | 6,948 | 8,167 | 9,553 |

**In one sentence:** the price is not won early. The feasible tree costs two to three times the optimum and is reached in 3 % (706 cards) to 18 % (91) of the solve's time; half of the pivots win a third (223 cards) to four fifths (706) of the way.

### Work done twice

**The same system is solved more than once in one arrangement.**
- The first arrangement places ten candidate orders: two with no seed and eight seeded.
- Where two orders come out the same, their placement systems are the same, and both are solved.
- Of the ten large solves: the pin of 223 cards solves one system four times, the pin of 706 two systems three times each, and the pin of 91 two systems twice each.

The loop over the candidates is in `branch-renderer.ts`, the cards builder's file, so the fix is not built here: place an order already placed only once.

### What a stopped solve looks like

**How the stills were made.** In a working copy, every solve after the pin stopped once a budget for the arrangement was spent, counted from its first solve. The pin of 223 cards was drawn on the card, and Fit was pressed once the first task ended:
- [budget 0, every solve at its feasible tree](fit-223-feasible-tree.jpg);
- [200 ms](fit-223-budget-200ms.jpg);
- [the optimum, as today](fit-223-optimum.jpg).

**What I see.**
- The feasible tree is no heap. It is the same three columns, each card pressed to the top of its column, the wires bundled at the top.
- The optimum spreads the right-hand columns down, so that each card stands nearer the cards it is wired to.
- A person could start reading either.

**What it saves at 223 cards on the card:** little.

| Budget | First task | Solver's part of it |
| --- | ---: | ---: |
| none (today) | 4.7 s | 815 ms |
| 0 | 4.9 s | 150 ms |
| 200 ms | 4.0 s | 140 ms |

The rest of the first task is making and measuring the cards. The solver dominates only the larger pins: 10.2 of 24.7 s at 706 cards, and 201.6 of 246.8 s on DNN's `Globals.cs`.

### A warm start from the previous solve

Each solve was started from the previous solve's optimum where the two systems have the same number of nodes, raised where it broke a constraint.

| Pin | Re-solves of a different system tried | Pivots, cold to warm | Time, cold to warm | Same optimum's price | Same positions |
| --- | ---: | --- | --- | ---: | ---: |
| 91 cards | 5 | 1,345 to 1,424 | 289 to 358 ms | 5 of 5 | 2 of 5 |
| 223 cards | 1 | 523 to 77 | 110 to 29 ms | 1 of 1 | 1 of 1 |
| 706 cards | 0 (no two different systems of one size followed each other) | | | | |

**Reading.** A warm start by node number saves nothing on the pin of 91 cards. Where the optimum ties, it changes the positions: three of five pictures were different. That breaks "the same positions as today". It is not proposed.

## Fourth section, the night of 2026-12-03: a system solved once, and the forced layouts counted

Historical, by the same builder.

### A placement system already solved is solved once

**Why the solve, not the order, is the key.** Root's brief asked that an order already placed be placed once. Keying the order in `layoutStarts` would need everything the placement reads from it: the columns, each card's rows, the lanes, the passages and the bands. On the recorded pins two starts with the same columns and rows were sometimes placed as different systems, so a key on those alone would have been wrong.

**What was built.** The system itself, its node count and every constraint with its weight, is the key: `rankByNetworkSimplex` keeps the last 24 systems solved. This also covers a continuing-search trial whose system equals one already solved; how often that happens is not measured.

**The oracle.** `hub-pins.test.ts` failed before the change at 11 solves for 9 distinct systems (91 cards) and 11 for 8 (223 cards). It passes after it, the price and positions unchanged.

**In Node,** the first arrangement's 11 systems, load average about 7:

| Pin | Every system solved | Each distinct system once |
| --- | ---: | ---: |
| 91 cards | 343 ms | 319 ms |
| 223 cards | 2,450 ms | 1,031 ms |
| 706 cards | 18,699 ms | 7,942 ms |

### The forced layouts of the first task, counted

**How they were read.** `pin.mts --trace`: the browser's own trace. Each Layout and style recalculation inside the longest task is given to the line of ours that forced it, through the source map. The trace's frames count lines and columns from one.

**The pin of 223 cards, card, load average 5:**
- The first task took 4,033 ms.
- In it, 21 layouts took 554 ms and 24 style recalculations 539 ms.
- No line forced more than one large layout. The largest:
  - `rowOffsets` (`branch-renderer.ts`, line 1901): one layout, 289 ms.
  - The pin measurer (line 1027): one recalculation, 191 ms.
  - `drawClosedSkin` (`card-factory.ts`, line 387): one recalculation, 182 ms.
  - `naturalWidthOf` (line 979): one recalculation and one layout, 133 and 96 ms.
  - The rows' offsets after a move (line 1829): 65 ms.
  - The frame's place (`controller.ts`): 45 ms.
  - `measureRooms` (`card-reading.ts`): 35 ms.

**Reading.** There is no loop that writes and reads by turns. Each phase of the first arrangement (the widths, the heights and rooms, the pins, the rows, the skins) is one full layout of a 223-card page, about 100 to 290 ms each. What would save that time is fewer phases, which is design, not a mend.

**`card-reading.ts`'s 0.7 s in the profile is its own script, not layouts:** building the reading nodes, then measuring each row's room (`measureRooms`), which already reads every card before it writes any.

### Measured again, beside four builders

| Pin, card | First task | Long tasks after it | Stands still | Load average at the run |
| --- | ---: | --- | ---: | --- |
| 223 cards, before (the first section's three runs) | 4.0 to 6.6 s | 8.2 to 13.8 s of long tasks in all | 10.4 to 16.2 s | not read; 24 to 36 that evening |
| 223 cards, with a system solved once | 4.0 s | 43 long tasks, 8.4 s in all | 10.5 s | 5 to 7 |
| 706 cards, with a system solved once | 111.9 s | 10 long tasks, 128.4 s in all | 116.2 s | 20 to 37 |

**What the pin of 706 cards shows.** Every stage of it ran about four times slower than this afternoon's run: card-reading took 20.5 s against 2.9, the renderer 25.2 s against 4.4. That is the machine's load, not the change, and its seconds say nothing either way.

`DNN Platform/Library/Common/Globals.cs` was not measured again: root asked for one lane ticket at a time.

### The solve in slices: what stands

`NetworkSimplexSolve` is committed: a solve that can be taken in parts, exact at every stop and valid at each. The wiring into the first arrangement is not built, for these reasons:
- **All the solves must finish before the choice.** For the end to be today's picture, every start's placement has to be finished before the cheapest is chosen, as it is today.
- **That needs the first arrangement in two phases.** The first start would be drawn from its placement stopped at the budget. The remaining pivots of every start would go on in idle slices, through the same solves kept unfinished. Then `layoutStarts` chooses, every placement now being whole, and the picture moves once by the existing rearrangement.
- **The placement is built in `branch-scene.ts`,** the cards builder's file. It calls the solver through `placeBranches`, so the budget has to reach the solver without that file.
- **The continuing search's trial is one synchronous step.** Bringing its solve under 50 ms needs the trial itself made resumable.

## The records

- [pin.mts](pin.mts): the driver.
- [runs/](runs/): each run's `pin.json`, with its long tasks, its profile grouped by file and by function, and its timeline of cards.

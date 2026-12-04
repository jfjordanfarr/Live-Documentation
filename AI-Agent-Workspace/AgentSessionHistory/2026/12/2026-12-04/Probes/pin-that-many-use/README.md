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

## Third milestone, the same day: the forty specs' reds sorted, names whole, and what the cue would count

Historical, by the same builder, on `26b76ca63`, alone on the lane (load average 3 to 15).

### The 26 red cases root's run found

Every case below passed on this lane after the changes named. "Every card" means the case was written about a dense picture of this repository that Pin That Many Use folds by default, and now asks for every connected file a card by name (`EVERY_CARD` or `askEveryCard`, `tests/e2e/still-picture.ts`).

| Case | Verdict | Change |
| --- | --- | --- |
| `first-draw-pricing` :86 | fault of the fold: a folder opened whole made its connected files unwired members, so no wire was priced | `2ab06fdf4` |
| `local-map-directories` :276, both layouts | the same fault (34 connected rows drawn on unwired members); then about every card, where Open adds no wire | `2ab06fdf4`, then every card |
| `hidden-file-cells` :85, :130, :154, :212, :252, :308 | every card: pathfind.ts (19 connected files) folds at sixteen, and history's cells stand in a closed box | every card |
| `local-map-simplicity` :60, :116 | every card: generator.ts's membranes | every card |
| `local-map-simplicity` :187 | passed alone; failed beside load | none |
| `local-map-branches` :313, :497 | every card: the five files' 100+ wires and document.ts's rows | every card |
| `wire-answers` :274, :443 | every card: still-picture.ts's dense wires | every card |
| `zoom-looks` :348, :380 | every card: graph.ts's and the chain's card names | every card |
| `local-map-overview-names` :52 | every card: types.ts's narrow neighbours' names (file cards, not folders) | every card |
| `local-map-overview` :79 | every card: still-picture.ts's pairs at the overview | every card |
| `overview-files` :132 | every card: renderBranches' users folded | every card |
| `search-adoption-pricing` :97 | every card: graph.ts's landing, whose folded search adopts nothing | every card |
| `local-map-pins` :115 | every card: staticBuilder.ts (19) folds document.ts into live-docs' count once the inside pins go | every card |
| `camera-intent` :695, `layout-lab` :55 (chain), `local-map-path` :365 | passed alone; failed beside load | none |

**Guarantees the default picture no longer exercises.** Every case marked "every card" now tests its guarantee on the every-card picture alone. On the folded picture nothing holds: the pricing oracles' wires (first draw, adoption), the wire's reach against controls, rows following their wires, the lanes' threading of skipped references, the simplicity slider's joins, the overview's gathered pairs and a pinned symbol's own wires at the overview, the far looks' standard for file names, and hidden-file cells on a handle beside a closed box. `hub-pins.spec.ts` holds the fold's own picture: its counts inside their boxes, over no name, names broken only between pieces, the press, the fold back and a press area. Which of the others want a case of their own on a folded picture is root's to rank.

### Names whole

From the connections look out a closed folder's name is held no smaller than the floor's size (2.2), and in a box of least width a one-piece name broke inside: "Entitie / s", "Securit / y", "Provid / ers". A box now lays out, unseen and at no height, its name's pieces (`word-seams.ts`) at the floor's size after the chevron's indent, at their min-content width, so it is as wide as its widest piece needs (`65a44cbf7`). The hub case holds that every closed name breaks only between its pieces at the arrival, after Fit and one press out. Before: [narrow-boxes-after.jpg](../../Screenshots/pin-that-many-use/narrow-boxes-after.jpg) (the second milestone's still). After: [names-whole-narrow.jpg](../../Screenshots/pin-that-many-use/names-whole-narrow.jpg): `Entities`, `Framework`, `Providers`, `Security`, `Utilities` whole, each box about a fifth wider. On DNN Platform after Fit ([names-whole-dnn.jpg](../../Screenshots/pin-that-many-use/names-whole-dnn.jpg)) the names already stood whole or broke at their seams (`DotNetNuke. / Web.Mvc`), and nothing changed in width.

### What the cue would count if it counted what the pin has

[cue.mts](cue.mts) explores a pin in Node with every card and folded and reads the ranking's back edges, the references that run against the left-to-right order before any layout; [cuepage.mts](cuepage.mts) reads the 3D button's cue on the page.

| Pin | Every card: cards, references between them, back edges in the ranking | Folded: the same | The cue on the page, every card / folded |
| --- | --- | --- | --- |
| `branch-renderer.ts` | 33, 529, 13 | 5, 26, 0 | "8 connections run backward" / dark |
| `types.ts` | 93, 1,566, 10 | 16, 125, 0 | not read |
| `pathfind.ts` | 20, 236, 0 | 10, 68, 0 | not read |

- **It is knowable from the graph, without the every-card layout.** The exploration with every card, ranking included, takes 21 to 40 ms in Node (median of five); the cost is not there. What took 60 to 165 s on `types.ts` was the every-card picture's layout and continuing search.
- **It is not the same number.** The ranking's back edges (13 on `branch-renderer.ts`) are what the ranking leaves returning before the order step and the search choose the picture; the cue counts what the drawn picture returns (8). Counting what the pin has would light the cue on the folded picture with the ranking's number, which no picture drawn shows.
- **So the question for the owner:** with folders closed by default, should the 3D button say "this pin's neighbourhood has returning connections" (known in tens of milliseconds, a number no 2D picture draws), or "this picture draws returning connections" (as now, dark on most folded pins)?

## Fourth milestone, the same day: the folded picture's own browser cases

The cases the brief ranked were written on a new sample that does not grow, `tests/integration/programs/typescript/shelf` (served at `/samples/shelf/`): its `src/commands/core/registry.ts` is joined to 32 files, so its default picture is folded, with every part of the fold in one frame (the pin's folder's three cards, `src/commands` with seventeen commands among its cells, six closed boxes, one two folders deep, one at the scan root, one name that breaks between its words and one that is a single long word). No fixed sample had a file joined to more than 12. The pictures are [m4-shelf-before-kept-band.jpg](../../Screenshots/pin-that-many-use/m4-shelf-before-kept-band.jpg) and [m4-shelf-after-kept-band.jpg](../../Screenshots/pin-that-many-use/m4-shelf-after-kept-band.jpg).

### Two faults of the fold the sample showed, mended at their cause

- **A folder counting joined files was collapsed away.** `src/commands` holds no card of its own, only the pin's folder `core`, so the bands' single-child collapse (directory-bands.ts) folded it into `core`: its seventeen commands, among its cells and counted on its line, were drawn and counted nowhere. A directory whose line counts joined files or folds back those asked for is now kept as a band of its own (`kept`, from branches.ts through branch-order.ts). The hub oracle in branches.test.ts now also asks that every such directory is a band of the ordered picture; it fails without the mend ("src/commands, which counts joined files, is drawn").
- **A landing stood among its counted folders with no line to any.** The fold treats the subject landed on as a pin, but the conduits to the closed folders stood at rest only for pins: after a search's landing, the six boxes had counts and no conduit. The exploration now carries the files it folded around (`foldedAround`, set only when something was folded), and their conduits stand at rest.

### What each new case protects, and how it was seen to fail

One scratch build broke six things at once, each case's own, and the cases were run on it (then the breaks were taken out and the cases run again on the mended build, all passing):

| Case | Broken | Seen to fail with |
| --- | --- | --- |
| wire-answers: a folder's count under a wire's reach takes the pointer, opening and folding back | the counts taken out of what stands before a wire (wire-answers.ts) | "no wire's words while the pointer rests on a closed box's count": `help.ts uses registry.ts`, the laid wire's words |
| zoom-looks: no name of a card or a closed box is a fault, none breaks inside a word, every look | a closed name's seams, and its box's floor, made every character | `internationalization drawn ["internationalizat","ion"]`, presses 3 to 6 |
| hidden-file-cells: a folder's joined files among its cells and counted on its line beside the closed boxes | `kept` off | "src/commands drawn, its line its own": null |
| local-map-overview: each card's pairs and conduits, one each way, end to end, and back in | `foldedAround` off | no conduits at the connections look |
| first-draw-pricing and search-adoption-pricing, the shelf's folded picture | the kept answers priced a counted line a pixel taller | 392 differences in each |

The wire case lays a wire's route over the count: as drawn, on the shelf and out to the overview and after each count's press, no count or folder line stands in a wire's reach. What joins the pin to a closed folder is a conduit, which takes no pointer, and the few wires between cards keep to the pin's folder. With three more of the shelf's files pinned and `tests`' count pressed, the More of `tests/commands` did stand in one.

### Seen and not mended

- **A narrow folder with a long name loses its fold-back.** `internationalization`'s count pressed draws its one file, and the folder's line, one card wide, holds the name cut ("internati…") and More, and no "−1": the only press that folds it back is not drawn.
- **The lab's twin of closed folders is not built.** The lab still models every card only.
- **`force-graph-pressable` on the owner's picture in Flow** is the product's settle and the case's reloads together. The 3D picture is built in about 13 s, then stays `aria-busy` while the motion settles: 53 s and about 800 substeps in one probe, over 65 s in another, and over the case's 120 s in the suite. The case loads the picture afresh before every bubble it walks.

## Fifth milestone, the same day: the census, the first moves, two mends and a question

- **The census** of the 2D cases that stand on this repository's growing map is [census-2d-cases.md](census-2d-cases.md): 194 cases, 175 of them incidental.
- **Moved:** `wire-answers`' "everything of a card takes the pointer before a wire's reach does" now stands on the shelf sample with every card asked for. It was seen to fail there with a card's own controls taken out of what stands before a wire.
- **Tried and left:** `wire-answers`' "the hand's spot is gone when the picture moves". On the shelf, both of its zoom presses from the arrival change the look, and a press that changes the look moves a card's held parts. So the camera alone no longer says where a control goes, and the case cannot be read there.
- **The fold's kept folder under a membrane depth** (Tuning's lever) was cut away again: the depth truncated every file's membrane above it. A kept folder between the cut and a file is now that file's membrane (`membraneDirectory`). The unit case walks the depths 0, 1, 2 and none, and failed before the mend ("src/commands, which counts joined files, is drawn: expected [ 'src' ]").
- **`force-graph-pressable`** now loads the picture again only after a press that changed it. The owner's picture in Flow still does not finish inside a hold: a reload after a changing press waited out its 120 s for the picture to come to rest. Flow's settle is the 3D renderer's, given to `layouts`.

### The narrow folder's fold-back, four stills on the shelf

`internationalization`'s count pressed draws its one file. Its folder's line, one card wide, cannot hold the name, the "−1" and More together.

| Still | What it shows | What it gives up |
| --- | --- | --- |
| [as built](../../Screenshots/pin-that-many-use/m5-fold-back-a-as-built.png) | "internati…" and More | the only press that folds the part back, and any sign that the folder shows only its connected part |
| [the count kept, the name given up first](../../Screenshots/pin-that-many-use/m5-fold-back-b-count-kept-name-cut.png) | "inter…", "−1" and More | four more letters of the name, which More's Copy name, the title and the ancestry still say |
| [the line grown](../../Screenshots/pin-that-many-use/m5-fold-back-c-line-grown.png) | "internationalization", "−1" and More, past the membrane's right edge | the membrane as the line's bound: here the gutter is empty, but a folder beside it would have its line run over its own |
| [the fold-back in More](../../Screenshots/pin-that-many-use/m5-fold-back-d-fold-back-in-more.png) | "internati…" and More; More's menu opens with "Fold connected (1)" | the count as a press you can see: the picture no longer says the folder shows only part of itself, and the press takes two acts |

The recommendation is the count kept and the name given up first, on a folder whose count folds back. That count is the only way back and the only sign of the state the folder is in, while the name is said in three other places. Elsewhere the name still leads. None of these is built.

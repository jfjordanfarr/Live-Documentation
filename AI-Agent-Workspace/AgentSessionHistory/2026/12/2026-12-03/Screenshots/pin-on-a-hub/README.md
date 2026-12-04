# A pin that many files use: the Pin That Many Use trial

Historical record of 2026-12-03, not kept current. These are stills of Tuning's **Pin That Many Use** choice set to "Folders, counted, past two dozen", a trial that is off by default (`foldHub` in `packages/explorer/src/client/views/localView/branches.ts`). Each still is 1280 by 800, JPEG at quality 90.

The sites were built with `live-docs:visualize --from-stored-form` from the scans the other builders made that day: dbatools at `067b215bf843`, and DNN Platform at `9bc6b06f4f15`. The page was opened at an address with the file pinned and the trial set. Today's pictures of the same pins are in [the strangers builder's probe](../../Probes/pin-on-a-hub/README.md): 223 cards and 4.0 to 6.6 s frozen for `Get-DbaDatabase.ps1`, and about 650 users and 246.8 s frozen for DNN's `Globals.cs`. They were not drawn again here.

| Still | What is seen |
| --- | --- |
| [dbatools-getdbadatabase-trial-fit.jpg](dbatools-getdbadatabase-trial-fit.jpg) | `public/Get-DbaDatabase.ps1` pinned, after Fit. Two cards: the pin inside its folder `public`, whose handle line holds the folder's other files as cells; and `dbatools.psm1`, which the pin uses, at the scan root. Three closed folders, each with its count at its foot in the key's colours: `tests` "+113" in the using colour, `.github` "+5" in the using colour, and `private` "+2" in the using colour beside "+5" in the offering colour. |
| [dbatools-getdbadatabase-trial-pressed.jpg](dbatools-getdbadatabase-trial-pressed.jpg) | The same after a press on `.github`'s "+5". `.github` now stands open around the part that connects: its own files as cells on its handle, and `scripts` closed inside it with its "+5". `tests` and `private` keep their counts. |
| [dnn-globals-trial-fit.jpg](dnn-globals-trial-fit.jpg) | DNN's `DNN Platform/Library/Common/Globals.cs` pinned, after Fit. Eight cards: the pin and the files in its own folder and its ancestors that the budget of 24 allows. Thirty closed folders around them, each with its counts. After Fit the picture is the shape of the tree around the pin. The names are about 2 px tall there, and readable at the reading zoom. |
| [dnn-globals-trial-pressed.jpg](dnn-globals-trial-pressed.jpg) | The same after a press on the first count, `Common/Extensions` "+1": one more card, `HttpContextDependencyInjectionExtensions.cs`, and one folder fewer. |

**The numbers, from a loaded machine (load 38 on 20 threads), so the times are soft.** Root will take the deciding times on the quiet machine after the gate. Counts, from navigation:

| Pin | Cards today | Cards, trial | Closed folders, trial | Longest task, trial | Standing, trial |
| --- | ---: | ---: | ---: | ---: | ---: |
| dbatools `Get-DbaDatabase.ps1` | 223 | 2 | 3 | 304 to 472 ms | 3.5 to 3.9 s (page load included) |
| DNN `Globals.cs` | about 650 (frozen 246.8 s) | 8 | 30 | 2,862 ms | 7.3 s (page load included) |

**N, measured by what is read after Fit.** Today's pictures of dbatools pins with 8, 12, 16, 24 and 32 connected files were opened and fitted at 1280 by 800, and the cards' names measured as drawn:

| Connected files | Name drawn after Fit | Longest task (page load included) |
| ---: | ---: | ---: |
| 8 | 5.0 px | 1,802 ms |
| 12 | 4.7 px | 1,902 ms |
| 16 | 4.2 px | 2,152 ms |
| 24 | 3.2 px | 2,017 ms |
| 32 | 2.1 px | 2,441 ms |

At none of these is a name readable after Fit. On dbatools the picture's width after Fit is set by the encasing folder `public`, whose handle line draws its 700 files as cells, not by the cards. So on dbatools this measure does not tell one N from another. The pins to measure N on are ones whose folders are small, such as this repository's. The longest tasks here include the page's own load of a 7 MB data file, so they do not separate the cost of the cards either.

What the builder sees:
- **On dbatools the trial answers "what is this used by" in five seconds:** 113 test files, 5 files in `.github`, 2 in `private`. "+5" in the offering colour says the pin itself uses five files in `private`. The press reads as "open the part that connects".
- **On DNN** the picture is the tree around the pin, readable at the reading zoom. Thirty folders with counts is many to scan, but each says where the users are and how many.
- **Not yet done** at this point (both done the same night, below):
  - In the pin's own folder, the connected files are not yet told from the rest by fading the rest.
  - The pin's lines to the closed folders are not drawn at rest.

## The same night: counts true, cells faded, lines at rest; this repository's `types.ts`

Root's review of the stills above found one false thing. On dbatools the pinned card said "221 connections hidden by filters", but no Display filter hid them: the trial had folded them into the cells of `public`, the pin's own folder, which counted them nowhere.

What changed:
- **A link to a file the trial folded** is now counted on that file's folder and not as hidden. The card's line counts only what a Display filter hides.
- **A folder whose connected files the budget leaves among its cells** counts them on its handle, by side, in the key's two colours, with the same Open Connected press as a closed folder. The pin's own folder is the usual case.
- **Among a folder's cells,** the connected ones stand out and the rest fade.
- **A pinned file's conduits** to the closed folders stand at rest under the trial.

| Still | What is seen |
| --- | --- |
| [repository-types-today-fit.jpg](repository-types-today-fit.jpg) | `packages/explorer/src/shared/types.ts` pinned today, after Fit: 67 connected files, each a card, across `client`, `tests/e2e`, `src` and more. The names are about 5 px tall, unreadable, and the wires are a sheaf. |
| [repository-types-trial-fit.jpg](repository-types-trial-fit.jpg) | The same pin under the trial, after Fit. Two cards are readable at full size: the pin, with its eight types and their descriptions, and `graph.ts`, which it uses, in its own folder `shared`. Below them stand the closed folders `client`, `scripts` and `tests`, each with its count, and the pin's conduits to them run at rest. The counts at a box's foot are drawn at the card text's 11 px while the folder names are held larger, so after Fit the counts are small ("+50", "+12", "+4"). That is a finding, not yet mended. |
| [repository-types-trial-hovered.jpg](repository-types-trial-hovered.jpg) | The same with the pointer on the pin. It looks the same as at rest, since the pin's conduits to `client`, `scripts` and `tests` already stand at rest under the trial. |
| [repository-types-trial-pressed.jpg](repository-types-trial-pressed.jpg) | After a press on `client`'s "+50": `client` stands open around its connected part. Its `types.ts` and `graph-helpers.ts` are cards, its `history` and `bootstrap` folders stand closed with their counts, and the pin's wires reach the new cards. |
| [dnn-globals-trial-arrival.jpg](dnn-globals-trial-arrival.jpg) | DNN's `Globals.cs` under the trial as a person meets it, before any Fit: the pinned card at reading size, its rows of overloads, and the cards the budget allows beside it. Redrawn tonight, replacing the earlier stills of this pin. |
| [dnn-globals-trial-fit.jpg](dnn-globals-trial-fit.jpg) | The same after Fit, filling about a third of the frame. The cause is named below. |
| [dnn-globals-trial-pressed.jpg](dnn-globals-trial-pressed.jpg) | After a press on the first count. |

**Why Fit on DNN fills a third of the frame.** At the farthest look the 2D map draws files only, without their rows. But Fit frames the picture as it would stand with every card's rows: `rowsFrame` in `overview-files.ts` widens and heightens the frame by the rows picture's extra size, `stage.rowsPicture`, from `rowsPictureOf` in `branch-renderer.ts`. That is the 2026-11-13 rule, so that a second press of Fit changes nothing. `Globals.cs` has well over a hundred rows, so its rows picture is several times taller than the files-only picture, and the files-only picture stands small inside that frame. The trial does not cause this; any pinned card with many rows does it. The rule is the overview look's and the camera's (`overview-files.ts`, `controller.fitWhole`), not the cards'. One mend is for Fit to frame the rows picture only when the frame it chooses is at the reading look, where the rows are drawn.

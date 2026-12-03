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
- **Not yet done:**
  - In the pin's own folder, the connected files are not yet told from the rest by fading the rest.
  - The pin's lines to the closed folders are not drawn at rest.

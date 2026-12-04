# Pin That Many Use as the default: before and after

Historical record of 2026-12-04, not kept current. Stills of the 2D map at 1,280 by 800, JPEG at quality 90, taken by the driver in [the probe](../../Probes/pin-that-many-use/README.md) on a loaded machine. "Before" is the trial as it stood on 2026-12-03 (`2b6ea2b3e`, the trial asked for); "after" is this branch, where it is the default. The sizes are read from the page: a name's or a count's rendered size, and a count's press area on the screen.

| Still | What is seen |
| --- | --- |
| [types-before-arrival.jpg](types-before-arrival.jpg) | This repository's `packages/explorer/src/client/types.ts` pinned, before, as the arrival leaves it: the pinned card at the connections look, `history` closed at the top left with its "+3" at the box's foot, 8 px tall. |
| [types-before-fit.jpg](types-before-fit.jpg) | The same after Fit, before: the picture a quarter of the frame's width and a fifth of its height in the middle, every name about 2 px tall, every count 2.3 px. Fit framed the picture as if `types.ts`'s sixty rows were drawn. |
| [types-after-arrival.jpg](types-after-arrival.jpg) | After, the arrival: the same picture; `history`'s "+3" now beside its name, at its size (9.5 px), pressed over 27 px down. |
| [types-after-fit.jpg](types-after-fit.jpg) | After Fit: the picture fills the frame's width at the overview look's nearest zoom. Every file name and folder name reads at 13.3 px, and every count beside its folder's name at 13.3 px, pressed over 24 by 25 px or more: `scripts +9`, `tests +20`, `shared +1`, `history +3`, `panels +9`, `persistence +6`, `views +34 +1`. `views`' box is too narrow to hold its counts beside its name, and they stand on the line after it, below the box's edge. |
| [dnn-after-arrival.jpg](dnn-after-arrival.jpg) | DNN Platform's `DNN Platform/Library/Common/Globals.cs` (about 650 users), after, the arrival: the pinned card at reading size with its rows; the folders beside it at the frame's edges. The day before's arrival is [dnn-globals-trial-arrival.jpg](../../../2026-12-03/Screenshots/pin-on-a-hub/dnn-globals-trial-arrival.jpg). |
| [dnn-after-fit.jpg](dnn-after-fit.jpg) | After Fit: the tree around the pin fills the frame's height. Every folder is named and counted, the names at 13.3 px, the counts 10.7 to 13.3 px, each pressed over 20 to 28 px across and 23 to 25 down. The day before's [dnn-globals-trial-fit.jpg](../../../2026-12-03/Screenshots/pin-on-a-hub/dnn-globals-trial-fit.jpg) filled a third of the frame with names about 2 px tall. **A fault remains**, at the right: `Entities`, `Services` and `Utilities` stand in narrow boxes that hold neither their counts beside the name nor a line for them under it, and the counts stand on the line after, below the box, where `Entities`' "+69 +15" lies over `Services`' name. |
| [types-after-pressed.jpg](types-after-pressed.jpg) | After Fit, `views`' "+34" pressed: `views` stands open around the part that connects, `localView` closed inside it with "+19", the connected files as cards. Its line counts what the press opened, "−34 −1", the press that folds it back. **A fault:** to make room for the counts the handle cut its own name to "v." Taken while the continuing search still ran (it ran past 90 s, load average about 25), so the picture had not settled. |
| [dnn-after-pressed.jpg](dnn-after-pressed.jpg) | DNN after Fit, `Common/Utilities`' "+10" pressed: `Utilities` opens around its connected files (`AssemblyVersions.cs`, `FileSystemUtils.cs`, `PathUtils.cs`, `UrlUtils.cs`, `HtmlUtils.cs` and more), its line "−10 −8" with its other files as cells; the camera stayed, and the picture moved under it. The search also ran past 90 s. |
| [n20-every-card-arrival.jpg](n20-every-card-arrival.jpg) | For the number N: `pathfind.ts`, 19 connected files, every card, the arrival. 15 of the 20 cards stand in the frame, every name readable; the rest are beyond its edges. |
| [n40-every-card-arrival.jpg](n40-every-card-arrival.jpg) | `core.ts`, 40 connected files, every card, the arrival: 18 of 41 cards in the frame. |
| [n40-every-card-fit.jpg](n40-every-card-fit.jpg) | The same after Fit: all 41 in the frame, no name readable (7.1 px). |

What the builder sees, as a stranger who will not squint:
- **After Fit the picture now reads.** On both pins every folder's name and its count can be read at a glance, and the count in the using colour says "this many files here use it" before anything is pressed.
- **The two acts are told apart by place and colour,** the folder's name in the name's own colour and the count as a coloured figure at the line's end; whether a stranger reads the figure as a button is not tested.
- **The narrow boxes' counts are a fault,** above. Their fix is a second line's room in a box that has counts, which is a change of the layout's box heights; not built.

## The second milestone, the same day

| Still | What is seen |
| --- | --- |
| [narrow-boxes-before.jpg](narrow-boxes-before.jpg) | The hub case's program with `src/app`'s folders named as DNN Platform's, its "+100" pressed, after Fit, on the code before the mend. The handle cuts `core` to "c…" beside its "+120"; `Entities`, `Modules`, `Providers`, `Utilities`, `Framework` and `Security` stand their "+10" below their boxes. |
| [narrow-boxes-after.jpg](narrow-boxes-after.jpg) | The same after the mend. `core` is whole and its "+120" is a figure, not a pill: its 120 users are its own, more than sixteen, and a press would draw nothing more. Every "+10" stands inside its box, on the line after a name broken onto two lines where the box is narrow; the boxes that count are taller. `src/app` says "−100", the press that folds it back. |
| [dnn-after-fit-counts-inside.jpg](dnn-after-fit-counts-inside.jpg) | DNN Platform's `Globals.cs` after Fit, after the mend: every count inside its box, none over a name. `Services` keeps "+105 +9" under its name; `Entities` has given its "+69 +15" way, wider than its box at the floor. |

## The third milestone: names whole

| Still | What is seen |
| --- | --- |
| [names-whole-narrow.jpg](names-whole-narrow.jpg) | The hub case's program, `src/app`'s "+100" pressed, after Fit, with the names mend. Where [narrow-boxes-after.jpg](narrow-boxes-after.jpg) broke `Entitie / s`, `Modul / es`, `Provid / ers`, `Securit / y`, `Utilitie / s`, `Frame / work`, every name stands whole on its line, each box as wide as its name needs at the floor's size; every "+10" inside its box. |
| [names-whole-dnn.jpg](names-whole-dnn.jpg) | DNN Platform's `Globals.cs` after Fit with the mend: names whole or broken at their seams (`DotNetNuke. / Web.Mvc`, `Extension / Points`), the picture as before. |

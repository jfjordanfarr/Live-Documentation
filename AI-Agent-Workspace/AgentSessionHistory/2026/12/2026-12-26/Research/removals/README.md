# What the product can lose

A plan for the day of removals, December 26, 2026. The owner: "A great audio engineer EQs primarily by cutting rather than boosting." A fresh reader went through the code by its imports and looked for what nothing needs; the root chose the order. Nothing here is cut yet. Line numbers are those of commit `1a6f749e4`.

## What the number is made of

217,503 lines of TypeScript, styles and HTML in `packages` and `scripts`, without tests. All of it is kept by hand: no generated or copied-in files were found.

| | Lines | Of them comment |
| --- | ---: | ---: |
| Explorer, TypeScript | 108,871 | 17,697 |
| Explorer, styles and HTML | 13,371 | 911 |
| Engine | 59,304 | 12,420 |
| Generator and stored form | 11,082 | 1,827 |
| Command line | 7,556 | 976 |
| Our own tools, not the product | 17,319 | 3,039 |

**A correction.** The root had told the owner that Tuning is where the weight is, with 53 sliders and 17 menus. There are 15 menus besides the palette, and all 53 sliders together are about 850 lines. Losing trials will not make the product small. What can be cut now without anybody missing it is about 8,000 lines, 4%, and more than half of that is comments. What makes a real difference is finishing a replacement already begun.

## The order

| | What goes | Lines | What leaves the screen |
| --- | --- | ---: | --- |
| 1 | **The older 2D renderer.** It still draws the grid of a folder, a path, and Show Connections. Draw those three in the new form first; then 8,378 lines are reached by nothing, with 17 of Tuning's controls that act on nothing else. About 900 lines must be written anew. | ~7,500 | The older look of a path and of a folder's grid |
| 2 | Accounts of past days inside comments. The reason stays, the story of how we came to it goes; it is in the archive. | ~4,700 | Nothing |
| 3 | Code that only its own tests reach (`connection-geometry.ts:31-152, 348-435`, `directory-conduits.ts:470-584`, `branch-order.ts:899-958`, `coreUtils.ts:193-225`, `discovery.ts:32-75`, `moment-files.ts`, `leftUnlinked.ts`) | ~1,170 and its tests | Nothing |
| 4 | Two tools of ours used on one day each (`scripts/layout-lab`, `scripts/contact-sheet`) | ~1,500 | Nothing |
| 5 | Four trials whose end the owner agreed to on [December 5](../../../2026-12-05/2026-12-05.1.record.md#L1194): Scan Growth, Scan Pace, Direction Marks, While Moving | ~670 and ~300 of tests | Four menus in Tuning |
| 6 | Four 3D lights that lost on December 16, with their blur. Clear glass and the bounce stay. | ~630 | Nothing: only a hidden switch showed them |
| 7 | The same code twice (`adapters/css.ts:87-228` and `adapters/html.ts:131-272`, three checks in `scripts/slopcop`) | ~380 | Nothing |
| 8 | `Way Down` and its `Folder Alone`, once the owner has used the new way in | ~60 | One menu |
| 9 | Eight dials that no control and no link sets (`rankingPull`, `rankingTie`, `orderSweeps`, `orderSeed`, `crossingCost`, `membraneNeck`, `membranePadding`, `membraneDepth`) | ~75 | Nothing |

**How the day goes.** 2 to 9 in one sweep, each a commit of its own, with the same pictures before and after and the browser tests between. 1 is a piece of work and not a sweep: a path drawn in the new form is already the third thing on [the list](../../../../../../Memory/direction.md#chosen-on-december-26).

**Waits for the owner's eye:** roads (343 lines, off); marbles (~340: they called Off "superior", and the December 5 list kept them as a preference); Aurora Night, Rosewood Jade and Paper (188 lines, still called trials); comparing two rows (646 lines, a working ability). `Twins: Off` and `Chamber: Off` have no ruling and are little code.

**A check that asks for a picture we no longer draw.** `AGENTS.md` has every spatial change run `static-audit.ts`. Run on this day it failed 3 of its 19 questions, none of them about the day's changes: it wants a link's three pinned files whole in the window, while a link opens close enough to read, and it calls a card empty that far out shows its name alone. Decide on that day what it should ask, or let it go.

**Not read:** dead branches inside the largest functions, the language readers, the history and printing. "Nothing leaves the screen" comes from reading which code the default page reaches; each cut is to be looked at.

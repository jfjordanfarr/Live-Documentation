# The gate of December 2, red in forty-two browser cases: whose they are

Historical record of 2026-12-02 and the first hour of 2026-12-03. It describes the suite as it ran that night and is not kept current. No product code and no test was changed for it.

## What ran

- **The day's gate,** on `day/2026-12-02` with the sources of `6d810ab0c`: `npm run safe:commit` passed; the browser stage, `node scripts/browser-lane.mjs --label gate --max-seconds 5400 -- node scripts/e2e-passes.mjs`, held the lane for 4,066 s and ended 820 passed, 42 failed, 7 skipped in its first pass and 4 of 4 in its second. The forty-two, each with its first error line: [failures.txt](failures.txt).
- **The same fourteen spec files at December 1's tip,** `29e19edb3`, in a builder's worktree, built there (`npm run build`, `npm run live-docs:visualize`, `npm run e2e:bundles`) and run in one hold of 735 s: 123 cases, 41 red and 82 green. Each of the 41 fails with the first error line it has in the gate ([the list](first-errors-at-december-1.txt)).
- **The same fourteen at `main`,** `23344675d`: 123 of 123 green, in 12.7 minutes.
- **One case eight more times at each of the three commits:** `local-map-path.spec.ts:233`, "a direct file link starts in the directory-aware layout: /". Red 2 of 8 at `23344675d`, 4 of 8 at `29e19edb3`, 1 of 8 at `6d810ab0c`.

## What it says

- **Forty-one of the forty-two are December 1's pass** (`e6c9c5a8e`): green on `main`, red at that pass's tip with the gate's own errors. That pass was run on its day against nineteen targeted specs and never against the whole suite, and it touched three browser specs.
- **None is December 2's.** No case is green at December 1's tip and red in the gate.
- **One fails now and then at all three commits** (`local-map-path.spec.ts:233`): the map's first placed card has not appeared within the case's five seconds on the repository's bundle, whose green runs take 9.5 to 11 s in all. It is older than both days.

## The forty-one, by cause

Every cause is in `git diff 23344675d 29e19edb3`. "Sure" is tied down by the error's own numbers or by the code; "a reading" was inferred and not isolated, since isolating wants a trial revert of single rules, which this measurement did not make.

| Group | Cases (numbers as in failures.txt) | Cause | Kind |
| --- | --- | --- | --- |
| A row's and a header's controls raised to 24 px | 1, 4, 5, 6, 7, 8, 42 sure; 39, 41 a reading | `local.css`: `.symbol-row .local-symbol-read`, `-pin`, `-more` from 17 px to a 24 px box with `margin-block: -3.5px`; `.local-card-actions button` to 24 px with `--action-size` left at 20; `.type-badge:is(button)` to 24 px high with an 11 px font. The errors' numbers are the difference: "3.5 px outside its row" is (24 − 17) / 2, and in case 42 a control drawn at 44.3 px is 31.4 × 24 / 17, the look change's held scale still assuming 17. | The size was a knowing change (the 24 px rule of 2026-12-01). The product now breaks two standing rules of the visual foundations that the pass meant to keep ("so card boxes and `--foot-gap` never inflate", its record): a box never changes size with the zoom, and held sizes step by 1.2 and stay within four fifths. |
| The layout lab's mirror not brought along | 16 to 25, 28 to 31 (fourteen), sure | The same controls. `scripts/layout-lab/capture.ts` reads a row's controls by their drawn box, now 24, where the page flows them at their margin box, 17; `card-model.ts` then takes the larger. The lab's card is 7 px taller than the page's throughout. | A mirror of the page's layout that the pass did not touch. |
| A card's box differing by 11 or 12 px with the state it is measured in | 32 to 36, a reading | Likeliest the pass's enlarged hit areas at the farther looks in `local.css` (`.local-file-name`'s `--title-hit-extra`, `.symbol-label::after` reaching to `--row-held-h`, the disclosure's and the reveal's `::after`), acting through the card's measurement or `--foot-gap`. Seen on cards with an Internals row. | Breaks "a box never changes size with the zoom". |
| Names and kept lines at the connections look | 2, 3, 9 to 13, 40, a reading | Either the first group's wider controls and badges narrowing the name, or the title's enlarged hit area at the middle and far looks. | The same two rules. |
| The sidebar's count line | 15, sure | `index.ts`: the groups and the files alone became optional and are said only on the unpinned overview. | A knowing change ("accurate HUD count when pinned", the pass's record); the case's pattern was not brought along. |
| A pin in 3D steers the camera | 14, a strong reading | `forceGraphView.ts`: a new framing when the pins go from none to one with no directory open, which is the case's step. | A knowing change ("camera auto-frame on pin from overview"), against the Explorer design's sentence that the subject, the pins, the evidence and the camera's frame are separate. |
| The 2D camera | 26, 37, 38, a reading | Candidates in `pan-zoom.ts` (the logarithmic interpolation, outside translations added into a move's start, the wheel's duration) and `controller.ts` (the zoom floor under files only, a sole opened directory's fit, a directory's pan). | Case 37 breaks the interaction rule that after a press inside the 2D map the camera holds what was pressed; 26 and 38 are the specs' own invariants. |

## What it asks for

Nothing reaches `main` until these are green, and none of them is flaky but the one. Each group wants a ruling before a mend: where the product breaks a standing rule it is the product that is mended; where the pass knowingly moved something (the count line, perhaps the pin's framing) the case and its rule move together or the change is taken back; the lab is brought along with the page. The first two groups, twenty-three cases, have one cause: a control whose press area was enlarged by enlarging its box, where the pass's own later mend for a symbol's name and a disclosure (an empty box of no height laid behind) leaves the box alone.

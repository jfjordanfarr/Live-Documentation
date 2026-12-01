# Moonlit Ink as the default palette: what a first visitor now sees

This is a record of 2026-11-30. It is historical, not a current document.

*The root's note, 2026-12-01, 00:27 UTC.* The change these pictures show is built and not merged: it stands on the builder's branch at `ba5871cf1`, and the day's branch and `main` still have Graphite Vivid as the default. Under Moonlit Ink one browser case is red every time, for the palette's own colours ("The tests' ring against the documented edge", below), and the mend is a change of colour, which the owner has asked be made across a palette as a whole and not one colour at a time ([Turn 2](../../2026-11-30.1.record.md#turn-2)). The pictures and this list are filed here for their eye; the choice is put to them.

Pictures taken by the palette builder for [Turn 5 of the day's record](../../2026-11-30.1.record.md#turn-5), where the owner wrote "Oh and let's make Moonlight Ink the default color palette". They show the product as built in that work: `DEFAULT_PALETTE` is `moonlitInk`, and no colour of any palette changed. Every view is drawn twice, once as a first visitor gets it (no saved settings, so the default, Moonlit Ink) and once with Graphite Vivid, the default until that day, saved as the viewer's choice. The two are the same build; only the palette differs.

## How they were made

After `npm run build` and `npm run e2e:bundles`, each run through the browser lane, at 1,440 by 900:

- **The contact sheet** (`scripts/contact-sheet`), in folders `moonlit-ink/` (no `--palette`) and `graphite-vivid/` (`--palette graphiteVivid`):
  - [repository/](repository/): this repository's Explorer, `--preset repository --pin packages/explorer/src/client/palette.ts`. `palette.ts` is both test-backed and documented. The bundle has no history, so it draws no history view.
  - [estate/](estate/): the estate sample, `--preset estate`.
  - [history-sample/](history-sample/): the scripted history sample, `--pin src/app/main.ts --dir src`, for the history's Dim and Glow.
  - Each folder's `sheet.png` puts its views on one page.
- **[capture.mts](capture.mts)**, for what the sheet does not draw:
  - [subject-and-pin/](subject-and-pin/): `palette.ts` as the subject and `types.ts` pinned, at the connections look (the arrival), the reading look (four presses in) and the overview (fourteen presses out).
  - [scanning-page/](scanning-page/): the single-file scanning page before a folder is chosen. It draws in the default palette the build wrote into it. Its Graphite Vivid picture had that palette's colours set on its root, as the Explorer sets a chosen palette.

One check of storage is in the pictures themselves. Under Graphite Vivid the Tuning heading carries the count 1, a departure from the default. Under Moonlit Ink it carries none.

## What I see, judged uncharitably

The worse first.

| Where | Moonlit Ink, as a first visitor now sees it | Graphite Vivid beside it |
| --- | --- | --- |
| **3D, a file's kind at a glance** ([repo start](repository/moonlit-ink/3d-start.png) / [GV](repository/graphite-vivid/3d-start.png), [Structure with docs](repository/moonlit-ink/3d-structure-docs.png) / [GV](repository/graphite-vivid/3d-structure-docs.png), [estate Structure](estate/moonlit-ink/3d-structure-docs.png) / [GV](estate/graphite-vivid/3d-structure-docs.png)) | **Not told at a glance.** Implementation (`#a8d2ff`) is a pale ice blue that reads as pale steel grey on the near-black ground. Tests (`#b686c9`) are a dusty lavender of nearly the same lightness, so the big `tests` cluster reads as one pale mass with a pink tinge. Documents (`#fef4e1`) read as white. Measured: implementation stands 16.1 from the grey skin and 16.9 from the white wire. A document stands 4.1 from the white wire (OKLab × 100). The estate, all implementation, looks grey rather than blue. | Blue, green and purple are three clearly different hues. A test cluster is green at any distance, and the documents in `AI-Agent-Workspace` are a purple cloud. |
| **The documented edge beside the selection** ([2D pinned](repository/moonlit-ink/2d-pinned.png) / [GV](repository/graphite-vivid/2d-pinned.png), [subject at connections](subject-and-pin/connections-moonlit-ink.png) / [GV](subject-and-pin/connections-graphite-vivid.png)) | **One white frame.** The subject `palette.ts` wears the selection's `#dfe5ef` and the documentation's `#fef4e1` side by side, and they read as one thick white edge (6.5 apart). Every other documented card wears the same ivory edge, so a documented card looks selected: `types.ts`, `local-storage.ts` and `controller.ts` look as chosen as the subject. In the folder grid ([three presses out](repository/moonlit-ink/2d-directory-out-3.png)), `safe-to-commit.mjs`, documented and untested, has the brightest frame on the screen. | The subject is silver and documented cards are purple (28.9 apart). The subject is the only silver card. |
| **The tests' ring against the documented edge** ([reading look](repository/moonlit-ink/2d-directory-reading.png) / [GV](repository/graphite-vivid/2d-directory-reading.png), [overview](repository/moonlit-ink/2d-directory-out-full.png) / [GV](repository/graphite-vivid/2d-directory-out-full.png)) | The lavender ring is faint beside the ivory edge. At the farthest look the ring stands 3.5 to 1 against its wash, and the edge 14.9 to 1 against its card. The test-backed fact is the quieter of the two, the opposite of the owner's "Epic Item" ranking of November 24. `backing-marks.spec.ts` fails on it. | Ring and edge are equals, by design (the root's review of 2026-11-27). |
| **Kinds in the closed directories' cells** ([reading look](repository/moonlit-ink/2d-directory-reading.png) / [GV](repository/graphite-vivid/2d-directory-reading.png)) | The cells are grey-blue and grey-lavender dots. The two kinds are told apart only up close, and implementation (`#a8d2ff`) stands 7.3 from the "one grey" of the grey cells. | Blue and green dots, plainly two kinds. |
| **Amber warnings and the gold of change** ([3D button at reading](subject-and-pin/reading-moonlit-ink.png) / [GV](subject-and-pin/reading-graphite-vivid.png), [history Glow](history-sample/moonlit-ink/history-glow.png) / [GV](history-sample/graphite-vivid/history-glow.png)) | The cue and the gold stay apart: 24.7 for full colour vision, 19.0 under deuteranopia, against 19.4 and 15.4 in Graphite Vivid. But Moonlit Ink's cue is coral `#f78b7e`. On the 3D button it reads pink-red, and it stands 2.1 from the error colour `#ff8888`, so the backward cue now looks like an error. No check measures the cue against the error. | The cue is amber-orange, 7.4 from the error. |
| **History, Dim** ([Moonlit Ink](history-sample/moonlit-ink/history-dim.png) / [GV](history-sample/graphite-vivid/history-dim.png)) | The changed files stand bright among the dimmed, as before. They are pale grey-blue where Graphite Vivid's are blue, and the gold rim is as faint in either at this size. | |
| **2D wires and the World Map** ([World dark](repository/moonlit-ink/world-dark.png) / [GV](repository/graphite-vivid/world-dark.png)) | Better or equal. The offering blue is deeper (`#01aafd`) and the dark board is cooler. The light board is identical, since all palettes share it. | |
| **Grounds, text, Knowledge Sources, the reader, the scanning page** ([sources](repository/moonlit-ink/sources.png) / [GV](repository/graphite-vivid/sources.png), [scanner](scanning-page/moonlit-ink.png) / [GV](scanning-page/graphite-vivid.png)) | Better as a first impression. The ink-blue ground is calmer than the graphite and the page reads as one designed thing. Text contrast is unchanged in kind. | Neutral graphite, slightly flatter. |

In short: in 2D, and on every page without a map, Moonlit Ink looks finished and calm, which is what the owner said of it on November 24 ("fabulous in 2D") and 27 ("pleasant to sit in for extended periods"). In 3D a file's kind is not told at a glance, which they also said of it on November 24 ("not quite distinguishable enough to read quickly in 3D"); the refinement of November 25 did not change that enough to see. Besides the open point of November 27, the documented edge reading as the selection, two things are new to me: the test ring is now the weaker of the two marks, and the backward cue has the error's colour.

## Measures behind the pictures

From `palette.test.ts`'s own measure, re-run over the new default on 2026-11-30:

- `shortfalls(MOONLIT_INK)` is empty: every floor the palette test holds is met.
- The marble does not hold under Moonlit Ink. The implementation ball's far tint, used by 7 or more files and using 1 or 2, stands 7.6 and 7.3 from the test glass under deuteranopia (floor 8; 8 of the grid's cases). At the tinted share, 35 of the asset ball's mixes read nearer the test glass than their own. Marbles are off unless a viewer turns them on.

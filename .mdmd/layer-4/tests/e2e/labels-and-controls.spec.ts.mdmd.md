# `tests/e2e/labels-and-controls.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/labels-and-controls.spec.ts`
- File Bytes: 18691
- Generated At: 2026-12-07T05:04:57.157Z

## Authored
### Purpose
The browser checks of the Explorer checklist's item "Labels and controls have room to work" (the October 23 review's findings 8, 11, 14 and 16; built 2026-10-30): in 150-pixel cards every wrapped name breaks only where `seamBefore` allows, read from the characters' own boxes; every count on screen keeps its unit and agrees with it; the toolbar's buttons stand in groups parted by rules with one choice on in each, and the 3D canvas carries no hint; the navigation's three views each carry an icon and the application's name is whole; and the wire tooltip, hovered on a stroke a hover reaches and nothing else, stands clear of every name.

### Notes
Written 2026-10-30 after the pieces were looked at by eye on the built page, under the plan the owner accepted at [Turn 3 of the October 30 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3), where the owner struck the help control from the plan: the hint goes with nothing in its place, since text we author on screen is the last resort. The cards are narrowed through the `cardMaxWidth` lever so that names must wrap on this repository's bundle, where the layout's max-content columns otherwise let every name fit. The stroke to hover comes from `clearStroke` in `force-graph-observation.ts`, shared with the wires spec.

Since 2026-11-12 a case holds a card's connections outside the view to the control they are ([the first-visit review](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md), finding 3), on `packages/explorer/src/client` at 1440 by 900: found by their accessible name, each draws `+N connections`, its name those words and "outside this view", carries the Pin glyph and its title, stands in a one-pixel frame drawn beside its box at the text column's edge, reads at 4.5 to 1 or more in a colour other than the directory line's, and keeps the line's box (an 8 px margin, no padding or border down the page, as tall as the line above); the keyboard's focus thickens the frame in the accent; a press pins the file. That no card's box changed was measured once against the previous commit's build, 138 boxes over nine scenes of this repository and the estate, none different. The toolbar case counts three groups in 2D since the 2D map gained Fit.

Since Flow became Opened Directory's default on 2026-11-13 the connections control's case chooses the grid, in which every card counts all its connections and the keyboard's walk to `detailPanel.ts` was written, and a second case holds the same control's look in Flow, on the cards whose connections are not all drawn. A line's height is compared on the page's grid of 1/64 px, since in Flow the transformed boxes read 12.640609741 against 12.640625.

Since 2026-11-22 the toolbar's case names both buttons of the first group in 2D, the fit and the mirror beside it; it had asked that group for its one button, and the mirror's merge that day made it two without the case being run until the day's gate.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`palette.DEFAULT_PALETTE`](../../packages/explorer/src/client/palette.ts.mdmd.md#symbol-default_palette)
- [`palette.PALETTES`](../../packages/explorer/src/client/palette.ts.mdmd.md#symbol-palettes)
- [`palette.channels`](../../packages/explorer/src/client/palette.ts.mdmd.md#symbol-channels)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`word-seams.seamBefore`](../../packages/explorer/src/client/views/localView/word-seams.ts.mdmd.md#symbol-seambefore)
- [`contrast.AA_SMALL_TEXT`](./contrast.ts.mdmd.md#symbol-aa_small_text)
- [`contrast.backdrop`](./contrast.ts.mdmd.md#symbol-backdrop)
- [`contrast.contrastRatio`](./contrast.ts.mdmd.md#symbol-contrastratio)
- [`contrast.parseColour`](./contrast.ts.mdmd.md#symbol-parsecolour)
- [`force-graph-observation.clearStroke`](./force-graph-observation.ts.mdmd.md#symbol-clearstroke)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.referenceWire`](./force-graph-observation.ts.mdmd.md#symbol-referencewire)
- [`force-graph-observation.renderedLinks`](./force-graph-observation.ts.mdmd.md#symbol-renderedlinks)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- [`still-picture.AT_READING_SIZE`](./still-picture.ts.mdmd.md#symbol-at_reading_size)
<!-- LIVE-DOC:END Dependencies -->

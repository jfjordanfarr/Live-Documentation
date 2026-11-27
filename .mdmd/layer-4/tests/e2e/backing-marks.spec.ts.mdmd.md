# `tests/e2e/backing-marks.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/backing-marks.spec.ts`
- Generated At: 2026-11-27T16:59:40.964Z

## Authored
### Purpose
Holds a 2D card's backing marks in the browser under both choices of Tuning's Backing Marks. Each case reads the styles the page computed. Under Edge and ring, the default, the ring outside a card is the tests' alone and the card's own 2 px edge the documentation's alone, and a card with both wears both. Under Rings, each kind of backing has a ring, and a card with both wears two, the tests' inside the documentation's. Two stacked cards with both keep at least 4 px between their outer rings in the folder grid. The cases also hold, under each choice, that a documented subject keeps the selection's 2 px border beside the documentation's mark; that a card a hover fades sheds its marks by their opacity; that no card's box moves or changes size when the choice changes; that the choice is saved; that at the farthest zoom under Edge and ring the tests' ring is a line of at least a pixel on screen, no thinner and no weaker in contrast than the documented edge by more than a tenth, and clear of the next card's ring; and that under Rings a card with both keeps two lines of a pixel or more with a pixel between them four presses out, and wears the edge and the ring at the overview. Since the evening of the same day it also holds that with Show Tests off a tested card wears its ring and names no test, and that switching Show Tests on adds the row naming its tests and changes nothing of the ring.

### Notes
- Written 2026-11-27, when the owner chose the root's form C over the split halo of 2026-11-25 and asked to see the two rings beside it ([Turn 4 of the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-4); [the pictures](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/card-marks/README.md)).
- It reads this repository's own folder grid of `packages/explorer/src/client`, which on that day held cards of all four kinds and two stacked pairs of cards with both. Every case first asserts that the kinds it needs are on screen, so a grid that loses them fails rather than passing on nothing. The colours are read from the palette's custom properties on the page, not written here.
- The room between rings is measured in the map's own units, a screen's pixels at reading size, whatever the camera's scale.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`types.BackingMarks`](../../packages/explorer/src/client/types.ts.mdmd.md#symbol-backingmarks) (type-only)
- [`contrast.backdrop`](./contrast.ts.mdmd.md#symbol-backdrop)
- [`contrast.contrastRatio`](./contrast.ts.mdmd.md#symbol-contrastratio)
- [`contrast.parseColour`](./contrast.ts.mdmd.md#symbol-parsecolour)
- [`still-picture.AT_READING_SIZE`](./still-picture.ts.mdmd.md#symbol-at_reading_size)
- [`still-picture.localMapSettled`](./still-picture.ts.mdmd.md#symbol-localmapsettled)
<!-- LIVE-DOC:END Dependencies -->

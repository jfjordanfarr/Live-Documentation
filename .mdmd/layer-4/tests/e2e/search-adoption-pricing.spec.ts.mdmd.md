# `tests/e2e/search-adoption-pricing.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/search-adoption-pricing.spec.ts`
- File Bytes: 9217
- Generated At: 2026-12-07T05:04:57.638Z

## Authored
### Purpose
The browser oracle under the 2D Local Map's continuing search adopting a seed's or a join's picture as it priced it: on real pictures with the search as shipped (this repository's map with two retained files, with `live-docs` opened, `document.ts` pinned and the directory closed; one file landed on and a neighbour pinned and unpinned; the estate sample), at the reading and the connections looks, every adoption is laid out once more on the page as the page measures a picture it draws, and the case asks that it is the picture the search priced from its kept answers to the digit (every column, card height and top, lane slot, wire with its pins, box and the price), and that every card's rows read again give every endpoint the pin the kept rows give.

### Notes
- Made on November 30, 2026 ([the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1); [the measurement under it](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/search-steps/README.md)): after a landing on this repository's map the search adopted twelve pictures, and each adoption laid the page out again to measure what the search already held, a task of 0.6 to 1.6 s each. The oracle is the renderer's `adoptionOracle` in [`branch-renderer.ts`](../../packages/explorer/src/client/views/localView/branch-renderer.ts.mdmd.md), switched on by `window.__localMapAdoptionOracle`; the comparison is `sceneDifferences` in [`branch-scene.ts`](../../packages/explorer/src/client/views/localView/branch-scene.ts.mdmd.md), as for the first draw's oracle, [`first-draw-pricing.spec.ts`](./first-draw-pricing.spec.ts.mdmd.md).
- Its first run compared 105 adoptions, 8,508 card layouts, 44,089 wires and 33,128 pins with no difference, in about four minutes at two workers. The search does not run at the overview with files only, so that look is not visited. Each step waits for the search to end before the next press or zoom. Before the change, on two landings of five with the arrival as shipped, the page measured at one adoption, half a second after the look changed at the arrival's end, priced 17 below the search's prediction (2,374,748 against 2,374,765) and the next adoption's measurement 17 above it; the cause was not established, and the arrival is held at reading size here.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`scopes.FIVE_ESTATE`](./scopes.ts.mdmd.md#symbol-five_estate)
- [`still-picture.AT_READING_SIZE`](./still-picture.ts.mdmd.md#symbol-at_reading_size)
- [`still-picture.EVERY_CARD`](./still-picture.ts.mdmd.md#symbol-every_card)
- [`still-picture.SHELF`](./still-picture.ts.mdmd.md#symbol-shelf)
- [`still-picture.SHELF_HUB`](./still-picture.ts.mdmd.md#symbol-shelf_hub)
- [`still-picture.localMapSettled`](./still-picture.ts.mdmd.md#symbol-localmapsettled)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
- [`still-picture.localMapUrl`](./still-picture.ts.mdmd.md#symbol-localmapurl)
- [`still-picture.localRetainUrl`](./still-picture.ts.mdmd.md#symbol-localretainurl)
<!-- LIVE-DOC:END Dependencies -->

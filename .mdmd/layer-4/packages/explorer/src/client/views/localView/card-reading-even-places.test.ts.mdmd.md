# `packages/explorer/src/client/views/localView/card-reading-even-places.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/card-reading-even-places.test.ts`
- File Bytes: 2045
- Generated At: 2026-12-07T05:04:54.321Z

## Authored
### Purpose
Holds the one rounding of a card row's even place in the far looks (`--row-even-y` and `--row-even-y-connections`), which two writers in [`card-reading.ts`](./card-reading.ts.mdmd.md) give: the reading's measure, from the rows' measured tops, and `markFirstPin`, from the rows' heights laid from the first row's top when the renderer orders a card's rows without a reading. Both go through `evenPlaces` and `bandsFrom`: the same value, to a hundredth, never `-0.00`.

### Notes
- Made on November 30, 2026, after the continuing search began to adopt its seeds and joins without measuring the page: the settled pictures then differed from those before in 24 rows written `-0.00` for `0.00` and three written 14.64 for 14.63, the two writers having laid their bands from different origins and rounded as they came ([the measurement](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/search-steps/README.md)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`card-reading.bandsFrom`](./card-reading.ts.mdmd.md#symbol-bandsfrom)
- [`card-reading.evenPlaces`](./card-reading.ts.mdmd.md#symbol-evenplaces)
- [`ladder-rooms.evenRows`](./ladder-rooms.ts.mdmd.md#symbol-evenrows)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

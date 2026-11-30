# `scripts/motion-sheet/compare.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/compare.ts`
- Generated At: 2026-11-30T15:36:18.423Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `PlacedFrame` {#symbol-placedframe}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L10)

##### `PlacedFrame` — Summary
One frame's logged places: each tracked card's box [x, y, width, height], or null where it is not drawn.

#### `PlaceComparison` {#symbol-placecomparison}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L16)

##### `PlaceComparison` — Summary
Where two logs of places differ.

#### `comparePlaces` {#symbol-compareplaces}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L30)
- Returns: [`PlaceComparison`](#symbol-placecomparison)

##### `comparePlaces` — Summary
Compares the places of two stepped logs, frame by frame and card by card.

#### `comparisonLine` {#symbol-comparisonline}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L55)
- Parameters: `places`: [`PlaceComparison`](#symbol-placecomparison)

##### `comparisonLine` — Summary
The plain line of a comparison of two stepped captures: the frames' pixels and the logged places.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

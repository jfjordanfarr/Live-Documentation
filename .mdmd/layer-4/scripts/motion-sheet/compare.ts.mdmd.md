# `scripts/motion-sheet/compare.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/compare.ts`
- Generated At: 2026-11-30T16:59:35.741Z

## Authored
### Purpose
How the motion sheet's stepped clock compares two builds, kept apart from the browser. It checks whether the tracked cards stood in the same places at every frame, and if not, finds the largest difference and where it is. It then writes the one line that says so beside the frames' pixel differences.

### Notes
- Written on 2026-11-30 for the 2D map's speed-up ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). The 2026-11-27 trial found that a curve (a 16 px dip, a linear ease) is read only from logged positions, never from the pictures ([its results](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/results/README.md)), so the places are compared beside the pixels.
- Places are compared by edges, not by origin and size alone: a card that grows to the left moves its left edge and keeps its right.
- A card drawn in one build's frame and not the other's is listed, not counted as a distance.
- Since the second round of 2026-11-30:
  - `regionsOf` turns the tiles in which two pictures differ into boxes, so that a reviewer reads where a frame differs; the sheet outlines them.
  - `restDifferences` and `wireDifferences` compare the page at rest in two captures, card by card and wire by wire. They named the product's wires at rest a few thousandths of a pixel apart from load to load while every card agreed.
  - Places are compared to a thousandth of a pixel; a tenth had hidden the differences that drew text a pixel apart.
- The pixel counts are made by `draw.ts` in the browser's canvas. `compare.test.ts` holds the comparison.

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

#### `RestDifference` {#symbol-restdifference}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L71)

##### `RestDifference` — Summary
One card whose box differs between two captures at rest: both boxes, and the largest difference of an edge.

#### `restDifferences` {#symbol-restdifferences}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L83)
- Returns: [`RestDifference`](#symbol-restdifference)[]

##### `restDifferences` — Summary
The cards whose boxes [x, y, width, height] differ between two captures of the page at rest, largest first; a card
drawn in one only counts as differing by Infinity. Edges, not origin and size: a card that grows to the left moves
its left edge and keeps its right.

#### `WireDifference` {#symbol-wiredifference}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L97)

##### `WireDifference` — Summary
One wire drawn differently in two captures: the largest difference of any number of its path, and the first that differs.

#### `wireDifferences` {#symbol-wiredifferences}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L110)
- Returns: [`WireDifference`](#symbol-wiredifference)[]

##### `wireDifferences` — Summary
The wires whose drawings (an SVG path's `d`, or a polygon's points) differ between two captures, largest first. A wire
in one capture only, or whose path has another shape (another count of numbers), differs by Infinity.

#### `Box` {#symbol-box}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L131)

##### `Box` — Summary
A box in a picture's pixels.

#### `regionsOf` {#symbol-regionsof}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L143)
- Returns: [`Box`](#symbol-box)[]
- Parameters: `mask`: `ArrayLike`

##### `regionsOf` — Summary
Where two pictures differ, as boxes: `mask` marks, row by row, the tiles of `tile` px in which any pixel differs, over
a picture `width` by `height`; tiles that touch, edge or corner, are one region, and each region's box is returned,
cut to the picture, largest first. A reviewer reads from these where a frame differs, and the sheet outlines them.

#### `boxWords` {#symbol-boxwords}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L172)

##### `boxWords` — Summary
A box as plain words: where it starts and how big it is.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

# `scripts/motion-sheet/compare.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/compare.ts`
- Generated At: 2026-11-30T15:36:18.423Z

## Authored
### Purpose
How the motion sheet's stepped clock compares two builds, kept apart from the browser. It checks whether the tracked cards stood in the same places at every frame, and if not, finds the largest difference and where it is. It then writes the one line that says so beside the frames' pixel differences.

### Notes
- Written on 2026-11-30 for the 2D map's speed-up ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). The 2026-11-27 trial found that a curve (a 16 px dip, a linear ease) is read only from logged positions, never from the pictures ([its results](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/results/README.md)), so the places are compared beside the pixels.
- Places are compared by edges, not by origin and size alone: a card that grows to the left moves its left edge and keeps its right.
- A card drawn in one build's frame and not the other's is listed, not counted as a distance.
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
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

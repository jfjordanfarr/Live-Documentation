# `scripts/motion-sheet/compare.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/compare.ts`
- File Bytes: 12745
- Generated At: 2026-12-08T20:42:25.489Z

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
- Since the fourth round of the same day, a difference is given with its size: `STRONG_LEVEL` (32 of 255) parts a strong difference, which an eye could see, from a faint one; `differenceWords`, `differingWords` and `comparisonLine` say of each frame and each comparison whether all its differences are faint; and `regionsOf` keeps strong and faint tiles in regions of their own. A count alone had misled: two builds' settled Open differed in 164,223 pixels, none by more than 13 levels, and their settled Close in 140,462, thousands by more than 64, and the sheet gave both the same words ([the comparison](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Screenshots/main-over-mend/README.md)). Why 32 is written at the constant.
- The pixel counts and sizes are made by `draw.ts` in the browser's canvas. `compare.test.ts` holds the comparison.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
How the stepped clock compares two builds, apart from any browser: whether the tracked cards stood in
the same places at every frame, and if not, the largest difference and where; and the plain lines that say so beside
the frames' pixel differences. On the stepped clock the machine's speed is absent, so two builds that move the same
way agree exactly.
<!-- LIVE-DOC:END Description -->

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

#### `STRONG_LEVEL` {#symbol-strong_level}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L64)

##### `STRONG_LEVEL` — Summary
The level, of a channel's 255, above which a pixel's difference is strong: one an eye could see where the two
pictures follow each other in one place, as a motion's frames do. A count of differing pixels alone misled on
2026-11-30: two builds' settled Open differed in 164,223 pixels, none by more than 13 levels (shading at the edges of
letters, which the root could not tell apart side by side at full size), and their settled Close in 140,462, of which
31,139 by more than 32 and 6,008 by more than 64, up to 125 (the edges of letters set a fraction of a pixel over).
32 is more than twice the largest shading measured, well under the edge of a moved letter, and between the two
defaults of the common screenshot comparers, which flag a grey difference above about 26 levels (pixelmatch's
threshold of 0.1) and above about 53 (Playwright's of 0.2).

#### `FrameDifference` {#symbol-framedifference}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L67)

##### `FrameDifference` — Summary
How two pictures differ: how many pixels, the largest difference of a channel, and how many differ strongly.

#### `differenceWords` {#symbol-differencewords}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L81)
- Parameters: `difference`: [`FrameDifference`](#symbol-framedifference)

##### `differenceWords` — Summary
A frame's difference in plain words, the size given beside the count: "164,223 px, all faint (none by more than 13
of 255)" against "140,462 px, 6,008 strongly (by more than 32 of 255, up to 212)".

#### `differingWords` {#symbol-differingwords}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L92)

##### `differingWords` — Summary
How many of a comparison's frames differ and how strongly, in a few words: "2 frames differ, all faintly (none by
more than 9 of 255)" against "3 frames differ, 2 strongly (up to 212 of 255)". `--repeatable` gives it for each
comparison, so that a maintainer sees at once whether a failure is noise.

#### `comparisonLine` {#symbol-comparisonline}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L104)
- Parameters: `places`: [`PlaceComparison`](#symbol-placecomparison)

##### `comparisonLine` — Summary
The plain line of a comparison of two stepped captures: the frames' pixels, with their sizes, and the logged places.

#### `RestDifference` {#symbol-restdifference}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L121)

##### `RestDifference` — Summary
One card whose box differs between two captures at rest: both boxes, and the largest difference of an edge.

#### `restDifferences` {#symbol-restdifferences}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L133)
- Returns: [`RestDifference`](#symbol-restdifference)[]

##### `restDifferences` — Summary
The cards whose boxes [x, y, width, height] differ between two captures of the page at rest, largest first; a card
drawn in one only counts as differing by Infinity. Edges, not origin and size: a card that grows to the left moves
its left edge and keeps its right.

#### `WireDifference` {#symbol-wiredifference}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L147)

##### `WireDifference` — Summary
One wire drawn differently in two captures: the largest difference of any number of its path, and the first that differs.

#### `wireDifferences` {#symbol-wiredifferences}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L160)
- Returns: [`WireDifference`](#symbol-wiredifference)[]

##### `wireDifferences` — Summary
The wires whose drawings (an SVG path's `d`, or a polygon's points) differ between two captures, largest first. A wire
in one capture only, or whose path has another shape (another count of numbers), differs by Infinity.

#### `Box` {#symbol-box}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L181)

##### `Box` — Summary
A box in a picture's pixels.

#### `Region` {#symbol-region}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L189)
- Extends: [`Box`](#symbol-box)

##### `Region` — Summary
A region where two pictures differ: its box, and whether any pixel in it differs strongly.

#### `regionsOf` {#symbol-regionsof}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L201)
- Returns: [`Region`](#symbol-region)[]
- Parameters: `mask`: `ArrayLike`

##### `regionsOf` — Summary
Where two pictures differ, as boxes: `mask` marks, row by row, the tiles of `tile` px in which any pixel differs (1
where every difference in the tile is faint, 2 where one is strong; true counts as 1), over a picture `width` by
`height`. Tiles of one kind that touch, edge or corner, are one region, and each region's box is returned, cut to the
picture: the strong first, then the faint, each kind largest first. The kinds are kept apart, so that one strong
pixel among a field of faint ones is outlined as the one small place it is. A reviewer reads from these where a frame
differs, and the sheet outlines them.

#### `boxWords` {#symbol-boxwords}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/compare.ts#L232)

##### `boxWords` — Summary
A box as plain words: where it starts and how big it is.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

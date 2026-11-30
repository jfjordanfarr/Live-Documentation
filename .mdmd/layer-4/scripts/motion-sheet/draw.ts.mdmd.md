# `scripts/motion-sheet/draw.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/draw.ts`
- Generated At: 2026-11-30T16:59:35.750Z

## Authored
### Purpose
Puts the motion sheet's pictures together in a browser page: each sheet's cells in a grid, stamped with their times, one build's row above the other's. It also does the pixel arithmetic the sheets need, using the page's canvas.

### Notes
- Written on 2026-11-30 ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). The sheet is drawn by the browser, as the contact sheet's is (`scripts/contact-sheet/contact-sheet.ts`), so the command needs nothing beyond the browser it already drives. The 2026-11-27 trial drew its sheets with ImageMagick ([its sheets.ts](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/key/sheets.ts)).
- A held cell is drawn at half opacity and marked "held". A folded run is outlined dashed, with its length written across it.
- Each picture is shrunk once to twice its cell's size before the sheet is laid out. A landing's sheet of hundreds of cells, each with a full picture, failed to decode on its first run.
- `visibleChanges` gives each real-clock picture's share of visibly changed pixels, at a quarter size and against the last picture that changed enough, so that a slow fade still adds up to a change.
- `pixelDifferences` counts the pixels that differ in any channel. Since the second round of 2026-11-30 it also returns:
  - which 16 px tiles hold a difference;
  - a picture of where, written beside the frame: the second picture darkened, with every differing pixel in magenta.

  The stepped sheet shows that picture as a third row under two builds, with each region outlined at least 10 px a side. The root had asked for this, because "20,053 px differ" told a reviewer nothing to act on. `shareOfColour` finds the share of a region near a colour, which is how the planted flash is found in the real clock's pictures.
- The pages it opens are given the same no-op `__name` the Explorer's pages are given: tsx names the functions it compiles through a helper a page does not have. The first comparison of two builds failed on it.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `DrawnCell` {#symbol-drawncell}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L13)

##### `DrawnCell` — Summary
One build's cell in a drawn column.

#### `DrawnColumn` {#symbol-drawncolumn}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L27)

##### `DrawnColumn` — Summary
One column of a sheet: its stamp, and a cell for each build, top to bottom.

#### `Sheet` {#symbol-sheet}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L37)

##### `Sheet` — Summary
A whole sheet: a heading, the builds' names top to bottom, the columns, and a line of numbers for each build.

#### `drawSheet` {#symbol-drawsheet}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L53)
- Parameters: `browser`: `Browser`; `sheet`: [`Sheet`](#symbol-sheet)

##### `drawSheet` — Summary
Draws a sheet to a PNG at `out`.

#### `PixelDifference` {#symbol-pixeldifference}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L139)

##### `PixelDifference` — Summary
How two pictures differ: the count of pixels, and where.

#### `DIFFERENCE_TILE` {#symbol-difference_tile}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L152)

##### `DIFFERENCE_TILE` — Summary
The side of the tiles a difference is located by, in px.

#### `pixelDifferences` {#symbol-pixeldifferences}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L158)
- Parameters: `browser`: `Browser`

##### `pixelDifferences` — Summary
For each pair of pictures, how many pixels differ, in which tiles, and, where any do, a picture of where: the second
picture darkened to a third with the differing pixels in magenta, written beside it as `<second>.difference.png`.

#### `visibleChanges` {#symbol-visiblechanges}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L217)
- Parameters: `browser`: `Browser`

##### `visibleChanges` — Summary
For each picture in order, the share of its pixels that differ visibly from the last picture before it that itself
changed by at least `least` (the first picture counts as wholly changed). Pictures are compared at a quarter of their
size, and a pixel differs visibly when a channel differs by more than 24 of 255, so that the screencast's JPEG noise
is not a change.

#### `shareOfColour` {#symbol-shareofcolour}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L251)
- Parameters: `browser`: `Browser`

##### `shareOfColour` — Summary
For each picture, the share of the pixels in a region (a fraction of the picture's width and height) that are near a colour.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Browser` (type-only)
- `node:fs` - `fs`
<!-- LIVE-DOC:END Dependencies -->

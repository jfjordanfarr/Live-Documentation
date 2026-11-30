# `scripts/motion-sheet/draw.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/draw.ts`
- Generated At: 2026-11-30T15:36:18.428Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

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
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L23)

##### `DrawnColumn` — Summary
One column of a sheet: its stamp, and a cell for each build, top to bottom.

#### `Sheet` {#symbol-sheet}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L33)

##### `Sheet` — Summary
A whole sheet: a heading, the builds' names top to bottom, the columns, and a line of numbers for each build.

#### `drawSheet` {#symbol-drawsheet}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L49)
- Parameters: `browser`: `Browser`; `sheet`: [`Sheet`](#symbol-sheet)

##### `drawSheet` — Summary
Draws a sheet to a PNG at `out`.

#### `pixelDifferences` {#symbol-pixeldifferences}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L113)
- Parameters: `browser`: `Browser`

##### `pixelDifferences` — Summary
For each pair of pictures, how many pixels differ in any channel; a pair of different sizes counts every pixel of the larger.

#### `shareOfColour` {#symbol-shareofcolour}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/draw.ts#L139)
- Parameters: `browser`: `Browser`

##### `shareOfColour` — Summary
For each picture, the share of the pixels in a region (a fraction of the picture's width and height) that are near a colour.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Browser` (type-only)
- `node:fs` - `fs`
<!-- LIVE-DOC:END Dependencies -->

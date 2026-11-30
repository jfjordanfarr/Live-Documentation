# `scripts/motion-sheet/timeline.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/timeline.ts`
- Generated At: 2026-11-30T15:36:18.461Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Cell` {#symbol-cell}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L10)

##### `Cell` — Summary
One cell of one build's row: the picture on screen at the cell's time.

#### `Column` {#symbol-column}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L18)

##### `Column` — Summary
One column of the grid: a time, and each build's cell at it.

#### `SheetItem` {#symbol-sheetitem}
- Type: type
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L24)

##### `SheetItem` — Summary
What a sheet draws, in order: a column as it stands, or a run of columns in which no build presented anything new.

#### `gridTimes` {#symbol-gridtimes}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L29)

##### `gridTimes` — Summary
The times of a grid's columns: from `from` by `step` up to and including the last that does not pass `to`.

#### `columnsOf` {#symbol-columnsof}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L41)
- Returns: [`Column`](#symbol-column)[]

##### `columnsOf` — Summary
Each build's cells at the grid's times. `presented` holds, for each build, the times its pictures were presented,
ascending. A cell holds the last picture presented at or before its time and is fresh when a picture came after the
cell before it (for the first cell: when there is any picture yet).

#### `foldHeld` {#symbol-foldheld}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L62)
- Returns: [`SheetItem`](#symbol-sheetitem)[]
- Parameters: `column`: [`Column`](#symbol-column)

##### `foldHeld` — Summary
The columns as a sheet draws them: a run of more than `foldAfter` columns in which no build presented anything new is
folded into one item that keeps the pictures held and says from when to when. Shorter runs stay, drawn as held cells,
so that a picture presented every other cell reads as such. The first column, the picture as the act found it, is
never folded, nor is any column `keep` names (the act's own), which ends a run.

#### `PageFrame` {#symbol-pageframe}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L82)

##### `PageFrame` — Summary
One frame the page was given: when its callbacks ran, and whether the map said it was moving.

#### `Numbers` {#symbol-numbers}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L88)

##### `Numbers` — Summary
The numbers under a sheet, for one build.

#### `numbersOf` {#symbol-numbersof}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L119)
- Returns: [`Numbers`](#symbol-numbers)

##### `numbersOf` — Summary
The plain numbers of one build's capture. `presented` are the times of the new pictures (a picture the same to the
byte as the one before is not new); `frames` the page's frames, when each ran and whether the map said it was moving;
`tasks` the page's long tasks as [start, duration]; all in ms from the act. A picture is the move's when it was
presented after the first moving frame ran and no later than the frame after the move's end ran: a frame's picture
is presented after its callbacks run and, on this browser, before the next frame's run.

#### `numbersLine` {#symbol-numbersline}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L153)
- Parameters: `numbers`: [`Numbers`](#symbol-numbers)

##### `numbersLine` — Summary
The one plain line of numbers under a build's row.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

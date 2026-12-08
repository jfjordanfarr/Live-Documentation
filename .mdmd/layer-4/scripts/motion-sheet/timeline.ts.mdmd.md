# `scripts/motion-sheet/timeline.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/timeline.ts`
- File Bytes: 13831
- Generated At: 2026-12-08T20:42:25.545Z

## Authored
### Purpose
The arithmetic of the motion sheet's real clock, kept apart from the browser so that it is tested on its own. It decides which presented picture stands in each cell of an even time grid, and which cells the browser drew nothing new for. It folds a long run of such cells into one, and it works out the plain numbers printed under a sheet.

### Notes
- Written on 2026-11-30, when the owner asked that the 2D map's speed-up come with a way of checking the motion ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). The real clock is the part the blind trial of 2026-11-27 lacked ([its method](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/key/README.md)), whose page "ran on a stepped clock, so slow-machine effects are absent".
- A cell shows the last picture presented at or before its time. It is held when no picture came since the cell before.
- A run of held columns folds only where every build is held. The first column (the page as the act found it) and the act's own column never fold.
- A picture belongs to the move when it was presented after the first frame that said `data-moving` ran, and no later than the frame after the move's end ran. The browser stamps a frame before a long task and runs its callbacks after it, so the frames' run times are used, not their stamps (seen on the first captures: the move's first frame was stamped 5 ms after the press and ran 3.4 s later).
- `changeBetween` matches a picture to the last frame whose rendering was done before it, and a new picture to at least the frame after the one the picture before it showed. The time a frame was done is read in the page's next task, and the browser may present the frame a little earlier: on a landing of 2026-11-30, 2 ms earlier, so that one cell in the middle of the ease said "no card moved" between cells of hundreds of pixels. Where that next frame was never read, the note says nothing rather than guess.
- `timeline.test.ts` holds the grid, the folding, the notes and the numbers.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The arithmetic of the real clock's sheet, apart from any browser: which presented picture stands in each
cell of an even time grid, which cells the browser drew nothing new for, how a long run of such cells folds into one,
and the plain numbers printed under a sheet. Every time here is in milliseconds from the act (the press, or the start
of the page's load), on the one clock the capture put the pictures, the page's frames and its long tasks on.
<!-- LIVE-DOC:END Description -->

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

#### `DrawnFrame` {#symbol-drawnframe}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L151)

##### `DrawnFrame` — Summary
What the page's frame loop logged of a frame that a sheet's cell needs: when it ran, the look, and where cards stood.

#### `Change` {#symbol-change}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L170)

##### `Change` — Summary
What changed on the map between two pictures: how far cards seen in the window moved at the most, how many came into
it, and the look before and after.

#### `changeBetween` {#symbol-changebetween}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L203)
- Returns: [`Change`](#symbol-change)

##### `changeBetween` — Summary
What changed on the map between a picture presented at `from` and a new picture presented at `to`. A tracked card's
displacement is measured whole between the two pictures' frames, and every card's largest move within one frame is
taken in each frame between them, so that a move is seen whether or not it carries a tracked card. A move counts only
where the card is seen in the window before and after it: a card that comes from out of sight was not seen to move,
it came into view, and is counted so.

The time a frame's rendering was done is read in the page's next task, a little after the browser may already have
presented its picture. A new picture shows a frame later than the one before it showed, so where the times would match
both pictures to one frame, the second is taken for the next frame that ran before it (2026-11-30: a landing's ease
presented a frame 2 ms before its rendering was read as done, and the cell said "no card moved" between cells of
hundreds of pixels).

#### `changeWords` {#symbol-changewords}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L234)
- Parameters: `change`: [`Change`](#symbol-change)

##### `changeWords` — Summary
A change as a cell's note: whether cards moved, by how much, whether any came into view, and the look where it changed.

#### `numbersLine` {#symbol-numbersline}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/timeline.ts#L245)
- Parameters: `numbers`: [`Numbers`](#symbol-numbers)

##### `numbersLine` — Summary
The one plain line of numbers under a build's row.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

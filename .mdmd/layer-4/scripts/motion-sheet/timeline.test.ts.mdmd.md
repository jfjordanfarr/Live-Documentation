# `scripts/motion-sheet/timeline.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/motion-sheet/timeline.test.ts`
- File Bytes: 10362
- Generated At: 2026-12-07T05:04:56.081Z

## Authored
### Purpose
Checks the real clock's arithmetic against small timelines whose answers can be counted by hand: which picture each cell of the grid holds, which cells are held, which runs of held cells fold, and the numbers under a sheet.

### Notes
Written with [`timeline.ts`](timeline.ts.mdmd.md) on 2026-11-30 ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). The cases are:

- a freeze followed by pictures that come faster than the grid;
- a picture presented exactly at a cell's time;
- two builds on one axis, where a run folds only when both are held;
- the act's own column, which ends a run and is never folded;
- a move whose pictures are counted by when its frames ran, not by when they were stamped.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`timeline.changeBetween`](./timeline.ts.mdmd.md#symbol-changebetween)
- [`timeline.changeWords`](./timeline.ts.mdmd.md#symbol-changewords)
- [`timeline.columnsOf`](./timeline.ts.mdmd.md#symbol-columnsof)
- [`timeline.foldHeld`](./timeline.ts.mdmd.md#symbol-foldheld)
- [`timeline.gridTimes`](./timeline.ts.mdmd.md#symbol-gridtimes)
- [`timeline.numbersLine`](./timeline.ts.mdmd.md#symbol-numbersline)
- [`timeline.numbersOf`](./timeline.ts.mdmd.md#symbol-numbersof)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

# `packages/explorer/src/client/views/localView/frame-clock.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/frame-clock.ts`
- File Bytes: 1817
- Generated At: 2026-12-08T20:42:24.285Z

## Authored
### Purpose
The clock a 2D motion runs on when it must be seen whatever the machine: each frame the browser draws moves the motion on by the time since the frame before, at most a third of the motion's length; the fade's first frame moves it not at all, a move's first frame by the time since its press, capped the same way. The change of look's cross-fade runs on it (`controller.ts`, `morphLook`), and a move between two arrangements runs on it under the trial lever Move Clock, Every Frame (`branch-renderer.ts`, `startMove`).

### Notes
Made on 2026-11-30, the day the owner asked for the 2D map to be made quick and its motion checked ([Turn 1 of the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). On this repository's landing in the suite's browser the frame that first draws a new look took 0.6 to 1.3 s, and the fade, on the clock of its own start, ended before a picture of it was presented; held at its start and moved on by the frames, it was seen ([the measurements](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/look-change-and-wires/README.md)). A cap of 33 ms a frame was tried first and gave five or six pictures over about 0.6 s; a third of the motion's length gives at least three steps and costs a weak machine no more than three slow frames. Whether a move should keep its time or its pictures when frames are slow is the owner's to choose by eye; the lever is a trial and its default is the move as it was.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A motion's clock that runs on the frames the browser draws (2026-11-30): each frame moves it on by the time since the
frame before, at most a third of the motion's length (the first frame from the motion's start where one is given, else
not at all). A motion on this clock
is drawn in at least three steps after its start however long the machine's frames are, and on a machine whose
frames keep up it runs in its own time. The change of look's fade runs on it (controller.ts, morphLook), and a move
between two arrangements may, by the trial lever Move Clock (branch-renderer.ts, startMove).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `FRAME_CLOCK_STEPS` {#symbol-frame_clock_steps}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/frame-clock.ts#L13)

##### `FRAME_CLOCK_STEPS` — Summary
How many steps, at the least, a motion on the frame clock is drawn in after its start.

#### `frameClockCap` {#symbol-frameclockcap}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/frame-clock.ts#L16)

##### `frameClockCap` — Summary
The most one frame moves a motion of `lengthMs` on: a third of its length.

#### `createFrameClock` {#symbol-createframeclock}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/frame-clock.ts#L26)

##### `createFrameClock` — Summary
A clock for a motion of `lengthMs`: call it with each frame's time; it returns the motion's time at that frame. Each
call adds the time since the call before, never less than 0 nor more than the cap; the first call returns 0, or, when
the motion's start is given (`startedAt`, a move's press), the time since it, capped as any frame's: so a frame that
comes promptly after the start shows what the motion's own time would, and one that comes after a long task one step.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

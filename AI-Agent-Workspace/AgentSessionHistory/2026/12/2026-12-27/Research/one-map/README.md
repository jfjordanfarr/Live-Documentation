# One map: how far, and how steep

December 27, 2026, late. A proposal; nothing in it is built. The owner asked for one more search of their own words before the next step toward one map: "holy", which they say "when surprise hits".

## What the surprises have in common

The word stands in 27 messages since October 2025. About half are for something on the screen, and four of those are for how it moves or for knowing where one is. The joy of December 12 belongs beside them, in other words.

| When | What it was for |
| --- | --- |
| [October 2](../../../../10/2026-10-02/2026-10-02.1.record.md#L1223) | Cards fold into spheres: "that transition is so effing cool … The reorientation of the nodes into place is perfect" |
| [October 20](../../../../10/2026-10-20/2026-10-20.1.record.md#L236) | Going from file to file in 2D: "it's just a BLAST to play around in" |
| [December 12](../../../2026-12-12/2026-12-12.1.record.md#L3044) | The wired map tilts and the files rise from it: "WHAT A JOY!!! … I want sunlight/moonlight to haunt you on that 2D-to-3D transition and world map-to-local-map transition" |
| [December 24](../../../2026-12-24/2026-12-24.1.md) | A press that lights and holds, and stays under the hand: "THIS IS THE WAY!" |
| [December 27](../../2026-12-27.1.md) | One light from the city into the room and onto the plan: "what _perceived continuity of space_ is capable of conveying" |

**None of these is for a new thing on the screen.** Each is for something already known that stays itself while it changes, and mostly under the owner's own hand. The bad surprises are the reverse: too much at once, or being told what is not so.

One question of theirs from [December 13](../../../2026-12-13/2026-12-13.1.record.md#L991) has never been answered: "It's still not completely navigationally obvious why things turn from spheres in to flat cards."

## The answer the owner had already given

> A 2D view is capable of being drawn by an orthogonal view of an orthographic projection. There functionally exists a "2D" mode in the World Map, and it's a top-down view. And it got me wondering whether … a 2D local map might simply be a specific rotatation/projection of the 3D local map ([December 7](../../../2026-12-07/2026-12-07.1.record.md#L149))

Since this evening the plan *is* the floor of its room, seen from above ([one floor, one camera](../one-floor/README.md)). So the question has an answer that needs no words: things are flat **because one stands over them**.

## Two movements

| | From above | Leaning |
| --- | --- | --- |
| **Far** | The board as a diagram, "just like my typical architecture diagrams do at work" ([December 11](../../../2026-12-11/2026-12-11.1.record.md#L179)) | The city |
| **Near** | The plan, with its cards: 2D | The room, with its spheres: 3D |

- **How far** is the wheel. It leads between the city and one of its buildings, as it does since tonight.
- **How steep** is the right button held down and moved. On the board and in the room it does this already, and the board has a button for "from above". In the plan it does nothing. That is the gap.

Lean the plan and its files rise from their cards into spheres, the walls come up round them, and one is in the room. Stand over the room again and they lie down as cards. There is then no switch between 2D and 3D, and no moment at which one is thrown from the one into the other. The two buttons stay as the short way to the same two places.

The way out follows by itself. The board is seen leaning, so stepping back from a plan leans it: the files stand up, the room closes over them as frosted glass, "a greenhouse filled with little frosted glass terrariums" (December 13), and one is in the city. That is the passage "_through_ the 3D local map" the owner asks for, and nobody has to add it.

## Why it is not the switch that failed

- **October's wheel** changed 2D into 3D at a threshold, by accident, and then made one wait ([October 31](../../../../10/2026-10-31/2026-10-31.1.record.md#L125)). Leaning is another movement than zooming, so it is not tripped while reading. A small lean falls back flat when let go: "Magnetic scroll that kind of leans the scroll position into the nearest stable spot", the owner on [October 2](../../../../10/2026-10-02/2026-10-02.1.record.md#L1060).
- **The waiting** goes if [rooms are settled ahead](../settle-ahead/README.md). Until a room is ready, the plan leans as it does now and the files stay on it.

## What there is, and the first piece

The folding and rising exist: `perspectiveTransition.ts` plays them by the clock, 1.4 seconds, now on the shared floor. The first piece lets the hand turn them instead of the clock, on a plan whose room is ready, both ways. Then the wheel's way out uses it.

**To be found out by eye:** whether a name can still be read at the angle where a card becomes a sphere; and whether the ends of the many lines between rows gather into one line between files as calmly by hand as they do by the clock.

**What it would cost.** Someone who holds the right button on a card today gets its menu. A press that does not move would keep that.

## Where to begin in the code

Written at the close, for whoever starts it.

- **What plays the folding today.** `animatePerspective` in [`perspectiveTransition.ts`](../../../../../../../packages/explorer/src/client/views/perspectiveTransition.ts). Everything in a frame follows from one number, `progress`, and only `frame` makes that number from the clock. Give the clock to its caller, and a hand can supply the number instead. The plan has finished turning at 0.56, cards fold between 0.22 and 0.52, and spheres rise between 0.52 and 0.94 (`perspectivePhases`).
- **What it needs before it can draw:** copies of the cards (`captureLocalScene`) and the spheres where 3D's camera sees them (`captureScene`). `changePerspective` in `index.ts` gathers both, waits for `whenReady()`, and tells the passage with `passage.turn(true)`.
- **What lays the plan and the board meanwhile:** `sharedFloor` and `betweenSights` in [`passage.ts`](../../../../../../../packages/explorer/src/client/views/passage.ts) and [`passageStage.ts`](../../../../../../../packages/explorer/src/client/views/passageStage.ts). A plan that leans before its room is ready is what the wheel already does.
- **One direction at first.** The spheres are a picture taken from one place, the room's resting view. So the right-drag should lean up and down along the one way between the plan and that view, and turn sideways only once one is in the room, where the live 3D camera takes over.
- **What takes the right button in 2D:** the item's menu (`contextMenu` in `localView/controller.ts`), and nothing else; a drag there answers only to the left button.
- **Guards to write first:** let go below a small angle and the plan lies flat with nothing pressed or moved; a full lean and back leaves the same picture, pins and address; a right press that does not move still opens the menu (Windows asks for a menu when the button is let go, Linux and macOS already when it goes down); with less motion asked for, the two buttons do it at once.

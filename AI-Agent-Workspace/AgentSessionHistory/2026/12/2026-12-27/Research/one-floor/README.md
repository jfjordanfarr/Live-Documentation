# One floor, one camera

December 27, 2026, in the evening. The owner, after the light: "it only makes me hunger more for grand unification -- total transition from 3D world map to 3D local map to 2D local map without nearly any perception of being teleported somewhere brand new", and "Can you imagine knowing a bit about your world map _neighborhood_ from inside the 3D local map just by the shadows and bounce lighting and colorations" ([in full](../../2026-12-27.1.md#owner--2026-12-27-1835-utc)). In the 3D room of Portal "literally the first thing my hand instinctively tried to do was mash on the scroll wheel to zoom out to the point that I could see back in the world map" ([in full](../../2026-12-27.1.md#owner--2026-12-27-1850-utc--sent-while-claude-was-working)).

![Stepping back from Portal's plan by the wheel, out to the board](plan-to-board.jpg)

![Stepping back from Portal's room in 3D](room-to-board.jpg)

![The plan turns into the room: 2D to 3D, with the neighbour in sight](plan-to-room.jpg)

[The whole way on film](out-and-in.webm), 29 seconds: into Portal, out by the wheel and in again, 3D, out by the wheel and in again, and out by a press.

## The idea

The plan in 2D **is** the floor of its building. The room in 3D **stands on** that floor. So there is nothing to cross: the real board lies behind the plan and behind the room, seen by the same eye, and stepping back shows more of it.

- **Nothing is drawn twice.** What lies round the plan and round the room is the board itself, with its roofs, names, regions and shadows, and not a picture of it. Moving a building on the board moves it here.
- **The plan is tilted, not redrawn.** Our board has no perspective, so any view of a floor on it is one matrix. The same cards, still text, lie down among the neighbours.
- **The room is squeezed to its building's height as it closes,** and its canvas is clear outside the walls. The 3D view rests where the board does, a corner toward the eye (45°; it had been 35°).
- **The light that comes in has the colour of the ground outside:** a little blue in the cloud, a little warm on the premises.

## The owner's rule for the wheel, and how it is kept

> it has to be breathtakingly easy and intuitive to _intentionally_ switch semantic zoom levels, and it either has to be very hard to _unintentionally_ switch semantic zoom levels _or_ the transition states give you sufficient information about both "inside" and "outside" that partials are completely acceptable normal states.

| What had gone wrong before | Now |
| --- | --- |
| A switch flipped by accident, then a long wait ([October 31](../../../../10/2026-10-31/2026-10-31.1.record.md#L125)) | No switch. Two turns of the wheel change nothing but size; from the third on, one leans back by as much as one turns, and turns back as easily |
| A toy that crossed by itself was "the most frustrating to use" ([December 17](../../../2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z)) | Every picture between shows the plan or its building, or both through glass. One can stop at any |
| "Zooming back far enough that the viewport absolutely _should_ by now include world map" and it does not | The neighbours are there from the first moment, and the board is reached when the plan is as large as a building |
| Going in by accident | A building opens to the wheel only once it fills the window and the hand turns the wheel anew. A fling comes close and stops |
| Coming out on a speck of a board | A fling the other way ends with the whole board in the window |

Whoever has just stepped out and turns the wheel back is inside again, at the same size and in the same place, until they press something or move on. It leads there wherever the pointer is.

## What else goes the same way

Every way between the board and an inside is this one flight now, whoever asks for it: a double-click, **Open**, a door, Back and Forward, the tray, a told story. It takes 1,000 ms in and 800 ms out. With reduced motion a press shows the inside at once.

## What it took off the screen, and what went

- The dark opening in the roof, built this morning: the building turns to glass instead.
- The strip of ground under the 2D map. The buttons float, and the plan goes on under them to the window's edge. The name at the lower left, which had stood on that strip, has a ground of its own.
- The farthest zoom of 2D on a scan with a board. A scan without one keeps it.
- `buildingCrossing.ts`, 200 lines, and its test. What does it now is 463 lines in three files, and 470 more in the views that show themselves to each other.

## What it costs

- **Turning a room.** The board behind it turns too. A frame took 16.7 ms before and takes 33.3 now, in the middle of 82 to 85 frames, on a machine whose browser puts the page together without its graphics card. Drawn afresh at every frame it was 64, so it is drawn nine times a second and turned as it is in between.
- **Before a flight begins** the plan is laid out: 0.3 to 0.5 seconds in which the board stands still. That was so before, too.
- **A plan opened by a link** appears 135 ms later, at 885 ms where it was 750, since the board is drawn with it. The owner gives speed to a session of its own, with [this handover](../settle-ahead/README.md).
- **A leaning plan is looked at and not read.** A press on it brings it back whole, and only then can what is in it be pressed.

## What the browser cases found in it

- The last moment of a flight rounded to "arrived" and yet left the plan marked as stepped back from, one time in six. The next press then moved the whole picture.
- On Back, the keyboard's place on the board was offered while the board still lay round the plan, where nothing takes it. It is offered on landing.
- A long fling outward left the board beside the middle of the window, pulled toward the pointer.
- On the way from 3D to 2D the room and the plan were cut in a straight line above the buttons, and the board showed under the cut.
- Six cases described what went on purpose: a plan three presses out that still stands flat, cards that lean apart as in perspective, a canvas that is never clear. They now ask it of a scan without a board, where all of it still holds, or ask what holds with one.

## What the film found, and no case had

- Out of a building a second time, the page said "The Explorer stopped". The board's panel had forgotten its height while it was put away, and took it again as it was shown; the browser's notice of that was told as a fault. The panel keeps its height now, and that notice is no longer called a stop anywhere.
- Back in from far out, the room slid away to the side, because the wheel looked closer at whatever lay under the pointer.

Both have cases of their own now.

## Seen, and not built

- **Through the building, and not yet through the 3D map itself.** The owner asked for "an implicit and guaranteed transition _through_ the 3D local map on your way between the 2D local map and the world map". On the way out of a plan one now passes through the building's own space: the plan is its floor, its walls close as glass. The files do not stand up as spheres on the way. They could, and stepping back from the plan would then lead into the room first and to the board from there. What stood in the way is time: the room takes 6 seconds and more to come to rest with a graphics card, and a switch between 2D and 3D by the wheel that made one wait is what [felt bad in October](../../../../10/2026-10-31/2026-10-31.1.record.md#L125). The owner's own idea of the same evening removes it: [settle the rooms while one is on the board](../settle-ahead/README.md). The way that stands now is the one every machine has; the spheres would be laid over it.
- A window that looks toward the neighbour whose wire comes in through it, so that the light says who is there.
- The picture of everything, whose folders could stand up as the buildings.
- The zoom buttons still jump from size to size, where the wheel is smooth.
- Two fingers lead out of a plan to the board and not back in: the board has never taken a pinch. A double tap does it.

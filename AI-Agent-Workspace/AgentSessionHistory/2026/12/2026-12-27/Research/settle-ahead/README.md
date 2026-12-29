# Settle the rooms while one is on the board

A handover, written on December 27, 2026 for the session that takes up speed. The owner gives this work to Gemini 4 Neon, in a session of its own. Nothing here is built.

## What the owner wants

> I specifically have been envisioning in my mind ways that we can leverage background compute to precompute the settled 3D local map layouts while we're on the world map or something like that, to reduce the transition times.

They expect a change of this size to matter more than small gains, "stuff that would potentially negate any teeny-tiny microoptimizations" ([in full](../../2026-12-27.1.md)).

## Why it matters beyond speed

The owner wants "an implicit and guaranteed transition _through_ the 3D local map on your way between the 2D local map and the world map". Today one passes through the building's own space, with the plan as its floor ([one floor, one camera](../one-floor/README.md)). The files do not stand up as spheres on the way, mostly because the room is not ready: a person turning the wheel cannot be made to wait. Rooms that are already at rest remove that reason.

## What is known

| On December 23 and 27, on the owner's machine with its graphics card | Time |
| --- | --- |
| A held payment service comes to rest in 3D | 6 s |
| `pathfind.ts`, and the client folder of this repository | 12 s, 16 s |
| The Gateway folder of the payments sample, and its whole Flow, from a link | 4.9 s, 6.5 s |
| Without the graphics card, the payment service | 17 to 20 s |

- **The motion needs no page.** [`forceGraphPhysics.ts`](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts) is "the same in the browser and headlessly" and knows nothing of three.js. Where the spheres begin is in `forceGraphLayout.ts` and `forceGraphLayoutVariants.ts`.
- **A worker already ships in every form of the page,** also in a single file opened from disk: [`layout-worker-client.ts`](../../../../../../../packages/explorer/src/client/views/localView/layout-worker-client.ts), for the 2D map. It pauses, resumes and gives way, and falls back to the page itself.
- **What a room looks like depends on** what is held, Structure or Flow, the kinds of files shown, the folders opened, the group wrappers and the layout settings. A result kept under fewer keys than that would show the wrong room.

## What has to hold

- One arrangement and one motion. A room settled ahead ends where the same room ends when one watches it; that is a test, with the watched one as the oracle.
- It gives way at once to anything a hand does, and does nothing on a hidden page.
- The owner called the motion "quite natural" on October 19. Whether a room that is ready should still be seen arranging itself is theirs to say, by eye.

## What to ask first

Which rooms, in which order: the one under the pointer, then those held, then the rest by size? How much memory may it take for a board of two hundred systems?

## Smaller things measured the same day, and left

- A plan or a room opened by a link draws the board twice, once for nobody. That costs 135 ms before the first picture on the payments sample; drawing it only as it lies brought it to 58. `WorldMapController.render` is called from `seen` in `worldMap/index.ts`.
- 0.3 to 0.5 s pass between a press on a building and the start of the flight, while the plan is laid out.
- Turning a room with the board behind it: 33 ms a frame, 17 without the board.
- Added on December 28: the press on **3D** over this repository returns in 390 to 578 ms (nine runs). Its case in `force-graph-focus.spec.ts` allows 500, so it failed in four of the nine.
- Said by the owner on December 28, after trying the wheel between the World Map and a building: "very stuttery renders when things update, but the idea is solid". They named no place. The likeliest are the two above, the board drawn behind a turning room and the plan laid out before a flight; measure before mending.
- **Since the evening of December 28 one room is made ready on the page itself,** because the way from a plan to the World Map leads through it: `prepare` in `forceGraphView.ts`, called from `makeRoom` in `index.ts`, once a plan has stood still for 0.9 s, at the first notch of the wheel out of it, or as the wheel nears a building. It is the page's own thread, in slices of 12 ms, and one room at a time; it keeps none. A worker that settles rooms ahead takes its place there: whatever it hands over must be what `prepare` would have come to. Before the first drawing the graphics card's programs are asked for one by one (`warm` in `forceGraphRenderer.ts`), since three.js asked for all at once and held the page for 0.8 to 1.4 s.
- The same evening the copies went that were made of a plan before it could turn into the room ([measured](../../../2026-12-28/Research/through-the-room/README.md#the-wait-before-the-turn)): the wait before the turn fell from 3.1 s to 0.7 over this repository. What is left there is `switch-render`, `switch-animation-setup` and the first drawing.
- What still holds the page while a room is made ready, over this repository in a headless browser: the first room of a page once for 240 ms (85 of them make the renderer, the rest prepares the whole scan's data, `render` in `forceGraphView.ts`), and every room for some 125 ms at its end, most of it the light on its walls (`lightRoom`). Neither is cut into slices.
- Softening the shadows on the board is dear wherever the board moves: round a room it took two thirds of each picture's time until they were given a hard edge meanwhile (`turning` in `worldMap/controller.ts`). On the board itself they are still softened at every notch of the wheel. That may be part of the stutter the owner saw; it was not measured there.
- **The whole repository, entering in 3D,** took 97 s to come to rest alone and 115 to 161 s with four browsers at once (three full runs, December 28 and 29). Two cases of `force-graph-update.spec.ts` allow 150 and failed by it in the last of them.

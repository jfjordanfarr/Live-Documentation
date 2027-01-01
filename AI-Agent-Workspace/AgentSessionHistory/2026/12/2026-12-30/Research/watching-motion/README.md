# Watching our own motion (2026-12-30)

The owner asked for films of the agent walking [the three stories of December 28](../../../2026-12-28/Research/through-the-room/stories.md) by mouse and keyboard, to learn how much of what bothers them it can notice by itself. Their idea for the seeing: take a picture whenever the window differs from the last picture by some share. That is what was built, and it works.

**In short:** taking a picture at each change makes motion readable to a model that is handed only stills. It found faults that the checks of December 28 had passed, because those checks looked at each step once it had come to rest. Nothing in the product was changed today.

[The findings on film](what-i-noticed.webm), 67 seconds, slowed where it says so. The three walks themselves are in `dist/December-30/` (97 MB, not committed).

## What was noticed

The page was the owner's own, `dist/December-28/How.html`, at 1600 × 900. "Fresh" means seen again in a new window.

| | What one sees | Seen how often |
| --- | --- | --- |
| 1 | **Next** makes the whole window flash pale blue. The dark floor under the 2D map is missing in the first picture of the move and fades back in about 0.3 s. [Picture by picture](next-flashes.jpg) | 7 of 22 presses: story 1 steps 9 and 10, story 2 steps 5 and 7, story 3 steps 4, 6 and 8 |
| 2 | Between the map and the room, the file's panel is covered by the wall, which cuts through its words. Whoever stops halfway [keeps looking at that](panel-under-the-wall.jpg). The panel lies on layer 101, the room and the leaning map on 104 | Every time; fresh |
| 3 | After arriving in the room with nine names held, it goes on by itself for 9 s: a folder opens, the camera flies in, and a file that happens to pass under the resting pointer takes the light from everything held. [Picture by picture](hand-is-still.jpg) | Story 1 step 9; the same on the way in from the World Map |
| 4 | The words and the map disagree. After the curved arrow, **Next** changes the words to step 2 and the map stays at step 1. After **Next** from inside the room, step 5's name is still the lit one at step 6 | The first 5 of 5, two of them fresh; the second once in story 1 and once in story 2 |
| 5 | "It stays under your pointer": the ball drops 240 px below the pointer and comes back later. [Picture](ball-below-pointer.jpg) | 2 of 2, one fresh, both with a file already held |
| 6 | The way from map to room is uneven: 2 of 11 notches carry half of all the change | One walk, measured |
| 7 | On the World Map each notch is one jump. In 2D and in the room the same notch glides | Every notch |
| 8 | Once one has stepped back, the story never comes near again. At step 9 its names are about 6 px high and the map fills a quarter of the window | One walk |
| 9 | "Back in the same room, as large as you left it": coming in from the board after the **World Map** button, the files begin in a corner and travel for 9 s | Once |
| 10 | In a closed folder the small pictures of its files look like balls one can press. A press opens the folder, and a second press opens the next one in place of closing the first | Once |
| 11 | At the same step the wheel leads to Structure, the **3D** button to Flow: two different rooms | Fresh |
| 12 | Name tags with an arrow point at cards that stand in plain view, since the story's card counts as covering the whole width of the window | Many steps |
| 13 | While the room turns back into the map, all lines go out for about 0.1 s | 2 of 2 |

Also seen: the map stands still for 0.35 to 0.8 s after **Next** and for 0.9 to 1.6 s from inside the room, then everything moves at once within 0.4 to 0.7 s, cards across one another. The stillness is the page's own: 330 and 345 ms of work with pictures being taken, 317 and 347 without. On the World Map the small panel of a building lies under the story's card.

**What held up:** a pressed ball in the room stays exactly under the hand, there and back. One can stop at any notch and go the other way. The streets turn with the room, and the building closing over it reads at once.

## What a model does not get from this

- Whether it is pleasant, heavy or tiring. The curve under each sheet says that something jumps, not whether anyone minds.
- Smoothness is a number here and not something seen.
- The order of the table is the agent's guess at what hurts most, written before the owner said anything. Where theirs differs is the result of this exercise.

## Doing it again

_Since January 1, 2027 `hand.mjs` and `look.mjs` live on in `scripts/motion-sheet/`, and one command does both: [`npm run motion:watch`](../../../../../../../docs/internal-tooling.md#one-picture-for-every-few-percent-of-change). What stands here is as it was that day._

Three small programs, which need nothing but Playwright.

```bash
node hand.mjs take1 file:///…/dist/December-28/How.html          # a window that takes only mouse and keyboard
curl -s -X POST -d '[{"do":"click","to":[513,403]},{"do":"still"},{"do":"wheel","notches":-3}]' http://127.0.0.1:8931/
node look.mjs take1 sheet.jpg --from <began> --change 5          # one picture for each 5 % of change, and the curve
node compose.mjs plan.json film.webm                             # a film in real time, only the hand's own pauses cut
```

- **[hand.mjs](hand.mjs)** never reads the page's elements. Whoever drives it looks at the last picture and decides. A wheel notch is one notch.
- **[look.mjs](look.mjs)** keeps a picture each time 5 % of the window has changed. Six percent was enough for the big turns, four for a card that moves.
- **[compose.mjs](compose.mjs)** never cuts a wait for the page.
- **One window at a time** where time matters. With six at once, 18 notches passed without the room ever being ready, and the map only shrank to a stamp: a glimpse of what a weak machine gets.

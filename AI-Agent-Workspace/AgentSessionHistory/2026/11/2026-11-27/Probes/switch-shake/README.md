# What a kind switch does to what stays

Historical: a probe of 2026-11-27, made by a builder for root, for the owner's words at [Turn 10 of the day's record](../../2026-11-27.1.record.md#turn-10): "We've gotta preserve this link so Gemini 4 Neon or similar can take a slow-mo video of what happens when \"Show Tests\" is clicked on and off. There is a bit of an earthquake in the scene." It follows root's first measurement ([documents-in-3d](../documents-in-3d/README.md#there-is-a-bit-of-an-earthquake-in-the-scene)). Nothing in the product changed. The Explorer was built from `e3fec5a52` (the tip of `day/2026-11-27`) and read by [shake.ts](shake.ts) through the browser lane, at 1440 x 900 on the graphics card (ANGLE over D3D12, an RTX 3090).

These are positions and frame times. Whether the motion feels like an earthquake is the owner's eye's, or a video-reading model's, to say.

## How it was measured

- **The page's clock is stepped.** Playwright's clock is installed before the page loads and runs normally until the picture is at rest. It is then paused and moved on 16 ms at a time, so each step is one animation frame of the page's own time. After each step, every sphere's place is read from the uploaded instance buffers (`renderedNodes`, the browser cases' own observation), together with the camera's matrices as rendered. A paused clock means the page's 10 ms frame budget never runs out, so every frame takes one whole tick of the motion: two substeps here, one while pieces enter. That is the path a machine fast enough for this picture takes; how ticks fall into frames does not change the motion's path (`motionForce`). The owner's scene was measured twice, and the two runs agree to the last hundredth of a pixel.
- **The camera is separated from the layout.** For each sphere, the layout's motion is its new place seen through the old camera, and the camera's motion is its old place seen through the new camera. In every press of every 3D scene below, the camera moved 0.000 units and turned 0.0000°. All of the on-screen motion is the layout's.
- **The two units.** "Units" are the picture's own (`world` in `renderedNodes`); "px" are on screen. "Stays" means a sphere or bubble drawn both before and after the press. "Said at rest" is `aria-busy` false with the map no longer building.
- The JSON beside this file holds each press's frame-by-frame series, the farthest movers, the births and every sphere's place at each rest. [tests-1hop.json](tests-1hop.json) is the owner's scene.

## 1. The layout's motion, apart from the camera's

The owner's link (`types.ts`, Connections, one hop, Show Tests on, 96 spheres) at rest; then Show Tests off, on, off, on, off, on. The picture is 1,227 units across, drawn 688 px wide.

| Press | Spheres (stay) | Staying moved, units: median / 90% / most | On screen, px: median / 90% / most | Bubbles (3), px: median / most | Camera | Camera's share |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Show Tests off | 96 → 67 (67) | 56.3 / 92.0 / 113.6 | 37.1 / 72.4 / 122.7 | 59.4 / 122.7 | still | 0% |
| 2 Show Tests on | 67 → 96 (67) | 41.3 / 83.2 / 103.4 | 27.6 / 61.1 / 96.5 | 44.8 / 96.5 | still | 0% |
| 3 Show Tests off | 96 → 67 (67) | 47.0 / 86.7 / 102.1 | 31.9 / 64.1 / 118.8 | 53.5 / 118.8 | still | 0% |
| 4 Show Tests on | 67 → 96 (67) | 42.8 / 87.5 / 101.7 | 29.3 / 63.4 / 108.6 | 48.7 / 108.6 | still | 0% |
| 5 Show Tests off | 96 → 67 (67) | 45.0 / 86.8 / 99.4 | 30.8 / 63.2 / 115.8 | 52.1 / 115.8 | still | 0% |
| 6 Show Tests on | 67 → 96 (67) | 43.9 / 87.3 / 100.8 | 30.0 / 63.4 / 110.5 | 50.0 / 110.5 | still | 0% |

- Of the 67 that stay, 62 move 10 px or more and 43 move 30 px or more at the first press. The farthest is always the `packages/engine/src` bubble (100 units, 123 px). The subject, `types.ts`, moves 13 to 21 px at every press, and `local-storage.ts` 59 to 63 px, back and forth between two places.
- **Most of it is the arrangement changing, not the whole picture sliding.** The best rigid motion (Horn's method) that carries the staying spheres from before to after is a shift of 25 units and a turn of 0.2° at press 1. Once that is taken out, the median sphere still stands 42.8 of its 56.3 units away. Presses 2 to 6: shifts of 12 to 20 units, turns under 0.6°, residuals of 35 to 38 units.

## 2. Whether it returns

The rests compared under the same switches. State 0 is the link at rest; states 2, 4 and 6 come after each press that turns Show Tests on; states 1, 3 and 5 after each press that turns it off.

| Compared | Spheres | Units: median / 90% / most | On screen, px: median / 90% / most |
| --- | --- | --- | --- |
| On: 0 and 2 (one off and on) | 96 | 11.1 / 28.8 / 77.3 | 8.0 / 22.0 / 58.0 |
| On: 0 and 4 (two cycles) | 96 | 16.5 / 39.1 / 85.0 | 11.3 / 27.2 / 64.2 |
| On: 0 and 6 (three cycles) | 96 | 18.7 / 42.4 / 117.4 | 13.0 / 30.0 / 87.2 |
| On: 2 and 4 | 96 | 5.3 / 9.0 / 43.3 | 3.8 / 6.7 / 31.5 |
| On: 4 and 6 | 96 | 2.6 / 4.6 / 34.7 | 1.7 / 3.1 / 25.2 |
| Off: 1 and 3 | 67 | 7.9 / 15.4 / 24.4 | 6.2 / 11.9 / 22.6 |
| Off: 3 and 5 | 67 | 3.4 / 5.4 / 8.9 | 2.6 / 3.8 / 7.3 |

**It does not return, and it drifts further from where it began with each cycle**, by about half as much each time (11.1, then 5.3, then 2.6 units at the median). It seems to approach an arrangement that repeats itself, but three cycles did not reach it. The tests themselves come back near the places they left: at the press that turns them on, the 29 move a median of 9.2 units from where they reappear to where they rest at the first cycle, 5.2 at the second and 2.7 at the third.

## 3. The time course, a 16 ms frame at a time

The two contact sheets show the first off press and the first on press. Each holds 16 frames: the picture's part of the page, the same 900 x 700 px each time, stamped with its frame and its time by ImageMagick, not by the page. The last frame is the one in which the picture was said at rest.

**Show Tests off** ([the sheet](tests-1hop-1-show-tests-off-sheet.jpg)):

- The jolt comes at once. Frame 1 draws the picture without the tests, and nothing has moved yet. At frame 2 `types.ts` steps 13.5 px; at frame 3 (48 ms) it steps 25.2 px in one frame, the greatest step of the press, while the median staying sphere steps 2.6 px. Through frames 4 to 10, the fastest sphere steps 12.5 to 19.7 px a frame (`local-storage.ts`, `types.ts`, `contact-sheet.ts`) and the median sphere 3.3 to 4.3 px.
- By frame 14 (224 ms) the median sphere has made 33 px of its eventual 37 px. The farthest from its start is 112 px at frame 20; it falls back to 91 px by frame 30, then creeps out again to 123 px by frame 110.
- The last frame in which any staying sphere steps 5 px or more is 30 (480 ms); 1 px or more, 64 (1.0 s); half a pixel, 74. The picture is said at rest at frame 144 (2.3 s, 288 substeps).

**Show Tests on** ([the sheet](tests-1hop-2-show-tests-on-sheet.jpg)):

- **Frames 1 to 15 (240 ms): the 29 tests appear, two a frame, at their last places, and nothing moves at all.** The greatest step of any sphere is 0.00 px. Each new piece rebuilds the field, and a frame in which a piece arrives takes one evaluation of the field, which only reads the new forces. No substep completes until the last piece is in.
- Then comes the jolt: `types.ts` steps 15 px at frame 16, `local-storage.ts` 29 px at frame 17 and 32 px at frame 18 (288 ms). The farthest staying sphere overshoots: 101 px from its start at frame 20, back to 63 px at frame 23, out again to 104 px at frame 40. It ends 96.5 px away.
- The last frame with a step of 5 px or more is 57 (0.9 s); 1 px or more, 87 (1.4 s); half a pixel, 100. The picture is said at rest at frame 166 (2.7 s, 317 substeps).

Every off press and every on press repeats this course to within a pixel: jolts at frames 3 and 18, rest at frames 144 and 166.

## 4. The cause, read in the code

`forceGraphView.ts`, `forceGraphLayout.ts` and `forceGraphPhysics.ts` as they stand at `e3fec5a52`.

1. **The switch changes the field, not only what is drawn.** `render()` drops a test file at `includeNode` (`forceGraphView.ts` 1593–1605), before the picture is built (1613). So the scope (1672), the bubbles (`shellPicture`, 1729–1733; the `explorer` bubble holds 142 files with tests on and 97 with them off, and the `tests/e2e` bubble leaves) and their bodies (1739–1757) are all rebuilt for the new set. The membership string changes (1938–1940), and the update branch (2426–2445) calls `feed()` (2008–2019). That calls `setPiece` (3049–3055), which hands the simulation the new spheres, and `motionForce`'s `initialize` (`forceGraphLayout.ts` 666) drops the old field, so the next tick builds one from the new spheres and links (`build`, 526–539; `spatialFieldOf`, 393–417). Every spring to a test and every test's push is gone at once. The component groups that gravity pulls on are found again too (`forceGraphPhysics.ts` 459–481, 504–517).
2. **The energy is the whole.** `feed()` moves at `pendingEnergy ?? updateEnergy`, which is 1 by default (`local-storage.ts` 116), with the start "hold" (2012–2013, 2018). The update energy only scales how fast the field is followed; the decision log has said since 2026-10-21 that "every strength reaches much the same rest".
3. **The tether is anchored where each sphere stood at the press, and it is weak.** `move()` → `motion.wake("hold")` (`forceGraphView.ts` 3061–3074, `forceGraphLayout.ts` 667). Wake releases the Settle Hold. At the next call, `anchorHere` (`forceGraphPhysics.ts` 630–636; called at `forceGraphLayout.ts` 575–579) sets every anchor to where the sphere stands, at the field's own tether strength, 0.02 per unit (`local-storage.ts` 116). The tether's pull is `0.02 × (anchor − place)` (`forceGraphPhysics.ts` 483–489). It is nothing at the first frame and grows only as a sphere moves away. A one-reference spring is `0.3 × (1 + 0.8·log2 count) / minDegree^0.65` per unit (`springStrength`, `forceGraphLayout.ts` 331–349), 15 times the tether.
   - The tether was made to end long glides in directions nothing holds, and to keep bearings through a change (the decision of 2026-10-21). It was not sized to hold places against a change of the forces.
   - Two measurements bound it. The jolt is the same at tether 0.02 and 0.1 (25.2 and 24.9 px a frame at frame 3), because the tether pulls nothing before a sphere has moved. At rest, five times the tether halves the move (37.1 → 19.6 px median; below). Read as one spring against the field, those two rests put the field's stiffness for this move at about 0.07 per unit, so the tether at 0.02 holds back about a fifth of the move.
4. **Why off then on does not come back.** Each press rests where the field's balance meets a pull toward the last places. That rest depends on the path: "Its rest is not the forces' own, so a picture that moves again is let a little further toward that" (the Explorer design's Tether paragraph). The view keeps every sphere's last place while it is out of the picture: the node cache is kept by id and never pruned on a switch (`forceGraphView.ts` 1891–1900), and `placeNewSpheres` places only spheres without a place (`forceGraphLayout.ts` 295; called from `shownData`, `forceGraphView.ts` 2772).
   - So the tests return to where they stood, beside partners that have since moved a median of 56 units. The jolt of the on press is that mismatch being corrected once the last piece is in.
   - At Update Energy 0 (below), which moves nothing, the tests come back to their places to the last digit.
5. **Why nothing moves while the tests appear.** The reveal enters what arrives a share at a time (2068–2085 and `grow`, 3020–3028). While pieces enter, a frame takes at most one evaluation of the field (`forceGraphLayout.ts` 600–622, `entering`), and each piece rebuilds the field (666). So for those 15 frames the motion only reads forces.
6. **What re-frames the camera, and when: nothing, at a switch.**
   - The camera follows the picture only while `following` is set. That is set by a new subject (`focusSelection`, 1122–1136), the end of a change from 2D (`settleIntoFrame`, 793–801), Fit (1486–1493), a directory focused or opened (1157–1175, 2233–2239), a focus from the tray (1178–1198), and a history or scan step that carries a camera intent (2715–2746).
   - It is cleared once the camera's 650 ms flight has ended and the motion has stopped (910). A switch passes through `render()`, but `focusSelection` returns at once for the same subject (1124), and `frameDirectory` acts only when the directory scope changes.
   - Measured: 0.000 units and 0.0000° in every press of every scene. A press made before the first picture has rested would still find `following` set, and the camera would follow; that case was not measured.

## 5. How wide it is

Each scene starts from its link at rest. Frames are of 16 ms. A "jolt" is the greatest step any staying sphere makes in one frame. "Back" is the rest after off and on again against the first rest, on screen.

| Scene | Press | Spheres (stay) | Staying, px: median / most (units, median) | Jolt, px a frame (frame) | Last frame ≥ 1 px | Said at rest (frame) | Back after off and on: median / most px |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `types.ts`, one hop (the owner's) | Show Tests off | 96 → 67 (67) | 37.1 / 122.7 (56.3) | 25.2 (3) | 64 | 144 | 8.0 / 58.0 |
| | Show Tests on | 67 → 96 (67) | 27.6 / 96.5 (41.3) | 32.3 (18) | 87 | 166 | |
| `types.ts`, one hop | Show Related Docs on | 96 → 109 (93) | 12.6 / 81.1 (19.0) | 9.6 (22) | 64 | 175 | 6.7 / 63.0 |
| | Show Related Docs off | 109 → 96 (93) | 8.8 / 43.2 (13.6) | 8.0 (4) | 40 | 122 | |
| `palette.ts`, zero hops (the default) | Show Tests off | 4 → 3 (3) | 15.9 / 30.6 (9.7) | 2.0 (12) | 23 | 97 | 15.5 / 22.3 |
| | Show Tests on | 3 → 4 (3) | 6.4 / 11.7 (3.4) | 1.2 (7) | 10 | 90 | |
| `types.ts`, Structure, one hop | Show Tests off | 39 → 29 (29) | 9.2 / 22.1 (22.3) | 3.3 (8) | 26 | 114 | 4.9 / 9.4 |
| | Show Tests on | 29 → 39 (29) | 6.5 / 19.7 (14.3) | 2.8 (17) | 34 | 118 | |

- **Show Related Docs brings more than the seven documents.** Sixteen spheres arrive and three leave. The arriving are the 7 documents, 2 files and 7 bubbles (the step past the documents); `.live-docs.config.json`, `visualize-history-sample.ts` and the `packages/engine/src` bubble leave. The documents and new bubbles have never stood in this picture, so they are born beside what holds them and travel a median of 191 units (80 px), most 422 units (327 px), to their rest.
- `palette.ts` at zero hops is three or four spheres, drawn large: 285 units span 277 px. It moves by little in units but visibly on screen, and comes back 15.5 px off.
- The Structure layout moves least, with no jolt to speak of.
- In every scene the camera did not move.

## 6. The same switch in the 2D map

The scene is `types.ts` as the subject in the 2D map, with Show Tests on. The 2D map's motion is CSS and its search runs in idle moments, so the clock was left running here. A frame callback in the page recorded every card's centre at every animation frame ([tests-2d.json](tests-2d.json)). There are 89 cards, drawn at 0.335 of their size. Only 10 of the 61 that stay are in view at first, and 16 once the tests are off.

| Press | Cards (stay) | Before anything moves | Staying, on screen: median / most | Around the subject: median / most | The subject's card | Then |
| --- | --- | --- | --- | --- | --- | --- |
| Show Tests off | 89 → 61 (61) | 4.7 s | 514 px / 1,063 px | 367 px / 954 px | 147 px | the search moves cards in bursts of up to 65 px a frame, for 51 s |
| Show Tests on | 61 → 89 (61) | 5.4 s | 390 px / 967 px | 367 px / 954 px | 24 px | the same, for 39 s |

- **Yes, a card that stays moves in 2D, and much further than in 3D.** The 10 cards in view at the first press moved 94 to 316 px.
- The 2D move comes in two frames about 150 ms apart (the greatest steps 417 and 491 px off; 624 and 328 px on), after seconds in which nothing moves at all.
- **The 2D map comes back exactly.** After off and on again, every one of the 89 cards stands where it stood relative to the subject's card: 0.0 px. The whole map stands 123.9 px to the left, the same shift for every card, because the subject's card is held at a different place.
- So the 2D arrangement depends only on what is shown, and switching back takes it back. In 3D it is the other way: the move is smaller but depends on the path, and it does not come back.

The first press gave the same numbers in two runs. The first run's second press was read wrongly, from a frame taken after the click; the script now stamps the press inside the click.

## Two of Tuning's levers, as prices for a mend

Measured on the owner's scene through levers the page already has, carried in the link. This is no change to the product.

| Scene | Press | Staying, px: median / most | Jolt, px a frame (frame) | Said at rest (frame) | Back after off and on, px: median / most | After two cycles |
| --- | --- | --- | --- | --- | --- | --- |
| Today (tether 0.02, energy 1) | Show Tests off / on | 37.1 / 122.7 · 27.6 / 96.5 | 25.2 (3) · 32.3 (18) | 144 · 166 | 8.0 / 58.0 | 11.3 / 64.2 |
| Tether 0.1, the lever's greatest | Show Tests off / on | 19.6 / 61.7 · 12.9 / 51.0 | 24.9 (3) · 27.7 (17) | 145 · 164 | 4.7 / 29.5 | 7.6 / 39.4 |
| Update Energy 0, placement alone | Show Tests off / on | 0 / 0 · 0 / 0 | 0 · 0 | 14 · 28 | 0.0 / 0.0 | 0.0 / 0.0 |

**What holding what stays leaves for later** ([deferred-held.json](deferred-held.json), [deferred-today.json](deferred-today.json)):

- Show Tests off was pressed with nothing moved (energy 0). The energy was then put back to 1 with Tuning's slider, which moved nothing. Then came an ordinary change, Show Citing Docs on (67 → 72 spheres, 66 stay).
- It moved the staying spheres a median of **36.1 px** (56.9 units), most 230 px, with a jolt of 26.1 px a frame at frame 5.
- The same Citing Docs press after today's Show Tests off moved them 16.6 px (24.7 units), most 177 px, with a jolt of 10.1 px.
- Over both presses, from the start, the staying spheres moved a median of 36.1 px held and 44.6 px today. Both scenes and the owner's link start from the same picture, to the digit.
- **A switch that holds what stays, while the field still loses the tests, does not remove the move. It postpones it: the whole re-balance, with its jolt, lands on the next change, which the person made for another reason.**

## What the record says was tried

The searches were "tether", "warm", "energy" and "reheat" in every summary under `AgentSessionHistory/2026/11/Summarized/` (2026-11-01 to 11-25), then "anchor", "toggl", "ghost" and "held" in the same summaries and in `ideas.md`. Also read: direction.md's "Forces, motion and rest" and "What it shows", the decision log's entries of 2026-10-17, 10-18 and 10-21, and the Explorer design's Update Energy, Tether, Settle Hold and Rest paragraphs.

- **2026-10-17.** The owner found that toggling file types over and over made "the microgalaxies drift further apart". Hubs held through a step were refused as "something of a workaround". Gravity was the cure ("Boom. Exactly.").
- **2026-10-18 (the update energy).** Tests toggled out and back five times on this repository moved the unchanged spheres a mean of 60.9 units at energy 1, 14.7 at 0.1 and none at 0. By eye, as the decision log records it (without saying whose), "zero never closes [the gaps]". The default was then 0.1.
- **2026-10-21 (the tether).** At 0.01, hiding and showing tests moved the rest of the Structure picture "half as much". The energy's default became 1, because "every strength reaches much the same rest ... the tether, not the energy, now decides how far a change moves the rest". The tether's named costs were "a rest that is not the field's own" and "a picture that depends on its history". 0.02 is root's choice by eye of 2026-10-24.
- **2026-10-31.** The owner's tie-break for where galaxies sit: "minimizing the amount of surprise that would occur by toggling on and off other file types". A shelf for single files was refused because "it would shuffle under the type filters".
- **2026-11-01 (summary).** New neighbourhoods had been tethered to arbitrary seeds, so they now unfold; "Stricter anchoring ... experiments were removed; no improvement is claimed for them" (in the Group Separation work).
- **2026-11-08 (summary).** A gentle Home at energy 0.1 took 4,488 ticks to rest. This concerns slowness, not toggles.
- **2026-11-18.** The owner: "I would hope to see different structures depending on which permutation of file types I have active." It was kept as a promise that the switches set what a picture counts.
- **2026-11-19 (Settle Hold).** Tried and refused for the long tail: a sleep for each sphere, a drag that rises as the picture calms, faster time a tick, newcomers untethered.
- The other hits are not about the motion: prompt-cache reheats and keep-warm timers, warm history workers, and the palette's warm band.
- **Not found anywhere searched:** holding the spheres that stay fixed through a switch; keeping switched-off spheres in the field; remembering a set of switches' picture to return to.

## A design for the mend, not built

What the numbers rule out first:

- The camera is not the cause. It stands still, and should go on doing so.
- The jolt is the field's change itself, felt before any tether can pull: 25 px a frame at tether 0.02 and at 0.1.
- Holding what stays at the switch alone, while the field changes, moves the debt to the next change: that change then moves the staying spheres 36 px instead of 17 px.

So a rule that leaves what stays where it stands has to leave the field unchanged by the switch. That is the first design below. The second lets the field change, and is the real alternative.

### Recommended: the switches choose what is drawn and counted; the field weighs every kind

The 3D picture's field is built for the question (subject, pins, directories, hops, layout) as though every file-kind switch were on. A switch changes only what is drawn, named and counted. That covers the spheres and their wires, the key, the counts line, the frontier's dimming, a bubble's cells and its count, and the signs of more. What is counted already follows the switches today and would go on doing so.

- **What stays** stands, to the digit. The field is the same before and after a switch, so no sphere has a force to move by. Unlike the held switch above, it leaves no debt for the next change to pay.
- **What arrives** by a switch is not born. It has been in the field all along and is drawn where it stands. What arrives by any other change is born as today: where it last stood, if it has stood in this picture (the view's cache), and otherwise beside what holds it (`placeNewSpheres`).
- **The camera** does not move, as today.
- **Taken back:** off and on again draws exactly what was drawn. Nothing drifts. Nothing needs to come to rest after a switch.
- **Costs:**
  - The arrangement no longer differs between switch settings. Where a switched-off kind stands, its room stays empty. If the owner's 2026-11-18 sentence meant arrangement in space and not what is counted, this goes against it; that is for the owner to say. Against the 2026-10-31 tie-break, it is the zero.
  - The default picture changes wherever a kind that is off by default is in reach. Related Docs is off by default. On this scene, the field would weigh 7 documents and the 9 further spheres their switch brings, 7 of them bubbles. Turning them on today moves the staying spheres a median of 12.6 px (most 81 px), which is about how far today's default picture would shift.
  - The bubbles need a rule. A switch changes what a bubble holds (the `explorer` bubble: 142 files with tests, 97 without) and the step past the picture (the documents bring 7 bubbles). The simplest rule is that the field keeps the bodies of the all-kinds picture, and a bubble draws the cells of the kinds that are on. A bubble then stands roomier than its drawn cells, and a bubble that exists only for a kind that is off is weighed but not drawn.
  - The scope is computed twice from one function: with every kind for the field, and with the switches for drawing and counting. At two or more hops, files reached only through a switched-off kind are weighed but not drawn.
  - The field does work for spheres it does not draw. Assets can be many in another repository; this was not measured.

### Alternative: each set of switches has its own picture, reached without a jolt and kept

A press lets the field change as today, so the arrangement differs between switch settings. Three things are added:

1. The rest each set of switches reaches is kept, for as long as the question stands. A press back to a kept set brings every sphere to its kept place, and what arrives is born at its kept place.
2. The change of the field is eased in over the frames the arrivals take, so that no sphere is thrown. (How much easing removes the jolt and the overshoot was not measured.)
3. The camera stays still.

- **Taken back:** returning is exact, and nothing drifts. This is how the 2D map already behaves (§6): a new arrangement for each set of switches, and an exact return. The 2D gets that from a layout that depends only on what is shown. The 3D's motion depends on its path, so it would need the memory.
- **Costs:**
  - The first press of each set still moves what stays: a median of 37 px and as much as 123 px on this scene. It does not meet "what stays stands".
  - A memory keyed by the question and the switches, dropped when the question changes.
  - An easing of the field that must be designed and measured.
  - The jolt of a first press is softened, not removed.

### Measured and not recommended

- **A stronger tether** (0.1). It halves the move, but the jolt is unchanged, the rest takes as long, the drift remains (back 4.7 px, two cycles 7.6 px), and it stiffens every other change of what is shown.
- **Holding what stays for the switch alone**, here through Update Energy 0. It is exact at the switch, but it is paid at the next change: 36 px median against 17 px, with a jolt of 26 px a frame against 10.
- **A lower update energy.** The record says it reaches the same rest more slowly. It was not measured again here.

**Recommendation: the first.** Of the rules here, it is the only one that leaves what stays where it stands without a debt. The held switch measured the debt; this rule avoids it by construction, since the field never changes at a switch. It was not built, so it is not measured itself. It is also the simplest: one field per question, with nothing remembered and no second way of moving a sphere. It is also the owner's own tie-break of 2026-10-31 taken to its end. The price is the default picture's shape and what the owner meant on 2026-11-18. Both are for the owner's eye, which should be put to them as matched pictures of this scene before anything is built.

If the owner wants the arrangement to answer the switches, as the 2D map's does, the alternative is the one to build, and the first press's move is then the price.

## Not measured

- Real-time frame pacing on a slower machine. With the clock stepped, every frame here takes a whole tick and every body's packing finishes in one frame. On a machine where a tick spans frames, the same path takes more frames.
- A switch pressed before the first picture has rested, which would find the camera still following.
- The recommended rule itself, and the alternative's easing, since neither was built.
- How a person sees the motion.

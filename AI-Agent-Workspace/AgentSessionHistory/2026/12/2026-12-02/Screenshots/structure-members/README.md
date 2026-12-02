# Structure Members: Around, Hand and Plate on the owner's picture

Historical record of 2026-12-02. It describes the build of that evening, the trial lever Tuning → 3D Layout → Spacing → Structure Members, and is not kept current.

## Why

The owner, before the 3D Structure layout's `tests/e2e` star at one hop ([Turn 5 of the December 2 record](../../2026-12-02.1.record.md#turn-5)): "I think in structural mode, we shouldn't try to radially spread the members so much as spread them like hands, trying to use only like 180 degrees of the space and extruding items out farther as needed to space things out maybe? It feels like the `tests/e2e` directory star is just _all_ connector lines and it's really hard for me to mouse over things I really care about."

## What was built

- **Around**, the default: the ball of 2026-11-08 (`packBall`).
- **Hand**: an open hub's members stand in front of it, away from its own parent, within 75 degrees of that axis; each, the largest first, as near the hub as it can stand clear of the others by the link gap, the one nearest the axis of those as near. The nearest tier fills first; later members stand farther out (`packHand`).
- **Plate**: the members packed a quarter of the link gap apart, from the middle out, on a dish just in front of the hub, its rim a quarter of its radius farther out than its middle; open subdirectories at its rim. A file's or closed directory's spoke is drawn only while it or its hub is hovered (`packPlate`, `isReferenceVisible`).
- The root of what is shown has no parent and keeps the ball in every value.
- The motion holds a hand or a plate by each member's spoke (its distance from its hub) and a lift (`FieldLift`): a spring on its height in front of the hub, read along the line from the hub's parent over that line's length at rest. Two forms failed first, in the headless twin of the owner's picture (128 files under one hub, the twin in this round's scratch): a brace, a second spring from each member to its hub's parent, let 75 of 128 hand members rest behind their hub, since the repulsion stretches the spokes and a brace of fixed length then pulls the member back; an angle held directly let a plate's middle members pass through their hub. With the lift, 0 of 128 rest behind in either value. Read over the line's length now rather than at rest, a chain of hands unfolding (a twin of `packages/explorer/src/client` at one hop) took 96 substeps a tick where the ball took 2, and the page's picture of that scene did not rest in four minutes; read over the line at rest it rests in 934 evaluations against the ball's 678.

## How the numbers were taken

`measure.ts` beside this file, through the browser lane. It serves `dist/explorer` and opens a 1440 × 900 Chromium page on the card, on the address `npm run live-docs:link` writes for each scene with Structure Members set in the address's layout settings, and reads every sphere's centre and radius and every wire's ends from the uploaded instance buffers each frame.

- **owner**: `--open tests --open tests/e2e --open tests/e2e/scenarios --pin tests/e2e/still-picture.ts --3d --layout structure --hops 1 --assets shown --related-docs shown --citing-docs shown`.
- **client**: `--open packages/explorer/src/client --3d --layout structure --hops 1`.
- **start**: `--3d --layout structure`, the whole repository at the layout's start.
- **open**: the owner's scene without the pin and with `tests/e2e` closed; its bubble's name is pressed and the motion read to rest.
- **lever**: the owner's scene at rest in Around, the select changed to Hand or Plate.

The pick is the page's own (`forceGraphView.ts` `nodeAt`): the renderer's ray against drawn spheres and skins, and where it meets none, the nearest drawn sphere whose projected radius, or 14 px at the least (`MIN_SPATIAL_HIT_RADIUS`, `forceGraphLabels.ts`), holds the point. A sphere's pick radius is the median, over 12 directions, of how far out from its centre the pick still returns it. A line takes the pointer only where no sphere does (`pickPointer`); the area share counted as line is the points within 2 px of a drawn Contains line, an approximation of its stroke.

Motion is read in the picture's own units, since the camera reframes as a picture settles and would move every sphere on screen.

## Numbers

All of `numbers.json`, at rest, in the picture each address opens (the camera is the page's own framing, which differs by value; "camera distance" says how far). Ink is the total drawn length on screen of the Contains lines; "passes" counts pairs of a drawn Contains line and a member not its own whose centre is within 12 px of it; the stem is the opened hub's line to its parent. "Turned" is the same picture after a 320 px drag across empty canvas.

| Picture | Rest (ms) | Contains lines drawn | Ink (px) | Passes within 12 px | Stem: members within 12 px / lines across | Members | Pick radius px, median / p10 / min (members with none) | Nearest centre px, median / p10 / min | Star's box: file / folder / line / nothing % | Star's reach (units) | World diagonal | Camera distance | Turned: ink / passes / pick median |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| owner/around | 10465 | 134 | 12531 | 551 | 9 / 0 | 120 | 13 / 8 / 0 (2) | 12.9 / 5.2 / 1.1 | 38.3 / 6.6 / 7 / 48 | 970 | 2722 | 2918 | 12597 / 506 / 13 |
| owner/hand | 9901 | 132 | 17052 | 841 | 0 / 0 | 120 | 12 / 7 / 0 (1) | 12.3 / 5.1 / 1.8 | 32.6 / 0.4 / 4.2 / 62.7 | 979 | 2907 | 2674 | 16220 / 914 / 13 |
| owner/plate | 9860 | 2 | 1112 | 14 | 3 / 0 | 120 | 9 / 4 / 0 (4) | 9.5 / 3.9 / 1.9 | 35.1 / 0.3 / 1.2 / 63.3 | 1066 | 2429 | 2107 | 20233 / 25 / 10 |
| client/around | 11249 | 55 | 2507 | 99 | 3 / 0 | 38 | 13 / 5 / 1 (0) | 12.4 / 7 / 3 | 48.6 / 19.1 / 4 / 28.2 | 337 | 2000 | 3777 | 2777 / 50 / 2 |
| client/hand | 10120 | 55 | 3189 | 39 | 2 / 0 | 38 | 14 / 11 / 0 (1) | 18 / 10.6 / 7.5 | 41.8 / 20.2 / 10.7 / 27.4 | 444 | 2154 | 3861 | 2966 / 111 / 10 |
| client/plate | 9951 | 17 | 626 | 18 | 1 / 0 | 38 | 13 / 10 / 5 (0) | 18.8 / 14.9 / 14.6 | 57.5 / 23.5 / 0 / 19 | 393 | 2050 | 3865 | 779 / 10 / 3 |

The turned plate's ink of 20,233 px is not what its still shows (no spokes are drawn in `owner-plate-turned.jpg`); the probe read the wires after the shot, and something lit the plate's spokes in between, most likely the drag's press leaving the hub as the keyboard's target. It is not trusted.

| Motion | Rest after (ms) | Frames recorded | Frames to last step of a unit | Largest step a frame (units) | Spheres turning back / of | Most turns |
| --- | --- | --- | --- | --- | --- | --- |
| open/around | 3435 | 258 | 131 | 427.4 | 124 / 130 | 58 |
| open/hand | 4166 | 345 | 144 | 514.9 | 120 / 129 | 65 |
| open/plate | 12232 | 663 | 417 | 284.8 | 126 / 131 | 59 |
| lever/around-to-hand | 3839 | 291 | 122 | 408.4 | 134 / 135 | 53 |
| lever/around-to-plate | 2874 | 235 | 117 | 342.5 | 134 / 135 | 62 |

The turning back is not to be read as ringing: Around, unchanged by this work, counts as many, so the count is dominated by something every value shares (most likely the page carrying the whole picture to keep its subject in place, which moves every sphere's coordinates). The largest steps, 280 to 515 units, are the pop's first frames, members leaving the bubble's skin, in every value.

The headless twin of the owner's star (a hub of 128 files, its subdirectory of 10, its parent's 8 files; this round's scratch, not kept) at rest: Around 251 ticks and 755 evaluations of the field, 62 of 128 members behind their hub's plane; Hand 170 ticks and 682 evaluations, none behind, its spokes stretched 1.12 to 1.22 times their packing by the repulsion; Plate 166 ticks and 965 evaluations, none behind, stretched 1.57 to 1.87 times.

**Not measured:** the whole repository at the layout's start. Nothing is open there but the root, and the root has no parent shown, so all three values draw the same ball by construction (`structureSpokes`; the unit case "leaves the root's own children in the ball"). The first attempt failed because `live-docs:link` writes no address that names nothing, and its open browser held the lane until it was stopped.

## What the pictures show

- `owner-around.jpg`, `owner-around-turned.jpg`: the owner's star as they saw it, spokes in every direction from `tests/e2e`, nine members within 12 px of the hub's line up to `tests`.
- `owner-hand.jpg`, `owner-hand-turned.jpg`: the star opens downward, away from `tests`; the line up to `tests` is clear, and `tests/e2e/scenarios` stands on the axis below with its own small hand opening farther down. The tree reads as a tree. But every member still has its spoke from one point, and the spokes are longer: a third more ink and half again as many lines passing near another's member. Seen from the side, as here, it reads as a hand; seen down its axis (the last cells of `open-hand-sheet.jpg`, where the camera came to rest looking along it) it is a full disc of spokes, no different from the ball.
- `owner-plate.jpg`, `owner-plate-turned.jpg`: no spokes, the hub's stem to `tests` and its stem to `scenarios` alone; the members are a loose field of dots beside the hub, not a plate. The repulsion spreads the packing to 1.6 to 1.9 times its size, so nothing says these dots belong together except that they are near each other, and the subdirectory at the rim hangs far off on a long stem. The members are closer on screen (nearest centre 9.5 px against 12.9) and so harder to hit (pick radius median 9 against 13, four with none).
- `client-around.jpg`, `client-hand.jpg`, `client-plate.jpg` and their turned stills: `packages/explorer/src/client` opened from the root. Hand fans away from the scan root and spaces its 38 members wider (nearest centre 18 px against 12); Plate the same spacing with 17 lines instead of 55, but again a loose scatter rather than a plate.
- `open-hand-sheet.jpg`, `open-plate-sheet.jpg`: pressing `tests/e2e`'s bubble, 12 cells 300 ms apart. Hand: the members leave the skin in about 600 ms and are in their hand by about 1.2 s; the camera then looks down the hand's axis. Plate: the members drift out for some three seconds and rest as a field of dots over a larger area than the hand's.

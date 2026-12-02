# A Display switch pressed off in 3D: the motion measured, its cause, and the mend

This is a historical record of 2026-12-02. It describes the code as it stood at `29e19edb3` and the mend that followed that day, in three rounds: the first, from "The mend" to "The tests", ran the motion ahead of the drawing until still and was refused for the wait it left; the second and third, at the end, damp the kept spheres and cut the run ahead short. For how the Explorer behaves now, read the code and its Live Docs.

## What was asked

The owner, 2026-12-02: "I noticed that in 3D there was no earthquake when _enabling_ a checkbox file tests, but the earthquake remains when unchecking that same checkbox." Their standing words for this kind of work: "Subtle parameter tuning. Gonna have to be motion-informed."

The day before (commit `e6c9c5a8e`), a press of a Display switch had been made to keep the arrangement each set of switches comes to rest at, and to glide back to a kept arrangement over sixteen frames. What the owner saw on December 2 was the press to an arrangement *not yet kept*: in their session it happened to be the switch going off.

## How it was measured

[`measure.ts`](measure.ts) drives the built Explorer in Chromium at 1,440 by 900, through the shared browser lane. It serves a build itself on port 8782: `before` is the build of `29e19edb3`, `after` the build with the mend. At every animation frame a callback in the page reads each sphere's centre from the instance buffers the GPU draws from and projects it with the camera, so what is measured is what is drawn. Time counts from the press's own event.

- **Scenes.** `packages/explorer/src/shared/types.ts` (the owner's), `packages/explorer/src/client/palette.ts` and `packages/engine/src/live-docs/graph.ts`, each pinned at 0, 1 and 2 hops; and the whole repository opened in 3D. Their addresses are in [`links.json`](links.json).
- **Switches.** Show Tests, Show Related Docs and Show Citing Docs, one at a time.
- **Presses.** Opened with the switch on: OFF (its arrangement not yet seen), ON (back to the one it opened with), OFF again (now seen). Opened with the switch off: ON (not yet seen), then OFF (back).
- **Measures, for the spheres a press keeps.** The largest step any takes between two frames; the frames in which any moves 0.1 px or more; the last frame with a step of 1 px or more; the first frame any moves; how far any goes beyond where it comes to rest, seen from where it began (a ring overshoots, a glide does not); the total move; the longest gap between animation frames; each directory bubble's change of centre and radius; and, after the presses, how far each sphere stands from where it stood before them (the round trip).

`npx tsx measure.ts summary <file>` prints a row for every press; `npx tsx measure.ts worst <file>` the worst of each measure and the first press set beside the press back. [`before.json`](before.json) and [`after.json`](after.json) hold every press with its per-frame series.

## The cause

A press to an arrangement not yet seen ran the motion on screen. Each sphere that stayed was held to where it stood by a tether of 1.5 times its mass (the tuning's own tether is 0.02), against the motion's unchanged drag of 0.2 a step. A spring that stiff under that little drag is a bell: a damping ratio of about 0.08, a swing of about ten ticks, about 40% beyond its rest at the first swing, and about forty frames before it stops. When the hidden spheres' forces vanished, every staying sphere was released into that bell; the sixteen-tick ramp of strength in front of it was not slow against a ten-tick swing. A press to an arrangement already seen does no physics at all: it interpolates over sixteen frames along a smoothstep, which cannot overshoot. So whichever direction a person pressed first rang, and every press after it glided; the owner's first press was OFF.

## The mend, first round

The same motion still finds the new arrangement, with the same forces and the same tether; it now runs **ahead of the drawing**, within the frame's physics budget of 10 ms, writing nothing to the spheres, until it is still (or 600 ticks have passed, when what is left plays on screen). Then the spheres glide there by the glide a seen arrangement uses. A first press and the press back are now one path walked both ways. The arrangement reached is the one the motion rests at, so what the forces make of the picture is kept; only the way there is drawn differently. A hand on a sphere during either stage stops it where it is drawn.

What it costs: until the motion is still, the kept spheres stand where they were (the spheres the switch hides vanish at once, and those it shows stand at their places of birth). On one hop that wait is about a tenth of a second. On two hops it is 0.3 to 2.8 s: around `types.ts`, 1.1 s for Show Tests off and 2.8 s for Show Tests on, opened with tests hidden; there the motion on screen had taken longer than that to stop before the mend (2.2 s and 6.0 s), so the picture comes to rest sooner than it did. In the whole repository's picture the wait is 1.8 to 6.7 s, longer than the ringing it replaces (Show Tests on, opened with tests hidden: before, moving from 0.2 s and ringing until 3.7 s; after, still until 6.8 s and gliding until 7.1 s). A tick of the motion over 1,430 spheres takes more than a frame's budget, so finding the rest off screen takes as many frames as the ring took on screen, and more, since the rest is reached only when the motion is wholly still. That wait is the question this record hands back: see "The wait" below.

## The numbers

Thirty scenes and switches, each opened both ways. A press that changed nothing drawn is left out. "First press" is the press to an arrangement not yet seen; "after it", every later press.

The worst of each measure, before the mend:

| measure | worst first press (scene) | worst press after it (scene) |
| --- | --- | --- |
| largest step px | 53.65 (palette-h2/tests opened off, first ON) | 20.47 (types-h2/tests opened off, OFF after ON) |
| last step >= 1 px ms | 5985 (types-h2/tests opened off, first ON) | 570.3 (types-h2/tests opened off, OFF after ON) |
| first move ms | 1149.5 (graph-h0/citing-docs opened off, first ON) | 295.8 (types-h0/citing-docs opened off, OFF after ON) |
| frames moving | 188 (whole/tests opened off, first ON) | 16 (types-h1/tests opened on, ON after OFF) |
| overshoot px | 63.55 (types-h2/tests opened off, first ON) | 0 |
| total move max px | 217.49 (types-h2/tests opened off, first ON) | 217.49 (types-h2/tests opened off, OFF after ON) |
| frame gap max ms | 716.7 (graph-h0/citing-docs opened off, first ON) | 316.6 (types-h0/citing-docs opened on, later OFF) |
| bubble centre max px | 83.83 (palette-h2/tests opened off, first ON) | 83.83 (palette-h2/tests opened off, OFF after ON) |
| bubble radius max px | 39.21 (palette-h2/related-docs opened off, first ON) | 39.21 (palette-h2/related-docs opened off, OFF after ON) |
| round trip max px | 0 | |

And after:

| measure | worst first press (scene) | worst press after it (scene) |
| --- | --- | --- |
| largest step px | 20.43 (types-h2/tests opened off, first ON) | 20.43 (types-h2/tests opened off, OFF after ON) |
| last step >= 1 px ms | 7060.1 (whole/tests opened off, first ON) | 685.5 (types-h2/tests opened on, ON after OFF) |
| first move ms | 6810.1 (whole/tests opened off, first ON) | 531.8 (types-h0/citing-docs opened off, OFF after ON) |
| frames moving | 16 | 16 |
| overshoot px | 0 | 0 |
| total move max px | 217.08 (types-h2/tests opened off, first ON) | 217.08 (types-h2/tests opened off, OFF after ON) |
| frame gap max ms | 433.3 (types-h0/citing-docs opened off, first ON) | 250.1 (types-h0/citing-docs opened off, OFF after ON) |
| bubble centre max px | 83.48 (palette-h2/tests opened off, first ON) | 83.48 (palette-h2/tests opened off, OFF after ON) |
| bubble radius max px | 39.21 (palette-h2/related-docs opened off, first ON) | 39.21 (palette-h2/related-docs opened off, OFF after ON) |
| round trip max px | 0 | |

The total move and the bubbles' changes are the same before and after, and the same both ways: where the spheres and directories end up is a fact of what is shown, and the mend does not change it. What changed is the way there.

The first press set beside the press straight after it, which walks back to where the first began (first / back), after the mend; the scenes where the press back moved a sphere half a pixel or more in a frame:

| scene / switch | opened | largest step px | frames moving | first move ms | last step >= 1 px ms | overshoot px |
| --- | --- | --- | --- | --- | --- | --- |
| types-h1/tests | on | 1.04 / 1.04 | 16 / 16 | 158.6 / 28.1 | 308.5 / 178 | 0 / 0 |
| types-h1/tests | off | 1.52 / 1.52 | 16 / 16 | 294 / 27.6 | 494 / 227.6 | 0 / 0 |
| types-h2/tests | on | 5.06 / 5.06 | 16 / 16 | 1289 / 185.5 | 1805.7 / 685.5 | 0 / 0 |
| types-h2/tests | off | 20.43 / 20.43 | 16 / 16 | 2962.8 / 135 | 3579.4 / 568.2 | 0 / 0 |
| types-h2/related-docs | on | 1.91 / 1.91 | 16 / 16 | 889 / 76.2 | 1105.7 / 292.8 | 0 / 0 |
| types-h2/related-docs | off | 1.53 / 1.53 | 16 / 16 | 1308.3 / 49.4 | 1525.1 / 266.1 | 0 / 0 |
| types-h2/citing-docs | on | 1.2 / 1.2 | 16 / 16 | 741.6 / 77.7 | 908.3 / 244.4 | 0 / 0 |
| types-h2/citing-docs | off | 1.49 / 1.49 | 16 / 16 | 1043.7 / 60.6 | 1243.7 / 260.7 | 0 / 0 |
| palette-h2/tests | on | 6.82 / 6.82 | 16 / 16 | 321.2 / 39.4 | 554.5 / 272.8 | 0 / 0 |
| palette-h2/tests | off | 16.2 / 16.2 | 16 / 16 | 926.9 / 44.4 | 1193.5 / 294.5 | 0 / 0 |
| palette-h2/related-docs | on | 2.42 / 2.42 | 16 / 16 | 657.1 / 61.4 | 873.8 / 278.1 | 0 / 0 |
| palette-h2/related-docs | off | 2.41 / 2.41 | 16 / 16 | 843.8 / 59.3 | 1077.1 / 292.7 | 0 / 0 |
| palette-h2/citing-docs | on | 1.18 / 1.18 | 16 / 16 | 447.1 / 62 | 613.8 / 228.8 | 0 / 0 |
| palette-h2/citing-docs | off | 2.47 / 2.47 | 16 / 16 | 726.3 / 45.1 | 943 / 261.7 | 0 / 0 |
| graph-h1/tests | on | 0.85 / 0.85 | 16 / 16 | 84.3 / 28.3 | none / none | 0 / 0 |
| graph-h1/tests | off | 1.22 / 1.22 | 16 / 16 | 210.9 / 28.7 | 377.5 / 195.3 | 0 / 0 |
| graph-h2/tests | on | 2.36 / 2.36 | 16 / 16 | 224.5 / 61.3 | 441.1 / 278 | 0 / 0 |
| graph-h2/tests | off | 6.62 / 6.62 | 16 / 16 | 960.3 / 44 | 1227 / 277.3 | 0 / 0 |
| graph-h2/related-docs | on | 1.01 / 1.01 | 16 / 16 | 674.9 / 61.3 | 791.5 / 211.3 | 0 / 0 |
| graph-h2/related-docs | off | 1.13 / 1.13 | 16 / 16 | 843.6 / 61.3 | 1026.9 / 228 | 0 / 0 |
| graph-h2/citing-docs | on | 1.11 / 1.11 | 16 / 16 | 639.9 / 60.9 | 806.5 / 244.2 | 0 / 0 |
| graph-h2/citing-docs | off | 2.29 / 2.29 | 16 / 16 | 892.3 / 75.9 | 1125.6 / 292.6 | 0 / 0 |
| whole/tests | on | 1.25 / 1.25 | 16 / 16 | 1873 / 111.1 | 2056.2 / 294.4 | 0 / 0 |
| whole/tests | off | 6.66 / 6.66 | 16 / 16 | 6810.1 / 68.7 | 7060.1 / 318.7 | 0 / 0 |
| whole/related-docs | on | 0.64 / 0.64 | 14 / 14 | 3191.5 / 153.4 | none / none | 0 / 0 |
| whole/related-docs | off | 5.47 / 5.47 | 16 / 16 | 5676.7 / 126.1 | 5943.3 / 409.5 | 0 / 0 |
| whole/citing-docs | off | 1.66 / 1.66 | 16 / 16 | 4027.1 / 111.5 | 4227.1 / 311.4 | 0 / 0 |

Before the mend the same pairs stood, for example, at 3.2 / 1.04 px and 77 / 16 frames (types-h1/tests opened on), 39.49 / 20.47 px and 175 / 16 frames (types-h2/tests opened off), and 13.7 / 6.67 px and 188 / 16 frames (whole/tests opened off); `measure.ts worst before.json` prints them all.

## The wait

Every press now moves the same way both directions; the first press of a switch waits, still, while the motion is found off screen. At two hops the wait ends before the old ringing used to; in the whole repository it does not, and a person would see the picture stand still for up to seven seconds after a press. Two honest ways look different here, so the choice is not made in this record:

- **Keep the motion ahead of the drawing** (what was built). The same glide both ways, no overshoot, and a still wait that grows with the picture's size. The wait could be shortened by letting the motion take more of each frame while nothing on screen is moving, which trades the page's quickness to a hover for that time.
- **Run the motion on screen, without the ring.** Untried. The ring comes from momentum under a stiff tether; the kept spheres could instead follow the forces with no momentum (a flow rather than a swing), which cannot overshoot and starts moving at once. Its path would ease out rather than ease in and out, so the first press would no longer look like the press back, and its first frames would carry the largest steps unless its strength were ramped.

## The owner's scene

`types.ts` pinned at one hop, Show Tests:

| press | largest step | frames moving | last step of 1 px | overshoot |
| --- | --- | --- | --- | --- |
| before: first OFF | 3.2 px | 77 | 669 ms | 4.57 px |
| before: ON back | 1.04 px | 16 | 193 ms | 0 |
| after: first OFF | 1.04 px | 16 | 309 ms | 0 |
| after: ON back | 1.04 px | 16 | 178 ms | 0 |
| before: first ON, opened with tests hidden | 8.47 px | 101 | 1,125 ms | 31.55 px |
| after: first ON, opened with tests hidden | 1.52 px | 16 | 494 ms | 0 |

The first press's later last step (309 ms against 178) is the first-press frame gap below, plus the few frames the motion runs ahead.

## The sheets

Each is 24 frames 100 ms apart from the press of Show Tests off, `types.ts` at two hops; the label gives the time of the frame and the time the picture last changed.

- [`before-types-h2-tests-off-sheet.jpg`](before-types-h2-tests-off-sheet.jpg): still moving at 2,285 ms.
- [`after-types-h2-tests-off-sheet.jpg`](after-types-h2-tests-off-sheet.jpg): the tests vanish at about 190 ms, the kept spheres glide from about 350 ms, and nothing changes after 835 ms.

## Found on the way

- **A sphere with no wire.** In the owner's picture with tests shown, `tests/integration/live-docs/parity-ledger.json` stood with no wire drawn to it. It is the only file of `tests/integration` beyond the hop shown, so since 2026-11-18 it stands alone where its directory's shell would. Its one connection is to `packages/explorer/src/client/pathfind.ts`, one hop out. The rest's rule of 2026-11-25 hides a wire between two files at rest unless it touches the asked file, a shell or the sphere under the pointer, and this one touched none. A lone file now counts as the shell it stands for: its wires are drawn as the shell's would be.
- **The first press of any switch costs a long frame.** The first press of a switch in a page holds the next animation frame for 50 to 120 ms, and up to 700 ms at zero hops with Show Citing Docs, even when the press changes nothing drawn (Show Related Docs at one hop around `types.ts`). It is not the motion, and it is the same before and after the mend; its cause was not looked for.
- **`tests/e2e/force-graph-reveal.spec.ts`, "a membership change keeps what is shown and brings the newcomers in pieces of the rule's sizes", is red at `29e19edb3`.** Since `e6c9c5a8e` a pure Display switch admits every newcomer in one frame (the pieces froze the kept spheres for fifteen frames and then jolted, that day's reason), and the case and the Explorer design still describe the pieces. Which of the two stands is a question for the owner; this mend leaves both as they were.

## The tests

- `packages/explorer/src/client/views/forceGraphLayout.test.ts`: "presses Show Tests OFF as calmly as ON" holds the uncached press to the cached press's own largest step and length, with no overshoot and the round trip at zero; red at `29e19edb3` (the largest step 2.31 against 0.86). "finds a Display switch's arrangement ahead of the drawing" holds that nothing is drawn moving until the motion is still, that the glide is sixteen frames, and that a hand stops it.
- `packages/explorer/src/client/views/forceGraphZeroHops.test.ts`: a lone file's wires are drawn at rest; red on the old scope.
- `tests/e2e/force-graph-update.spec.ts`: the owner's picture opened with tests shown and with them hidden; the first press is held to the press back's largest step (a quarter over at most), its frames moving (two over at most), no overshoot and the round trip under half a pixel. Red at `29e19edb3`: 2.38 px against 0.77 opened shown, 6.07 px against 1.11 opened hidden. A third case holds that every sphere of the owner's picture hangs on a wire drawn at rest; red at `29e19edb3` with `parity-ledger.json` alone.

## Second round: damping, and a cap on the run ahead

The coordinator refused the first round's wait: a press followed by seconds in which nothing the person sees moves is a worse fault than the ringing, since cause and effect come apart. Two changes were tried together:

- **Damping at the cause.** Under the motion's own drag of 0.2 a staying sphere's tether is a bell (damping ratio 0.082). Each staying sphere was given the drag that damps it critically: twice the square root of the strength times its stiffness per unit of mass. Damped for its tether alone (drag 2.45), a hub held by many springs as well still passed its balance, by 1.04 units of a picture 1,205 across, in the unit scene modelled on `types.ts`; damped for its tether and its springs summed, by 0.04, still after 11 ticks against 99, and at a rest within 1e-9 units of the lightly damped one. Drag changes the path, not where the forces balance.
- **A cap on the run ahead.** 150 ms from its first call, taking up to three times the frame's 10 ms while it runs; then the spheres glide to where it got and the rest plays on screen.

The newcomers were damped too in this round, each for its own tether and springs. That was dropped: in the whole repository's picture with Show Tests turned on, the newcomers crowded the staying spheres for longer, which went 16.9 px beyond where they came to rest against 7.9 px with the newcomers at their own drag ([`round2-capped.json`](round2-capped.json)); and run ahead uncapped, the same press stood still for 19 s ([`round2-uncapped.json`](round2-uncapped.json)), against 0.47 s for Show Tests off. The uncapped run was dropped with it: one rule in both directions, cut at 150 ms.

The first press's held frame was profiled in this round ([`round2-first-press-profile.txt`](round2-first-press-profile.txt), `measure.ts profile`): the click's own task took 48.6 ms on a first press and 13.2 ms on a second (Show Citing Docs at zero hops around `types.ts`). It is `packages/explorer/src/client/index.ts`'s change handler for the switch (lines 641 and 642 for Show Tests, 665 to 668 and 680 to 682 for the documents' switches), which calls `persistExploration` (about 5 ms) and then the view's `render` (`spatialGraphOf`, `spatialScope`, `fileConnections`, about 37 ms) in the click's task. Beyond it, the main thread's largest cost in the frames after the press was the compositor's commit, 122 to 144 ms of 600, waiting on the graphics process, which the script profile calls "(program)". `positionNames` (`forceGraphView.ts`), which reads the page's layout every frame, took about 0.7 ms a frame all told and its layout reads under 0.1 ms; caching them could not buy the millisecond the coordinator asked for, so they were left as they were.

## Third round: the ruling, built and measured

The coordinator ruled: damp the staying spheres only, critically for their tether and springs together and never under 0.2, the newcomers keeping the motion's own drag, so that where they come to rest stays the forces' own; one cap both ways; newcomers in pieces, as the reveal's rule asks (December 1 had admitted a switch's newcomers in one frame; withdrawn, and `tests/e2e/force-graph-reveal.spec.ts`'s membership case is green again). And an amended acceptance: where a press brings no newcomer, the first round's (no overshoot over 0.5 px, the largest step no more than a quarter over the press back's); where newcomers enter, a staying sphere may be pushed out by them and come back once, as a pin's newcomers push it, but must not ring. The probe counts, for each staying sphere, the times its frame-to-frame step turns back along its own line of travel (from where it stood to the farthest it went; steps of 0.1 px or more): a glide or a push that comes back turns at most once, a ring again and again. At `29e19edb3` the owner's picture rang 23 and 18 times (the browser case's red run).

[`round3.json`](round3.json) holds every press of the matrix on the third round's build. The worst of each measure, before (`29e19edb3`) and after:

Before, at `29e19edb3` (no reversals were counted then; a first press that draws more spheres than it found is taken to bring newcomers):

| measure | worst first press bringing no newcomer (scene) | worst first press bringing newcomers (scene) | worst press after it (scene) |
| --- | --- | --- | --- |
| first drawn response ms | 431.1 (types-h0/citing-docs opened on, first OFF) | 716.2 (graph-h0/citing-docs opened off, first ON) | 328.6 (types-h0/citing-docs opened on, later OFF) |
| reversals along the line of travel, most | none | none | none |
| largest step px | 18.9 (palette-h2/tests opened on, first OFF) | 53.65 (palette-h2/tests opened off, first ON) | 20.47 (types-h2/tests opened off, OFF after ON) |
| last step >= 1 px ms | 2172 (types-h2/tests opened on, first OFF) | 5985 (types-h2/tests opened off, first ON) | 570.3 (types-h2/tests opened off, OFF after ON) |
| first move ms | 482.1 (whole/related-docs opened on, first OFF) | 1149.5 (graph-h0/citing-docs opened off, first ON) | 295.8 (types-h0/citing-docs opened off, OFF after ON) |
| frames moving | 101 (palette-h2/tests opened on, first OFF) | 188 (whole/tests opened off, first ON) | 16 (types-h1/tests opened on, ON after OFF) |
| overshoot px | 28.24 (palette-h2/tests opened on, first OFF) | 63.55 (types-h2/tests opened off, first ON) | 0 (types-h1/tests opened on, ON after OFF) |
| total move max px | 72.69 (palette-h2/tests opened on, first OFF) | 217.49 (types-h2/tests opened off, first ON) | 217.49 (types-h2/tests opened off, OFF after ON) |
| frame gap max ms | 399.9 (types-h0/citing-docs opened on, first OFF) | 716.7 (graph-h0/citing-docs opened off, first ON) | 316.6 (types-h0/citing-docs opened on, later OFF) |
| bubble centre max px | 26.81 (palette-h2/tests opened on, first OFF) | 83.83 (palette-h2/tests opened off, first ON) | 83.83 (palette-h2/tests opened off, OFF after ON) |
| bubble radius max px | 34.93 (palette-h2/related-docs opened on, first OFF) | 39.21 (palette-h2/related-docs opened off, first ON) | 39.21 (palette-h2/related-docs opened off, OFF after ON) |
| round trip max px | 0 (types-h1/tests opened on) | | |

After, the third round's build:

| measure | worst first press bringing no newcomer (scene) | worst first press bringing newcomers (scene) | worst press after it (scene) |
| --- | --- | --- | --- |
| first drawn response ms | 222.7 (whole/related-docs opened on, first OFF) | 821 (palette-h2/related-docs opened on, first OFF) | 721.5 (types-h2/citing-docs opened on, later OFF) |
| reversals along the line of travel, most | 0 (whole/tests opened on, first OFF) | 6 (types-h2/tests opened off, first ON) | 0 (whole/tests opened on, ON after OFF) |
| largest step px | 6.81 (palette-h2/tests opened on, first OFF) | 14.78 (palette-h2/tests opened off, first ON) | 18.98 (types-h2/tests opened off, OFF after ON) |
| last step >= 1 px ms | 489.1 (types-h2/citing-docs opened on, first OFF) | 2257.7 (whole/tests opened off, first ON) | 2058.1 (types-h2/citing-docs opened on, ON after OFF) |
| first move ms | 322.6 (whole/related-docs opened on, first OFF) | 1008.3 (types-h2/citing-docs opened off, first ON) | 721.5 (types-h2/citing-docs opened on, later OFF) |
| frames moving | 24 (whole/related-docs opened on, first OFF) | 106 (palette-h2/tests opened off, first ON) | 16 (whole/tests opened on, ON after OFF) |
| overshoot px | 0.28 (whole/related-docs opened on, first OFF) | 23.11 (types-h2/tests opened off, first ON) | 0 (whole/tests opened on, ON after OFF) |
| total move max px | 72.73 (palette-h2/tests opened on, first OFF) | 201.12 (types-h2/tests opened off, first ON) | 201.12 (types-h2/tests opened off, OFF after ON) |
| frame gap max ms | 216.7 (whole/related-docs opened on, first OFF) | 333.3 (palette-h2/related-docs opened on, first OFF) | 716.6 (types-h2/citing-docs opened on, later OFF) |
| bubble centre max px | 26.92 (palette-h2/tests opened on, first OFF) | 80.9 (palette-h2/tests opened off, first ON) | 80.9 (palette-h2/tests opened off, OFF after ON) |
| bubble radius max px | 25.55 (graph-h0/tests opened on, first OFF) | 39.25 (palette-h2/related-docs opened off, first ON) | 39.25 (palette-h2/related-docs opened off, OFF after ON) |
| round trip max px | 0 (whole/tests opened on) | | |

Scene by scene after, the first press beside the press back (first / back), where the press back moved a sphere half a pixel or more in a frame:

| scene / switch | opened | first press brings newcomers | first drawn response ms, first / back | largest step px | frames moving | first move ms | last step >= 1 px ms | overshoot px | reversals, most |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| whole/tests | on | no | 155.8 / 109.7 | 1.13 / 1.25 | 20 / 16 | 255.8 / 109.7 | 422.5 / 309.7 | 0.25 / 0 | 0 / 0 |
| whole/tests | off | yes | 124.5 / 76.8 | 4.15 / 6.66 | 102 / 16 | 907.8 / 76.8 | 2257.7 / 326.7 | 7.86 / 0 | 5 / 0 |
| types-h1/tests | on | no | 122.5 / 44.3 | 1.04 / 1.04 | 16 / 16 | 122.5 / 44.3 | 255.9 / 194.4 | 0 / 0 | 0 / 0 |
| types-h1/tests | off | yes | 126.1 / 43.2 | 1.49 / 1.49 | 16 / 16 | 476.1 / 43.2 | 692.8 / 243.2 | 0 / 0 | 0 / 0 |
| whole/citing-docs | off | yes | 159.5 / 124.7 | 1.02 / 1.66 | 37 / 16 | 359.5 / 124.7 | 776.2 / 358 | 0.4 / 0 | 0 / 0 |
| types-h2/tests | on | yes | 121.1 / 74.6 | 5.06 / 5.06 | 16 / 16 | 171 / 74.6 | 404.4 / 324.6 | 0 / 0 | 0 / 0 |
| types-h2/tests | off | yes | 174.2 / 412.4 | 14.56 / 18.98 | 95 / 16 | 907.5 / 412.4 | 1940.8 / 1695.7 | 23.11 / 0 | 6 / 0 |
| types-h2/related-docs | on | yes | 494.6 / 183.8 | 1.4 / 1.89 | 44 / 16 | 628 / 183.8 | 1344.6 / 600.5 | 1 / 0 | 1 / 0 |
| types-h2/related-docs | off | yes | 383.5 / 122.5 | 1.46 / 1.53 | 68 / 16 | 916.7 / 122.5 | 1883.4 / 389.2 | 2.34 / 0 | 5 / 0 |
| types-h2/citing-docs | on | no | 189 / 691.6 | 1.2 / 1.2 | 16 / 16 | 289.1 / 691.6 | 489.1 / 2058.1 | 0 / 0 | 0 / 0 |
| types-h2/citing-docs | off | yes | 658.3 / 151.4 | 0.92 / 1.5 | 90 / 16 | 1008.3 / 151.4 | none / 618.1 | 3.83 / 0 | 4 / 0 |
| palette-h2/tests | on | no | 122.2 / 58.1 | 6.81 / 6.81 | 16 / 16 | 122.2 / 58.1 | 355.5 / 341.5 | 0 / 0 | 0 / 0 |
| palette-h2/tests | off | yes | 157 / 42.4 | 14.78 / 16.08 | 106 / 16 | 806.9 / 42.4 | 1756.9 / 292.4 | 9.55 / 0 | 3 / 0 |
| palette-h2/related-docs | on | yes | 821 / 300.1 | 3.64 / 2.42 | 38 / 16 | 937.6 / 300.1 | 2221 / 983.3 | 1.01 / 0 | 1 / 0 |
| palette-h2/related-docs | off | yes | 224.2 / 58 | 2.29 / 2.42 | 52 / 16 | 624.1 / 58 | 840.8 / 291.4 | 2.77 / 0 | 3 / 0 |
| palette-h2/citing-docs | on | no | 188.6 / 58.9 | 1.18 / 1.18 | 16 / 16 | 255.3 / 58.9 | 421.9 / 242.3 | 0 / 0 | 0 / 0 |
| palette-h2/citing-docs | off | yes | 191.3 / 58.6 | 2.48 / 2.47 | 17 / 16 | 374.7 / 58.6 | 591.3 / 275.3 | 0.34 / 0 | 0 / 0 |
| graph-h1/tests | on | no | 72.2 / 44.3 | 0.85 / 0.85 | 16 / 16 | 72.2 / 44.3 | none / none | 0 / 0 | 0 / 0 |
| graph-h1/tests | off | yes | 77.2 / 27.4 | 1.21 / 1.21 | 16 / 16 | 360.6 / 27.4 | 527.2 / 194.1 | 0 / 0 | 0 / 0 |
| graph-h2/tests | on | yes | 187.7 / 59.3 | 2.36 / 2.36 | 16 / 16 | 254.5 / 59.3 | 471.1 / 292.6 | 0 / 0 | 0 / 0 |
| graph-h2/tests | off | yes | 192.7 / 44.4 | 6.85 / 6.65 | 52 / 16 | 792.7 / 44.4 | 1059.3 / 311.1 | 2.87 / 0 | 4 / 0 |
| graph-h2/related-docs | on | yes | 205.9 / 75.3 | 1.01 / 1.01 | 16 / 16 | 322.5 / 75.3 | 455.9 / 208.7 | 0.43 / 0 | 0 / 0 |
| graph-h2/related-docs | off | yes | 208.9 / 60.4 | 1.15 / 1.14 | 33 / 16 | 558.9 / 60.4 | 742.1 / 227 | 1.12 / 0 | 1 / 0 |
| graph-h2/citing-docs | on | no | 199.8 / 61.5 | 1.11 / 1.11 | 16 / 16 | 299.8 / 61.5 | 466.4 / 244.8 | 0 / 0 | 0 / 0 |
| graph-h2/citing-docs | off | yes | 241.5 / 60.4 | 2.25 / 2.17 | 41 / 16 | 624.9 / 60.4 | 841.5 / 277.1 | 0.79 / 0 | 3 / 0 |
| whole/related-docs | on | no | 222.7 / 144.3 | 0.6 / 0.66 | 24 / 14 | 322.6 / 160.9 | none / none | 0.28 / 0 | 0 / 0 |
| whole/related-docs | off | yes | 206.8 / 206.8 | 5.2 / 5.47 | 83 / 16 | 690.1 / 206.8 | 1673.4 / 590.1 | 2.37 / 0 | 6 / 0 |

What holds, and what does not, against the amended acceptance:

- **Where a press brings no newcomer, it holds everywhere.** Overshoot 0.28 px at most (Show Related Docs off in the whole picture), and every first press's largest step at or under its press back's (whole picture, Show Tests off: 1.13 against 1.25 px; 20 frames moving against 16).
- **The owner's scene holds both ways.** `types.ts` at one hop, Show Tests: off, 1.04 px and 16 frames as the press back, no overshoot, no reversal; on (opened with tests hidden), 1.49 px and 16 frames as the press back, no overshoot, no reversal, the newcomers in pieces first, so its first move is at 476 ms against the press back's 43.
- **Where newcomers enter at two hops and in the whole picture, the reversals do not hold.** A staying sphere turns back up to 6 times (Show Tests on around `types.ts` at two hops, 23.1 px beyond its rest; Show Related Docs on in the whole picture, 2.4 px); 5 in the whole picture's Show Tests on, 7.9 px. At `29e19edb3` the same presses went 63.6 and 42.6 px beyond their rest. The staying spheres no longer ring on their own tethers; what turns them is the newcomers, which keep the motion's own drag and ring on their springs while the rest plays on screen, and pull the staying spheres they are wired to back and forth.
- **The arrangement at rest moved where newcomers entered in pieces at two hops.** Against `29e19edb3`: Show Tests on around `types.ts` at two hops, the largest total move 201.1 px against 217.5; around `palette.ts`, 171.2 against 169.5 px and a bubble 2.9 px; Show Related Docs around `types.ts`, 20.3 against 20.4. Everywhere else, total moves and bubbles agree within half a pixel. Entering in pieces and settling partly on screen, the newcomers reach a neighbouring balance of the same forces.
- **Round trip 0 everywhere.**
- **The longest frame gap was longer than before in 62 of 145 presses**, most by one or two frames, a few by much more (Show Citing Docs around `types.ts` at two hops, a press back of 683 ms against 67). The third round's matrix ran beside the gate's unit and integration tests and other agents' work on the same machine, so this column cannot tell the change from the load; it is not claimed either way.
- **The first drawn response is over 200 ms in some scenes**: Show Related Docs around `palette.ts` at two hops, 821 ms on its first press and up to 300 after; Show Citing Docs around `types.ts` at two hops, a later press at 722 ms; elsewhere at two hops and in the whole picture, 150 to 250 ms. The floor is the press's own task in `index.ts` (above) and the frame it holds; the long ones coincide with frame gaps of the same length.

What a person sees on the first Show Tests on in the whole picture: the tests stream in nearest first over about three-quarters of a second while everything already there stands still; then everything starts to move together within the next frames, the files near the newcomers drifting outward, a handful wobbling as the newcomers settle, and the picture quiet by 2.3 s. Before the mend it lurched at once and rang until 3.7 s; in the first round it stood still for 6.8 s and then glided.

The tests of the second and third rounds:

- `forceGraphLayout.test.ts`: "moves the spheres within FILTER_AHEAD_MS of a Display switch's press however long the motion takes, plays the rest on screen without overshoot, and rests where the motion rests", red at the first round's code (the first move at 5,602 ms of frames 50 ms apart, against at most 250); and "damps a staying sphere critically on its tether, which changes the path and not where the forces balance", red there too (7.17 units beyond rest against at most 0.12).
- `tests/e2e/force-graph-update.spec.ts`: the owner's picture opened with tests hidden now holds its first press, which brings the tests in, to no staying sphere turning back more than once and to an excursion of at most 1 px (0 measured in the third round; 1 px is twice the half-pixel bound of a press with no newcomer, for the newcomers' push across a frame's rounding). Red at `29e19edb3`: 18 reversals. The case opened with tests shown is unchanged (red there at 2.38 px against 0.77).
- `tests/e2e/force-graph-reveal.spec.ts`, the membership case, green again as written.

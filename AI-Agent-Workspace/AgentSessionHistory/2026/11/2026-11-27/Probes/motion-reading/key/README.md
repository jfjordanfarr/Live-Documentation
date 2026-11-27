# Motion reading: the key and its method

Historical record of a measurement, 2026-11-27. Built by a builder for the root of that day's session; the judges read only `../clips/` and are never told of this folder.

## Why

The owner asked whether Claude-family models can judge how the Explorer looks in motion, or whether motion questions should go to Gemini 4 Neon, which decodes video at about one frame a second and had been reviewing `0.2x`-slowed `.webm` clips on the days before (the November 24 and 25 records). Claude models here see still images only, so reading motion means reading time-ordered frames. A model's opinion of its own eyes would be a thing grading itself, so this is a blind test: real transitions of the real product, captured as timestamped frame sheets, nine of them with one defect planted at capture time, and this answer key.

## What is here

- `key.json`: for every clip its id, the transition, how it was triggered (address, stored tuning, steps), how its time was controlled and the frame times, `planted` (null, or what, which element, which frames and how), a `subtlety` of obvious, moderate or subtle as the builder judged it, and what was seen that was not planted (`noticed_in_control` for the seven untouched clips, `noticed_unplanted` for the nine planted ones).
- `capture.ts`: the capture (server, browser, the two clocks, the frames). `clips.ts`: the sixteen clips, their triggers and their plants. `sheets.ts`: the compositing step that copies the frames and draws `sheet.png` with its stamps.
- `logs/<id>.json`: each capture's log: every frame's stamp and the page time the clocks had reached, the page's motion flags at each frame (arrival, camera, moving, turning, transition, busy, running animations), the planted element where there is one, and, for the 2D moves and the plants, per-frame measurements (card places, label place).

To capture again (build first, `npm run build` and `npm run e2e:bundles`, outside the browser lane):

```
node scripts/browser-lane.mjs --label <who> -- npx tsx <this folder>/capture.ts --only c-d68e,c-1b1e --out <scratch>
npx tsx <this folder>/sheets.ts --from <scratch> --to <this folder>/../clips --only c-d68e,c-1b1e
```

`--probe` instead takes a JPEG at every 16 ms step (or every `probeEvery`) with the motion flags, which is how each clip's timing was learned before its frame spacing was chosen. A run serves `dist/explorer` itself on a free port and stops the server when it ends. Captures were made four to eight clips a hold; none came near the five-minute cap, and no command was refused.

## Time

Every clip runs on two clocks that move only when the script moves them, together, in steps of one 16 ms frame:

1. **Script time.** Playwright's fake clock is installed before the page loads (`page.clock.install`, then `pauseAt` once the picture is ready), so that `performance.now`, `Date`, timers and `requestAnimationFrame` advance only by `clock.runFor`. Installed before load, it is also what D3's timer and Three's loop capture. This drives the arrival's camera ease, the branch moves (pins, the unconnected rows, the history step), the 2D to 3D and 3D to 2D transitions, the 3D simulation and its camera, and the Mirror turn's pin exchange.
2. **Animation time.** The document timeline is stopped through the DevTools protocol (`Animation.setPlaybackRate` 0), and at every step every CSS transition, CSS animation and Web Animation that is running is moved on by the same 16 ms by setting its `currentTime`. This drives the Mirror turn (Web Animations), the look change's cross-fade (CSS keyframes), and the hover, fade and colour transitions. An animation first seen at a step began inside it and is left at its start, so it is true to within one frame. A finished animation fires its events as usual, which the Mirror turn's end relies on.

A frame is taken between steps, with both clocks stopped, so no frame is torn. Frame 1 is taken before the action and the action follows at once at 0 ms; frame k is at (k − 1) × step. Steps were chosen per clip from a dense probe of the same transition so that the 16 frames run from just before the action to about the end of its motion: 32 ms (unconnected rows, history step), 48 ms (Mirror, pins), 64 ms (arrival), 112 ms (3D to 2D), 144 ms (2D to 3D), 160 ms (3D settle).

How far the stamps can be trusted, by kind:

| Kind | Driven by | Trust |
| --- | --- | --- |
| Arrival pull-back | camera: `requestAnimationFrame` and `performance.now`; look cross-fade: CSS keyframes | High: the page's own clock reads the stamp; the ease began at the first frame after the pointer left (16 ms). |
| Mirror turn | Web Animations over 620 ms; pin exchange by `setTimeout` | High: the animations' own `currentTime` is the stamp. |
| 2D to 3D, 3D to 2D | `requestAnimationFrame` over 1,400 ms; then the 3D simulation and camera | High as page time. Not represented: the copying of the cards, made in slices between `MessageChannel` messages, runs in real time between steps and costs no page time, so the transition starts at 32 to 48 ms where a slow machine spends hundreds; no long frames. |
| 3D settle after a drag | simulation ticks on `requestAnimationFrame` | High as page time, with a caveat: the per-frame work budget is measured with `performance.now`, which does not move inside a frame, so every frame reaches the end of its tick, as a fast machine draws it. A slow machine draws the same path over more frames. The drag itself happened in running time before the freeze. |
| 2D rearrangement (pins, unconnected rows, history) | `requestAnimationFrame` and `performance.now`, easeInOutCubic over 450 ms; fades by CSS | High: within one 16 ms frame. |

No stamp is a guess. Every clip ran with the Local Map's continuing search off (`searchStarts: 0`), as the browser suite does, so that no rearrangement of the search's own falls inside a clip; everything else is the shipped default unless `key.json` says otherwise (Arrival: Reading Size for the pin clips, so that the pins can be pressed).

## Planting

Every clip, planted or not, ran with the same page hook (`PLANT_HOOK` in `capture.ts`): `performance.now` and each frame's timestamp pass through an optional warp, and an optional function runs before and after each frame callback. Unset, as in the seven untouched clips, it changes nothing; it is there so that planted and untouched clips ran the same page. A plant only sets what the hook reads, injects a style, sets one element's inline style, or bends the clocks; no source of the product was changed. Each plant was checked in its own frames, by eye on the sheet and by the logged measurement, and one first plant was replaced because it did not show: a layering fault in the 3D to 2D transition (the transition's wire canvas raised above its cards) was indistinguishable from the unplanted frames, since the cards are still translucent while they unfold; that clip carries a one-frame flash instead.

| Kind of defect | Clip | Subtlety |
| --- | --- | --- |
| stall | c-d68e | moderate |
| wrong order | c-3078 | moderate |
| late pop | c-9592 | moderate |
| one-frame flash | c-0d09 | obvious |
| end shift | c-7e1a | subtle |
| easing change | c-466e | subtle |
| teleport | c-20f5 | obvious |
| wobble | c-8565 | moderate |
| colour flash | c-c796 | obvious |

Every kind of transition that carries a plant has at least one untouched clip of its kind: arrival (c-1b1e), Mirror (c-f3e7), 2D to 3D (c-1f52; the 3D to 2D clip c-0d09 has no untouched twin), 3D settle (c-c488), pin rearrangement (c-d2de), unconnected rows (c-e790, the fold, beside the planted unfold), history step (c-71eb).

## What the untouched clips show that is real

Scoring should read `noticed_in_control` and `noticed_unplanted` before counting a judge's finding as false. The product as built shows, without any plant: a one-frame doubled text at the end of the arrival (the Look After cross-fade, c-1b1e and c-d68e frame 13); a cut from the transition's spheres to the live 3D picture with its shells and labels at the end of 2D to 3D (c-1f52 and c-9592, frames 10 to 11), and the mirror cut at the start of 3D to 2D (c-0d09, frames 1 to 2); amber wires that flash on and fade within about 100 ms when a pin is pressed, and wires drawn broken mid-move (c-d2de, c-466e); unconnected rows that appear or vanish whole in one frame while only the neighbours are animated (c-8565, c-e790). In a first capture of c-7e1a, with the pointer left on the let-go sphere, its neighbours' names and lit wires showed for one frame at 160 ms; the clip was captured again with the pointer moved away.

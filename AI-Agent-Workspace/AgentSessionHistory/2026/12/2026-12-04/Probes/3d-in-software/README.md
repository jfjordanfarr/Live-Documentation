# The 3D map in software, a lost context, and where the Flow settle goes: the instruments and what they printed

_Historical, 2026-12-04, builder `layouts`, on `099b199e8` and the branch built on it. The machine was shared with other builders, and the load is printed beside every reading. The stills and the judgement by eye are in [the screenshots' README](../../Screenshots/3d-in-software/README.md)._

## How to run the instruments again

1. Copy each `*.txt` here, without its `.txt`, into a folder `.measure-layouts/` at the repository's root. Their imports are relative to that folder.
2. Build: `npm run build`, then `npm run e2e:bundles`.
3. Run each through the lane: `node scripts/browser-lane.mjs --label <who> -- npx playwright test --config .measure-layouts/measure.config.ts <name>`.
4. Steer them with environment variables:
   - `LIVE_DOCS_BROWSER_RENDERER=software` draws WebGL in software.
   - `LIVE_DOCS_BROWSER_CORES=2` holds the browser to two cores.
   - `PICTURE` and `LAYOUT` choose the picture; each probe's header says which names it takes.

| Instrument | What it reads | Printed |
| --- | --- | --- |
| `table.spec.ts.txt`, run by `table-holds.sh.txt` | Last night's table on today's build, one hold for each picture and number of cores. It reads as built, the empty scene, half and two thirds of the buffer, and no free spheres, the camera turned every frame. | `table-printed.txt` |
| `trial.spec.ts.txt` | The While Moving trial: one page per choice in one hold, ms a frame while turning, the pixel ratios drawn, and with `SHOTS` a strip of stills. | `trial-printed.txt` |
| `lost.spec.ts.txt` | A context lost, pressed, given back, and lost and never given back, with what the page shows and does at each step. | `lost-printed.txt` (before the mend) |
| `settle.spec.ts.txt` | Every half second while the owner's picture settles (`tests` opened, one hop, every Display switch on): substeps, arriving, busy, draws a second, and how far the spheres moved on screen. | `settle-printed.txt` |
| `profile.spec.ts.txt` | A CPU profile of six seconds of that picture's arrival in Flow, mapped through the bundle's source map, self and inclusive time by function. | `profile-printed.txt` |

## The frame table on today's build (`table-printed.txt`)

Each ratio is against the mean of the hold's two as-built readings.

The estate at two cores was read at load 3, the quiet start of the day. It is the one reading of absolute numbers here:
- As built: 54 and 53 ms a frame (about 18.6 frames a second).
- Empty scene: 18 ms.
- Half the buffer: 38 ms (0.71).
- Two thirds: 47 ms (0.88).
- No free spheres: no gain.

The other holds:
- **Pin of four files, 2 cores, load 5 to 11:** half 0.75, two thirds 0.86.
- **The dozen, 2 cores:** half 0.81, two thirds 0.88.
- **The dozen, 4 cores:** half 0.70, two thirds 0.91.
- **This repository's start, 2 cores** (280 files now, 91,144 triangles): no gain from either (1.04 and 1.00); without its free spheres, 0.49.

Load rose from 3 to over 20 within the first five holds, so the four-core rows are soft. The quiet machine should read them again with `table-holds.sh.txt`.

## Where the Flow settle goes (`settle-printed.txt`, `profile-printed.txt`)

The owner's picture with `tests` opened, on the card, load about 20:

| | Flow | Structure |
| --- | --- | --- |
| Shown | 1,151 files, 1,307 spheres | 13 files, 27 spheres |
| At rest (`aria-busy` false) | 63.4 s, after 958 substeps | 6.3 s, after 250 substeps |

The two layouts' pictures of the same press are not alike. Opening a directory in Flow asks about the whole directory, so its 1,151 files enter; Structure shows the directory's own children. The minute is Flow's picture's size, and three things make it up:

1. **The motion really moves for 47 s.** More than a thousand spheres moved over half a pixel in every half second until 46.8 s. The motion took some 840 substeps to arrive, at about 17 substeps a second. It is not a rest rule firing late on a still picture.
2. **A substep of 1,307 spheres costs about 29 ms, and the motion gets about half of each frame.** Over six seconds of the arrival, the physics took 44% of the page's time: `stepThroughTree`, the far field's walk of the octree, 39% by itself. Drawing and updating the batches took 17%, `updateFocus` 8%, and the browser's own work 28%. The arriving rule (2026-12-03) gives the motion as much of a frame as the drawing takes, which here is about 70 ms of about 140.
3. **The page says rest 10 to 14 s after the picture is visibly still.** From 47.9 s the largest move in half a second was under 1.6 px, and from 53.6 s under half a pixel. But `aria-busy` held until 63.4 s, through some 120 more substeps. Two things lengthen this tail:
   - once the pace falls under `ARRIVED_PACE`, the motion's share drops back to 10 ms a frame, and its rate falls from about 17 substeps a second to about 8;
   - the page keeps drawing every frame of the tail (about 12 draws a second), each of a change under half a pixel.

None of the three was changed in this milestone. They are for the handback.

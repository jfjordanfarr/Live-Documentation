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
| `split.ts.txt` | Headless, with no browser: one force evaluation of the owner's picture, exact and through the tree, at the seed and at rest, at several sizes, and how far the opening angle moves the rest. Run with `npx tsx --tsconfig ./tsconfig.base.json .measure-layouts/split.ts dist/explorer/explorer-data.json <file holding the picture's address>`. | `split-printed.txt` |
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

## The settle after its draws were mended (evening)

The next milestone, on `2f1d48377` and the branch built on it. The mend: a change of place is drawn once some sphere stands a quarter of a pixel on the screen from where it was last drawn, and once more at rest (`views/forceGraphShown.ts`). The rest rule is unchanged. `settle.spec.ts.txt` now also prints the renderer's draws, the page's count of changes held back (`data-motion-undrawn`), and how far the spheres moved on the screen from the reading that first found them visibly still to rest.

The owner's picture with `tests` opened, in Flow, on the card:

| | Before (above) | Mended (`settle-mended-printed.txt`) | Mended, the arriving share kept to rest (`settle-option1-printed.txt`) |
| --- | --- | --- | --- |
| At rest | 63.4 s, 958 substeps | 45.8 s, 956 substeps | 31.1 s, 945 substeps |
| Visibly still (under half a pixel in half a second) | from 53.6 s | from 44.2 s | from 31.1 s |
| Busy after visibly still | 10 to 14 s | 1.6 s | none |
| From visibly still to rest | | largest move 0.39 px; 40 spheres moved a quarter pixel or more | |
| Changes held back as too small to draw | | 108 | 49 |
| Substeps a second in the tail | about 8 | about 20 | about 29 |

- **The tail is quicker because its frames are cheap.** Its substeps are the same, about a hundred. Held to ten milliseconds of motion a frame, a frame that draws nothing lasts a sixtieth of a second, and one that draws lasted most of a tenth.
- **The third column is a measurement only.** It was taken on a temporary build that kept the arriving share of the frame until rest; nothing of it is kept. The lane was lighter in its run: the arrival itself reached 636 substeps at 21 s there, against 431 at 19.7 s in the middle column. So most of its 15 s is the machine. What is the rule's alone is the tail's rate, about 29 substeps a second against about 20.
- **Taken again for the stills** (`../../Screenshots/structure-and-flow/`), the mended build rested at 30.4 s on a quieter lane.
- **In software WebGL** (`settle-mended-software-printed.txt`), the arrival is what is slow. At about 1.3 draws a second the picture reached 449 substeps in 150 s, still arriving and still moving 3 px a half second. The mend holds back nothing there, since every change is one a person can see. A hold of five minutes does not reach the tail.

## A force evaluation of the owner's picture, exact and through the tree (`split.ts.txt`, `split-printed.txt`)

Headless, in Node, on the same machine under the same load. At each size the picture is the first spheres of the owner's picture, in the order the page reveals them. Each is timed at the seed and eased to rest. The variants are interleaved and the median of 21 is kept, so that a change of load falls on every variant alike. Times are in milliseconds.

| Spheres | Seed: exact / tree 0.3 / tree 0.5 | Rest: exact / tree 0.3 / tree 0.5 | Rest, tree 0.3: overlaps / repulsion |
| --- | --- | --- | --- |
| 250 | 1.07 / 2.15 / 1.79 | 1.03 / 1.60 / 1.34 | 0.44 / 1.57 |
| 500 | 3.69 / 6.50 / 5.10 | 2.99 / 3.70 / 2.78 | 0.76 / 3.69 |
| 750 | 6.60 / 10.29 / 7.21 | 6.42 / 6.53 / 4.58 | 1.28 / 6.50 |
| 1,000 | 11.71 / 15.71 / 10.75 | 11.20 / 10.40 / 6.75 | 1.48 / 10.35 |
| 1,307 | 19.23 / 22.34 / 14.09 | 26.21 / 20.63 / 13.92 | 2.58 / 18.82 |
| 1,811 | 33.53 / 33.03 / 20.00 | 31.73 / 18.66 / 10.70 | 2.40 / 18.72 |

- **The tail is spent near rest.** There, at the owner's 1,307 spheres, the tree at 0.3 is quicker than the exact sum. It is slower only under about 750 spheres, where an evaluation costs a few milliseconds either way.
- **Overlaps and repulsion each alone** (the overlaps through the tree, the repulsion summed exactly) is slower than either whole at every size.
- **Building the tree** takes 0.4 ms of about 21 at 1,307 spheres. Nothing else in an evaluation is recomputed for nothing: the springs and lifts are a few thousand terms, and the checks of finite numbers are one pass each.
- **The far field's walk is nine tenths of an evaluation at rest.** Its opening angle trades exactness for speed. Eased to rest from the same seed at each angle, the spheres end at these distances from the exact sum's rest, as a share of the picture's diagonal; framed whole at 1,440 by 900, a pixel is about a thousandth of the diagonal:

| Opening angle | Evaluation at rest | Median sphere from the exact rest | Farthest sphere |
| --- | --- | --- | --- |
| 0.3 (today) | 20.6 ms | 5.3 × 10⁻⁴ | 7.1 × 10⁻³ |
| 0.4 | | 8.1 × 10⁻⁴ | 2.1 × 10⁻² |
| 0.5 | 13.9 ms | 1.5 × 10⁻³ | 1.4 × 10⁻² |

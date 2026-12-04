# Where a frame of the 3D map goes when WebGL is drawn in software

Historical, of the evening of 2026-12-03, with [the table on two and four cores](#the-table-on-two-and-four-cores-the-night-of-2026-12-03-to-04) added that night: measurements on the development machine, which is shared with other builders. Nothing in the product was changed for them. It is not kept current.

## How it was read

[frame-probe.spec.ts.txt](frame-probe.spec.ts.txt) is a Playwright probe. It was run through the browser lane with `LIVE_DOCS_BROWSER_RENDERER=software` (SwiftShader) and the processor not slowed, at 1280×800, against the bundles of `3e9f8ef1b`. Each run did two things:
- **At rest:** it counted frames for three or four seconds with no pointer over the picture.
- **Turning:** it turned the camera a little at every frame, so that every frame is drawn and no physics runs.

The page's own draws were counted by wrapping the renderer's `render`.

Most of the variants were made from the page side, the build unchanged:
- **ratio0.5, ratio0.25:** the drawing buffer at half and a quarter each way.
- **names:** the names' layer hidden.
- **hide:<kind>:** one kind of scene object made invisible.
- **empty:** every draw made of an empty scene, so the clear and the present alone.

Antialiasing and the canvas's alpha were tried in a working copy only, since they are fixed when the context is made. Those readings swung too much under the machine's load to be told apart and are not used here.

Everything printed is in [printed.txt](printed.txt).

## What a frame costs

Frames a second while the camera turns, software, the processor not slowed. Each row is a mean over 4 s; repeated readings in one hold are given as a range.

| Picture | Spheres; triangles | As built | Empty scene (clear and present only) | Buffer at half each way | Spheres hidden |
| --- | --- | --- | --- | --- | --- |
| Estate's 3D start | 1 sphere, 4 small shells; 4,342 | 29.3 to 32.7 (about 31 ms) | 45.7 to 53.9 (about 19 ms) | 40.2 to 42.3 (about 24 ms) | — |
| A pin of `forceGraphCamera.ts` in this repository | 1 sphere, 1 wire, 3 shell cells; 402 | 37.3 to 38.6 (about 26 ms) | 45.9 (about 22 ms) | — | not applied (see below) |
| This repository's 3D start | 283 spheres; 87,548 | 5.5 to 7.5 (130 to 180 ms) | 57.8 (about 17 ms) | 7.5 (no gain) | 9.5 to 10.1 (about 100 ms; 12,836 triangles left) |

Other readings on this repository's start:
- **Names hidden:** 6.7 frames a second.
- **Wires hidden:** 6.3, since its start draws no reference wire.

**Pin row:** in the pin's picture, and for the skins and shell cells, the probe's hiding did not take: the view sets those objects' visibility again at its next draw, so the draw calls stayed the same. Those readings are not separations and are not used.

**At rest, no pointer over the picture,** the page made **no draw in any run**: estate, pin and repository, in software and on the card. The page's own frame loop runs (60 a second) but the renderer draws only when the camera or the picture changes (`drawSpatialGraphOnChange`). So nothing is drawn again and again, and item 2's fault is not there.

**In one sentence.** On this machine, a frame in software costs about 30 ms on a picture of a few spheres and 130 to 180 ms on this repository's start, of which the largest part is the geometry. Drawing nothing costs 17 to 22 ms. The 283 spheres' 75,000 triangles cost about 60 ms. The remaining 12,836 triangles, in two or three draw calls, take most of the other 80 or so. (Corrected the same evening: this first said the 1,351 shell cells took it. The scene holds a mesh of 1,351 cells, but their triangles are not in the count, so they were not drawn then; what the 12,836 are was not separated.)

It is not by the pixel. Half the buffer each way gained nothing on the repository's start and about a quarter on the estate's. The names' layer and the wires cost nothing measurable.

**Why the spheres are triangles.** Each free sphere is a 12 by 12 tessellated ball of 264 triangles, on the card as in software (`nodes` in `forceGraphBatches.ts`). The one-quad sphere that the fragment shader turns into a sphere (`containedSphere.ts`) draws only the files shown as cells inside a directory's shell. There it is a quad on the card and a ball in software, which lacks the two multisample shader extensions it needs (`OES_sample_variables`, `OES_shader_multisample_interpolation`; `containedSpherePrimitive`). (Corrected the same evening: this first said the free spheres were quads on the card. They are not; the card draws the same balls, only cheaply.)

**What this machine does not say.** Nobody has measured the owner's VM. This morning's walk of the scanning page saw about four frames a second with eleven spheres on screen; that walk was this machine, with the page's script slowed four times and beside seven builders. Here, unslowed, such a picture draws at 30 to 38. What the VM draws is for the owner's dry run to say. There, the fixed cost of a frame (the clear and present, here 17 to 22 ms) is likely most of the frame. The present is what drawing nothing costs, and at the buffer's full size it is the one part the pixel count does move: at a quarter size the empty frame did not get cheaper here, but the readings are too few to say how it scales on a slow core. That is a measurement for a slower profile, not made here: four times slowed would apply to the page's script only, not to SwiftShader's threads, and was not run.

## What would make a frame cheaper

No plain mend that changes no pixel on the card was found in this pass:
- **Draws at rest:** there are none.
- **Read-backs:** none in a frame. No `readPixels`, no query and no second render target in the 3D code.
- **Shader looks that are off:** the marble's pattern is already compiled out with `#ifdef MARBLES` when no marble is drawn.

**Candidates that would change the look in software only, for the owner's eye** (not built, no stills yet):
1. **An impostor sphere without per-sample coverage** for contexts that cannot run the card's. Two triangles a sphere instead of 264 would remove most of the 60 ms the spheres cost on this repository's start. The edge would be aliased, or smoothed by the fragment's own distance, where the card's is resolved per sample.
2. **What draws the other 12,836 triangles,** not yet separated.
3. **A smaller drawing buffer while the drawing is slow.** It gains little here, because the cost is not by the pixel on this machine. It may matter on a slow core, where the clear and present are most of the frame.

**The rule I would propose:** paced by the drawing's own milliseconds a frame, which the arriving rule already measures, so that no machine is asked what it is. When the drawing stays over a threshold, say 50 ms, for a second, the first candidate takes the spheres' place. A card never comes near that threshold, so it keeps today's look. What it gives up: in software, the spheres' silhouettes are smoothed differently at the moment the threshold is crossed. It is a look change the owner must see first.

## The oracle that would hold a gain

Hold the gain by counts the page can report, not by the clock:
- **Triangles a frame:** the renderer's `info.render.triangles`. For this repository's start in software, today 87,548; with an impostor about 13,400. Bound at twice the most measured.
- **Draws at rest:** zero in five seconds with no pointer, on the estate and this repository. Written the same night as `tests/e2e/force-graph-rest-draws.spec.ts` (`b423d45b3`), on the estate's start, on the card and in software. It failed against a working copy that drew every frame: 45 draws on the card, 64 in software.

A clock bound in frames a second would only stand beside them, set by the rule of at least twice the most measured, idle and beside load.

## The table on two and four cores, the night of 2026-12-03 to 04

Every software number above is twenty cores' software. Slowing the processor through the browser's own throttling slows the page's script and not SwiftShader's drawing threads, so it had never imitated a weak machine's 3D. Root asked for the browser itself held to two cores and to four, and for the two cheaper spheres tried in a working copy for their timing alone ([the evening's notes](../../2026-12-03.1.record.md#work-notes-after-turn-15-the-builder-corrects-its-own-sentence-and-roots-ruling-on-the-software-sphere-falls-with-it)). Other builders were at work, so the frames a second are soft; root keeps the absolute numbers for a quiet machine at the start of the next day, and the ratios below are what this night says.

### How the table was read

- **The probe:** [table-probe.spec.ts.txt](table-probe.spec.ts.txt), run by [table-hold.sh.txt](table-hold.sh.txt) inside one lane hold for each picture and number of cores, the holds taken in turn by [table-holds.sh.txt](table-holds.sh.txt). Its paths are those of the builder's worktree that night.
- **The machine imitated:** WebGL in software (`LIVE_DOCS_BROWSER_RENDERER=software`), 1280×800, the browser held by `LIVE_DOCS_BROWSER_CORES` (`db249311d`). In every hold the probe listed the browser's processes: 8 with `Cpus_allowed_list` 0-1 (or 0-3), and 3 with every core, which are not this run's.
- **A reading:** the page turns the camera a little at every frame, so that every frame is drawn, for 4 s; frames a second, the renderer's draws, and its draw calls and triangles.
- **One hold, every variant, under the same load:** a page as built, read as a warm-up, as built, the empty scene (clear and present only), the half buffer, no free spheres, and as built again; a page with B (each free sphere an 8 by 8 ball, 112 triangles where today's has 264); a page with C (each free sphere a plain quad, no fog); and a page as built again. B and C are switched by the page's storage in a build with [the trial's lines](table-trial-spheres.py.txt), which change nothing unless asked; that build was never committed.
- **A ratio** is against the mean of the first page's as-built readings in the same hold.

Everything printed is in [table-printed.txt](table-printed.txt), twelve holds in the order run. The first was taken before the warm-up reading was added and is superseded by the second.

### Triangles in each picture

| Picture | Files shown | As built | B | C | No free spheres |
| --- | --- | --- | --- | --- | --- |
| Estate's 3D start | 1 of 36, in 2 groups | 4,342 | 4,038 | 3,818 | 3,814 |
| Pin of `forceGraphCamera.ts`, one hop | 4 | 5,574 | 4,966 | 4,526 | 4,518 |
| Pin of `forceGraphScope.ts`, one hop, tests hidden ("the dozen") | 25 | 16,004 | 12,204 | 9,454 | 9,404 |
| This repository's 3D start | 235 | 78,060 | 42,340 | 16,490 | 16,018 |

The pin root named, `forceGraphCamera.ts`, shows only four files, so `forceGraphScope.ts` (eleven files beside it) was added as the pin of about a dozen. Four to six draw calls in each.

### The table

As built in ms a frame; the rest as ratios to it.

| Picture, cores | As built | Empty | Half buffer | No free spheres | B | C | Last page as built |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Estate, 2 | 78 | 0.33 | 0.67 | 1.05 | 1.03 | 1.00 | 71 to 80 |
| Estate, 4 | 52 | 0.52 | 0.63 | 1.23 | 0.88 | 0.94 | 46 to 51 |
| Pin of four, 2 | 73 | 0.25 | 0.81 | 1.33 | 0.86 | 0.85 | 62 to 65 |
| Pin of four, 4 | 66 | 0.36 | 0.70 | 1.32 | 0.88 | 0.85 | 54 to 63 |
| Dozen, 2 (second run) | 144 | 0.18 | 0.65 | 0.97 | 0.76 | 0.72 | 295 to 320 |
| Dozen, 4 (two runs) | 83 and 96 | 0.20, 0.22 | 0.66, 0.65 | 1.02, 1.15 | 0.86, 0.82 | not read | 182 to 238 |
| Repository, 2 | 282 | 0.09 | 0.82 | 0.56 | 1.00 | 0.49 to 0.62 | 247 to 271 |
| Repository, 4 (first run) | 175 | 0.14 | 0.94 | 0.61 | 0.66 | 0.51 | 523 to 887 |

Two cores against four, as built: the repository's start 282 ms against 175, the dozen 144 against 83 to 96, the estate 78 against 52. The empty scene costs 17 to 44 ms at either.

**The loose holds,** whose last page as built moved far from its first:
- **Dozen, 2 cores:** the last page read 2.2 times the first, in both runs (first run 142 to 322 in the first page, 313 to 343 in the last), at a load of only 18. Load does not explain it, and the reason was not found; the quiet machine should look again. B and C there are bounded loosely.
- **Dozen, 4 cores:** in both runs C's page fell in a load spike (load 40 to 48; 212 to 312 ms), and so did the last page as built. C is not read there.
- **Repository, 4 cores, first run:** the last page fell in a spike of load 47 (523 to 887 ms); the pages before it are used.
- **Repository, 4 cores, second run:** 285 ms as built at first, 122 in the last page as the load fell from 37 to 19, so its B (0.55) and C (0.35) are not comparable with it and are not used.

### What holds across the holds

1. A software frame at this size costs about 20 to 30 ms before anything is drawn (the clear and the present), so it cannot pass about 40 to 50 frames a second.
2. On small pictures the pixels cost more than the triangles: half the buffer gives 0.63 to 0.81. On the repository's start it gives only 0.82 to 0.95; there the triangles rule.
3. On the repository's start the free spheres are four fifths of the triangles and about 40% of the frame (no free spheres 0.54 to 0.61). On the small pictures their absence saved nothing measurable; those readings came out higher, and so did the reading as built taken just after them in the same page.
4. B, half the triangles, does not halve the cost: 1.00 on the repository at 2 cores and 0.66 at 4, 0.76 to 0.86 on the dozen, about nothing on the small pictures.
5. C costs about what no free spheres at all cost on the repository's start (0.49 to 0.62 against 0.56 at 2 cores; 0.51 against 0.61 at 4), and 0.72 on the dozen at 2 cores.

### One sentence for each kind of picture

On a machine of two to four cores drawing in software, under this night's load:
- **A small picture** (the estate's start, a pin of four files) draws at 13 to 20 frames a second. Its cost is the pixels and a frame's fixed cost, not the spheres, so neither cheaper sphere would be felt.
- **A pin of about a dozen files** (25 shown) draws at about 7 frames a second on two cores and 10 to 12 on four. The spheres are about 40% of its triangles; either cheaper sphere gives back 15 to 30%, and half the buffer about a third.
- **This repository's start** (235 files) draws at about 3.5 frames a second on two cores and 5.7 on four. The free spheres are most of its weight: the plain quad would bring it to about 7 and 11, and the coarser ball helps on four cores only.
- **A still picture** costs nothing at any size: nothing is drawn again at rest (`b423d45b3`).

### What the quiet machine should read

The absolute numbers, with the same probe and holds; and the dozen at two cores again, whose last page read twice its first for a reason this night did not find.

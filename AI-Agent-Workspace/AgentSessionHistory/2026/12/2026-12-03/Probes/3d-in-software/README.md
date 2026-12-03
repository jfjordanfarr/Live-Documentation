# Where a frame of the 3D map goes when WebGL is drawn in software

Historical, of the evening of 2026-12-03: a measurement on the development machine, which is shared with other builders. Nothing in the product was changed for it. It is not kept current.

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
- **Draws at rest:** zero in five seconds with no pointer, on the estate and this repository. A case not yet written; it holds today.

A clock bound in frames a second would only stand beside them, set by the rule of at least twice the most measured, idle and beside load.

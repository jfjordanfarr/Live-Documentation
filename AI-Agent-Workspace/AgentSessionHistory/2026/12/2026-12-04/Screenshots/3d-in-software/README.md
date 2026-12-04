# The 3D map where no graphics card draws it, and a WebGL context lost mid-session

_Historical evidence, 2026-12-04, builder `layouts` for that day's root, on `099b199e8` and the branch built on it. Measured on the development machine, shared with other builders. Every frame time below says the machine's load beside it: a frame a second there is soft. The ratios inside one hold are what the day says._

## A context lost and given back

The page's own WebGL context was lost and given back with the `WEBGL_lose_context` extension (`loseContext()`, `restoreContext()`), on the estate's `PaymentService.cs` pinned in Flow, on the card and in software. The probe was the same on both, and the page behaved the same on both.

**Before the mend**, at `099b199e8`:

| File | What it shows |
| --- | --- |
| `lost-before-mend-1-picture.jpg` | The picture before. |
| `lost-before-mend-2-lost.jpg` | Lost: the canvas blank, the four names floating over nothing. No word says why. A press where `App.config`'s sphere had stood **pinned it, unseen** (the tray read 2 pins). |
| `lost-before-mend-3-given-back.jpg` | Given back: Three built its buffers again, and the next frame drew the picture whole, the press's pin included (triangles 824 before, 1,106 after, for the added pin's picture). The return itself worked. |
| `lost-before-mend-4-never-given-back-2d-then-3d.jpg` | Lost and never given back, then 2D and back to 3D: a white page, a broken image at its corner, the names over it. Left alone in 3D, it stays blank with no word. |

**After the mend.** While the context is lost, nothing of the picture is shown and nothing of it takes a press, and the 3D control is unavailable with the reason in its tooltip. If the browser gives the context back within two seconds, the picture returns where it stood. If not, the person is shown the 2D map of the same subject, and 3D again when the browser gives the context back. This is held by `tests/e2e/force-graph-context-lost.spec.ts`, which passed on the card and in software. Its first case fails against the build before the mend, by the readings above: names shown, the press pinned, no unavailable control.

## While Moving, a trial (Tuning → 3D Layout → Appearance; Full Size, today's, is the default)

While the picture moves and the drawing has been slower than 50 ms a frame for 0.4 s, the buffer is drawn at half or two thirds each way and shown at the canvas's size. Once still for 0.25 s, the picture is drawn once more at full size. In every reading below the drawing at rest was at full size (pixel ratio 1).

### The ratios

The camera was turned by the page every frame, so every frame is drawn. Software drawing, the browser held to the cores given. Each hold opens one page per choice, in order: full, half, two thirds, full again. "Full" below is the mean of the first and last pages.

| Picture | Cores | Load at the hold | Full | Half | Two thirds |
| --- | --- | --- | --- | --- | --- |
| Pin of `forceGraphCamera.ts` (4 files) | 2 | 18.6 to 21.5 | 203 and 147 ms (mean 175) | 104 ms (**0.59**) | 112 ms (0.64) |
| Pin of `forceGraphScope.ts`, tests hidden (12 files, "the dozen") | 2 | 41 to 28 | 303 and 241 ms (mean 272) | 173 ms (**0.64**) | 209 ms (0.77) |

Two more holds of the dozen:
- **Software, four cores, load 17 to 29:** full 111 ms then 274 ms as the load rose, half 74 ms. That is 0.67 against the first full page; the last is not comparable.
- **On the card, load 23:** full 41 ms, and with half chosen 45 ms with the buffer **never drawn smaller**. The card's drawing stays under the threshold, so the card keeps today's look whatever is chosen.

These stand beside the morning's frame table. That table was read before the load rose, with the variants applied from the page side: half the buffer 0.71 and two thirds 0.88 on the estate at two cores (load 3), against 0.75 and 0.86 on the pin, 0.81 and 0.88 on the dozen, and nothing on this repository's start, whose cost is its triangles ([the probe](../../Probes/3d-in-software/README.md)).

### What the eye sees

| File | What it shows |
| --- | --- |
| `while-moving-dozen-turning-full-half-two-thirds.jpg` | The dozen while it turns, side by side: full, half, two thirds. |
| `while-moving-dozen-turning-doubled.jpg` | The same, doubled around the pin. |
| `while-moving-dozen-full-turning.jpg`, `while-moving-dozen-half-turning.jpg` | The whole page while turning, full and half. |
| `while-moving-dozen-half-rested.jpg` | Half, rested: drawn at full size again, the same as today's. |

The builder's eye:
- **Half:** while turning, the spheres' edges are soft, the green and purple backing rings smudge, and the thin wires go grey and fuzzy. The names stay sharp, since they are the page's own text over the canvas and not drawn into it. At rest it sharpens in one step. The step is visible on a picture held still under the eye, but it reads as a picture settling, not a fault.
- **Two thirds:** hard to tell from full at the toolbar's distance. Rings and wires keep most of their edge. Its gain is smaller.
- The builder would show the owner two thirds first, for the look, and half second, for the gain.

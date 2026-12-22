# From a connected group to file cards and back

The [owner chose the split with a fading trail](../../2026-12-15.1.record.md#turn-24) in the [motion comparison](../../Probes/tandem-fold-trial/README.md). Here it runs on the Explorer’s actual cards and wires. To repeat it locally, open `dist/Hybrid/Open.html` beside `Estate.html`, wait for the 3D view of `GatewayClient.cs` and press **2D**, then **3D**. In the recordings below the cards were fitted to the window first. On this machine the recordings are in `dist/Walkthroughs/fold`.

## Follow the two models

In `estate-fold.webm` the two files in **Models** travel together to the left of the central file. The two controllers with the same name come to rest in different folders. Some thin ends of the original cloud already have a gap between them. Counting the outlines as though the real scene always started as one connected shape would be misleading.

![The connected files as the room starts to flatten](estate-2D-0350.jpg)

![The two models share the outline on the left](estate-2D-0635.jpg)

![The temporary colour under the wires follows their turns into the cards](estate-2D-0970.jpg)

![At rest the temporary trail is gone and the two controllers have separate folder labels](estate-2D-end.jpg)

Mirror swaps the sides. With Show connections off in 2D, the same two model cards share a boundary on the right. No wire trail appears. The separate `estate-fold-quiet.webm` also shows what happens in a narrow view with Models still closed in 3D.

![Mirrored map with connections hidden at the same point in the turn](estate-mirror-quiet-2D-0970.jpg)

The return journey in `history-fold-paper.webm` starts with the light palette. Follow the name `textStore.ts` on the left. To avoid the full bright field, the [colour comparisons](../../Probes/incoming/README.md) open dark.

![Travelling names in the history neighbourhood on Paper](history-light-3D-0730.jpg)

## What the recordings caught

The first placements used estimated heights of 17 px. The labels here were 23 px tall. In the [earlier measurement](earlier.json), names crossed in 29 of 89 steps from the room to cards on Paper. Now each name has a place above or below its token. A passing neighbour's name fades when there is too little space.

The [revised measurement](metrics.json) records each direction of four journeys at 1366 × 640, except for the 760 × 800 narrow view. In the estate example, start on the file above in 2D, fit it, switch to 3D Flow and open Models unless measuring the narrow case. For the other view, start with `packages/engine/src/live-docs/history/textStore.ts` on Paper. Each filename suffix identifies the destination. The samples use a Playwright clock advanced in roughly 16 ms steps during a 1,400 ms turn.

- None of the 705 samples had intersecting rectangles between travelling names with individual opacity above 0.10. This counts the name elements, not every label painted elsewhere on the map.
- In all 464 samples between 12% and 78% of the journey from room to cards, including the reverse traversal, the canvas closed at least one path for a contour fill. The count includes both layers during a blend. It measures whether the animation drew outlines rather than how many groups a person perceived.
- The temporary trail layer reached 0.27 opacity on dark and 0.25 on Paper. It stayed at zero in the quiet mirror and finished at zero in every direction. The [browser tests](../../../../../../../tests/e2e/perspective-zoom.spec.ts) also read pixels from the outline and trail canvases.

These clock measurements cover the moving part of the turn. The real-time video revealed a problem **before** it started. For five frames at 25 fps the room became visible behind the flat cards, then disappeared. Holding the page’s ground colour behind the stationary map removed that flash. The animation measured above stayed the same. The browser tests now check the cover immediately after the click too.

![Before the fix, a blue sphere and the room show through the map while the cards are stationary](hold-before.jpg)

![After the fix, only the 2D view remains until the turn starts](hold-after.jpg)

## Which folder will a click open?

Switching the repository from 2,008 files to 2,010 moved the folders in 3D Flow. This exposed a problem reading depth that also matters for the [nested cloud comparisons](../../Probes/incoming/README.md). On my first look, the bright cluster labelled **history · 32** appears to sit in front. The two folders are in separate parts of the repository.

![The bright cluster in the middle seems closer than its dim neighbour](history-occluded.jpg)

Click the bright centre. The faint outer skin of `packages/explorer/src` takes the click. It opens into smaller groups including `client` and `shared`. The **history · 32** label is still visible.

![The larger folder has opened and history is still closed](history-center-click.jpg)

Start again and click the **history · 32** label just left of the cluster. The 32 files open. Show connections reports 80 hidden wires.

![Opening history by name reveals the members of the intended folder](history-label-click.jpg)

### How to check depth

Use a 1280 × 800 window and the default dark palette. Start the static Explorer at `/?view=local&mode=3d&layout=flow&dir=packages/engine/src/live-docs/history`. Different scans can move the folders.

Install `observeGraph` from [the independent geometry observer](../../../../../../../tests/e2e/force-graph-observation.ts) before navigation. Once the graph clears its busy flag, wait 500 ms and read the projected centre of `shell:packages/engine/src/live-docs/history` from `renderedNodes`. Use `rayAt` there and at the three nearby offsets in [the measurements](history-rays.json). It intersects the triangles sent to the GPU independently of the Explorer's picker. All four rays reached `explorer/src` first. The centre crossed that skin at 479 scene units and reached `history` at 818.

The [wire visibility regression](../../../../../../../tests/e2e/force-graph-show-connections.spec.ts) now presses the named button and compares every opened file with the scan before toggling connections. The 3D picker still chooses the nearer surface. A design question remains. Can the reader predict which group will take the click even when a much brighter group shows through it?

# Why did the 3D door stop taking the test outside?

The camera coasted after the drag. The [original test](https://github.com/jfjordanfarr/Live-Documentation/blob/9cf525b8a/tests/e2e/force-graph-chamber-doors.spec.ts#L309-L326) chose a point after 250 ms and waited another 200 ms before pressing. On the [new C# scan](../csharp-members/README.md#what-changed-in-the-reader) the first available opening after the drag was on a side wall. By the press, the pointer was beyond even the outer edge of the door’s rectangle. The earlier scan gave the same test a wider, nearly face-on door.

## Four replays on December 13

The estate at 1280 × 800 in Chromium, with the same Explorer build and board. Only the graph and the wait **before aiming** changed. All four kept the original pause after aiming. Coordinates are CSS pixels. The ranges are horizontal cuts through the full projected rectangle at the pointer’s height.

| Scan and aim | Pointer (x, y) | Door x when aimed | Door x at press | What opened |
| --- | ---: | ---: | ---: | --- |
| 100 references, original wait | 665.34, 119.93 | 646.35–684.33 | 638.88–677.13 | Payments on World |
| 105 references, original wait | 1156.07, 169.83 | 1150.20–1161.42 | 1143.36–1155.16 | Stayed in Local |
| 100 references, camera still | 656.57, 120.37 | 637.41–675.71 | 637.41–675.71 | Payments on World |
| 105 references, camera still | 1148.83, 167.83 | 1142.64–1154.54 | 1142.64–1154.54 | Hub on World |

In the miss, the canvas received the press, no sphere or wrapper was under the pointer and the Outside tooltip had gone. World still had zero opacity. Playwright considered its container visible, so the test failed later waiting for World to report ready. The earlier check for staying inside also passed against the inactive 2D map. The [3D surface](../../../../../../../packages/explorer/src/client/dom.ts#L154) is `#view-graph`.

The [revised test](../../../../../../../tests/e2e/force-graph-chamber-doors.spec.ts#L276) checks that 3D stays active immediately after release, the camera turns and comes to rest, the door highlights with its Outside label, and a single click activates World with evidence pinned.

## How to check

Use the test above at `9cf525b8a` against `/samples/estate/?view=local&mode=3d&layout=flow`. For the earlier input replace only `graph` in the served `explorer-data.json` with `graphOf` from the same estate scanned before [the reader change](https://github.com/jfjordanfarr/Live-Documentation/commit/24ab26856). Repeat both with the [camera matrix](../../../../../../../packages/explorer/src/client/views/forceGraphCamera.ts#L282) unchanged across two successive animation frames before aiming. In this run that took 1,829 and 1,709 ms after release. Those times depend on frame rate.

At target selection and again in a capturing `pointerdown` listener, take the chosen index in [the rendered aperture mesh](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L1300). Project the four corners (±0.5, ±0.5, 0) through the instance matrix, mesh world matrix and observed camera into the canvas rectangle. Interpolate x on the left and right edges at the event’s y. This measures the full area the shader can draw. The [clickable area](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L1422) is smaller.

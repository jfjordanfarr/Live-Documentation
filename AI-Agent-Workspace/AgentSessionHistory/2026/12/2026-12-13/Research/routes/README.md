# Why did three browser checks fail?

The first full browser run after the [C# reader](../csharp-members/README.md#what-changed-in-the-reader) and [shared-view](../operations/README.md) changes returned three failures in [three different files](costs.tsv). Chromium passed 523 DOM cases with seven skips, 449 WebGL and history cases, and all 14 single-worker cases. The three passes took 584.3, 843.7 and 222.7 seconds. [Layout timings](widths.tsv) include the previously slow case.

## Which route is above the other?

[The earlier scan](before-0.jpg) has one wire from the Gateway controller to GatewaySettings. In [the new scan](after-0.jpg) Get and Post both read Environment and Workload. Four named reads take the place of that single wire. The relevant card has ten lines instead of seven. The layout can put Get above Post to reduce crossings.

The [same reader with both scans](spacing.tsv) shows a gap of 43.50, 36.25, 30.21 and 25.17 px before and after three zoom steps. The [earlier](before-3.jpg) and [later](after-3.jpg) rows keep their order throughout each run and the unscaled card stays 209 px high. The previous check required Post to be first. The replacement checks that order is stable within a run, both route names fit, both badges are reachable and each gap is greater than four pixels.

To repeat, export the same estate twice with the current reader and the two stored forms, [before the C# change](https://github.com/jfjordanfarr/Live-Documentation/commit/753309b88) and [after](../operations/README.md). Use the read-only export including the board. From the repository root run the following with both HTML filenames.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/routes
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node scripts/browser-lane.mjs --label route-spacing --max-seconds 120 -- \
  node --import tsx "$study/replay.cjs" "$out" "$earlier" "$later"
```

The failing screenshot was blank even though the gap was right. [Find and the zoom buttons](scroll.md) exposed a separate problem with the host page, reproducible with either scan. The [3D exit](door.md) depended on where the camera had moved while the test waited.

## Could the reference drawing disagree with itself?

The [contained-sphere comparison](../../../../../../../tests/e2e/contained-sphere-reference.ts#L96-L132) checks the native fallback against independently created spheres. In the full run the pose with four translucent files under the skin differed on four out of 764,250 pixels. Each difference was a single colour step at an edge. All interior pixels matched. The test requires equality everywhere. One of the first three isolated repeats failed on the same pose. All six further repeats passed unchanged.

[Repeated draws](overlap.tsv) record the sum of the largest channel difference per pixel on nine separate page visits. Kept all preceding poses. In the overlap pose, after the usual reference, four masks and actual framebuffer reads, rendered the following synchronously, at the same camera and instance transforms. These are extra observations, outside the test suite.

| Column | Comparison |
| --- | --- |
| full | First reference against the actual drawing |
| reset | Actual drawing against an immediate repeat |
| nodes | Actual against its geometry with the ordinary node material |
| refAgain | First reference against an additional draw of the reference with its own material and geometry restored |
| geometry | Actual against the independent geometry with the actual material |
| exempt | Actual against the reference with every instance explicitly exempt from fog |
| noSkin | Independent and actual drawings with surrounding meshes hidden |

In the ninth visit the ordinary node material gave a different result at the same edge on the second draw. At framebuffer (520, 524) the first RGB sample was (3, 153, 248) and the next was (3, 152, 247). Changing geometry alone was exact. Giving the reference explicit fog exemptions did not remove the difference. The result can vary within a single evaluation. We have not established a renderer or driver cause. No tolerance, retries or exemptions were added to the test.

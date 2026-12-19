# Can cheaper draw commands keep all the same surfaces?

These private copies retained the analytic file shader, light equations, order of accumulation and full drawing buffer. The [earlier removal experiment](../parts/README.md) suggested two possible savings. One version repeated the instance attributes at the four vertices of an indexed quad per file, in one stream. Another expanded light loops into explicit references to each uniform array entry, preserving the distance and light-count checks.

| Draw method | Median callback gap (ms) | First gap (ms) | Triangles at 38 nodes |
| --- | ---: | ---: | ---: |
| [Current](full.json) | 1,361 | 4,757 | 93,468 |
| [Single quad stream](merged.json) | 1,050 | 4,346 | 92,920 |
| [Expanded loops](literal.json) | 1,105 | 4,673 | 93,468 |
| [Both](both.json) | 963 | 4,014 | 93,468 |

The fastest still needed nearly a second per frame. At 38 nodes, 1,030 of the 2,022 files and 192 of the 289 inner surfaces in the control were within conservative reach of at least one of eight reflected lights. This estimate compares the distance from each light to each centre with that object's radius plus 2.5 light radii for spheres or 2.3 for surfaces. Some shading work may still be avoidable.

No console or page errors. The experiment did not check image equality, animation, picking or idle cost. Each method was timed once on a shared host, with the control first. The initial context and shader time and budget for completing each hull can vary. Even the control differed from the previous experiment. These results do not establish a repeatable gain or a viable fix.

## Repeat

Use the [same build, link and timing method](../parts/README.md). After generating the control, run [exact.mjs](exact.mjs) in that scratch folder to create the three variations. Use [exact-run.mjs](exact-run.mjs) instead of part-run.mjs through the browser lane. This session waited 200 s for the lane and held it alone for 74.4 s. For each JSON file, subtract successive `draws[].t` values, ending with `done`. The first gap is separate. The upper median is the fourth smallest of the remaining six.

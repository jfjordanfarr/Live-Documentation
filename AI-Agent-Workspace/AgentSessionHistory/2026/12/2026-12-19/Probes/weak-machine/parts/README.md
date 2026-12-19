# Is the time in the file spheres or the inner surfaces?

Both. These [private variations](parts.mjs) of the [02:28 build](../README.md) used the same Structure link, two CPU cores, SwiftShader, DevTools 4× throttle and 1,280 × 752 drawing buffer. No captures, inputs or changes to the camera. Each visit ended on the callback after the first draw of 38 nodes. The table gives the upper median gap between callbacks for the six submissions from 28 to 38 nodes. It excludes the first draw with shader startup.

| Variation | Gap (ms) | Submitted triangles at 38 | Draw calls |
| --- | ---: | ---: | ---: |
| [All](full.json) | 1,205 | 93,468 | 9 |
| [Only the file sphere quads omitted](no-files.json) | 641 | 89,424 | 8 |
| [Only the inner folder surfaces omitted](no-balloons.json) | 727 | 22,256 | 8 |
| [No bounced doorway light](no-bounce.json) | 809 | 92,920 | 9 |

All four kept the CPU work. At the end of the full run there were 2,022 file spheres and 289 inner chambers. None were veiled. The actual 70,484 inner triangles include 55,964 whose longest projected edge was below one pixel. The median projected area was 0.018 square pixels. Among the file spheres 1,078 had a projected radius below a pixel. Radii here use focal length times world radius divided by camera depth at the centre. Edge lengths and areas use the projected vertices, without culling, clipping or adjusting for overlap.

The timings overlap. For example, disabling reflected light changes the cost of both meshes. One run per condition on a shared host. The full run started slower and the per-frame hull budget means the exact number of triangles can vary before every folder finishes building. The measurements ran alone in the browser lane from 03:00:37 to 03:01:38 UTC after waiting 279 s. A preceding queued request exited 143 before holding the lane or taking any measurement.

## Can WebGL warn us before the first frame?

On fresh blank pages after timing, requesting WebGL 2 with `failIfMajorPerformanceCaveat: true` succeeded on [software](two-core-software.json) and on [the RTX 3090](default.json). Both repeated the result after normal context creation. It would not identify this particular slow case.

## Replay

Run `node part-report.mjs` in this folder. [The browser script](part-run.mjs) computes the size statistics only after timing finishes. To repeat, follow the [private copy setup](../draw-cost/README.md) with `parts.mjs` in place of `vary.mjs`. The scratch folder should have the private site in `site/`, the four prebuilt variants beside it and a copy of [views.json](../views.json). Serve the site on loopback. In a single browser hold run `node --import tsx /path/to/part-run.mjs http://127.0.0.1:18469/ /path/to/scratch` from the checkout root.

# Which part of a 3D frame costs seconds?

The [same Structure link and inputs](../README.md) in private copies of the same 02:28 build, on the same two CPU cores, SwiftShader and 4× DevTools throttle. One visit per condition, without screenshots or profiling. Each variant records the time spent inside successive phases of the animation loop. The unmodified control is the [earlier visit](../slow/structure.json). These are diagnostic removals, some of which cannot show a correct map.

| Change | Median callback gap 12–25 s (ms) | Tab, Enter, Tab to next paint (ms) | Wheel dispatch delays (ms) | Building ends |
| --- | ---: | ---: | ---: | ---: |
| Unmodified | 1,181 | 1,968 / 2,272 / 2,560 | 2,832 / 2,542 | Still building |
| [Omit final WebGL draw](no-gl/structure.json) | 147 | 200 / 280 / 280 | 544 / 563 | 7.67 s |
| [Existing Half while moving](half/structure.json) | 757 | 896 / 1,016 / 1,248 | 2,964 / 2,246 | Still building |
| [Omit only closed folders’ interior files and inner surfaces from the final draw](no-shell/structure.json) | 714 | 576 / 912 / 1,000 | 2,730 / 1,989 | 15.90 s |
| [Wait for the previous WebGL frame with a nonblocking fence](fence/structure.json) | 1,077 | 928 / 96 / 360 | 3,831 / 3,489 | Still building |

A time window mixes different work. Compare the same eleven reveal steps, from 38 through 58 of 83 nodes. At full resolution with the fence the median gap to the next submitted frame was 1,137 ms. Half reduced it to 718 ms, keeping 93,468 triangles at step 38 but reducing the buffer from 1,280 × 752 to 640 × 376. Suppressing the two interior meshes at full size gave 18,940 triangles and 284 ms. Omitting the entire final draw but still preparing all the geometry gave 52 ms. At least on this journey the cost of drawing the interior dominates. Neither shrinking the buffer nor waiting on the GPU fixed wheel response.

After the last node arrived a separate cost appeared. With interior drawing still off the median gap jumped to 720 ms. Even without WebGL drawing, open group surfaces now took 114 ms per frame to rebuild during the 12–25 s window. No run reached a confirmed idle map. The internal GPU timing covers synchronous command submission only. It cannot measure rasterization or compositing. Browser scheduling and position in the animation differ between runs. These are one-host clues to causes, not performance limits.

## Replay

From this folder, `node summarize.mjs` reads archived data. The [variation script](vary.mjs) uses exact substitutions against `original.js`, a copy of that build’s `static/index.js`. It checks that each substitution matches once. Minified identifiers will change in other builds. See [build hashes and launcher](../README.md).

In scratch, run `node /path/to/vary.mjs no-gl half no-shell fence` before taking the browser lane. Serve a private copy of the site on loopback. Within one lane hold, copy each prebuilt script in [run order](arms) to that private site's `static/index.js` and invoke the same [input script](../input.mjs) from the checkout root with `ONLY=structure CPU_THROTTLE=4` and a separate results directory per run. Each starts a fresh browser process.

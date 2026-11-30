# A landing before and after the day's third round

This is a record of 2026-11-30. It is historical, not a current document. It holds the root's own real-clock motion sheets of one landing, drawn by `npm run motion:sheet` ([its section in internal tooling](../../../../../../../.mdmd/layer-2/internal-tooling.mdmd.md#motion-sheet)), after the third round's first handbacks were merged: the continuing search adopting a picture as it priced it ([what the search costs](../../Probes/search-steps/README.md)), and the look's change drawn in the frames the browser draws, with the wires read at identity ([the look's change and the wires](../../Probes/look-change-and-wires/README.md)). How a sheet is read is in [the first sheets' README](../motion-sheets/README.md#how-to-read-the-sheets).

## How these were made

- **The two builds.** `before`, drawn above: the day's branch as `main` held it at 19:07 UTC (`ac89f3866`). `after`, drawn below: the day's branch at `c44c31e57`. One data, two codes (`--data shared`).
- **The scenario** is `landing`: the link that retains `graph.ts` and `staticBuilder.ts`, opened cold. Once with the continuing search off, as the suite runs, and once with it on, as the owner's page runs by default.
- **Commands,** through the browser lane with the label `root`, about 20:36 to 20:40 UTC, while one builder was building and testing on the machine (loads 2.1 to 3.9): `npm run motion:sheet -- --only landing --clock real [--search on] --against <the build before> --against-label before --label after --out <this folder>`.
- **One capture of each.** A landing's first task varied by half a second and more between these captures for reasons of load alone (the first draw is the same code in both builds: 1,856 and 2,487 ms in one capture, 2,279 and 1,899 ms in the other), so no number here is a measurement of the first draw.

## What the logs say

**The search on** (`landing.real.before-over-after.search.*`). Tasks over 200 ms after the map's first picture:

| | Tasks | Their sum | The last of them begins | The last new picture |
| --- | ---: | ---: | ---: | ---: |
| `before` | 13, of 716 to 1,713 ms | about 12.4 s | 26.8 s | 23.5 s |
| `after` | 8, of 202 to 693 ms | about 2.7 s | 18.4 s | 15.8 s |

The map's page was frozen for about twelve of the twenty-two seconds after a landing, and is now frozen for under three. The pictures adopted are the same twelve (the builder's count); each no longer lays the page out again.

**The search off** (`landing.real.before-over-after.*`), the look's change at the end of the ease back:

| | The ease's last new picture | New pictures after it |
| --- | ---: | --- |
| `before` | 6,142 ms | 7,471, 7,522 and 7,665 ms: the new look at once |
| `after` | 7,003 ms | 8,546 ms, then 8,921, 9,067, 9,209, 9,330 and 9,513 ms: the fade in six pictures |

The fade is now shown. The stillness before it is not shorter in this capture (1.5 s against 1.3 s; the builder's five landings on a quieter machine gave 1.03 to 1.08 s against 1.24 to 1.46 s), and the fade itself takes about a second here, seven steps of at most 33 ms each drawn in frames of 150 to 370 ms. The map is done about 2.5 s after the camera rests, where it was done in about 1.5 s, at once. How many pictures the fade needs is with its builder as this is written.

## What the root's eye could and could not do

Two builds on one real-clock axis make a sheet some 6,000 pixels tall, and at the size the root's tool shows it the cells cannot be judged; the numbers above are from the logs. The notes under the pictures read as intended: "no card moved; look reading to connections".

# Which side of the pin?

[Compare the pictures](../index.html#layout) using the arrow keys. Follow the middle file first, then one neighbour. Each 3D picture opens all the containing folders. Each 2D picture shows the same files with the real rows, folder boundaries and routed wires. All are at 1440 × 900. These are separate views after fitting, so the difference in a file's position says nothing about its path during motion.

In the [first trial](../../follow-a-connection/README.md#what-positions-can-carry-over) moving whole columns preserved some of the order visible through the camera. Here the [placement solver](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts) can move individual cards within the existing order and groups. A neighbour above the pinned file in 3D has a preferred spot anywhere at least 12 layout pixels above its centre. Below works the same way. Each pixel short of that distance costs the weight in the table, in units of one vertical pixel of a wire of weight one. Zero runs the existing solver unchanged. No version can swap two cards within a column.

## What the pictures cost

Twelve pins, six in the estate and six in this repository. Reopening all twelve after the code changes gave us 172 file appearances, up from 168. The 160 other file centres can be higher or lower than their respective pins. A reversal means that order changed. Differences below half a screen pixel count as ties.

| Weight | Reversals against pin | All pair reversals | Median vertical shift of pin | Largest shift | Crossings | Total wire length in layout px |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 74 | 831 | 85.1 px | 125.1 px | 5,074 | 1,274,482 |
| 0.25 | 72 | 828 | 84.8 px | 125.1 px | 5,114 | 1,274,062 |
| 1 | 71 | 829 | 74.6 px | 126.0 px | 5,313 | 1,274,308 |
| 5 | 63 | 793 | 93.5 px | 160.0 px | 5,579 | 1,288,223 |

At weight 5 the eleven fewer reversals look promising. Now set aside the neighbours within 12 **screen** pixels of the pin's height in either picture. The number in clear agreement goes from 76 to 77, clear reversals from 66 to 58 and close calls from 18 to 25. That cutoff tests how dependent the count is on small differences. It has no human calibration.

- [PaymentHub.cs in 3D](4-camera.jpg), [today's 2D](4-0.jpg), [weight 5](4-5.jpg). The three additional neighbours on the expected side and four fewer crossings come largely from lifting the pin itself. Its centre goes from about y=443 in the camera to 412 today and 283 in the trial. The longer wires are especially visible under the pin.
- [PaymentsController.cs](2-0.jpg) at [weight 0.25](2-0.25.jpg). A change of sides by a few pixels is hard to pick out. [generate.ts](6-5.jpg) gains a reversal at the strongest setting. [storedForm.ts](8-5.jpg) has 931 measured crossings, up from 671, even though its cards are larger.
- The median scale stays at 48.3%. Of the 1,002 text boxes audited each time, none collided or was cut off. Only nine public symbol labels across the twelve scenes cleared the existing test for reading size, in frame and uncovered at 9 px or more. All nine are in the PaymentHub scene. At [14.86%](11-5.jpg), the biggest picture lets me tell the general shape and almost nothing about a particular reference.

**Keep the current placement.** Giving every neighbour a claim on vertical position loses too much elsewhere. Following a particular reference already gives both files room at reading size in [the payment example](../pictures/two.jpg). Test the next idea by asking someone to come back to a chosen neighbour after switching perspectives, and count what disappears while they move.

## Repeat

Run `node summary.mjs` here to check the saved [camera](camera.json) and readings at weights [0](result-0.json), [0.25](result-0.25.json), [1](result-1.json) and [5](result-5.json). Each has 829 wires. The [picture reader](../../../../../../../../tests/e2e/still-picture.ts) samples SVG paths every 8 layout pixels and scores crossings on screen. Nearby endpoints, shallow angles and changes in zoom affect that count. No samples were under another card. `foreign` counts samples inside unrelated folder shapes.

To capture again from the repository root, first build the Explorer and samples with `npm run e2e:bundles` and serve `dist/explorer` on port 8999. [Capture](camera.mjs) checks the subject and neighbour identities. [Build](build.mjs) changes the placement cost in isolated copies of the client and worker. They only handle these twelve examples. [Measure](cost.mjs) checks the file identities again in 2D. A different scan or camera can change results.

```bash
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/follow-reference/layout
s=AI-Agent-Workspace/tmp/compare-positions
node scripts/browser-lane.mjs --label camera --max-seconds 290 -- node "$p/camera.mjs" "$s"
node "$p/build.mjs" "$s" "$s/site" 0 0.25 1 5
node_modules/.bin/http-server "$s/site" -a 127.0.0.1 -p 8952 -s -c-1 &
server=$!
for w in 0 0.25 1 5; do
  TSX_TSCONFIG_PATH=./tsconfig.base.json node scripts/browser-lane.mjs --label "fit-$w" --max-seconds 295 -- node "$p/cost.mjs" "$s" http://127.0.0.1:8952/ "$w"
done
kill "$server"
node "$p/summary.mjs" "$s"
```

# What did the short path leave out?

A person sees their balance after posting a payment. Can support retrieve it tomorrow from the payment record?

Open **Balance.html**. [Two paths](balance.jpg) join the same database context and payment table. The procedure describes returning a balance. Click Payment.cs twice in the strip to read the [fields](fields.jpg) of a saved row. It has an amount, status and time, but no balance.

The [procedure](../../../../../../../tests/integration/programs/csharp/estate/Database/SqlServer/dbo.usp_PostPayment.sql#L12) inserts the payment, then reads the balance separately from Oracle. [Post](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs#L19) copies that balance. A [successful Get](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs#L33) sets it to **zero**. A missing payment yields null. The map shows where to check. Only the source establishes the assignment and the [table columns](../../../../../../../tests/integration/programs/csharp/estate/Database/SqlServer/dbo.Payment.sql). We did not run the sample.

## One thing to follow, two ways to look

[The six examples](../offline/README.md) prompted [the sharing question](../../2026-12-12.1.record.md#turn-26). [February 24](../../../../02/2026-02-24/2026-02-24.1.md#L3536) considers a path one file longer than the shortest. [October 2](../../../../10/2026-10-02/2026-10-02.1.record.md#L154) asks for a journey that keeps two branches in sight. [December 11](../../../2026-12-11/2026-12-11.1.record.md#L1375) reports learning from the stepper. That observation cannot establish an actual call sequence. [What “use your best judgment” asks of the team](judgment.md) helped us choose what to try.

- **Payments.html** opens at the fifth of twelve files between the browser script and Oracle. Switch to [the proxy](one.jpg). Two settings disappear from Web.config and an endpoint appears.
- **Together.html** poses the same question. Switch between [settings](together.jpg) and [proxy](together-proxy.jpg). All three rows stay in place. The [controller](../../../../../../../tests/integration/programs/csharp/estate/Gateway/Controllers/PaymentsController.cs#L17) uses both dependencies for a single request. The choice is what to inspect. The wire starts at Internals and cannot attribute the dependency to a particular method.
- **Worker.html** starts on [step four of five](worker.jpg). The [extra step](client.jpg) brings the client that chooses where to run a layout into the same journey. The renderer imports both modules. Taking the short path says nothing about whether the worker started.
- **Reply.html** opens [the evidence selected by the second reader](reply.jpg). Close it to continue at step five of six.

The branch buttons and opening a file directly on that choice are offline experiments. Each HTML contains its scan and works alone. The [study patch](study.patch) runs on the earlier renderer at `3c1d3492b`, bundled by esbuild outside the product type check. Keep experimental codes with the corresponding trial. Ordinary Explorer copies do not interpret the extra branch.

## What the readers sent back

Two independent agents each saw one screen at a time at 1440 × 900. No search, typing, source access, preference question or instruction to simulate a first impression. Each began on the renderer with the same question.

> A colleague sent us this view of Live Documentation. On computers where the browser can’t start a background worker, can the map still arrange the files? Find what decides that and whether it uses the same layout logic. Send me a short explanation with a view that I could send back to show them the evidence. Please distinguish anything we’d still need to check.

| Start | Clicks | Scrolls | Drags | Hovers | Back | Return |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Original path](first-reader.jsonl) | 30 | 4 | 3 | 2 | 0 | [Three pins, 17 cards and the client open](reopened.jpg), observation 47 |
| [Branch in the strip](second-reader.jsonl) | 17 | 4 | 0 | 0 | 3 | Client and solver open separately on the same six-file path, observations 7 and 25 |

The first reader saw the answer after three clicks through the end file and its Dependents. Much of the work went into exploring and composing the reply. The second chose the client on click one. Both distinguished the written description from a test of worker failure. One run each cannot establish preferences or isolate the effect of the camera.

The [fallback](../../../../../../../packages/explorer/src/client/views/localView/layout-worker-client.ts#L115) and [worker](../../../../../../../packages/explorer/src/client/views/localView/layout-worker.ts#L832) invoke the same function. I ran the first reader’s view twice each with the worker available, the API absent and its constructor throwing. Across [six offline runs](worker-check.json) all 17 card rectangles agreed to the nearest pixel in layout coordinates. Eight arrangements tried, same final score. This does not establish equivalent responsiveness. The measured time between animation frames includes startup.

## Keeping a landmark through the move

Follow every step on both paths at 1280 × 800 and 1440 × 900. Count the top 48 authored pixels across the full card width, between report and toolbar, after settling. The current title passed every time. The measure misses masking by floating controls.

| Trial | Current and preceding title | Both entire cards |
| --- | ---: | ---: |
| [Original](original.json) | 1/30 | 0/30 |
| [Centre at reading size](centered.json) | 19/30 | 18/30 |
| [Also keep the predecessor where it fits](with-pair.json) | 28/30 | 26/30 |

At 390 × 844 neither original nor pair framing fit two titles on any of fifteen steps. [measure.cjs](measure.cjs) reads each step number, scale, report rectangle and card rectangles in route order. Rectangles use left, top, width, height. These trials informed the product camera.

The first attempt to centre four cards produced identical before and after positions and [this picture in between](detour.jpg). The old camera framed the first step before attending to the requested file. At 1440 px Web.config travelled 1,110 px before coming back. The earlier [measurements](detour.json) tracked the first matching PaymentsController.cs in Portal. I corrected that selector to Gateway for the final run. Both track the right Web.config.

I placed the choices before measuring the report height and framed the requested step from the start. In the [comparison with both branches](motion.json) the controller, settings, proxy and Web.config moved zero pixels in either direction at 1440 and 1280. They moved 39 px at 1080 and 289 px at 390. The strip choice stayed still. The [product camera draft](draft-motion.json) with this experiment overlaid also avoided the detour, though it followed only the current path. Back and Forward can still scroll the strip differently. Each sample covers animation frames for 1.2 seconds including the click.

## What goes in a link

The trial recomputes the route and accepts a change only when one local alternative is available. It stores the two ends and the chosen intermediate file. A missing or ambiguous branch reports an error. Switching adds one history entry. Stepping replaces the current entry. [Replay](replay.cjs) checks both replies, Share to a second offline copy, Back, Forward, reopening at 390 px and a changed endpoint.

Of [200 reachable destinations](branches.json) from the client entry, 144 have at least one such choice and only 51 have exactly one. For 29 destinations the same extra file fits several places. On the path to liveDocumentationConfig.ts, reference.ts could come before boardGraph.ts or replace it. The filename alone loses which dependency the sender meant. The [count](branches.mjs) follows outbound references and looks for a file off the route joining positions one or two steps apart.

| Code including `ld:` | Original | Branch | Branch without layout settings |
| --- | ---: | ---: | ---: |
| Worker | 877 | 997 | 430 |
| Payments | 836 | 916 | 370 |

[Sizes](sizes.json) use actual codes, recompressed after removing only the layout block in the last column. The same step may occupy a different place with the recipient's settings. [November 29](../../../../11/2026-11-29/2026-11-29.1.record.md#L677) leaves that choice to the sender.

## When the graph loses a route

[Checking the old graph](imports.json) against TypeScript 5.9.3 found 75 unlinked source and package name pairs across 73 files. All led into the stored form, including its history reader. [Comparing two scans of the same tree](delta.json), the configured resolver added 75 directed file pairs and removed none. The names became 189 imports, 14 return types, 13 parameters and one extends reference. The [integration test](../../../../../../../tests/integration/live-docs/typescript-paths.oracle.test.ts) uses the type checker on real files. [imports.mjs](imports.mjs) measures target presence for static names, so another edge can also satisfy the count.

The [seven-tree comparison](trees.txt) covers the old guessed prefixes in packages, scripts and tests, including literal dynamic imports. Run [snapshots.cjs](snapshots.cjs) with the listed Git revisions as arguments after building each resolver. Compare the maps by source and specifier. [delta.cjs](delta.cjs) takes the before and after scan files in order.

## Reproduce

Use the [six examples](../offline/README.md) at the original revision for the same data. The script extracts that revision’s code to a temporary directory, applies the patch there, embeds the saved scans and [openings](opening.json), and removes the directory. Run from the repository root on Linux with dependencies installed.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/path-choices
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node --import tsx "$study/build.cjs"
node "$study/measure.cjs"
node --import tsx "$study/branches.mjs"
node "$study/imports.mjs"
node scripts/browser-lane.mjs --label replies --max-seconds 300 -- node --import tsx "$study/replay.cjs" dist/Branches
node scripts/browser-lane.mjs --label branches --max-seconds 300 -- node --import tsx "$study/motion.cjs" dist/Branches/Together.html
node scripts/browser-lane.mjs --label fallback --max-seconds 300 -- node --import tsx "$study/check-worker.cjs" dist/Live-Documentation.html AI-Agent-Workspace/tmp/worker-check.json
```

# What did the short path leave out?

A person sees their balance after posting a payment. Can support retrieve it tomorrow from the payment record?

Open **dist/Branches/Start.html** from disk. Its [first view](../arrival/rows-1280.jpg) opens two sets of fields. Compare AccountBalance on the result of posting with Amount, Status and PostedAt on the saved payment. There is no balance on the saved row.

The [procedure](../../../../../../../tests/integration/programs/csharp/estate/Database/SqlServer/dbo.usp_PostPayment.sql#L12) inserts the payment, then reads the balance separately from Oracle. [Post](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs#L19) copies that balance. A [successful Get](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs#L33) sets it to **zero**. A missing payment yields null. The map shows where to check. Only the source establishes the assignment and the [table columns](../../../../../../../tests/integration/programs/csharp/estate/Database/SqlServer/dbo.Payment.sql). We did not run the sample.

## What a colleague can send now

The first four links use the Explorer. [The script](brief.cjs) takes actual CLI links and a reader’s reply. Each one carries the choices that tell the story. The map computes positions from its own scan.

1. Both cards in the balance example have their fields open. Clearing **Include layout settings** shortened the view code from 748 to 196 characters. I pasted the shorter code into a fresh copy and checked the fields. At 1280 × 800 PostedAt falls in the lower edge shade. On a phone you need to pan.
2. The next question opens at step 8 of 12. Hub accepts a connection at 8731 and [names a different service](../../../../../../../tests/integration/programs/csharp/estate/Hub/App.config#L12) at 8732. The wire from Production goes to the service’s own App.config. Click Staging on the left to compare. A phone fits one card at a time. After Next, the code was 873 characters with layout settings and 319 without.
3. The timeline’s [dependency on HistoryPackReader](../../../../../../../packages/explorer/src/client/history/history-control.ts#L20) is a type. The view opens on the two files without loading a repository history. Code length fell from 849 to 296.
4. The fourth link reopens [a reader’s reply](support.jpg). A fresh agent had the second link at 1440 × 900 and this assignment.

> A colleague sent us this offline view of the Payments project. We’ve heard that the staging setup and production both point to the same place because the port is identical. Please find out what the files here tell us and give me something I can send back to explain it. Include a view that shows your evidence and anything you’d still want to check.

The [reader](support.jsonl) pointed to Staging and clicked. Both addresses appeared. A second hover and click opened the matching service. Back returned to Staging. Their reply uses the first click’s view. The two hosts have different names. Only Production matches a listener in this scan. The two names could still resolve to the same machine. At 320 px the [first draft](narrow.jpg) splits the port number. Giving each address [the full width](wide.jpg) keeps the hostnames aligned. The unlinked address can be selected and copied. A link opens the matching file in the snapshot.

### What changed underneath the wire

The old scanner kept the address but lost the name of the client using it. Restoring the name alone still drew [a wire from Internals](ignored-row.jpg). The drawing treated every import as a file-level dependency. The [new scan and drawing](named-row.jpg) agree on the source. [Control](where.cjs) and [result](named-row.txt) compare removing the names, assigning them from XML and using the actual scan. Production and PaymentHub match in both directions. Staging and Gateway.Environment have only a file route. Source anchors now travel in version 4 scans and version 2 history packs. Rebuild older packs. Self-contained HTML keeps its own reader.

In [487 configuration files](endpoints.json) from dotnet/samples, AllowCookies and CookieSession use the same address. The parser must retain both. Of 234 client entries, 98 have names and absolute addresses. Sixteen of these match a literal address in another file. Others match relative addresses that must be combined with the service’s base address. In one sample HTTP, TCP and named pipes share a service. Taking its first address lost ten matches.

The [independent XML comparison](wcf-compare.py) counts a link for each distinct client file, name, address and listener file. That gives [126 named matches](wcf.txt), 28 with literal addresses. Both C# and Visual Basic examples can use the same localhost address. A name can have several matches or none. Of the 98 names, 53 have none here. The last change added six file pairs and removed none on this corpus. An unsupported or ambiguous transport can no longer silently pick the first of several addresses.

### When a link arrives under the mouse

Click the middle of the balance question at 1280 × 800 and leave the mouse still. The upper card slides under it. The [first recording](hover-before.jsonl) measured nine pointer entries with no movement. The other card faded. In the [repeat](hover-after.jsonl) both stayed in view until I moved a few pixels. The [pictures and row test](../arrival/rows.md#when-the-pointer-arrives-first) include a move of just one pixel along the same label. At 1440 × 900 the middle of the link misses the card. This protects the initial opening. Once the mouse has moved, 2D cards still respond to hover immediately.

## One thing to follow, two ways to look

[The six examples](../offline/README.md) prompted [the sharing question](../../2026-12-12.1.record.md#turn-26). [February 24](../../../../02/2026-02-24/2026-02-24.1.md#L3536) considers a path one file longer than the shortest. [October 2](../../../../10/2026-10-02/2026-10-02.1.record.md#L154) asks for a journey that keeps two branches in sight. [December 11](../../../2026-12-11/2026-12-11.1.record.md#L1375) reports learning from the stepper. That observation cannot establish an actual call sequence. [What “use your best judgment” asks of the team](judgment.md) helped us choose what to try.

- **Balance.html** shows [two paths](balance.jpg) joining the database context and payment table. Click Payment.cs twice in the strip to read the [fields](fields.jpg) of a saved row.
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

On the 1,995-file scan at `dc4e10905`, all [580 package-name and file pairs](imports-after.json) have a link to the target TypeScript found. The [branch count](branches-after.json) now finds 203 reachable destinations, 147 with at least one alternative and 31 where a single extra filename is ambiguous. The same example through reference.ts still applies. The five offline trials keep the earlier scan so the old and new arrangements can be compared on the same files.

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

Keep the five trials in place. On the current revision after `npm run build`, `npm run live-documentation:generate` and `npm run e2e:bundles`, build the two current snapshots and index beside them. The first replay opens all nine links offline at 1440 px, then repeats the four Explorer links at 1280 and 390. The second measures the pointer. The third compares identical layouts with different source anchors.

```sh
node --import tsx "$study/brief.cjs"
node scripts/browser-lane.mjs --label nine --max-seconds 300 -- node --import tsx "$study/open-brief.cjs"
node scripts/browser-lane.mjs --label hover --max-seconds 300 -- node --import tsx "$study/hover.cjs"
node scripts/browser-lane.mjs --label source --max-seconds 300 -- node --import tsx "$study/where.cjs" AI-Agent-Workspace/tmp/client-rows
```

For the XML comparison use a local dotnet/samples checkout at `3810558800760fc39282cc939bac645735514209`. Read each scan with its own version of the stored form. [The comparison](wcf-compare.py) also accepts several JSON files in order. The earlier results used the reader before client names, then the one at `90f1f600e` before resolving custom transports.

```sh
samples="$HOME/.cache/live-documentation/real-repositories/wcf-samples"
python3 "$study/endpoints.py" "$samples"
npm run live-documentation:generate -- --workspace "$samples" --no-cache --stored-form "$PWD/AI-Agent-Workspace/tmp/wcf.fpk"
node --import tsx "$study/wcf-edges.cjs" AI-Agent-Workspace/tmp/wcf.fpk > AI-Agent-Workspace/tmp/wcf-final.json
python3 "$study/wcf-compare.py" "$samples" AI-Agent-Workspace/tmp/wcf-final.json
```

# What does a window count?

[The owner's question](../../2026-12-13.1.record.md#turn-22) arose after comparing [a large repository and a site with no source folder](../../Probes/scale/orbit/README.md#what-if-we-cannot-see-the-source). The choice of how much to say about a connection is separate from what a reader may conclude from it. This is a design question. The following observations describe the product at `46e59a856`.

## Same two routes, different pictures

Open `dist/Doors/Start.html`. Switch from **Author** to **Add source**. Look at the left wall of Portal and the two offers in the bottom left. **Open board** takes you to a complete read-only copy. Click Portal to bring back the panel. The client is an invented board piece. All eight pages use the same 38-file scan of [Payments](../../../../../../../tests/integration/programs/csharp/estate/board.md). Only the board changes.

| What we tell the board about Portal | Offers in the panel | Squares on its wall | What each square identifies |
| --- | ---: | ---: | --- |
| [Declare the routes, no folder](Declared.jpg) | 2 | 2 | GET and POST |
| [Attach the folder, keep both declarations](Both.jpg) | 2 | 0 | Neither has a caller on the board |
| [Folder alone](Scanned.jpg) | 2 | 0 | Same result |
| [Client reaches Portal over HTTPS](General.jpg) | 2 | 1 | From client, no route specified |
| [Client reaches GET over HTTPS](One.jpg) | 2 | 1 | GET |
| [Client reaches GET and POST over HTTPS](Two.jpg) | 2 | 2 | GET and POST |

The [board join](../../../../../../../packages/engine/src/live-docs/boardGraph.ts#L249-L297) takes each kind and name once, first from the scan and then from the declarations. The [wall](../../../../../../../packages/explorer/src/client/views/worldMap/controller.ts#L727-L776) draws a square for a destination a wire reaches or a declaration without a source file. A broad connection gets a square named after the caller. The caller gets a circle per destination system, so two different requests can share a circle. Under this rule a square alone cannot tell us how many things the system offers.

The two declarations in **Add source** still exist in the board. Adding evidence makes two openings disappear from view. The narrower claim in **GET** also looks much like **HTTPS** until the reader inspects the wire. See the [board counts](board.tsv) and [actual marks in the browser](mapped.tsv).

## An independent loss

In [one order](Parallel.jpg) an author gives the same client two general links to Portal, first over HTTPS and then over SFTP. In [the reverse order](Reversed.jpg) the same declarations appear in the opposite order. Both pass lint and round-trip through the parser. Only the last survives in each joined board. The [wire key](https://github.com/jfjordanfarr/Live-Documentation/blob/46e59a856/packages/engine/src/live-docs/boardGraph.ts#L222-L238) omits the transport. There is no warning. The original Markdown still has both declarations. [The repair and shared-view comparison](repair/README.md) keep both statements and leave the meaning of the wall open.

## A proposed default to test

Keep the [author's choice of boundary](../../../../10/2026-10-09/2026-10-09.1.record.md#L462). Use a single question at each end of a wire. **What, exactly, can we name here?** A system is a complete answer when that is all the author knows. A named route, queue, table or job can narrow the answer. On entering the system, show a file or symbol where the evidence leads there. Keep the declaration and its source evidence together so a reader can distinguish them.

- **Opening.** An identifiable way something outside the boundary can interact with this system, according to the named evidence. The owner [compared this to a public symbol](../../../../09/2026-09-30/2026-09-30.2.record.md#L1157). [Intent](../../../../09/2026-09-29/2026-09-29.2.md#L1386), deployment and actual callers are separate questions. Keep an opening discoverable without a known caller. A wire naming only the system can stop on the boundary without creating a new named opening.
- **Connection.** One system uses something another exposes, or the author says how the two are related. A wire may be better specified at one end. A [shared window](../../Probes/windows/README.md) may show several openings at a distance. Splitting the window must recover each one. Neither caller count nor camera distance should change the daylight attributed to an unchanged set of physical openings.
- **Following.** The owner [wants paths through services with no source](../../../2026-12-11/2026-12-11.1.record.md#L879). A scheduler takes payroll and backup triggers and sends payslips and database dumps. All four neighbours are useful to explore. Tracing payroll to a particular output needs evidence or an author's statement linking that input to that output. Otherwise stop the precise trace at the scheduler. Let the reader keep exploring its neighbours.
- **When.** The scanner [depends on grammars and needs no outgoing request during local reading](../../../../../../../board.md). Publishing the page, downloading it once and using it offline are three different activities. A library can be required when building and used again when running. Preserve [the owner's reason to separate those views](../../../2026-12-06/2026-12-06.1.record.md#L712) and [their invitation to revisit the split](../../../2026-12-08/2026-12-08.1.record.md#L101). The existence of a reference never establishes traffic.

For [authoring assistance](../../../../11/2026-11-21/2026-11-21.1.record.md#L3151), offer the system itself and filter named destinations under it. Show why a candidate fits. Keep a suggestion out of the saved board until chosen. In the [public scans](../../Probes/scale/matched.tsv), 783 of 784 names inside Bitwarden's SQL project also appear outside it. No named wire followed. WebsitePanel's Database has 489 names and 199 independently checked procedure links. A different table link [crosses the wrong database provider](../sql-effects/README.md#which-database-is-that-window-in). A common vocabulary helps a person recognise candidates. It cannot resolve them by itself.

## Repeat

From the root of the built checkout at the tested revision, with the study available at this path, run the following. The comparison copies the example into a temporary directory, scans it once, reads the stored form and builds eight read-only pages. The second script pins Portal and checks the drawn elements offline. The last two build and exercise the six-picture comparison. The pictures bundled here preserve the original result if rendering changes later.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/door-meaning
out=$(mktemp -d AI-Agent-Workspace/tmp/walls-XXXXXX)
node --import tsx "$study/compare.cjs" "$out" > "$out/board.tsv"
node scripts/browser-lane.mjs --label portal --max-seconds 150 -- node --import tsx "$study/look.cjs" "$out" > "$out/mapped.tsv"
cmp "$out/board.tsv" "$study/board.tsv"
cmp "$out/mapped.tsv" "$study/mapped.tsv"
node "$study/show.cjs" dist/Doors "$out"
node scripts/browser-lane.mjs --label compare --max-seconds 120 -- node --import tsx "$study/check.cjs" dist/Doors "$out"
```

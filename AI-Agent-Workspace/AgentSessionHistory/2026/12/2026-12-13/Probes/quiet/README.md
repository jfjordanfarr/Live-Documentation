# Can you compare the questions without moving the map?

[December 13, Turn 3](../../2026-12-13.1.record.md#turn-3) · Unpack `dist/Quiet.zip` and open **Start.html** from disk. Each page carries its own scan. The guided pages, glass and fork are studies. The [recipient’s copy](#what-the-recipient-gets) uses the product.

## Moving down the list

[Yesterday’s instruction](../../../2026-12-12/2026-12-12.1.record.md#L2207) was to point the camera at a link’s first subject. [The first design](old.jpg) picked a different scale to fit each of those subjects above the panel. Leaving any one link also started a 320 ms ride back. The next link interrupted it.

[The new menu](payment.jpg) makes room once for all the systems in this brief. Hover over the payment, then [the balance](balance.jpg). Portal keeps its place. Only the last two drums and the wire between them stay prominent on the second question. The question about Hub picks one piece. The address comparison picks three. The guided payment matches the POST wire among two roads between Portal and Gateway. The cases come from the authored itinerary and only the wires supported by the scan light up.

On a [narrow screen](phone.jpg) the questions sit below the board. Other questions remain readable throughout. Tab or the up and down arrows give the same preview. On a standard controller try D-pad up and down, A to open, B to dismiss. A tap opens immediately. There is no obligatory first tap to imitate hovering. Reduced motion goes straight to the destination.

[The sweep](menu.cjs) moves over all five questions, off the panel, then tabs twice, sampling the projected centres of every piece each frame in offline Chromium. We sum the distance travelled by Portal and also check the largest movement between samples for any piece. These are observations of this sequence, not a frame-rate benchmark.

| Width | Portal travel before | After | Largest step of any system before | After |
|---|---:|---:|---:|---:|
| 1366 | 1,797 px | 0 | 76 px | 0 |
| 390 | 2,779 px | 0 | 204 px | 0 |
| 320 | — | 0 | — | 0 |

[Per-frame observations](sweep.tsv) give edition, width, active question, scale, largest displacement in pixels and Portal displacement. The controls check uses emulated touch and a simulated standard gamepad, including holding a direction across several frames. It exercises the [menu](menu.patch) only. It does not establish how the rest of the board feels with a physical controller.

## Both branches at a distance

Open **Branches.html**. [At step five](both.jpg), the controller connects to both GatewaySettings and HubProxy. Zoom in over GatewaySettings. [As the four cards outgrow the available area](near.jpg), the other branch recedes. Choose HubProxy in the strip to change which one you follow. The old [one-at-a-time experiment](../../../2026-12-12/Probes/path-choices/README.md#one-thing-to-follow-two-ways-to-look) replaced the branch on screen.

The [rule under test](zoom.ts) uses how much of the available width or height the four cards would occupy together. At a ratio of one, both have equal weight. By 1.42 the other card is at 32% opacity and the secondary wires at 17%. These are trial values. A four-card span on a phone takes up too much space even at reading size. Zooming all the way out there gives the shape but loses the words. The fork stays available in the strip.

[The wheel check](scale.cjs) compares [the selected and alternative files, scale, opacity and coordinates relative to the other card](scale.json) before and after zooming in and out at 1440 and 390. Both files and every measured relative offset survive the wheel within one layout pixel. At the end of each sequence the reader explicitly switches to HubProxy. The fit rule changes emphasis alone. It says nothing about execution order. The [controller source](../../../../../../../tests/integration/programs/csharp/estate/Gateway/Controllers/PaymentsController.cs#L17) establishes that one request uses both.

## What changes across the glass

In **What’s inside Gateway?** switch between [Frost](frost.jpg) and [Focus](focus.jpg). Focus keeps the other systems frosted. The framed system clears. Try turning the board, then **Enter**. Choose **Payments** to return to the list. In **Where does a payment go?** use Next at steps 3 and 20. **Request.webm** and **Reply.webm** play those two crossings at 32 ms per frame. The reply follows the authored explanation of the source, not recorded traffic.

On the way [in](in.jpg) and [out](out.jpg) the far end of the wire remains on the real board. The new [window](window.patch) covers only the selected piece while the live room takes over. The rest of the board stays visible through the transparent portions of the scene until the files fill the view. As the boundary passes over a port, it carries a copy of the selected stroke and the same role mark in the board’s coordinates. The miniature now uses the live chamber’s calculation of wall openings, light sources and targets. Gravity stays at Flow, the view at Level.

[The two crossings](window.cjs) pause the browser and CSS clocks together. They skip motion on the intervening steps. At the opening, across 48 frames, all 384 file-centre comparisons agreed within 0.61 CSS pixels. The copied wire’s start, midpoint and end agreed with the board stroke in all 48. The light anchors and targets agreed within 0.0001 scene unit. [The rows](window.tsv) give step, frame, phase, system, held room progress, file count, maximum centre error, miniature and live shaft counts, largest endpoint difference in scene units, maximum wire discrepancy in pixels and connection. Some frames reuse the same projection while the opening changes.

[Both 23-stop round trips](trip.tsv) returned through the same five pairs of openings. A single crossing took 8.79–9.23 seconds at 1366 × 640 and 8.56–8.76 seconds at 390 × 844. That gives time to inspect the swap. It is a long wait to follow a call.

There are visible seams. The spheres change size and the lighter grey room has a smaller floor. Portal and Gateway are cubes. The comparison of centres says nothing about the flattened sides of a drum, phone occlusion or whether someone can track two identically named controllers. The far side is a view of the projected board during the crossing. The camera cannot yet stop inside the chamber and look freely through a wall.

## What the recipient gets

Open **Lookup/Start.html**, then the reader’s reply. [Before](../lookup/README.md#what-survived-reopening), immediate paste after closing navigation could leave two pins offscreen. [After](received.jpg), all three selected rows are legible together. The [replay](../lookup/framing.cjs) uses the very same scan, addresses and labels. In [four direct openings](recipient.tsv) at 1366 × 640 the label rectangles were identical from about half a second through five seconds. Their heights went from eight to thirteen pixels with navigation open. Both closing navigation and immediately pasting with it closed now give 16 pixels. These are bounding rectangles, not font sizes.

At 390 × 844 the most recent setting is readable. The other pins can be reached from [3 pins](tray.jpg). [Choose Get](tray-get.jpg) to return to the lookup method. A shared selection carries no proof about [which operation checks the switch](../lookup/README.md#what-the-source-adds).

## Reproduce

Start with the [saved payment scan and branch examples](../../../2026-12-12/Probes/path-choices/README.md) in `dist/Branches` and the [original reader’s copy](../lookup/README.md#repeat) in `dist/Lookup`. Use the repository root. The [builder](build.cjs) applies the same menu to each frozen journey and checks the temporary TypeScript project. [Branches](branches.cjs) uses the earlier esbuild experiment. The separate copy in Lookup embeds the original scan with the current product.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
day=AI-Agent-Workspace/AgentSessionHistory/2026/12
j="$day/2026-12-12/Probes/journeys"
p="$day/2026-12-13/Probes/quiet"
out=$(mktemp -d AI-Agent-Workspace/tmp/quiet-XXXXXX)
dest=dist/Quiet
mkdir -p "$dest/Lookup" "$out/recipient"
node --import tsx "$j/build.cjs" "$out/before.html" glass
node --import tsx "$p/build.cjs" "$dest/Start.html" glass
node --import tsx "$p/build.cjs" "$dest/Journeys.html"
for v in sun moon depth; do node --import tsx "$p/build.cjs" "$dest/${v^}.html" "$v"; done
node --import tsx "$p/branches.cjs" "$dest/Branches.html"
cp "$p/../lookup/Start.html.in" "$dest/Lookup/Start.html"
node --import tsx -e "require('./packages/explorer/src/shared/scannerBuilder.ts').buildScannerHtml({outputFile:'$dest/Lookup/Payments.html',readOnly:true,embedScan:require('./$j/build.cjs').savedScan('dist/Lookup/Payments.html')})"
function visitPayment() {
  node scripts/browser-lane.mjs --label payments --max-seconds 290 -- node --import tsx "$@"
}
visitPayment "$p/menu.cjs" "$out/before.html" "$out/old" 1366,390 before
visitPayment "$p/menu.cjs" "$dest/Start.html" "$out/current"
for v in Journeys Sun Moon Depth; do visitPayment "$p/menu.cjs" "$dest/$v.html" "$out/$v" 1366; done
visitPayment "$p/scale.cjs" "$dest/Branches.html" "$out/branches"
visitPayment "$p/window.cjs" "$dest/Start.html" "$out/film" film
for width in 1366 390; do DESKTOP_HEIGHT=640 visitPayment "$j/trip.cjs" "$dest/Start.html" "$out/trip" "$width" skins; done
visitPayment "$p/../lookup/framing.cjs" "$dest/Lookup" "$out/recipient"
for step in 3 20; do
  title=Request
  if [ "$step" = 20 ]; then title=Reply; fi
  cat "$out/film/$step"-*.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 31.25 -i pipe:0 -an \
    -c:v libvpx -b:v 3600k -deadline realtime -cpu-used 5 -pix_fmt yuv420p "$dest/$title.webm"
done
```

The two recordings are 258 frames each. We used the ffmpeg binary from the Playwright cache. The old copies in the December 12 folders are unchanged.

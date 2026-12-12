# Through the same window and back

An offline experiment on the Payments scan for [Turns 31–40](../../2026-12-12.1.record.md#turn-31). Open `dist/Journeys/Start.html` directly or extract `dist/Journeys.zip`. The two clips `Crossing.webm` and `Skins.webm` show the first crossing and the last at about half speed. The second includes the shape of each group of files. The page needs no server.

[Questions over the map](1280-start.jpg) · [Preview Portal](1280-preview-payment.jpg) · [Cross to Gateway](1280-cross-outside.jpg) · [See the source](1280-lines-7.jpg) · [One 2D picture](1280-isolate.jpg) · [History behind the choices](history.md)

[What “membrane” means here](history.md#what-did-a-membrane-enclose) · [Follow the file and its folder into the room](motion/README.md) · [Watch the controller and its wire as the camera tilts](depth/README.md). The later trials start with skins on.

## Four ways in

Hover or focus a question to see its first subject. Click or tap to enter from World. **Payments** brings the questions back. Close the questions to explore the seven pieces directly.

1. **Where does a payment go?** At 3 → 4, the camera rises from the portal client into its 3D system, passes out through the circle, follows POST across the board to the square on Gateway, looks into the destination, approaches the controller and settles on its card. Same-system steps stay in 2D. At 20 → 21 that same window and the same reference carry the explanation back in reverse. The moving marker represents this telling of the source.
2. **Where does the balance come from?** Follow just the three visits to SQL Server, Oracle and SQL Server. Open the line numbers. The [posting procedure](../../../../../../../tests/integration/programs/csharp/estate/Database/SqlServer/dbo.usp_PostPayment.sql#L12) inserts the payment before reading the account balance. The [service](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs#L24) passes that value on. Its [later lookup](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs#L42) supplies zero unconditionally for the returned payment. Zero answers no question about the account.
3. **Which service gets the request?** Start at the single Production row on Hub. Look for port 8732. The service on port 8731 belongs to Hub itself.
4. **Which addresses match?** Fit Gateway, Hub and the service in one 2D view. Step without moving those cards. The same **Isolate** button works on the long journey, where fitting twelve files makes the type too small to read. For a slide use the shorter scene at desktop size.

The estate has 12 files on the chosen path and 23 visits including the return. Each consecutive file pair must have a scanned reference. The [authored steps](steps.json) choose `HubProxy.cs` at a tie with `GatewaySettings.cs` and follow POST where both POST and GET connect the same files. The controller also reads the settings. A [line reference](1280-lines-7.jpg) opens the source behind the choice. The excerpts include the relevant implementation where the map is on a configuration file. The code reads [BALANCE](../../../../../../../tests/integration/programs/csharp/estate/Database/SqlServer/dbo.usp_PostPayment.sql#L15) and returns [AccountBalance](../../../../../../../tests/integration/programs/csharp/estate/Portal/Models/PaymentResultModel.cs#L4). The [form](../../../../../../../tests/integration/programs/csharp/estate/Portal/Scripts/portal.js#L37) expects [accountBalance](390-step-23.jpg). The serializer’s casing and deployed message traffic are unverified. The sample was never run.

There is a cost to the movement. Each full transition takes about five seconds. Escape during a trip lands at the chosen stop. Reduced motion or unavailable WebGL goes directly to the stop. Normal Explorer shares carry the selected file step. This authored return leg and choice of operation belong to the brief. A copied question address starts its own trip with the same HTML. The prototype draws each small system’s files in a dedicated Flow view. It does not solve opening a whole repository at once.

## The camera rule

[The work map](history.md#the-work-map) inspired one calculation for panel choices, highlighted neighbours and framing. In the experiment a click on a piece reveals links. Press a neighbouring name in its inspector to move on. Earlier links dim. Press the active piece to remove the links it alone keeps visible. Use **Clear** to start over or **Show all** to see the network.

The camera fits the selected piece, both directions of direct neighbours, and samples of the connecting curves into space clear of the pinned inspector at the current angle. The camera has no previous-piece argument. At Hub, arriving from Gateway, Contracts, Payments or an unrelated jump from Oracle gives exactly the same camera at the same angle. Oracle has no claim to a place there. [Desktop Hub](desktop-hub.jpg) · [Phone before](phone-before.jpg) · [Phone after](phone-after.jpg).

[Camera measurements](camera.tsv) include 12 selections at three bearings and four widths (320, 390, 834 and 1280). Each run starts from 3.5 times Fit. The independent list includes Contracts. The camera checks each required body and its name against the frame, toolbar and inspector. The proximity check asks whether the name’s bounding box is more than one pixel closer to another required body’s box than to its own.

| Pass in the data | Result |
| --- | --- |
| base | 142 of 144 landings missed at least one requirement in the earlier estate page. It has a different shell and no such automatic framing. |
| board | Three landings still lost a name under the tablet inspector. Proximity was not measured yet. |
| b4 | All 480 subjects fit. 24 names nearer another object. |
| b5 | Scoring distance removed the 24 at instant arrival. |
| tracked | With animation, seven instances of Contracts sat [across someone else’s line](turn-before.jpg) at 320. |
| finished | Prefer an unambiguous clear slot when available. [Contracts beside its tile](turn-after.jpg). All 480 subjects fit, zero proximity flags. |

These are settled views after the movement, on this one board. A narrow display can require scrolling in the inspector, and a larger neighbourhood can defeat the rule. On a phone with a panel, long addresses belong in that panel. The measurements cannot establish whether a person understands each link or follows it during motion.

## What the window tells us

[Offers](../../../../09/2026-09-29/2026-09-29.2.md#L1286) and uses stay fixed through a request and a reply. Earlier today the [colour study](../colour-roles/README.md) tried the square on Uses first. Built on already put its square on the supplier. The same supplier convention reached World doors and 2D ports in `ca70287fb`. A matched [circle](lighting/1280-uses.jpg) or [square](lighting/390-plain.jpg) grows in the active role colour. A visit without a chosen door has no role frame. The **same file** on Hub can offer 8731 and use 8732.

Four matched treatments at an early threshold before the lighting pass show a [plain window](390-plain.jpg), [centre bar](390-split.jpg), [high bar](390-high.jpg) and [two marks](390-pair.jpg). The centre bar cuts through the subject. The others intrude on neighbouring files or resemble extra ports. I favour the plain frame. The [later approach](lighting/390-approach.jpg) pre-renders the entrance once on the actual 3D canvas. The opening carries this view as the board moves. On reaching native scale the same camera continues into [the room](1280-cross-arrival.jpg). Names appear when their far corners fit. On leaving this runs backwards. No separate model or permanent wires through the walls.

**One way is a property to establish for a particular operation.** All seven inter-system file references in this sample identify roles. The two WCF addresses alone cannot tell you what returns. The other 37 references cross from Gateway, Hub and the service to the Contracts library. A table mapping by itself supplies neither a read nor a write. [October’s “one-way-wire”](../../../../10/2026-10-09/2026-10-09.1.record.md#L739) concerned an unresolved peer. Preserve the distinction.

- [Microsoft’s WCF explanation](https://learn.microsoft.com/en-us/dotnet/framework/wcf/feature-details/one-way-services) makes the distinction even for a void method. A service can expect a reply message without returning a value to the application.
- In [Oneway](https://github.com/dotnet/samples/blob/3810558800760fc39282cc939bac645735514209/framework/wcf/Basic/Contract/Service/Oneway/CS/service/service.cs#L14-L35), the calculator processes its input and prints locally. [Session](https://github.com/dotnet/samples/blob/3810558800760fc39282cc939bac645735514209/framework/wcf/Basic/Contract/Service/Session/CS/service/service.cs#L13-L27) combines five one-way operations with a result query on the same interface. [Duplex](https://github.com/dotnet/samples/blob/3810558800760fc39282cc939bac645735514209/framework/wcf/Basic/Contract/Service/Duplex/CS/service/service.cs#L15-L39) makes both directions one-way. [The callback](https://github.com/dotnet/samples/blob/3810558800760fc39282cc939bac645735514209/framework/wcf/Basic/Contract/Service/Duplex/CS/service/service.cs#L62-L67) delivers a result through another operation.
- [Counts and control](operations.txt) from [the script](operations.cjs). Of 428 line-leading OperationContract attributes in 134 WCF sample server files, 51 explicitly say one-way across 19 files. Four files mix marked and unmarked operations. Teaching examples repeat. This cannot estimate production prevalence or the fraction of whole systems that are purely sources or sinks. Blanking just the one-way argument in the three calculators left the C# adapter’s analysis identical in each pair. Until that evidence is available, a one-way badge would overclaim. A selected, proven operation could show one passage, a return or a separately named callback. Unknown stays unmarked.

## Light and motion

The [December 6 texture suggestion](../../../2026-12-06/2026-12-06.1.record.md#L76), [choice of Terrarium](../../../2026-12-07/2026-12-07.1.record.md#L550) and [shared hub](../../../2026-12-11/2026-12-11.1.record.md#L546) prompted the trial. The interior picks up the outside face and the sky. Count distinct **matched** usable openings before any filtering or merging. In this study that is one per offering name and one per system used. The unresolved Staging address, imports and the current number of visible wires have no influence. This is one interpretation of the hint. A missing peer could still represent a real opening.

Use a bounded contribution of `n/(n+3)` to keep a floor for rooms without doors and preserve visible walls as the count grows. The following [pixel measurements](lighting/light.json) hold the camera, layout and sky fixed on Hub and vary only the count used by the renderer. Hub actually has two matched openings. Values are mean linear relative luminance of the entire 960 × 674 screenshot. The seams grow faint at the bright end. The controls do not assert that these are ideal levels.

| Sky | 0 | 1 | 2 | 3 | 12 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Day | [0.035](lighting/sun-0.png) | [0.081](lighting/sun-1.png) | [0.106](lighting/sun-2.png) | [0.123](lighting/sun-3.png) | [0.172](lighting/sun-12.png) |
| Night | [0.009](lighting/moon-0.png) | [0.014](lighting/moon-1.png) | [0.017](lighting/moon-2.png) | [0.018](lighting/moon-3.png) | [0.024](lighting/moon-12.png) |

[Frame readings](crossings.json) for the first and last crossings advance JavaScript and CSS together. All 64 samples during the four moving approaches or withdrawals kept the room centre on the projected door to 0.1 px. The 328 recorded frames sample every 32 ms. Playback at 16 frames/s slows the trip to 51% speed. The two shots are separated by a cut over the intervening stops. This replay predates the final label preference. The [full trip](visits.tsv) records the nearest actual door at either end of all ten crossings. The reply reverses the selection in each case.

### What is inside before I enter?

Try **Show → 3D group skins** before moving from step 3 to 4. At frame 126 of each replay compare [the bare room](skins/bare.jpg) with [the linked group](skins/linked.jpg). The small separate ball at the bottom left belongs to Gateway.csproj. No file pair in this room connects it to the other four in the scan. [Gateway’s project](../../../../../../../tests/integration/programs/csharp/estate/Gateway/Gateway.csproj#L16) references Contracts in another system. As names become legible, the skin dissolves. There is more shape to follow in [the outgoing Portal](skins/1280-uses.jpg). In the [phone window](skins/390-plain.jpg) two of Gateway’s five files still almost coincide.

The [first trial](skins/before.jpg) cut off the group at the top. Limit the padding to a distance based on four typical file radii and fit every vertex inside the projected opening, keeping the selected file centred. [Revised](skins/1280-plain.jpg) · [Approach](skins/390-approach.jpg). This uses the same [Linked surface and material](../cells/form.mjs) as [Cells](../cells/README.md), with the Flow positions in each actual room. One mesh per system with at least two files is built on demand and reused in reverse. The new [frame log](skins/crossings.json) matches the first replay’s stage, door role, path marker position, step and opening radius in all 328 frames. The room changes. The approach and the route outside do not.

The switch starts off. The [trip table](visits.tsv) holds the earlier ordinary and reduced-motion checks, then the revised brief with skins switched on after landing on the first file. Each has 23 visits at two widths. The checks cover title bounds and selected doors. A rounded zero offset means less than half a pixel.

## Show less

The [bottom Show menu](320-partial.jpg) separates file types from card descriptions, source notes and the key. A mixed state on the parent represents a partial selection. [Checks](display.cjs) opened a copied question, hid Tests, restored all, hid and restored the group, hid both kinds of prose, closed the menu with Escape and took the balance trip at four widths.

A fresh reader received a support question and a request for a clean slide on an earlier working version. The [mouse record](reader.tsv) has 52 presses, four scrolls, two hovers, six looks and the initial opening. They found Show at observation 19 and hid descriptions at 20. Their [slide](support.png) at 38 shows the payment service and its eight neighbours. They used tuning to bring the cards closer. They correctly explained the later zero and flagged the JSON casing question. This one reader provides evidence of a possible route. It says little about how easily a new human visitor would find Show. The pilot predates batching the group change and the last door and lighting work.

## Repeat

Use the [preceding estate build](../path-choices/README.md) at `dist/Branches/Estate.html` and the repository dependencies. [Build](build.cjs) extracts the original sources at `5cbc4f1d9`, applies [only this experiment](journey.patch), sources the excerpts from Git and type-checks the client in isolation. The generated HTML embeds the same scan. [visit.cjs](visit.cjs) accepts mouse commands on standard input.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/journeys
out=AI-Agent-Workspace/tmp/visit-payments
html=dist/Journeys/Start.html
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node --import tsx "$study/build.cjs"
for test in trip board display windows light crossings; do
  case "$test" in
    trip|windows) widths=1280,390 ;;
    crossings) widths=1100 ;;
    *) widths=320,390,834,1280 ;;
  esac
  node scripts/browser-lane.mjs --label "$test" --max-seconds 300 -- node --import tsx "$study/$test.cjs" "$html" "$out/$test" "$widths" motion
done
for test in trip windows crossings; do
  widths=1280,390
  if [ "$test" = crossings ]; then widths=1100; fi
  node scripts/browser-lane.mjs --label "$test" --max-seconds 300 -- node --import tsx "$study/$test.cjs" "$html" "$out/skins-$test" "$widths" skins
done
node scripts/browser-lane.mjs --label reduced --max-seconds 300 -- node --import tsx "$study/trip.cjs" "$html" "$out/reduced" 320,390 reduce
cat "$out"/crossings/????.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 16 -i pipe:0 -an -c:v libvpx -b:v 1100k -deadline good -cpu-used 4 -pix_fmt yuv420p dist/Journeys/Crossing.webm
cat "$out"/skins-crossings/????.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 16 -i pipe:0 -an -c:v libvpx -b:v 1100k -deadline good -cpu-used 4 -pix_fmt yuv420p dist/Journeys/Skins.webm
node --import tsx "$study/operations.cjs" "$HOME/.cache/live-documentation/real-repositories/wcf-samples"
(cd dist && zip -q Journeys.zip Journeys/Start.html Journeys/Crossing.webm Journeys/Skins.webm)
```

The operation control uses dotnet/samples at `3810558800760fc39282cc939bac645735514209`. Run [board.cjs](board.cjs) with the original `Estate.html` and mode `base` for the earlier shell. The other passes in the table are records of intermediate attempts. [The separate group experiment](../cells/README.md) tests what a bag can tell the eye before opening.

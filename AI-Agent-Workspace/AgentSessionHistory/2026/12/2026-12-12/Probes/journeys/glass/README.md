# What can we see through Gateway?

[Turn 50](../../../2026-12-12.1.record.md#turn-50) asks whether a system can show the *same* interior from the board and the Local Map. It also questions how much of the change to cards could go away if the rooms themselves were better arranged.

Open `dist/Glass/Start.html` offline. **What’s inside Gateway?** starts at the board. Choose a finish, turn a quarter, look down, change skies and press **Enter**. To compare the full crossing, use **Payments** and **Where does a payment go?**. At step 3, follow the client out of Portal. At step 20 follow the reply. The choices belong to this experiment. Reload to start fresh.

## The historian's trail

* [September 30](../../../../../09/2026-09-30/2026-09-30.2.record.md#L1755). A turn made it easy to lose one’s bearings. Eight lines later came the [consequence of seeing into everything](../../../../../09/2026-09-30/2026-09-30.2.record.md#L1763). “Oh boy peering through each directory as an open door is so disorienting!” Those were directories. Today we have a handful of systems and a known destination.
* [October 31](../../../../../10/2026-10-31/2026-10-31.1.record.md#L70). A single central pull made independent groups look related. The [follow-up](../../../../../10/2026-10-31/2026-10-31.1.record.md#L133) asks for the centres to emerge from what holds files together. That rules out placing the controller at the top by hand to sell the payment journey.
* [November 3](../../../../../11/2026-11-03/2026-11-03.1.record.md#L1151). Clouded Shell won favour because it removed visible line density. [November 6](../../../../../11/2026-11-06/2026-11-06.1.record.md#L255) challenged wrapping a single object that suddenly multiplies. [Start at the leaves](../../../../../11/2026-11-06/2026-11-06.1.record.md#L485). On [November 18](../../../../../11/2026-11-18/2026-11-18.1.record.md#L4352) the owner suggested a gamepad as a test of whether the controls were simple enough.
* [December 6](../../../../2026-12-06/2026-12-06.1.record.md#L68). The [“Marbles” proposal](../../../../2026-12-06/2026-12-06.1.record.md#L76) permits replacing a deep group with its picture when someone could no longer point at its members. Apply frost separately. [The trial](../../../../2026-12-06/Screenshots/3d-veiled-membranes/README.md#L121) could vary the finish cheaply. A frozen view of a group also lost parallax. Turning could never expose the file behind another one.
* [That evening](../../../../2026-12-06/2026-12-06.1.record.md#L690) the owner proposed light, then [an upward and an outward pull](../../../../2026-12-06/2026-12-06.1.record.md#L712). [December 7](../../../../2026-12-07/2026-12-07.1.record.md#L149) considers several useful projections of the same layout, even [independently rotated leaves](../../../../2026-12-07/2026-12-07.1.record.md#L157). Use the [shape and viewing angles of the World Map](../../../../2026-12-07/2026-12-07.1.record.md#L423) to decide which walls hide the reader’s view.
* [December 8](../../../../2026-12-08/2026-12-08.1.record.md#L105) makes the hierarchy explicit. The build and underlying dependencies belong at the base. [Turning the pull up](../../../../2026-12-08/Probes/3d-hierarchy-and-doors/README.md#L26) from 1.5 to 5 on the old estate layout increased mean stretch from 2.86 to 3.84 at the same 93.8% order. [December 11](../../../../2026-12-11/2026-12-11.1.record.md#L546) adds a useful limiting case. A file pulled toward openings on opposite walls could wind up high in the centre.

There is a circular dependency if we simply aim a force at the painted window. The [board](../../../../../../../../packages/explorer/src/client/views/worldMap/layout.ts#L139) places the marks on the near wall as you turn. The [chamber](../../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts) finds openings from files already placed. Let the references and evidence of an entry act on files. Let the camera and the visible wall change as the reader turns. Otherwise orbiting would rearrange the software.

## Looking inside

[Quarter turn and sky comparison](turn.jpg). Open `Glass.webm` to see the turn at speed. At the end one of Portal's files comes clear of the other ten. On the left I see a patch of colour moving and cannot tell what moved. On the right I can follow it. **Cutaway** is my preference on the selected piece. The door marks remain operable. **Clear** also exposes every other interior, competing for attention when the board turns. **Panes** can be looking straight at an empty bit of wall. On a shallow tile it is particularly hard to see into the room.

[The replay](orbit.cjs) swaps finishes with the clock stopped, on the same board at 740 × 640. All 97 pairs match the camera, projected file positions, subject and sky. Excluding the pan between rooms, the selected centre stayed within 0.08 px of its intended position in [78 samples](orbit.tsv). An early version jumped by 376 px on releasing the turn. The board redraws the final angle twice. Correction on a change of angle alone let the second draw turn about the ground again.

Touch and keyboard can use the same persistent system choice, quarter turn and tilt. With **All systems**, hover or focus can open a piece. The top controls can crowd the name in a short window. The checks use keyboard, mouse and emulated touch in Chromium. No gamepad or physical phone was tested.

The [board study](glass.ts) settles a room once. The [picture on the wall](interior.ts) projects those same file centres from the current board bearing. A file sprite is reusable. For each connected group it draws just its own files and actual links into a temporary image, then composites that image into the system. A view of a room is an *impostor* in the graphics sense. It replaces the objects at a distance. Only the board's pieces and doors can be picked there.

Turning changes the projection, including which file can hide another. Panning, zooming and changing finish can reuse the picture. There is no idle motion. **Solid** keeps the original shell. **Panes** cuts at the port marks. **Frost** adds a blurred interior. **Cutaway** removes the facing surface of the subject and leaves its neighbours closed. **Clear** opens every scanned piece. The [actual 3D room](board.patch) takes over on entry. It starts near a parallel projection from that side of the board. The selected door determines the position and shape of the opening on a crossing.

This is a two-level experiment, files to connected groups to systems. It does not handle arbitrary nesting or the cost of repainting a large scan while turning. Groups use an approximate depth order. The board enlarges small spheres, compresses height for a drum or shallow tile and draws the back walls in projection. The live 3D room uses its own lens, wall geometry and [Linked skin](../../cells/README.md). No ordinary Explorer renderer or stored form changed for this trial.

[Light and shadow](../depth/light.md) distinguish what a file offers from the window the camera travels through. More distinct openings admit more light, with diminishing returns. We count one per matched offered name and one per neighbouring system used. GET and POST can share a file. Portal’s controller can be lit without a caller elsewhere on the board. The count misses unmatched entries. Light is an orientation cue, never proof of observed traffic.

## A single room on both sides of the glass

[The top row](door.jpg) shows the first combination of the earlier window and the new cutaway. Look just inside the square. A whole second Gateway opens inside the first. In the bottom row we let the opening grow over the files already in view. These are successive stages in each trial. Timing differs. On departure the same operation runs backwards.

The live perspective camera starts with a 3° field of view at a distance calculated from the board scale. Hold that frame as the boundary grows from the actual port, then move inward as the field of view widens to 66°. Frame the files around the selected one for the change to cards. The camera initially faces the same way as the board. **Level** can turn horizontally to keep the nearest connected card on its side. **Height** also rolls up to 65° so the high end points toward the side the visible cards suggest. **Cards** chooses a direction from the displayed neighbours. The ledger below compares these choices.

A direct visit has no chosen role. The room takes over without a frame. We found a separate jump by recording the piece even when its picture vanished. The route strip appeared and immediately pushed Gateway down 99.19 px. The [replay](check.cjs) now checks that the interior stays visible while the camera holds the system in place through the resize. Only then does it move to the centre of the available space.

The two drawings still disagree about the light and the walls. On the board you can see the shaft come down onto the controller. In the live chamber the source moves to its side. The wall cutaway makes that difference easier to spot. Following the reply can carry you back out to the board, but the open 3D room does not yet show the other systems through its walls. The square on the board follows the viewer. A window in the room has its own position. Neither the study nor the product simulates a physical sun or moon beyond those windows.

## Where the files land

[Seven rooms](positions.tsv), 35 files, 33 directed pairs of files in the same room. Count each direction once, even if the same pair has many references. The full 38-file scan also has `Estate.sln`, `README.md` and `board.md` outside those pieces. [The layout](field.ts) takes each file's upward or downward tendency from the whole scan. The guided trip had been asking the ordinary engine to place a room without that information.

| Gravity | Pairs descending from user to dependency | Separated vertically by more than their radii together | Internal wire length | In order on the six payment steps inside rooms after a 65° roll | Of those, horizontally clear |
| --- | ---: | ---: | ---: | ---: | ---: |
| Free, the guided trip before this study | 11 | 10 | 3,479 | 2 | 1 |
| Flow, the Explorer’s usual forces on each piece | 31 | 29 | 3,751 | 6 | 5 |
| Singles, buoyancy also applies to a lone file | 31 | 29 | 3,746 | 5 | 5 |
| Estate, settle everything together then take each room’s files | 30 | 30 | 5,231 | 6 | 6 |

[Raw comparisons](layout.tsv) include other presets. Length is the sum of centre distances in simulation units. The last two columns use a parallel camera, turning the horizontal axis along the average direction of all normalised pairs and rolling down toward the right. This calculation has no knowledge of the path. We then score it against the six steps. It does not measure the motion or overlap of names.

**Why the membership matters.** The [earlier full estate](../../../../2026-12-08/Probes/3d-hierarchy-and-doors/README.md#L41) placed the build files low. In Flow, `Portal.csproj`, `Hub.csproj` and `PaymentService.csproj` end up highest in their rooms even with polarity −0.85. In the scan [Estate.sln](../../../../../../../../tests/integration/programs/csharp/estate/Estate.sln) points to all five projects. Gateway, Hub and PaymentService also point to Contracts. None of those eight links survives inside a single room. The [existing buoyancy calculation](../../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L725) deliberately leaves isolated files alone. Extending that one term to them takes all three out of first place. Estate puts all five project files last. It also leaves long empty gaps and increases total length by 39% over Flow. On its own, getting the top and bottom right cannot guarantee a good fit.

## Which way should the room turn?

[The earlier twelve neighbourhoods](../../follow-a-connection/README.md) include densely connected repository code. Take 156 neighbours relative to the pinned file and compare their direction with their actual card positions. Count horizontal differences under 10% of either distance from the pin as uncertain. At the reference angle 79 are clearly on the same side as their cards. Turning height directly into horizontal position gets 112. Reflect all the card positions horizontally and that fixed choice gets 41. Choosing which way to tip from the visible cards gets 112 again.

[Trying more angles](neighbours.tsv) yields 113 and 116 if we fit both horizontal and vertical directions. The [fit](angle.ts) rewards alignment, penalises a turn or roll and caps roll at 65°. It spends about 48° of turn and 50° of roll on average on the original pictures. Simulated reflection leaves the saved 3D positions alone. A person using Mirror on the actual map can also change which labels and cards are visible.

[Portal at the same bearing](gravity.jpg), from left to right, shows Free, Flow, Singles and Estate. Look for the isolated file below the cluster in the last two. Switch between Flow and Singles in the study to see which other files move.

## Following the payment at speed

Play `Crossing.webm` from the Glass folder. It shows a single press of Next from step 3, at 1366 × 640, drawn every 32 ms. For the [nine comparisons](passage.cjs) below we advanced both clocks by 80 ms. Use the same press in each case. **Mirror** is the real switch in the map, applied at step 3. Hold the layout and finish fixed when comparing camera angles.

Track the two controllers, the client in Portal and the proxy in Gateway. [Travel](labels.tsv) sums the movement of the four filename centres during the changes between cards and spheres only, including positions outside the frame. Each departure gives 21 observations per name, each arrival 20. Count a name as in frame when its bounds fit, its visibility is on and its opacity exceeds 25%. This says nothing about occlusion or whether a reader could follow it. The file also lists `portal.js` and `Web.config` as controls.

| Gravity | View | Mirror | Total travel in pixels | Names in frame out of 82 | Turn in Portal / Gateway |
| --- | --- | --- | ---: | ---: | ---: |
| Free | Level | Off | 1,121.5 | 78 | 78° / 0° |
| Flow | Level | Off | 857.8 | 80 | 0° / 0° |
| Flow | Height | Off | 848.6 | 78 | −25° / −36° |
| Flow | Cards | Off | 850.3 | 80 | 0° / −2° |
| Singles | Level | Off | 887.0 | 80 | 0° / 0° |
| Estate | Level | Off | 828.7 | 78 | 0° / −16° |
| Flow | Level | On | 866.1 | 80 | −100° / −111° |
| Flow | Height | On | 1,018.0 | 78 | 155° / 144° |
| Flow | Cards | On | 1,018.6 | 79 | −76° / −86° |

I would keep Flow with Level for this trip. Gravity accounts for most of the saving. The 65° roll saves a further nine pixels over four names and costs two visible samples. With Mirror it costs more travel and a much larger turn. Even Level turns more than a quarter circle in the mirrored example to keep the nearest neighbour on the same side. The [first measurements](first-labels.tsv) used the opening with the duplicate room. They also favoured the change in gravity.

During the part of the crossing when the camera holds its bearing at the opening, [all 720 file centres compared](projected.tsv) across nine runs were within 0.62 px of the corresponding board positions. These are projections, including files behind other files. The diameter, walls and lighting can still change abruptly. For [direct entry](direct.tsv), the fifteen centres agreed within 0.18 px at three widths. In the [camera trace](centre.tsv) `staging` is the jump on opening and `looks` the revision, with repeated positions omitted. The largest measured step in the revision was under 9 px in this run. The interval between browser frames varies. [One phone visit](touch.jpg) shows Gateway from above, its cutaway under both skies and the selected controller on arrival.

[All 23 stops](trip.tsv) passed at 1366 × 640 and 390 × 844 with group skins. The marker went through the same five pairs of doors in reverse on the reply. In these two real-time browser runs a crossing took 8.5 to 9.1 seconds, measured from the first to last frame marked as travelling. The stepped recording uses a controlled clock. The three cards in the separate address isolate kept their positions on Next at both widths. The phone view needs magnification to read those rows. This itinerary illustrates the [payment source](../README.md), including the authored return.

## Repeat

Use [the saved estate input](../README.md#repeat) in `dist/Branches/Estate.html`. Run the following from the repository root. The [builder](../build.cjs) checks the client in a temporary copy. Only this copy gives the existing solver the switch for trying buoyancy on groups of one.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/journeys
glass="$study/glass"
out=$(mktemp -d AI-Agent-Workspace/tmp/glass.XXXXXX)
page="$out/Start.html"
node --import tsx "$study/build.cjs" "$page" glass measure > "$out/layout.tsv"
CENTRES=1 node --import tsx "$study/build.cjs" "$page" glass measure > "$out/positions.tsv"
node --import tsx "$glass/neighbours.cjs" > "$out/neighbours.tsv"
node --import tsx "$study/build.cjs" "$page" glass
function checkGlass() {
  node scripts/browser-lane.mjs --label glass --max-seconds 295 -- node --import tsx "$@"
}
checkGlass "$glass/check.cjs" "$page" "$out/visits" 1366,390,320
checkGlass "$glass/orbit.cjs" "$page" "$out/orbit"
bash "$glass/orbit.bash" "$out/orbit" "$out/Glass.webm"
checkGlass "$glass/passage.cjs" "$page" "$out/angles"
checkGlass "$glass/passage.cjs" "$page" "$out/angles" flow-mirror,estate,singles
checkGlass "$glass/passage.cjs" "$page" "$out/movie" flow film
ffmpeg -framerate 31.25 -i "$out/movie/flow/%03d.png" -an -c:v libvpx -b:v 3600k \
  -deadline realtime -cpu-used 5 -pix_fmt yuv420p "$out/Crossing.webm"
DESKTOP_HEIGHT=640 checkGlass "$study/trip.cjs" "$page" "$out/trips" 1366,390 skins
```

These commands use ImageMagick and ffmpeg with libvpx. For the recording here the supplied ffmpeg could only accept a JPEG stream for these frames, so ImageMagick converted the PNG frames to JPEG at quality 97 first. The turn uses two screenshots from one browser before advancing either clock. The pictures show the actual controls. This measures placement at known instants and gives no estimate of frame rate on a phone.

For the rows in [labels.tsv](labels.tsv), concatenate the per-run files of the same name with one header. In those files `bank` means Height and `match` means Cards. The `paired` arrays in each `states.json` contain the corresponding file identifiers and distances for [projected.tsv](projected.tsv). The [layout measurement](measure.cjs) calls the Flow preset `hyphae`. The project-file experiment changes only the copy under the temporary directory.

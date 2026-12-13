# Which controller goes with the client?

Open `dist/Depth/Start.html` from disk. Choose **Where does a payment go?** and press **›** twice. On a desktop at **3 / 23**, `GatewayClient.cs` has a `PaymentsController.cs` on each side. Follow the connection on its left when you press **›** again. That controller belongs to Portal. The other belongs to Gateway and comes into focus after the World crossing. Press **‹** at 4 to go back. For the source example of the reply, advance from **20 / 23**. As in [the original walkthrough](../README.md), the tour follows an authored reading of the code. No traffic was recorded.

[The Explorer and the lighting comparison](light.md) follow the owner’s response. This page preserves the original experiment.

## What the recordings actually show

[Turn 47](../../../2026-12-12.1.record.md#turn-47) corrected a bad comparison. Both recordings I offered showed the full journey, including all eight moving dots. I zoomed out twice **before** pressing Next in the short window. In [Turn 48](../../../2026-12-12.1.record.md#turn-48) the owner questioned whether even a true difference at that scale would help anyone understand the transition.

* `Matched.webm` shows the [previous Cells page](../motion/README.md#where-did-the-dots-go) in two 1366 × 640 windows. All 11 Portal files appear in both rooms. At normal framing three centres move and eight fade in at their final positions. After zooming out twice all 11 move. The two runs agree on step and stage in all 195 samples. That small difference offers little help following a connection.
* `Transition.webm` compares `Flat.html` with `Start.html` in the same short window without touching the zoom. Both give each Local change 1.6 seconds. The left uses the earlier Cells drawing, slowed from one second. The right changes the camera, card plane, lighting during the change and how the names move. This is a comparison of two complete drawings. The step and stage agree across 232 samples, spaced 32 ms apart. First watch a whole crossing at speed. The replay then enlarges the two Local changes at quarter speed.

[Departure, earlier on the left](departure.jpg) · [Arrival, earlier on the left](arrival.jpg) · [Phone at 390 × 844](phone.jpg)

## What changed

The [October 2 request](../../../../../10/2026-10-02/2026-10-02.1.record.md#L1223) was to let one wire split as the map opens. On [October 13](../../../../../10/2026-10-13/2026-10-13.1.record.md#L797) the owner could follow the moving nodes and boundaries yet still lost the redrawn connectors. [In November](../../../../../11/2026-11-27/2026-11-27.1.record.md#L795) the switch remained difficult in both directions.

The [camera](bearing.patch) first looks through the door. Inside it frames the room around the selected file and turns enough to put its nearest connected path card on the same side as in 2D. It reads the card positions. It can only give this preference to one neighbour. At the initial `portal.js` stop, for instance, the second card beyond the immediate neighbour still swaps sides. The World layout stays put.

[Four camera trials](rooms.tsv) give positions in map pixels relative to the upper left, before changing the label preference. With Gateway’s controller at (683, 245), `HubProxy.cs` should open to the right at x = 1069. Missing coordinates mean the projection omitted that sphere. “In frame” checks the centre only.

| Trial | Proxy centre in 3D | What I saw |
| --- | --- | --- |
| as-is | (436, −85) | Two wires leave the picture through the top. |
| wide | (636, 126) | The group fits looking straight in. The proxy must cross the controller. |
| aim | (743, 138) | Turning until the neighbour is within 60° of horizontal keeps it to the right. |
| face | (797, 166) | Within 30° gives it more room. Portal’s client shrinks from 15 to 10 px radius. |

The [moving plane](plane.patch) uses the room’s camera to project the actual cards, folder outlines and wires. Filenames stay upright. Cards for this system close around their spheres. Other systems recede with the plane. Curves between local files gather into 3D connections. The cross-system wire still fades before the door appears. The 2D folder outlines also dissolve. A skin over connected files and a folder can cover different sets of files, as [the previous comparison](../motion/README.md#when-does-the-group-really-change) shows.

[The first three angles](angles.jpg) show 0°, 24° and 52° from top to bottom. At 24° the camera movement still looked mostly like zoom. At 52° I could see a surface tilt away before the files came off it. The early preview `First.html` also showed resting shadows before the files arrived. The final version fades those shadows in as the files settle and gives the selected name first use of the space. On a phone the adjacent controller begins off screen. Even when the spheres fit, some names have to disappear.

## What remains visible

[The label check](test.cjs) sampled 101 frames leaving Portal and 100 entering Gateway. The table counts moving name boxes wholly inside the map above 5% opacity, a generous threshold. Portal starts with the original card title. At this threshold the moving names never overlapped one another in the 402 frames checked. They can cover the short stretch of wire between them.

| Window | Portal client | Portal controller | Gateway controller | Gateway proxy |
| --- | ---: | ---: | ---: | ---: |
| 1366 × 640 | 100 | 89 | 100 | 100 |
| 390 × 844 | 100 | 29 | 100 | 67 |

Above 25% opacity on the phone the controller and client fit together in only 24 departure samples. In an intermediate version after First, moving the controller’s name inside the phone screen made it jump from x = −15.3 to 81.5 in 16 ms. Applying the inset before the label comes into view reduced the [largest step](motion.cjs) from 96.9 to 4.2 px (x = 220.7 to 224.4). The name stays hidden longer. Neither measure says a person can read a passing name.

[Full visits](visits.tsv) record the selected file at each stop. The ten animated crossings took 7.45–8.25 seconds each on this machine. These timings make the changes easy to study and cost a repeat visitor time. The separate [Escape check](../motion/interrupt.cjs) covered entry, departure and arrival on the reverse crossing at widths 1280 and 320.

## Repeat

Follow [the original setup](../README.md#repeat) for `dist/Branches/Estate.html`. From the repository root with ImageMagick and ffmpeg with libvpx, use a fresh output directory. The ZIP also preserves the early preview for the link sent during development. The commands below rebuild the two finished alternatives and the two comparisons.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/journeys
out=$(mktemp -d AI-Agent-Workspace/tmp/angles.XXXXXX)
node --import tsx "$study/build.cjs" "$out/Cells.html" cells
node --import tsx "$study/build.cjs" "$out/Flat.html" flat
node --import tsx "$study/build.cjs" "$out/Start.html" depth
function observePaymentDepth() {
  node scripts/browser-lane.mjs --label depth --max-seconds 295 -- node --import tsx "$@"
}
observePaymentDepth "$study/motion/short.cjs" "$out/Cells.html" "$out/cells"
observePaymentDepth "$study/motion/short.cjs" "$out/Flat.html" "$out/flat" default
observePaymentDepth "$study/motion/short.cjs" "$out/Start.html" "$out/room" default
bash "$study/motion/pair.bash" "$out/cells/0" "$out/cells/2" "$out/Matched.webm" "Original framing" "Zoom out twice" 194 34
bash "$study/motion/pair.bash" "$out/flat/default" "$out/room/default" "$out/Transition.webm" "Earlier view  ·  same timing" "Cards into the room" 231 52 173
observePaymentDepth "$study/depth/test.cjs" "$out/Start.html" "$out/names" 1366,390 52
node "$study/depth/motion.cjs" "$out/names/"*-motion.json
DESKTOP_HEIGHT=640 observePaymentDepth "$study/trip.cjs" "$out/Start.html" "$out/trip" 1366,390 skins
observePaymentDepth "$study/motion/interrupt.cjs" "$out" Start
observePaymentDepth "$study/trip.cjs" "$out/Start.html" "$out/reduced" 390 reduce
```

To compare the three angles on the final drawing, pass `0 24 52` in place of `default` on the Start capture. The [stepped recording](../motion/short.cjs) saves each frame and the active step. The [encoder](../motion/pair.bash) checks both sequences match before pairing them.

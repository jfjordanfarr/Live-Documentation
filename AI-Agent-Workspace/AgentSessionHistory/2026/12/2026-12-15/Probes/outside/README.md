# Two ways from the Local Map to the World Map

The owner [preferred Fluorescent, Reach and a separate POST line](../../2026-12-15.1.record.md#turn-37-2026-12-15t185304z), [suggested following a pinned wire out of 2D](../../2026-12-15.1.record.md#turn-38-2026-12-15t185825z) and [asked when to show the line in 3D](../../2026-12-15.1.record.md#turn-39-2026-12-15t185934z). These are offline trials on the same 38-file estate. The short films use the dark sky throughout. The interactive World Map respects the browser's saved sky and can open bright.

## From a glowing file

Open `dist/Daylight/Look.html` or watch `Look.webm`. Hover or focus PaymentsController.cs. Move away, click to pin, then move away again. Click the glass on the left. Try POST, Back, then the file's **More → World Map** and GET. The menu is useful when the window is behind you.

![A glowing controller and a broad band of light](Quiet.jpg)
![Hovering the same file draws a line from the glass to its surface](Hover.jpg)
![The pinned controller has both POST and GET at the same window](Choose.jpg)

The light shows the recipient. The line shows its window. A selected operation tells us where to go on the other side. An active pin holds the line, even after the pointer leaves. Only one file shows this line at a time. A hover can temporarily take precedence. The label prefers a clear side of the sphere when there is room.

With a verified operation already selected, the line appears on arrival and the glass takes you straight back to that operation. Try `Preferred.html`, switch POST and GET and choose **Full map**. [All four trips](trips.json) through that glass returned to the matching operation, starting from each road and each opening. The [original study](../daylight/README.md) compares surface finishes. The 3D to 2D tilt still has its own overhead highlight. Rendering cost and clarity at overview distances remain open.

[Day](look.json) and [night](night.json) each gave 60 of 60 samples with the line colour on hover, focus or pin and zero at rest, after leaving unpinned or after releasing and moving focus away. [The check](../daylight/look.mts) samples five-pixel squares along the middle half of the projected segment. This distinguishes the line from this particular background. It cannot measure human recognition.

## From a pinned wire

Open `Wires.html` in the same directory or watch `Wires.webm`. Click the wire from **Post** on the bottom left to **Internals** in GatewayClient.cs. **Follow** selects the reference in 2D. **World Map** goes straight to its road and focuses the matching reference. It works even on the first visit to the World Map and remains available when already following the wire. Back returns to the local view or path with the transient panel closed.

![The named destination beside Follow](02-post.png)
![POST pinned outside, with the exact reference ready to follow back in](03-post-board.png)

`Inline.html` lets the underlined evidence do the same job. It saves a line. I favour the named button since “From configuration” gives little hint where it takes you. Dragging over the linked evidence still selects text. The check presses Ctrl+C without reading the clipboard.

![The same POST with its contract text as the action](inline.png)

| Named destination at 360 px | Inline action at 360 px |
| --- | --- |
| ![Follow and World Map below the address](15-narrow-named.png) | ![The same address with a clickable source](15-narrow.png) |

A wire within Portal has no system crossing. A wire from Gateway to Contracts can match a road even without a service window. The [lookup](return.mts) requires the exact reference on a unique road. It adds the action only to the pinned panel. [Browser checks](check.mts) covered pointer and keyboard actions, touch, both panels and Back in 25 recorded steps from each launcher, [named](wires.json) and [inline](inline.json). A fresh address restores the road. The row highlight can be lost on reload unless the reference was already being followed.

<details>
<summary>Two references on one road with 13 entries, shown on the bright World Map</summary>

![The marked row identifies the PaymentRequest parameter of Post](18-source-board.png)
![The marked row identifies a file import of PaymentQuery](19-source-board-import.png)

</details>

The [earlier test of a rotated board](../../../2026-12-12/Probes/follow-reference/board/README.md#L22) showed why the second way matters. An opening intercepted a press meant for the road. The panel could still reach it. See the owner's [two ways to navigate](../../../../09/2026-09-27/2026-09-27.1.md#L2357), [copying from a wire](../../../../11/2026-11-22/2026-11-22.1.record.md#L254) and [functional text](../../../2026-12-13/2026-12-13.1.record.md#L3014).

## Repeat locally

Start from the [offline estate](../../Screenshots/print/README.md#repeat-locally). The study builds a separate Explorer in memory. Keep the launchers next to `Visit.html`.

```bash
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15
p=$d/Probes/daylight
npx tsx "$p/build.mts" dist/Print/Estate.html --preferred
npx tsx "$p/build.mts" dist/Print/Estate.html --preferred --explorer
node scripts/browser-lane.mjs --label daylight --max-seconds 100 -- npx tsx "$p/look.mts"
NAMED=1 NO_FIT=1 node scripts/browser-lane.mjs --label wires --max-seconds 120 -- npx tsx "$d/Probes/outside/check.mts" dist/Daylight/proof
LIGHT=1 CLIP=POST-road node scripts/browser-lane.mjs --label paths --max-seconds 260 -- npx tsx "$d/Research/navigation/check.mts" dist/Daylight/Visit.html preferred
```

Prefix the first browser command with `MOON=1` to record under the dark sky. For the shorter 2D walkthrough add `MOON=1 WALK=1` to the second command and change the output directory to `dist/Daylight/night/return`. Omit `NAMED=1` for the inline launcher.

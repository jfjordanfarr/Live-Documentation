# Can I stay with one operation through a shared opening?

Open `dist/Windows/Follow.html` from disk. Choose **GET api/payments/{paymentId}**. Choosing the call on the board changes which line is prominent. Choose **Gateway** to travel to [the opening](window-1280.jpg), then 3D to [look inside](room-1280.jpg). In 2D compare [GET](get-1280.jpg) and [POST](post-1280.jpg). The line moves to the other method. Choose **Portal** to look through [the other end](portal-390.jpg). Press the × beside the two systems to let go of the line.

[The first unguided visit](../untold/README.md) lost the call when moving from the board into a system. The [earlier guided crossing](../through/README.md) taught one path by construction. Here the [selection](thread.ts) comes from the actual lines behind each of the seven roads. It can start at either end. The two payment operations share their files and Portal's opening. Gateway has a separate opening for each. The [patch](follow.patch) follows the file and, wherever the scan knows it, the symbol on each side. It highlights a 2D wire only when exactly one matches.

The dated [Windows experiment](../windows/README.md) uses the same sample as [Frost](../frost/README.md#repeat). These calls reach Get and Post on the **Gateway** controller. The source end in Portal names GatewayClient.cs. No method name is proved at that end, so the wire starts at Internals. The [payment switch investigation](../../Research/operations/README.md) asks a different question about the **Portal** controller and uses the new production scanner.

## What broke on the way in?

- A line that [came loose](loose.jpg) left the viewer looking at two ends part way through the approach. Keep the remote end at its own port by projecting its current screen position into the approaching camera. Switch to the cable in the room as the board recedes.
- A short link between the two database pieces could [end inside the picture](short.jpg) even after the far wall had gone away. Carry the tail beyond the visible edge before withdrawing it.
- The [first close view](outside.jpg) held the active card while leaving its neighbour beyond the screen. When both fit at reading size, centre the pair. On a [narrow screen](get-320.jpg) keep the file the visitor chose and let the two end buttons take them to the other side.

[Viewing the payment trip](probe.cjs) at widths 1,280, 390 and 320 gave [thirty stops](readings.tsv). All seven choices left the board transform unchanged. In 2D switching GET to POST kept every file card at the same position and size. The menu shortens long names on the phones. Taps were emulated.

[Both approaches to each road](ends.cjs) reached [one matching wire](ends.tsv) at 1280 × 770. The original pair framing got 13 of 14 fully on screen. The exception was [posting seen from PaymentsContext.cs](outside.jpg). Putting the two strips of controls side by side on wide screens and spending less height above the pair now fits [both cards and the wire](posting.jpg) on all 14 approaches. The test for the old full-width strip failed after this change. Its replacement checks the actual controls for overlap, containment and overflow.

The [438 sampled steps](motion.tsv) of `dist/Windows/Follow.webm` include [the approach](approach.jpg) at about 2.6 seconds, [the open file](lookup.jpg) around 13.5 seconds, and [the return](return.jpg) through the other window around 22 seconds. With holds this gives 606 frames. I can follow the selected cable as Portal leaves the picture. The bend over the sill is still sharp at some angles. Going through the wall changes how much of the outside wire is visible. The transition from a file to its rows still changes the angle and thickness of the line. No test here establishes that every pixel on the route stayed visible in every frame.

## Repeat

Use [the setup for the earlier study](../frost/README.md#repeat). [Installation](install.cjs) adds just this trial on top of Windows in the disposable checkout. The film advances the browser clock 40 ms at a time. It illustrates order and geometry, without measuring the speed of a live device.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes
out=$(mktemp -d AI-Agent-Workspace/tmp/follow-XXXXXX)
mkdir -p dist/Windows
node --import tsx "$p/quiet/build.cjs" dist/Windows/Follow.html glass explore follow
run_follow_replay() {
  node scripts/browser-lane.mjs --label follow --max-seconds 265 -- node --import tsx "$@"
}
run_follow_replay "$p/follow/ends.cjs" "$out/ends"
run_follow_replay "$p/follow/probe.cjs" "$out/views"
run_follow_replay "$p/frost/film.cjs" "$out/film" 40 Follow
cat "$out/film/"*.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 25 -i pipe:0 -an \
  -c:v libvpx -b:v 3550k -deadline realtime -cpu-used 4 -threads 2 -pix_fmt yuv420p "$out/Follow.webm"
```

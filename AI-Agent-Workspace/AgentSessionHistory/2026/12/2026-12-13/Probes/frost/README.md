# What becomes of a file when its card opens?

The [owner’s visit](../../2026-12-13.1.record.md#turn-14) raised two problems with [the earlier trip](../zoom/README.md). The enclosing shape appeared just as you were leaving the room. At the other end, what made a sphere turn into a card?

Open `dist/Frost/Start.html` offline. Select **Gateway** on the board. Drag across the room to see around the group. Choose **PaymentsController.cs** and watch its lines open out into the rows for Get and Post. Pull back with the wheel. At each stop, keep pushing to cross, stop pushing to settle there, or reverse. The scale buttons take the same path. The [three stops](motion.tsv) are reversible.

| Inspect | What stays in sight |
| --- | --- |
| [Systems on the board](world.jpg) | [The light behind the wall](frost.jpg) comes from a blurred rendering of the room at that angle. The wall clears only for the system you enter. Hover leaves the camera alone. |
| [Files in the system](room.jpg) | [Turn the room](turn.jpg). The membrane stays around the connected files. An isolated project file stays separate. A room with just one file needs no grouping. |
| [Symbols on cards](controller.jpg) | [The sphere stays over its file](branch.jpg) as the wire branches to the rows. [The whole neighbourhood](cards.jpg) can include a file from another system. In Gateway, the controller’s caller from Portal has no sphere from this room. |

**What I see.** The membrane is easiest to understand when rotating around Gateway. It follows the connected group even when the apparent distance to the project file changes. A desktop board shows some difference in density between systems. On a narrow screen it gives very little away. Inside, some names must wait for another angle. The dropdown lists every file in this system. Across the final step the controller stays recognizable, but the other files can still exchange sides as they settle. The room and the neighbourhood answer different questions.

**Which room did the other cards come from?** A fresh reader saw twelve frames in order from the first film. They recognised the first room, tracked the controller by name and colour and identified both local connections. They lost the origin of the extra cards. The project file also looked as if it had become disconnected during rotation. It has no connection inside Gateway.

The revised film gives each incoming group a moment under [the shape of its system](origins.jpg). The flat piece on the left is Contracts. PaymentRequest and PaymentQuery come from there. The cube on the right is Portal. Its GatewayClient calls into the selected controller. In the reverse direction the newcomers withdraw first. The system marks use the actual frosted pictures and board membership. The first attempt crossed the arriving lines. The next keeps the mark at the upper edge. Compare [phone framing](origins-phone.jpg). A different reader received twelve frames of this version with the question of where GatewayClient and GatewaySettings belong. They put each in the correct room using the new marks, the order of arrival and the folder outlines. They could not tell which way the calls ran from the wires alone. Both visits used still sequences. The questions differed and the visits cannot measure the effect of any one change.

These are experiments on one frozen reader. The World Map and 2D map supply the actual pieces, cards, and paths. The study owns their cameras. Choose rooms and files, pan the close view and change scale. Ordinary card commands, rearranging the board and following a wire across systems are outside this study. [The two-way crossing](../through/README.md) tests the latter. The card example uses a fixed layout with automatic pullback and continued layout search off. The Explorer’s own defaults have separate tests.

## What the checks cover

- [Visit every file](visit.cjs). Open each system from its position on the board in offline Chromium, then visit each file with reduced motion. The [previous inventory](../../../2026-12-12/Probes/journeys/glass/positions.tsv) supplies the expected set. Of the 38 files scanned, 35 belong to the seven systems. Estate.sln, README.md and board.md are outside. [All 35 visits](visits.tsv) reached the requested subject. Both ends of 224 ordinary paths fell inside a pin’s box on their respective cards at 1280 × 760. This checks geometry. It cannot establish which symbol a reference means.
- An early build overrode the transform used for measuring the cards. It left wires hanging in space. The first detector looked in the wrong layer. It now requires paths for a neighbourhood, including the Portal page where a pin projects beyond the card edge. Comparing with the card alone had reported a 5.2 px gap there.
- [The recorded trip](film.cjs) advances the page clock by 40 ms per sample and repeats frames at the stops. It shows both directions and a turn in 3D. It does not measure real-time rendering speed. The first film rushed the split into rows and put the tag across the sphere. The next pass changes the time spent around the split and keeps the name above it until the heading takes over.
- The [wheel and touch checks](../zoom/play.cjs) start by selecting the gateway and its controller from the map. On desktop, a fast scroll near the first limit could still be reversed. Continuous scrolling crossed one limit. On a [phone-sized screen](phone.jpg), spending an entire pinch to reach the [six-card overview](phone-stop.jpg) initially advanced 75% into the crossing as well. Here that pinch stops. Start the next with fingers close together to push in or far apart to push out. All four directions stopped and then crossed, and a resize kept the chosen room. The overview on the phone is only useful for the arrangement. Choose 2D to return to the card at reading size. These are emulated gestures. A physical phone and trackpad remain to be tried.

## Repeat

Prepare the [Payments example](../../../2026-12-12/Probes/journeys/README.md) as for [Zoom](../zoom/README.md#reproduce). The [installer](install.cjs) applies the [changes](frost.patch) to that reader, then the [style sheet](frost.css). Run from the repository root.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
f=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/frost
out=$(mktemp -d AI-Agent-Workspace/tmp/frost-XXXXXX)
mkdir -p dist/Frost
node --import tsx "$f/../quiet/build.cjs" dist/Frost/Start.html glass explore frost
run_frost_replay() {
  node scripts/browser-lane.mjs --label frost --max-seconds 230 -- node --import tsx "$@"
}
run_frost_replay "$f/visit.cjs" "$out/all"
run_frost_replay "$f/film.cjs" "$out/tour"
for mode in push touch; do
  run_frost_replay "$f/../zoom/play.cjs" dist/Frost/Start.html "$out/$mode" "$mode" frost
done
cat "$out/tour/"*.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 25 -i pipe:0 -an \
  -c:v libvpx -b:v 3400k -deadline realtime -cpu-used 4 -threads 2 -pix_fmt yuv420p "$out/Explore.webm"
```

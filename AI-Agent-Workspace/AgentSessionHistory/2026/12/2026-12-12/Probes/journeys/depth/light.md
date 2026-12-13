# Which end catches the light?

In [Turn 49](../../../2026-12-12.1.record.md#turn-49) the owner wanted the [tilt](README.md) in the Explorer and asked that sunlight and moonlight “haunt” the design at both transitions. Open `dist/Sky/Start.html` from disk or extract `dist/Sky.zip` and open the same page. The questions distinguish the ordinary map from a guided study of the light.

## The Explorer

Choose **Explorer** and switch to **3D**, then **2D**. Compare **Earlier transition** on the same scan. All three files share one map here. The two controllers sit on opposite sides of the client in 2D. One is much closer to the 3D camera than the other. On the way back I can follow the larger sphere all the way to the left card.

[Both directions at matching times, earlier version on the left](native.jpg)

The cards, folders and wire curves tilt together about a visible subject or the centre of the view. Names stay upright and the selected wire gathers into the path between the file spheres. The room’s walls and openings appear as the cards recede. The moving files take the sky colour where the 3D drawing has a lit entry. The tilt changes how much light a card catches. The final picture brings in the real 3D lighting and shadows when the files reach their places. Ordinary switching still takes 1.4 seconds, plus preparation and any subsequent camera movement.

The first trial scaled the room to fit the shorter 2D viewport. On return, a sphere jumped as its name stayed still. [Keeping the camera bounds](return.jpg) preserves the position when the toolbar reappears. On the [narrow screen](narrow.jpg), names appear as the neighbouring files come into view. Both comparisons put the correction on the right. Wires can still pass behind a name. In a dense neighbourhood like `graph.ts`, the selected file stays recognizable but several neighbours become part of a group.

[Offline replay and design audit](native.cjs). In Chromium at 1366 × 640 and 390 × 844 both builds agreed on each progress reading, 44 going out and 45 coming back at 32 ms intervals. This compares the animation after capture starts. On the revised client the three-file path, the two-file path and the repository around `graph.ts` passed the text, directory and card checks before and after switching, 3, 2 and 18 cards measured respectively. These counts include cards outside the camera frame. The tests do not establish that a person can read everything in motion.

An early build painted the walls and moving files onto the same canvas. On the first return in the [clipped file test](../../../../../../../../tests/e2e/force-graph-contained.spec.ts#L58), three samples around a hole read RGB (12,122,210), (12,122,209) and (12,122,208), each fully opaque. The hole showed the wall (29,31,34). The test checks the file’s own colour (0,141,254) before blending, with a tolerance of 24 per channel. The stationary wall now sits behind the moving canvas. That saves copying the wall every frame and keeps the original pixel checks on the files themselves.

## Travelling between systems

The first question opens the guided experiment. In **Sunlight** or **Moonlight**, choose **Where does a payment go?** Advance from 3 to 4 and from 20 to 21. The same view of a controller and its client occurs on both trips. Each stop still follows the [authored source reading](../README.md).

Three things can vary independently.

* A room with more openings should admit more ambient light, per [Turn 39](../../../2026-12-12.1.record.md#turn-39). The trial counts matched openings. An unused entry can also exist, as the owner pointed out on [December 11](../../../../2026-12-11/2026-12-11.1.record.md#L974).
* The window you pass through depends on the connection. A request leaves Portal through a round window and enters Gateway through a square one. The reply goes through the same windows in reverse.
* A shaft falls on a file offering an entry. The [December 5 request](../../../../2026-12-05/2026-12-05.1.record.md#L355) and [December 8 correction](../../../../2026-12-08/2026-12-08.1.record.md#L99) matter together. A library export alone earns no light. The [controls](../../../../2026-12-08/Probes/3d-hierarchy-and-doors/README.md#L66) include a whole-file CLI entry and two separate web operations.

[Before and after fixing which file receives light](port.jpg). The first guided room lit both ends of every call crossing a board boundary. It missed [Portal’s controller](../../../../../../../../tests/integration/programs/csharp/estate/Portal/Controllers/PaymentsController.cs#L14), whose caller is in Portal. It lit [GatewayClient.cs](../../../../../../../../tests/integration/programs/csharp/estate/Portal/Services/GatewayClient.cs#L24), which uses the routes on [Gateway’s controller](../../../../../../../../tests/integration/programs/csharp/estate/Gateway/Controllers/PaymentsController.cs#L13). Both controllers offer GET and POST. The revised room takes its entries from the Local Map. The round exit still gives the camera its direction.

In the [trial](sky.patch) the shaft starts at a fixed aperture. As files move it turns toward the lit file or group. On opening a card, the target moves toward the centre of its visible entry marks. A second wash sits behind the text. A first attempt above the letters made them harder to read. This is directed lighting. A real beam from a fixed sun through a fixed window would stay put while cards moved through it. Keeping the same file legible and keeping a fixed bearing can pull in different directions.

[Graphite](sky.jpg) · [Paper](paper.jpg). Sunlight on the left, moonlight on the right. The sky follows World Map even when the page uses Paper. The two recordings agree on stage and step at all 232 samples, 32 ms apart, at 1366 × 640. The [stepped check](../motion/short.cjs) also verifies the active sky, the crossing and which file in each room receives light. The motion at 3 → 4 is easiest to see in `Light.webm`, first at speed and then at quarter speed. Moonlight completed all 23 visits including the ten crossings.

In projection the shaft crosses behind the client on departure. When looking straight down the shaft in Gateway it almost disappears. On Paper I can distinguish the lit rows more readily than the source of the light in the room, close to the [December 10 objection](../../../../2026-12-10/2026-12-10.1.record.md#L144). The two windows and the first movement of the room still need to read as the same opening. The guided example remains separate from the Explorer.

## Repeat

Start with [the same estate](../README.md#repeat). The earlier Explorer is the copy in `dist/Branches/Estate.html`. The optional second input for the audit uses `dist/Branches/Repository.html`. The new one uses the client in this checkout. With ImageMagick and ffmpeg with libvpx, from the repository root run the following in Bash. For the light palette, repeat the two short captures into a separate directory with `PAPER=1`.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/journeys
out=$(mktemp -d AI-Agent-Workspace/tmp/sky.XXXXXX)
node --import tsx "$study/depth/explorer.cjs" "$out" "$out/Repository.html"
function checkSky() {
  node scripts/browser-lane.mjs --label lighting --max-seconds 295 -- node --import tsx "$@"
}
for name in Sun Moon; do
  node --import tsx "$study/build.cjs" "$out/$name.html" "${name,,}"
  checkSky "$study/motion/short.cjs" "$out/$name.html" "$out/frames" "${name,,}"
done
bash "$study/motion/pair.bash" "$out/frames/sun" "$out/frames/moon" "$out/Light.webm" Sunlight Moonlight 231 52 173
DESKTOP_HEIGHT=640 checkSky "$study/trip.cjs" "$out/Moon.html" "$out/trips" 1366 skins
checkSky "$study/depth/native.cjs" "$out" "$out/native" 1366,390 "$out/Repository.html"
```

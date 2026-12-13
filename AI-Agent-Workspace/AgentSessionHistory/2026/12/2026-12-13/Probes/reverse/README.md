# What is on the back?

The [owner’s first visit](../../2026-12-13.1.record.md#turn-14) showed the [curl in empty space](../tilt/open.jpg). This comparison keeps the [same three type references](../tilt/README.md) and gives the wire a surface. Open `dist/Reverse/Start.html` in a WebGL 2 browser or watch `dist/Reverse/Compare.webm`.

| Turn over | Lift cover |
| --- | --- |
| [Edge](edge.jpg) → [Revealing](reverse.jpg) → [Back](turn.jpg) | [Front](front.jpg) → [Opening](opening.jpg) → [Underneath](lift.jpg) |
| The whole card turns. Its wire runs through clasps across the reverse. The order of the rows inverts and their names disappear briefly. | The centre opens towards the reader. The contacts stay put. Two covers on the rails slide back so the reader can follow both curls into the middle. |
| [Desktop](1366-turn.jpg) · [Phone](390-turn.jpg) · [Narrow phone](320-turn.jpg) | [Desktop](1366-lift.jpg) · [Phone](390-lift.jpg) · [Narrow phone](320-lift.jpg) |

Lift cover lets me follow the same pins without finding them again. Turn over gives a clearer view of thickness. On the way past the edge, the projections of the moving curl and the neighbouring wire can briefly coincide. The slider can stop there. Escape returns to the front. The two constructions exchange places only with the card closed.

The [study](reverse.js) uses solid geometry, depth testing and cast shadows. Its faces are purpose-drawn using the files and rows from [the scan](build.cjs) and the Explorer’s role colours. Only the three selected references appear. There is no new product behaviour. The first passes [clipped the left edge](clipped.jpg), [stopped the wire short](short.jpg) and left the [ordinary leads apart at an angle](unjoined.jpg). The turn now keeps the pivot centred, the sleeves open with the cover and a fitting spans both faces at the edge.

## Check the motion

[Replay](replay.cjs) · [Measurements](visible.tsv). In 149 frames sampled at 40 ms intervals at the owner’s 868 × 901 size, the same rectangle containing the neighbour’s names had the same pixel hash. The central 218 screen columns of the selected file had no wire colour on the front and wire colour in every column when open. All 80 columns between the cards kept wire colour. That last test also passed with the interrupted lead. Starting at the upper pin of the neighbour, a walk through adjacent coloured pixels stopped at x = 440 in the interrupted frame. In the final run it reached x = 403 or farther left every time. The check requires it to reach x = 415, inside the moving contact’s area. Adjacent lines can satisfy the colour test. Inspect the pictures as well.

The recorded page clock advanced in steps, with still frames repeated at the stops for an 11.76-second film. This measures the path and says nothing about frame rate on the reader’s machine. Separate offline checks cover pointer hover, keyboard, touch emulation, reduced motion and interruption.

With the repository built and its Explorer scan and styles present, use an empty output directory and a fresh destination for the film. Run from the repository root with ffmpeg on PATH or use the binary from the Playwright cache.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/reverse
out=AI-Agent-Workspace/tmp/reverse-replay
node "$study/build.cjs"
node scripts/browser-lane.mjs --label reverse --max-seconds 150 -- node "$study/replay.cjs" "$out"
cat "$out/movie/"*.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 25 -i pipe:0 -an \
  -c:v libvpx -b:v 3600k -deadline realtime -cpu-used 4 -threads 2 -pix_fmt yuv420p dist/Reverse/Compare.webm
```

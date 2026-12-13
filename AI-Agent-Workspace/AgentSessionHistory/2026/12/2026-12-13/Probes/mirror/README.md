# Reading direction and a peek behind one card

[The owner’s distinction](../../2026-12-13.1.record.md#turn-15) after trying [Lift cover](../reverse/README.md) led to two independent controls. **Mirror** changes the reading direction and exchanges the sides of the pins and key. **Peek** lifts the face without moving any pin. Drag the slider to stop anywhere, try Mirror there, or press Escape to close. Hover or focus a name to follow its connections. Select it to keep them in view.

| On the same file | Closed | Open |
| --- | --- | --- |
| One of ten mapped references | [One curl at each edge](one.jpg) | [The hidden span](one-open.jpg) |
| All ten | [Nested curls](ten.jpg) | [Opening](opening.jpg) · [Underneath](peek.jpg) |

Select WorldSky with the cover open to compare [three uses](follow.jpg) and [the same three after Mirror](mirror.jpg).

Open `dist/Mirror/Start.html` or watch `dist/Mirror/Compare.webm`. The first change of direction is eight seconds in. The second copy, `dist/Mirror/Turn.html` and `dist/Mirror/Turn.webm`, tries a longer motion with the same controls.

- **Fade** switches the two arrangements during a short dip in opacity. Both files stay visible. There is a jump in position.
- **Turn** uses the [Explorer’s timing](../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L19) and a horizontal projection. The lighting card stays full-size as the chamber [passes behind it](held.jpg). The change of sides is easier to anticipate, at the cost of briefly losing the second file and its two leads. On narrow boards the cards stack and both copies use the fade.

I favour the fade for this pair. The only thing that turns is the cover. In both I can see several loops tightening on a few pins at rest, then follow the three uses of WorldSky separately. On the [phone](phone.jpg) and [narrower phone](narrow.jpg) long names shorten while open. The selected relationship below the map gives the names in full.

## What was drawn

The [build](build.cjs) uses [the Explorer’s same-file type pairs](../../../../../../../packages/explorer/src/client/views/localView/subgraph-builder.ts#L12) from its own scan. Both cards have direct test references. The ten are the distinct mapped local pairs in [forceGraphLighting.ts](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts). Other mentions occur in the source. For example, [the type of the lights parameter](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L397) is absent from that list. The two outside connections are [the bounds calculation](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L280) and [the chamber creation function](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L852), selected from seven links between those files.

The [study](mirror.js) draws only the rows in that comparison. It staggers the two sides and reuses the [map’s tapered curls](../../../../../../../packages/explorer/src/client/views/connection-geometry.ts#L237) with more space between the ends of nested loops. The [cover](index.template) uses CSS perspective. The underlying SVG wires stay in place as the cover lifts. This trial changes no Explorer defaults or language settings.

## What reached its pin

The [replay](replay.cjs) starts at a pin’s screen centre and walks adjacent pixels of wire colour, including diagonals. In the [first projection](turn.tsv) the board narrowed to a line. Upright labels [covered the contacts](before-edge.jpg) and [the second card](edge.jpg). A dark stroke separating crossings also broke the join where the two outside leads split. A keyboard [focus outline](focus.png) crossed the highlighted wire. Both final versions keep the card width, reserve the dark stroke for internal crossings and fit the focus mark to the name.

[Checks at rest](contacts.tsv) on the fade page covered 868 × 901 and 1366 × 640 with the keyboard, 390 × 844 and 320 × 720 with emulated touch, in both directions under reduced motion. With the cover open, selecting each using row reached all 96 expected contacts across those eight views. With the cover closed, only the two outside connections could be traced in each view. A colour walk can cross between touching strokes. Selecting one row at a time limits that ambiguity.

The [fade recording](motion.tsv) has 120 samples at 868 × 901. Both ordinary connections stayed joined and the second card’s pixels stayed identical across each opening and closing. The [turn recording](held.tsv) has 59 samples. On its return the other card’s contacts disappeared for seven of sixteen samples. Each version kept the three selected WorldSky connections traceable at every sample during Mirror. An empty field or dash means that connection was outside the selection. The page clock advanced 40 ms per movement sample, with held frames at the stops. This checks the motion path independently of playback speed.

## Rebuild offline

From the repository root with the Explorer built and `dist/explorer/explorer-data.json` and styles present, choose a fresh scratch directory. The two pages carry their own styles, data and script. For the films use ffmpeg on PATH or the binary under Playwright’s cache.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/mirror
out=AI-Agent-Workspace/tmp/mirror-replay
node "$study/build.cjs"
node scripts/browser-lane.mjs --label mirror --max-seconds 120 -- node "$study/replay.cjs" "$out"
for clip in "movie Compare" "moving Turn"; do
  set -- $clip
  cat "$out/$1/"*.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 25 -i pipe:0 -an \
    -c:v libvpx -b:v 3600k -deadline realtime -cpu-used 4 -threads 2 -pix_fmt yuv420p "dist/Mirror/$2.webm"
done
```

# Which rows are connected behind a file?

After trying both versions of [Peek and Mirror](../mirror/README.md), [the owner](../../2026-12-13.1.record.md#turn-17) suggested seeing the laces through parts of the front. In [the December 2025 request](../../../../../2025/12/2025-12-07/2025-12-07.2.md#L232), the two curls disappearing behind the file were part of what gave it a recognisable shape. The [later dashed stroke](../../../../../../../docs/architecture/architectural-decisions.md#L449) made it look like another wire on top.

[The owner tried several maps](../../2026-12-13.1.record.md#turn-18) and saw no change. The earlier control remained active even when it affected nothing. In this [scan](candidates.cjs), 298 of 2,002 files have a named reference from one symbol to another in the same file. These are candidates, before visibility and layout. We do not know which files the owner visited.

The revised experiment starts on WorldSky at reading size. The control counts self-links whose span bounds intersect the map, including those hidden by Opaque. It cannot tell how many are visually distinct. The [historical comparison](../../../../../2025/12/Summarized/2025-12-07.2.SUMMARIZED.md#what-could-you-see-at-a-glance) shows why that matters. Examples jumps to the same starting view, [a denser file](file-1-868.jpg) or [a file with no self-links](file-2-390.jpg). In that last view the controls turn off. Moving the pointer or keyboard focus among choices leaves the camera alone.

[Actual changes](changes.tsv) on the [visible portion of each file](changes.cjs) exclude the toolbar. At 868 px, switching between [Opaque](0-opaque.png) and [Through](0-veil.png) changed 12,747 pixels in Lighting and 44,910 in Projection by at least 30 steps in a colour channel. [Edges](0-sides.png) leaves more of the text clear. Both other comparisons and the slider endpoints also differed at 1,366, 390 and 320 px. A zero in the Config row indicates disabled controls. The 37 spans intersecting the initial view of Projection need not represent all 49 candidate links.

Move the slider or choose one of the three treatments. Hover or focus a row in either translucent view to follow just its laces. Use the existing Mirror button to exchange the two sides. The words stay upright. You can pan to the bottom of this long file or zoom out.

| Surface | What to look for |
| --- | --- |
| [Opaque](opaque-868.jpg) | The original turns remain visible on both sides. |
| [Through](veil-868.jpg) | The middle of each connection is visible behind the labels. At 78% it conveys density but can compete with the letters. |
| [Edges](sides-868.jpg) | The middle stays quiet until you point to a related name. |
| [WorldSky](world-868.jpg) | Three paths stand out. One ends at worldSkyFromDataset. |
| [Mirror](mirror-868.jpg) | The square and round ends change places. The laces follow them. |

The card reveals only its own connections. Seeing everything through it would also bring back unrelated lines. The [trial](lace.js) pairs the two existing self-loop polygons by file, source row, target row and kind, then draws the missing span between the actual ends under the text. It changes no scan, relationship or direction setting. A browser without pointer hover can use the controls to reveal the whole set. On [390 px](veil-390.jpg) and [320 px](veil-320.jpg) the outermost turns can reach the window edge. A reader needs to pan or step out to see both curls in full. The earlier opening at overview scale made every row too small to read.

[22 views](measure.tsv) in offline Chromium, including two emulated touch widths. All ten spans met both ends to within 0.001 CSS px in the recorded samples. The card held its rectangle through the surface changes and the two desktop highlights. The map still had 38 other path elements. This checks attachment at rest. It does not grade the appearance in motion or establish accessibility of the existing Explorer with a physical pad.

## Repeat

Use a built checkout with a local scan of this repository. The exact set of references can change as the source evolves. The saved reader used the December 13 scan with 2,002 files. The [builder](build.cjs) adds controls and a hash-authorised script to a separate page.

```sh
export TSX_TSCONFIG_PATH=./tsconfig.base.json
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/lace
out=$(mktemp -d AI-Agent-Workspace/tmp/lace-XXXXXX)
npm run -s live-documentation:visualize -- --workspace . --from-stored-form .live-documentation/scan.fpk \
  --single-file "$out/reader.html" --read-only --history none
node --import tsx "$p/candidates.cjs" .live-documentation/scan.fpk
node --import tsx "$p/build.cjs" "$out/reader.html"
# The pixel comparison uses ImageMagick convert.
node scripts/browser-lane.mjs --label lace --max-seconds 210 -- node --import tsx "$p/changes.cjs" "$out/pictures"
node scripts/browser-lane.mjs --label lace --max-seconds 150 -- node --import tsx "$p/look.cjs" "$out/pictures"
```

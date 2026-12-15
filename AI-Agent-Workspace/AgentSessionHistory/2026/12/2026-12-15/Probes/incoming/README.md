# Reading a crowded map

[The owner’s question about incoming connections](../../2026-12-15.1.record.md#turn-24) and [continued discomfort with Paper](../../2026-12-15.1.record.md#turn-25-2026-12-15t151529z) prompted three separate comparisons. These are read-only experiments. The production palettes, file grouping, folder structure and camera are unchanged.

Open `dist/Density/Flow.html` or `dist/Density/Folders.html` in a local browser. Let the map settle, then press **Closer** once to see the examples below. Switch the treatments in place. The map still turns, zooms and opens folders. Both pages start dark. The two local recordings, `Flow.webm` and `Folders.webm`, include a switch to the original bright Paper. All measurements below come from [the captured frames and the saved scan](metrics.json).

## How much of the page is bright?

On [December 6](../../../2026-12-06/2026-12-06.1.record.md#L668) the surroundings looked bright while the objects seemed untouched by the light. [Lighting helped by December 10](../../../2026-12-10/2026-12-10.1.record.md#L144). Even after the doorway change, a whole bright field remains tiring for the owner.

**Room** lowers the 3D ground and adapts the inks to keep marks distinct. **Linen** carries the change into the labels, cards and controls, including their text and edges. The doorway stripe gets a darker gold on the toned cards. The sky, openings, light directions and shadows stay in place. The original keeps the lightest page. Room draws my eye sideways to the white rectangles in the sidebar. Linen makes the page quieter but costs a little separation between the pale layers of a folder.

Mean relative luminance of each captured view, linear sRGB on a 0–1 scale, excluding the experimental toolbar. The pictures establish how much light the pixels request. Comfort over time is a judgement for the reader.

| View | Paper | Room | Linen |
| --- | ---: | ---: | ---: |
| 3D Flow | 0.691 | 0.572 | 0.470 |
| 3D nested folders | 0.747 | 0.602 | 0.496 |
| 2D cards | 0.798 | — | 0.532 |

The original [palette test](../../../../../../../packages/explorer/src/client/palette.test.ts) finds zero shortfalls for all three, including its simulated colour-vision checks. In the two experiments the weakest identifying mark against the 3D ground is the change colour at 3.029 to 1. The metrics include the unused `oneGrey` token for completeness. It falls below 3 to 1 on all three and has no consumer in the map. World Map board colours were outside this comparison.

![Paper in the history folder](Flow-Paper.jpg)

![A dimmer room with the old bright sidebar](Flow-Room.jpg)

![Linen dims the controls and label chips as well](Flow-Linen.jpg)

![History cards on Paper](Flow-Cards-Paper.jpg)

![The same cards on Linen](Flow-Cards-Linen.jpg)

## What does the next boundary tell me?

In the upper half of this DNN Platform close-up, follow the small blue mass with several nested outlines around it. **Fine rims** removes reflections from inner chambers. **By size** favours chambers large enough to read, easing them away again when they fill the view. **Branches** keeps the clearest edges where two or more displayed children share a parent. The one-child stretches keep only a trace of their edge. All three leave the outer skin, the 31 veiled groups and history marks alone.

I would try **Branches** first. Only 12 of the 235 open inner chambers here had one displayed child. Several lay on that same line of sight. Fading those boundaries removes a conspicuous set of rings while the groups below stay legible. The trade-off is that it is harder to count the intermediate levels without looking inside. Even a faint boundary can still be picked.

![DNN Platform with all current surfaces](Folders-Current.jpg)

![Fine rims at all levels](Folders-Fine-rims.jpg)

![Chambers emphasised by apparent size](Folders-By-size.jpg)

![Clearer branch points and faint intermediate shells](Folders-Branches.jpg)

![Branches with Linen, where the faintest divisions can be hard to follow](Folders-Linen-Branches.jpg)

## Which files supply more neighbours than they use?

**Incoming** counts distinct other files referring to this one. **Excess in** subtracts the number of other files this one uses, keeping only positive results. Mutual references cancel. **Excess out** reverses the subtraction. These are static references. A wire is drawn from Offers to Uses, so the provider is at the Offers end. This trial counts across the filtered scan before collapsing folders, with tests included and documents hidden. The existing surface padding still depends on incoming visible peers and reference counts in all pictures.

| File | Incoming | Outgoing | Excess in |
| --- | ---: | ---: | ---: |
| `queries.ts` | 6 | 7 | 0 |
| `ticks.ts` | 6 | 2 | 4 |
| `textStore.ts` | 6 | 1 | 5 |
| `shape.ts` | 36 | 1 | 35 |

Find `queries.ts` just right of centre and `ticks.ts` farther left. Both carry colour with Incoming. Only the latter keeps it with Excess in. The small sphere above and to the right of `words.ts` is `textStore.ts`. **Counts** gives the underlying numbers. The CLI agreed on all four. The camera matrix was identical across switches, and the largest change in projected file position was zero pixels.

![Original Flow Tunnel without added colour](Flow-Current.jpg)

![Local colour for all incoming file counts](Flow-Incoming.jpg)

![Local colour only for a surplus of incoming references](Flow-Excess-in.jpg)

![The same surplus on the nearest cloud surface](Flow-Surface.jpg)

Both treatments use the same intensity curve, `n / (n + 4)`. **Surface** assigns each mesh vertex to its nearest member in units of the padded radius. It can tint a broad, projecting neck far from the file that earned the colour. **Local** puts a soft depth-tested patch around each contributing free sphere, with 9–26 pixels of falloff. It is easier to associate with the right file. At a distance, adjacent marks can still merge, and a large sphere can attract more attention than a smaller one with a higher count. The effect is worth comparing on demand before considering any change at rest.

## Repeating the comparison

Use the repository build, the Live Documentation scan from the morning of December 15 (`3b5689aef`) and the cached DNN Platform scan. The default arguments use the current local scan and the DNN cache. The recorded scan digest is in [metrics.json](metrics.json). New scans will move landmarks and can change the counts.

```sh
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/incoming
npm run build
npx tsx "$p/build.mts"
node scripts/browser-lane.mjs --label clouds --max-seconds 300 -- npx tsx "$p/record.mts"
npx tsx "$p/measure.mts"
```

[The builder](build.mts) injects [trial controls and shading](trial.js) into unminified read-only bundles, minifies and re-hashes their single script, and keeps the page offline. [The recorder](record.mts) saves the original PNGs and WebMs under `dist/Density`. The viewing copies omit the opening load. [The measurements](measure.mts) use ImageMagick to read the PNGs and the CLI to check both directions against the scan. Pass the same optional scan path to the build and measurement commands.

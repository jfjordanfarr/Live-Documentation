# Following one file and returning with two pins

The [starting view](start.txt) holds `packages/explorer/src/client/`. Open that code on the repository Explorer, with a fresh profile at 1366 × 768. Leave **Show connections** off. These are the ordinary controls in the December 19 build, outside the December 18 trial.

1. [Press Fit](fit.jpg). I can pick out 27 named files and nine folded folders. On [the earlier trial](../../Probes/closed-folder-trial/clean.jpg) the relevant file cards were anonymous.
2. [Point at palette.ts, click the card and move away](leave.jpg). The click holds a preview. The tray still says **1 pin**. I can trace the three files `index.ts`, `types.ts` and `dom.ts`, and reach `panels`, `persistence` and `views` by dashed connections. The actual files inside those folders stay folded.
3. Roll the wheel in and [press the pin in the header](actual.jpg). I have to look for `dom.ts` again. Pinning a file brings other files into view and opens the connected rows on the pin. The shape changes considerably. [Pin dom.ts](second.jpg), press empty space, then Fit. Move the pointer off the map contents.
4. Compare [the preceding behavior](quiet.jpg) with [the two pins now](atrest.jpg). In the first, the pin tray remembered the files but the wires disappeared. Now I can see their immediate connections together. [Hover palette.ts again](held.jpg) to pick out just one set. The very tall cards, small abbreviated names and distance between the `palette.ts` label and its header still make this picture hard to read. The [shared view](two-files.txt) holds both files and their parent. Run `live-documentation inspect --view` with the code to see all three.
5. [Remove the two files in the tray](tray.jpg). The folder stays open. The camera [holds its scale](remove.jpg) until I [press Fit again](home.jpg). [A later correction](../../Probes/map-details/tray/README.md) keeps the folder fitted on release if you left the camera at Fit. Back travels between places and skips the file pin changes within a folder.

[Motion samples](steps.jpg) span the 34.52 s VP8 recording. Chromium delivered 856 frame callbacks and reported zero dropped playback frames. The working copy of the film is `dist/VisualUnification/Dec19-Pin-and-return.webm` (SHA-256 `18f9c5b39ce2092f60268ab4e114cbd57e561bc75ec082f1497aea5dca2ea071`). It was served from Explorer build `c5f6b9bcc410b812a1489b9adc02e3a197fc855aa4adc960b5d3b308d1a61106`, scan `4b4ff203`. Later builds may give a scan warning or shift the targets.

## What if file pins left symbol rows folded?

The builder compared two temporary versions at Fit. In the second, a whole-file pin in Structure keeps its ordinary connected rows folded until explicitly opened. Both use the actual folder renderer.

| File pins | Connected rows open | Connected rows folded | File wires in both |
| --- | --- | --- | --- |
| palette.ts | [0.209×](one-open.png) | [0.224×](one-folded.png) | 23 |
| palette.ts and dom.ts | [0.140×](two-open.png) | [0.192×](two-folded.png) | 40 |

[Measurements](folds.json) include each preview and return. `file` counts paths between visible files, `closed` counts folder conduits and `pins` counts pinned file cards. Folding improves the two-pin overview and costs immediacy when reading a symbol. It also places the files in different columns. This comparison leaves that design choice open. Neither arrangement reduces the initial increase from 27 to 46 files.

## Repeat the walk

Build and serve the repository Explorer first. From the checkout, pass its origin and a temporary output directory to [the pointer replay](walk.mjs). It logs each intended point before moving, then presses for 95 ms. A body press and a click on the pin are separate steps. A moved target can make this walk miss.

```sh
node scripts/browser-lane.mjs --label follow-file --max-seconds 120 -- node AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Screenshots/follow-a-file/walk.mjs http://127.0.0.1:8766 "$(mktemp -d)"
```

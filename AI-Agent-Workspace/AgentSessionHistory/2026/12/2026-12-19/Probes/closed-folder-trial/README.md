# Following one file through the December 18 trial

[Compare the browser captures in place](compare.html) · [Watch the 19-second mouse journey](follow-one-file.webm) · [Owner’s report](../../2026-12-19.1.record.md#L53-L57) · [Yesterday’s comparison](../../../2026-12-18/Probes/turn15-visual-prototypes/README.md)

On December 19 Root and Historian tried the preserved HTML independently before seeing the owner’s screen. We could reproduce substantial differences in a fresh browser. An ordinary saved setting can make them larger. Which of these the owner saw remains unknown.

## What the pictures left out

Yesterday’s [open list](../../../2026-12-18/Probes/turn15-visual-prototypes/plate-0-closed-folder-popover.png) is reachable. The two grids use the fitted overview with the switcher hidden for [palette.ts](../../../2026-12-18/Probes/turn15-visual-prototypes/plate-1-closed-folder-palette.png) and [detailPanel.ts](../../../2026-12-18/Probes/turn15-visual-prototypes/plate-2-closed-folder-detail.png). The checks asked whether those examples fit. They could pass even if a person could never reach the picture with an ordinary press.

Here is the same URL in Chromium at 1440 × 900, the same scale (0.596228), 27 file cards, six trial curves, pointer away. Start with a fresh profile, then switch on **Show connections** in the ordinary 2D Structure view on the same origin and revisit the trial. No manual edits to storage. The second picture adds the underlying Explorer’s routes to the first. The trial also draws its six curves when the switch is off.

![A fresh profile names three closed folders while three illuminated files have no names](clean.jpg)

![Saved Show connections adds routes around files that the trial still dims](connections.jpg)

The [initial settings reader](../../../../../../../packages/explorer/src/client/index.ts#L846-L851) honours a saved value unless the shared view specifies one. This link holds the client folder, hides tests and leaves that choice open. The recorded change to `live-docs-explorer:ui:v2` was `{"version":2,"showConnections":{"2d-structure":true}}`. The comparison used one local origin. Storage on a different port would be separate.

Even with connections off, [hovering palette.ts](on-subject.jpg) shows its name twice. [Moving right to index.ts](on-peer.jpg) lights a second set of wires leading to files the first set still dims. The pointer’s question and the picture’s answer have different subjects. [Click that file, then blank ground](empty.jpg) and only index.ts remains the trial subject. Points in CSS pixels were (591,422), (820,420) and (29,572). The first try at blank ground, (970,723), actually hit types.ts.

## Zoom in to read

After loading, the trial clicks Fit. At 1366 × 768 the fitted scale was 0.495586. At 1440 × 900, one wheel step (−120) over palette.ts took it from 0.596228 to 0.713814. The dashed curves cross the text of index.ts. Proximity makes “12 files” look attached to graph-helpers.ts. It actually describes the folder above it.

![A single zoom step reveals file text beneath two dashed curves](zoom.jpg)

On a fresh visit at 1536 × 960, scale 0.641974, [the names are printed twice](overlap.jpg). [Explorer](https://github.com/jfjordanfarr/Live-Documentation/blob/416fc7da2/packages/explorer/src/client/views/localView/far-zoom-overlay.ts#L49-L52) switches to silhouettes below 0.62 and back above 0.67. The [trial](original/closed-folder-trial.js.txt#L404-L415) independently guesses below 0.66. At 1920 × 1080 it starts at 0.733467 with the same crossings as the zoomed view. [Measurements](views.json) use the map transform, file cards mounted in the map, trial paths and name badges, pinned **files**, the stored preference and the palette.ts pin button. Folder pins appear separately in the tray.

The owner described [learning by zooming out](../../../../11/2026-11-03/2026-11-03.1.record.md#L1009-L1013), then [distinguished reading one file from tracing relationships](../../../../11/2026-11-18/2026-11-18.1.record.md#L3300-L3302). Even for tracing, the [example from work](../../../2026-12-18/2026-12-18.1.record.md#L1142-L1143) shows the one-hop neighbours’ names when hovering. Here a person must visit each lit rectangle to find out which way to go.

## What a press does

In the film the pointer and amber press markers are added for visibility. The trial code is unchanged. Watch the names vanish after load, the press on “12 files” around 4 seconds and the wheel over the list around 8. The list stays at its top as the map zooms from 0.596228 to 0.455148. Around 10–12 seconds the first row, forceGraphAppearance.ts, takes two attempts. On both targets the first press lasted 100 ms, the second had no programmed delay. The folder opens and the subject moves out of sight. Back returns to client/ at 0.428431, high on the left.

The Historian repeated the presses at 1366 × 768. A used the same point (583,256) for 50, 80, 100, 130 and 200 ms. B, C and D each used 100 ms on local-storage.ts. The wheel test opened the list directly to isolate scrolling. The controls changed responses in fresh browser contexts only. [Diagnostic](press.cjs) · [Raw results with coordinates](press-verified.jsonl)

| Browser condition | Button replacements in 30 idle frames | A presses delivered | B, C, D presses delivered | Wheel +180 over list at (824,301) |
| --- | ---: | ---: | ---: | --- |
| As served | 30 | 0/5 | 0/3 | Zoom 0.495586 → 0.37832, list 0/80 px |
| Discard the observer’s own writes after rendering | 0 | 5/5 | 3/3 | Same zoom and reset |
| Also keep wheel input in the list | 0 | 5/5 | Unrepeated | Zoom unchanged, list 80/80 px |

The [observer](original/closed-folder-trial.js.txt#L954-L976) sees class changes that [render itself makes](original/closed-folder-trial.js.txt#L361-L368), so it schedules another render. It destroys the button between down and up. A very fast click can land. In the successful control, **all three file buttons opened persistence/**. Every named row or chip, including A, calls the same folder handle as “Open all” ([A](original/closed-folder-trial.js.txt#L327-L343), [B](original/closed-folder-trial.js.txt#L605), [C](original/closed-folder-trial.js.txt#L719), [D](original/closed-folder-trial.js.txt#L805)). This also loses the rest of a nested path such as views/localView/card-factory.ts.

## Change just the subject

At 1366 × 768 on index.ts, [A’s count](count.jpg) sits on a different card, [B’s strips](tabs.jpg) obscure the neighbouring folder, C places “14 files” on the next drawer’s “Open all”, and [D’s chips](chips.jpg) run behind the header.

![Two drawers and the count on the next folder compete for the same space](drawer.jpg)

Root’s separate 1920 × 1080 pass selected index.ts at (1090,403), tried the four modes and dragged from (1770,226) to (1690,542) to see D’s clipped names. [First miss](misplaced.jpg) at (731,492) for 60 ms, then at (727,495) for 70 ms. The forceGraphView.ts chip sits inside history/ even though the file belongs to views/. An immediate click at the same point [opened views/](open.jpg). [Back](back.jpg) at (30,25) left the grid in the upper left. These are observations of the combined trial and Explorer. We did not isolate the camera behaviour in the base product.

## Which file is pinned?

The same scan, folder, 1920 × 1080 viewport and fitted scale. Compare the two trays at bottom right.

![The trial caption says palette.ts is pinned while Explorer lists only client](trial-pin.jpg)

![A real Explorer pin puts palette.ts and client in the tray and exposes symbol rows](explorer-pin.jpg)

The trial [intercepts card clicks](original/closed-folder-trial.js.txt#L861-L884) and replaces one file ID. In ordinary Explorer open the same shared view, Fit, then pin palette.ts using its pin button. File cards grow from 27 to 46 and some context moves outside the screen. The trial avoids that cost by skipping the underlying action. It cannot answer whether [building up a trail one selection at a time](../../../2026-12-18/2026-12-18.1.record.md#L1309-L1313) works.

There is also a direction error. [forceGraphAppearance.ts imports from palette.ts](../../../../../../../packages/explorer/src/client/views/forceGraphAppearance.ts#L13). The [row](original/closed-folder-trial.js.txt#L318-L330) says “uses pin” beside an offering square. The [key](../../../../../../../docs/design-system/interaction-and-accessibility.md#L106) assigns a circle to the user of a symbol. The trial paints the subject’s role beside its neighbour. Its [graph reader](original/closed-folder-trial.js.txt#L180-L205) also asks for `symbol` or `targetSymbol` while the import edge carries `toSymbol`. The overlay paths do not accept pointer events. No line here lets the reader follow the reference to its symbol.

## What the trial leaves open

The [four proposals](../../../2026-12-18/2026-12-18.1.record.md#L1693-L1696) came from an agent. The [owner asked to try them](../../../2026-12-18/2026-12-18.1.record.md#L1764-L1766). These observations invalidate a choice based on this comparison. The underlying ideas remain open.

Two earlier choices deserve testing together. On [December 6](../../../2026-12-06/2026-12-06.1.record.md#L362-L364) the owner chose [grouped ports at the folder boundary](../../../2026-12-06/Screenshots/2d-folder-hip-pins/repo-types-option1-graphite.png). On [October 7](../../../../10/2026-10-07/2026-10-07.1.record.md#L267-L316) the owner explored revealing [participating files in their folders](../../../../10/2026-10-08/Screenshots/pins-live-docs-encasing.png) and [reported a bearings problem after use](../../../../10/2026-10-07/2026-10-07.1.record.md#L403). Those scenes differ from today’s. A hypothesis for discussion is to preview at the boundary and reveal a chosen file in its real folder on commitment. Try to follow one named import, add the second pin, dismiss focus, retrace the connection and return. Compare legibility and displacement with the ordinary Explorer at each step.

## Repeat the measurements

Use the preserved December 18 build from `289910c37`, Chromium 149.0.7827.55, one CSS pixel per device pixel. The trial and `dist/explorer` share the exact JS bundle (SHA-256 `1034153c1f88b6720f439302ad281fe93f129fc6a3f536bdd9a2876a2b3a689a`) and graph (`40ff3b7b366b83b9b09cf9126b05434fc4afb5b18f287035b8fe46c393759ba7`). The generated build is local. A new scan or different fonts can change the layout. The two [script](original/closed-folder-trial.js.txt) and [style](original/closed-folder-trial.css.txt) captures preserve the untracked additions verbatim. In the trial copy of Explorer, the stylesheet follows styles.css and the ordinary script precedes the deferred index.js.

From the repository root, serve `dist` on loopback. Use the second command in another terminal. In the trial URL, preserve the `s` parameter alone under `/explorer/` to get the base view. The CLI check on the same stored scan (`1a5393ea`) resolves just the client folder as held. The directed import is one hop.

```bash
npx --no-install http-server dist -a 127.0.0.1 -p 18796 -c-1
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/closed-folder-trial
node scripts/browser-lane.mjs --label press -- node "$probe/press.cjs" http://127.0.0.1:18796/VisualUnification/closed-folder-trial/
view=$(sed -n 's/^  const CLIENT_2D_S = "\([^"]*\)";$/\1/p' "$probe/original/closed-folder-trial.js.txt")
npm run -s live-documentation:inspect -- --from-stored-form .live-documentation/scan.fpk --view "ld:$view"
npm run -s live-documentation:inspect -- --from-stored-form .live-documentation/scan.fpk --from packages/explorer/src/client/views/forceGraphAppearance.ts --to packages/explorer/src/client/palette.ts
```

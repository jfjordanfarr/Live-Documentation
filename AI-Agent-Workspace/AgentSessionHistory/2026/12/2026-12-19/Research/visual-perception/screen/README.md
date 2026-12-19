# Which names survived the two pins?

A person at Fit could see more complete names immediately after the first pin, yet lose names they had just seen. The original 27 files are present in all four client views. Follow **those same files**. Complete, distinct names fall from **27 to 22 to 4 to 2**.

| December 19, 1366 × 768, at Fit | Files | Full unique | Cut unique | Ambiguous | Absent | Unknown | Rows with name ink / mounted in view |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Client folder](../../../Probes/release/folder-fit.png) | 27 | 27 | 0 | 0 | 0 | 0 | 0 / 0 |
| [Plus palette.ts](one-19.png) | 46 | 35 | 9 | 2 | 0 | 0 | 0 / 63 |
| [Plus dom.ts](two-19.png) | 54 | 4 | 27 | 20 | 2 | 1 | 0 / 91 |
| [Same pins in Flow](flow-19.png) | 54 | 2 | 26 | 17 | 8 | 1 | 0 / 91 |
| [Gateway sample](../../../Probes/flow-on-paper/gateway.png) | 5 | 3 | 0 | 2 | 0 | 0 | 9 / 9 |

These are measurements of the delivered image. **A positive count cannot certify that anyone read a name or knew which file it belonged to.** A negative result can rule out a specific promise, such as being able to distinguish all eight `forceGraph` files here by their names alone. All eight reveal only shared prefixes. A few reveal one or two pixels of a clipped third line. Treating those fragments as identifying characters would mistakenly improve the result.

* Full unique means every nonblank filename character left detectable ink and only one file on this map has that name. Cut unique means the painted prefix fits one current filename. At (730, 377), `graph-` fits only `graph-helpers.ts`. Someone unfamiliar with the candidate list may have no idea what completes the name.
* Ambiguous means two or more current file names fit, including any with hidden labels. The Gateway example is a useful counterexample to grading by this count. The two complete `PaymentsController.cs` names repeat. The visible folders can still tell a reader which is which.
* Absent means no qualifying filename ink detected. Unknown covers failed controls or a broken sequence. The `template.html` card shows `templ…` then `html`. This instrument declines to turn separated fragments into a prefix.
* A row is a mounted symbol label box intersecting the map. Folded-out rows have no box. Internals counts once per mounted instance. Of 91 boxes after two pins, 60 belong to named rows and 31 to Internals, all distinct file and symbol pairs. The other counts are 40 + 23 for one pin and 7 + 2 for Gateway. At far zoom a row can occupy layout space with no name ink. This measures information available at Fit. A zoom or opening a file changes the task.

The [December 18 build](two-18.png) at the same four client scales and with the same file paths had 0, 1, 2 and 2 complete unique names. Every other file lacked name ink. The two days' scans differ. Comparing matching visible paths and scales controls only those two factors. See [the counts and fixed subset](totals.tsv) and [individual results](titles.tsv). The titles table includes the location of the text, the maximum observed change in any RGB channel and the vertical span of accepted pixels by character. This channel difference is neither a contrast ratio nor a reading threshold.

## What moved?

In the [mouse journey](../../../Probes/release/Pin-and-return.webm), the pressed card stays fixed during both pins. Other landmarks move even though the scale stays at 0.95312.

| Action | Previously intersecting map, among surviving files | Lost from view | Median movement relative to anchor, previously in view |
| --- | ---: | ---: | ---: |
| Zoom closer to palette.ts | 27 | 7 | 0 px |
| [Pin palette.ts](palette.png) | 20 | 15 | 1,111 px |
| [Pin dom.ts](dom.png) | 9 | 8 | 1,715 px |
| [Fit again](walk.png) | 8 | 0 | 0 px |

Measure each card's top left relative to the pressed card, scale the previous offset by the camera scale ratio, then take the distance to the new offset in CSS pixels. A pure pan or zoom gives zero. Slivers intersecting the map count. These are settled positions, with no claim about intermediate animation or human tracking. [Trip data](trip.json) also shows the all-common-file medians of 1,071 and 1,183 px during pinning. The original three recorded landmarks and all 27 complete unique filenames return after releasing both files in the tray.

The first pin takes `graph-helpers.ts` from (461, 72) to (1865, 927). The second takes `palette.ts` from (461, 272) to (1855, 1270). Both leave the screen. Fit brings `palette.ts` and `dom.ts` back with their full names in separate badges. Those names are credited to their programmatic owners. Compare [walking in](walk.png) with [loading the same pins](two-19.png). The text of the `dom.ts` badge starts at (513, 363) after walking in and (448, 195) on loading. The same counts can describe different screens.

## How to challenge the measurement

1. Capture the [original](two-19.png) before touching its labels. Replace generated CSS captions with equivalent text nodes to permit range selection. Reject altered label regions by pixel comparison.
2. [Suppress only the letters](two-19-masked.png) using Chromium's CSS Highlights, leaving layout and browser ellipses in place. Unmask the same character position in each label per pass. Require a pixel changed by suppression, restored to its original RGB by a single position in a matching range and stable when the instrument is removed. Ignore unstable antialiasing and overlapping assignments. Test transparent text separately.
3. Use grapheme positions, skipping whitespace and invisible word seams. A range's vertical midpoint must lie in its label to exclude the clipped third line. This geometric filter still admits partially painted characters. Missing letters inside a sequence, a mismatched filename or failed caption substitution yield unknown. Badges, normal headers and schematic captions compete for one entry per file. Folder names, paths, search fields and off-screen portals are outside this test.
4. Run [synthetic controls](controls.cjs) for duplicate and hidden alternatives, ordinary and generated text, clipped and wrapped lines, overlaid and transparent text, a detached badge, a wrong filename and a deliberately incorrect substitution. These cases check this browser, font and alphabet. New scripts, ligatures, overpainting and browser engines need new controls.

The [driver](screen.cjs), [ink detector](ink.cjs), [pointer route](trip.cjs) and [comparison](compare.cjs) run from the repository root with existing built artifacts. Use a fresh output folder. Chromium supplied by Playwright 1.61.1, Linux, device scale 1. The December 19 snapshot is [the local candidate](../../../Probes/release/README.md). The December 18 standalone file is `dist/VisualUnification/Repo-Dec18.html`, SHA-256 `f99a929fca784b0ee5d3e902d0670a976053b8dd02f8d701bc00774a17bc5314`. The sample comes from `dist/explorer/samples/estate`. All three are local build outputs.

```sh
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Research/visual-perception/screen
out=$(mktemp -d)
export TSX_TSCONFIG_PATH="$PWD/tsconfig.base.json"
node scripts/browser-lane.mjs --label screen --max-seconds 180 -- \
  node --import tsx "$probe/screen.cjs" "$out" controls trip start-19 one-19 two-19 gateway start-18 one-18 two-18
node "$probe/compare.cjs" "$out"
cat "$out/totals.tsv"
```

The first replay using the served page's old Fit coordinate (446, 728) missed the button in the standalone file, as [previously recorded](../../../Probes/release/first-miss.png). The corrected route uses (470, 728). The initial experiment tried to address characters with simultaneous binary masks. Neighbouring glyphs shared antialiased pixels and produced incorrect sequences. The retained procedure tests positions separately. Its outputs are diagnostic observations for a human task test, with no combined score.

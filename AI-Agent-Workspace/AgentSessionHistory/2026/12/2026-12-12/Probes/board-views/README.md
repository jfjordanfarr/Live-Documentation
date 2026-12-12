# Who uses whom on the World Map?

This comparison predates [the owner's correction](../../2026-12-12.1.record.md#turn-21). **Package study** uses an October sketch of possible releases. Its package references are internal to one repository. The screenshots retain the old heading, Live Documentation. The [current board](../../../../../../../board.md) shows how the scanner reaches a computer and where it runs. [The follow-up](motion/README.md) checks what stays in view while the Explorer turns that board and the payments estate.

[Open the study](index.html) from disk. The page uses its local scripts and no server. The one-file copy works the same way. **Explorer ↗** is available only on the payments estate as a separate, explicitly marked destination for people running the Explorer at `127.0.0.1:8999`. The study records choices in the fragment of its own address. Back and Forward work there too.

## Follow one piece

Select **Package study** and press **explorer**. Follow the short line to **generator** and the arc straight to **engine**. These are two different dependencies. A name visits the chosen piece. The little label under a neighbour, where present, chooses the relationship instead. Press **Words** to exchange direction for the basis or count on a scanned link. Straight arrows and moving marks run from a piece to the one it uses. A still dashed arrow follows an author's declaration. None measures live traffic.

| Same Explorer selection | What changes |
| --- | --- |
| [Board](repository-board-1280.jpg) | Shapes stay on the authored ground. A selection reveals its neighbours. Press another name and the earlier connections recede. The steps remain visible until cleared. |
| [Partway through the turn](repository-turn-1280.jpg) | The same pieces rotate toward overhead. Straight lines stay attached to their own pair. |
| [Plan](repository-plan-1280.jpg) · [All lines](repository-all-1280.jpg) | Neighbours hold their order. The spacing can stretch separately along each axis to fit upright names. Curves around intervening pieces make the direct dependency legible. |
| [True scale](repository-exact-1280.jpg) · [Original wide labels](repository-crowded-1280.jpg) | Preserve the authored proportions. Narrowing the front faces and shortening the captions recovers the five gaps lost with wide labels. The longer arcs still bunch together along the bottom. |
| [Neighbours](repository-neighbours-1280.jpg) | Keep the current piece central. Put what it uses on the left and its users on the right, with the declared link below. A small overview at the top still shows where all the pieces were. |

Try **scripts** in [Plan](scripts-plan-390.jpg). There are 45 references to Tests and 92 coming back. Either number chooses that direction. They say nothing about whether a particular pair of files is mutually dependent. [The package](declared-390.jpg) is different. Its [import of Engine](import-390.jpg) is a declaration alone, with no file to open as evidence. The [package sketch](../../../../../../../tests/e2e/package-board.ts) mixes actual folders and planned releases. A piece beyond the reach of another board's scan might be a running system.

On the [payments estate](estate-plan-390.jpg), select the two links between Portal and Gateway. [POST](post-390.jpg) and GET are different contracts on this one stretch. [Gateway to Hub](hub-390.jpg) comes from configuration. The author marked the crossing IPsec. What the configuration establishes and what the author supplied are distinct.

## What held still

For each of Gateway → Hub → Payments and Explorer → Generator → Engine, count every piece present in both directly connected sets at each step, including the pin and destination where they overlap. This gives 18 before/after pairs at each width. Measure centres in CSS pixels, rounded to the nearest pixel. Also test the actual topmost SVG hit on 19 evenly spaced interior points of each active drawn line, once from each end. Combining 8 groups on the estate and 21 in this repository gives 58 opportunities, or 1,102 points per arrangement per viewport. Two contracts on the same stretch count as one group here. This is a geometry check, not an estimate of how often a person succeeds.

| Arrangement | Same centres at both widths, out of 18 per width | Largest move at 1280 / 390 | Points reaching own line at 1280 / 390 | Groups with no reachable sample at 1280 / 390 |
| --- | ---: | ---: | ---: | ---: |
| Board | 18 | 0 / 0 | 876 / 741 | 0 / 0 |
| Plan | 18 | 0 / 0 | 1,027 / 900 | 0 / 0 |
| True scale | 18 | 0 / 0 | 953 / 743 | 0 / 0 |
| True scale with wide labels | 18 | 0 / 0 | 811 / 743 | 10 / 0 |
| Neighbours | 4 | 399 / 193 | 1,050 / 912 | 0 / 0 |

[Measurements](measurements.txt) cover Chromium at 1280 × 800 and 390 × 844, default orientation at rest, with reduced motion. On the physical board, a label can move even when its piece stays put. The largest such movement here was 7 px at 390. [An earlier draft](first-board-390.jpg) lost 13 of 58 direct links at that width and [counted](first-pass.txt) 24 text boxes touching text from another piece. The later [portrait view](repository-board-390.jpg) turns farther overhead, shows fewer subtitles and lets names lie to the side. It still leaves the thinnest pieces almost edge-on. This earlier result belongs to an abandoned study draft. It does not describe the shipped Explorer.

The measurement includes names and subtitles in the main piece groups. A wrapped name counts as two text boxes. It omits region labels, the miniature and conflicts between a line and a name. A zero count of touching text missed the wide labels' overlapping backgrounds entirely. Inspecting both these pictures and the actual wire targets is necessary.

I would carry the neighbour captions and overhead reading direction back into the existing board first. Neighbours makes it easier to point at long isolated lines, at the cost of moving almost every shared landmark when following a connection. The spread Plan separates the arcs better than True scale, at the cost of the authored proportions. Board preserves the landscape. The selection alone still leaves surprisingly little room to aim at some edges.

## Reproduce

Run from the repository root. The scripts read a frozen capture of both boards from `8f71b3acb`. To refresh from an already built pair of sites, run the optional last command, which overwrites `boards.js`. It uses the product's board reader, graph join, World Map model, projected shapes, role palettes and link encoder. The capture includes 15 pieces, 21 roads and counts for 2,064 references on this repository, and 7 pieces, 10 roads and counts for 44 on the estate. The study counts references in tests and source together, as the Explorer did at capture. Counts can change when files do.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/board-views
node "$study/portable.mjs" dist/board-views.html
node scripts/browser-lane.mjs --label board-measure --max-seconds 150 -- node "$study/measure.mjs"
node scripts/browser-lane.mjs --label board-journey --max-seconds 150 -- node "$study/journey.mjs" dist/board-views.html
TSX_TSCONFIG_PATH=./tsconfig.base.json node --import tsx "$study/pack.mts" dist/explorer
```

The [recorded journey](journey.txt) selected and reopened both directions at both widths in all three arrangements, checked grouped contracts, Back, a declaration and a keyboard selection, and made no network requests within the study. At capture four explicit outgoing links reopened the exact road in fresh profiles. After the correction the package study has no outgoing links. The journey accepts `--pictures=AI-Agent-Workspace/tmp/board-pictures` to save the states and `--site` to check the POST link against a running local Explorer. For the deliberately crowded comparison open the study with `#b=repository&m=plan&pins=explorer&scale=fixed`. The screen captured during a turn varies with frame timing.

This is an isolated design study. It uses the two examples' ranges and aspect ratios explicitly, a small SVG renderer and simplified routing. It omits the Explorer's unmatched openings, individual door rings, Built on, detailed inspector, authoring and user layout. Pill hit areas are small, the miniature is pointer-only, and the camera snaps to fit on a mode switch from a manual pan. Use the normal Explorer for a real board.

# Can you follow a connection from the page?

[Switch between the actual pages and screens](compare.html). Choose an example at the top right. Each picture opens at its captured size. All the PDFs linked below are browser output. The grids assemble untrimmed page renders in the order printed on the sheets.

## The earlier Flow examples

The owner [praised the five-file handout](../../../2026-12-15/2026-12-15.1.record.md#L1456-L1490) and [later asked for colour and print-shop sizes](../../../2026-12-16/2026-12-16.1.record.md#L752-L754). We copied the surviving December 15 files from `dist/Print/Isolate-*.pdf` and the December 16 set from `dist/VisualUnification/Print-*.pdf`. The December 15 files at those names were regenerated later that afternoon. We cannot identify them byte for byte with the drafts seen at 16:25. The [December 16 handoff](../../../2026-12-16/2026-12-16.1.record.md#L2884) names the colour poster and both Letter versions.

| Question | Surviving PDF | December 19 replay |
| --- | --- | --- |
| Which controller offers POST and where does the client use it? | [Letter](Dec15-Letter.pdf), [A4](Dec15-A4.pdf) | [Letter](Dec19-Letter.pdf), [A4](Dec19-A4.pdf), [36 × 24 in colour](Dec19-Gateway-Arch-D.pdf) |
| Does Get use PaymentsEnabled the way Post does? | [36 × 24 in colour](Dec16-Arch-D.pdf), [Letter colour](Dec16-Letter-Color.pdf), [Letter monochrome](Dec16-Letter-Mono.pdf) | [36 × 24 in colour](Dec19-Arch-D.pdf), [Letter colour](Dec19-Letter-Color.pdf) |

The [five-file view](gateway.txt) recreates the subject in the older Isolate link, with descriptions off. A browser with a fresh profile showed Flow active and ten routes. Both controllers have the same name. I can still distinguish them by folder and route, and trace the two lower lines to the middle file’s Internals. Letter still has room for notes. The smallest type measured 9.26 pt in the older Letter PDF and 9.37 pt now. The square offer marks lost their solid fill. They stand out less in monochrome.

The [comparison](comparison.txt) uses the actual December 16 link. Its Arch D pages still measure 2592 × 1728 pt each. PyMuPDF extracted identical text for each corresponding page. Positions changed. On the second page the line stops at the controller header and the caption attributes the evidence to Post. Both editions have a lot of white space below the drawing. These small examples teach something that a large chart may obscure.

## The two pins

Starting at 1366 × 768 with [the delivered view](../release/pins.txt), Fit gives [the owner’s picture](../release/pins-fit.png). The folder is one pin. The other two are `palette.ts` and `dom.ts`. In Structure, Show connections is off. The file pins retain their direct lines. In [Flow](flow.png) the toggle lights up. Pressing Fit again exposes columns of indistinguishable abbreviations. The two tall cards have row divisions but no readable row names. [December 18 Structure](structure-dec18.png) and [December 18 Flow](flow-dec18.png) show the same shape with fewer labels, outside the closed-folder trial.

| Same mouse journey on two snapshots | Structure, after Fit | Flow, after switching and fitting |
| --- | --- | --- |
| December 18, 2,101 files | 54 cards, 0 paths, 0.139674× | 54 cards, 250 paths, 0.123352× |
| December 19, 2,104 files | 54 cards, 40 paths, 0.139674× | 54 cards, 250 paths, 0.123352× |

Counts are SVG connection paths excluding bundle underlays. They are not counts of distinct file pairs. Opening Flow directly fit at 0.119996×. The comparison involves two snapshots with different scans. It cannot attribute every difference to one code change.

- **Structure.** [Four A0 sheets](structure-sheets.png) or [24 office pages](../printing/office-grid.jpg). On [page 19](../printing/sheet-19.png) the file name sits on a different sheet. The lines meet the card edge at the height of `MASK_KEEP`. They can look like uses of that row. Only `card-factory.ts` imports this name from `palette.ts` under `client/`. This is a risk of teaching the wrong relationship even though the endpoints are on the file.
- **Flow.** [The dialog](flow-notice.png) reports too many wires crossing a sheet edge on Arch D in either orientation and A0 landscape. The office presets exceed the 24-sheet limit. A browser print request made anyway produces just the message. We exported the [six Arch E landscape sheets](flow-sheets.png) and [ten A0 portrait sheets](portrait.png). The last Arch E sheet and last three portrait sheets carry folder outlines without a single file card. The dialog also predicts eight Arch E portrait sheets. December 18 refused every tested size for this Flow view.
- **Scope matters.** Releasing the folder still gives 33 files and 188 paths in Flow. A [file path](path.txt) between the two files fits on [one Letter sheet](Dec19-Path-Letter.pdf) or [one colour Arch D sheet](Dec19-Path-Arch-D.pdf). The drawing attributes five imports to Internals in `dom.ts`. That answers a narrower question and loses the neighbours the owner had accumulated.

## Repeat

The [replay](replay.cjs) uses the existing December 18 standalone `dist/VisualUnification/Repo-Dec18.html`, the December 19 `dist/Release-Ready/` snapshot and the 38-file sample from the verified Chromium bundles. Serve `dist/explorer` locally at `127.0.0.1:18742`. From the checkout run the following, after building the bundles outside the lane.

```sh
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/flow-on-paper
node scripts/browser-lane.mjs --label print-flow --max-seconds 240 -- node --import tsx "$d/replay.cjs" "$(mktemp -d)" comparison gateway previous previousFlow priorSwitch screenshot switched flow files one
```

[Recorded targets and results](results.txt) join the successful runs by subject. The [first attempt on Payments](first-miss.png) opened Share. [The December 18 toolbar](dec18-miss.png) also put the export button in a different place. Replays use the measured targets. After setting the options, Escape closes the popover and Chromium prints with the chosen paper size. No physical print was tested. [Small file hashes](SHA256SUMS) cover the PDFs here. [Large file hashes](large.sha256) cover the four local jobs in `dist/VisualUnification/Dec19-Flow/`. New runs include new PDF timestamps.

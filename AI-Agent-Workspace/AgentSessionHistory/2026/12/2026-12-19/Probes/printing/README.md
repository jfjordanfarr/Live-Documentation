# What survived the trip to paper

At 1366 × 768, open the [client folder](../../Screenshots/follow-a-file/start.txt), then the [two pins](../../Screenshots/follow-a-file/two-files.txt). Fit each. We printed the actual Explorer with Chromium and rendered every PDF page with PyMuPDF. These are PDF proofs. No paper printer was involved.

The two pins initially produced [a one-page refusal](before.png). The column with `palette.ts` had more wires than would fit when every label repeated the destination. Printing the neighbouring sheet once on crowded horizontal edges made the references fit. But [the 24 sheets](no-rows-grid.jpg) exposed [empty spaces beside the ports](no-rows.png). Fit had hidden the tiny row names on screen. Paper can show them at normal size.

When the names and badges returned, the map exceeded 24 sheets. An Entry badge at the top of a file reserved two lines for each symbol in the map. And we left a strip for page references on the outside edges with no neighbours. Only a symbol with a second line now needs extra row depth. Only shared edges take a strip. References still have full-sized type, including a suffix when a line crosses twice.

- [Sheet 9](sheet-09.png) shows `applyPalette`. Follow [sheet 15](sheet-15.png) to [sheet 19](sheet-19.png). Both carry the same ordered group, from R2 to R7, each pointing to a wire. Find `activePalette` at the foot of the latter.
- [The office grid](office-grid.jpg) includes the entire map. At the top there are several pages of wires. Some lower sheets have little more than a folder outline. Empty space keeps the row and column alignment for assembly. For a small handout, zoom in on the part you need first.
- [The colour poster](poster-grid.jpg) uses a 2 × 2 grid. The [unselected folder](folder.png) is the first sheet of a separate four-sheet office job.
- The Payments board [before](estate-before.png) could be read as having no connections. [Its footer](payments.png) now reports ten hidden connections. The repository board reported six. The footer and title were searchable, the board drawing itself was rasterized by Chromium in monochrome.

The “Different scan” notice [covered Size](covered.png). [The menu](poster-control.png) now opens above it. The [first folder print](uncounted.png) lost the file counts on shallow folders. On the [new sheet](folder.png), `views` shows 117 files and two directories.

## December 19, 03:20 UTC

In both PDF versions of the 40-wire example every one of the [59 card titles and 91 row names](shown.json) occurs at least as often as expected, counting whole lines returned by PyMuPDF `get_text()` with outer whitespace stripped. The list comes from the two-pin print layout. Each group starts with the card title. This checks the availability of the text. The sample pages above show some symbols cut by the page edge where the sheets join.

| Chromium output | Sheets | Bytes |
| --- | ---: | ---: |
| Folder | 4 | 402,399 |
| Office, 54 files and five closed folders | 24 | 15,822,984 |
| A0 landscape, same subject | 4 | 2,997,416 |
| Repository board | 1 | 141,272 |
| Payments | 1 | 169,235 |

The [hashes](printed.sha256) identify these particular PDFs in `dist/VisualUnification/Dec19-Print`. Subsequent exports include fresh timestamps. The paper selector predicted 24 sheets for Letter or A4, 20 for A3 and six for Arch D. I printed Auto and A0.

## Repeat

After building the bundles and serving `dist/explorer` locally, run the [comparison](proof.mjs) from the checkout root. It asserts that the address stayed the same. The [desktop preview](cancel/README.md) checks what happens when a person cancels at the browser dialog. The browser regression also compares the actual SVG paths with the on-screen wire paths and checks that every reference has a matching partner.

```sh
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/printing
out=$(mktemp -d)
node scripts/browser-lane.mjs --label print --max-seconds 100 -- node "$d/proof.mjs" http://127.0.0.1:18741 "$out"
```

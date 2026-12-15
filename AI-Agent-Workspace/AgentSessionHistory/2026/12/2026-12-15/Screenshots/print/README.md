# Print a 2D Local Map

The owner [wanted to hand a colleague a piece of the map to mark up](../../2026-12-15.1.record.md#turn-27-2026-12-15t160044z) and [liked the Letter and A4 examples](../../2026-12-15.1.record.md#turn-32-2026-12-15t162512z). The [choice of port shapes is still open](../../2026-12-15.1.record.md#turn-33-2026-12-15t164751z). These sheets explain the current convention in ink.

The **printer beside Share** opens the normal browser print dialog. Pan and zoom to choose the part you want. Any file touching the edge prints in full. **Fit current scope** first for the whole board. The button gives a page count for larger maps. The browser's Print menu goes directly to preview. Ctrl/Cmd+P still goes to search.

![The two PaymentsController.cs files occupy separate folders, with GatewayClient.cs between them](Map.jpg)

## Five files, two namesakes, one sheet

Look for **Post** in the bottom controller. Its route and its symbol can both be read. The identically named file on the right belongs to Portal. The dashed circle at Internals marks a use at file level. Ten visible file and symbol routes follow their original paths. The sheet drops the controls, shading, descriptions and tiny cells. It keeps folded rows folded.

![A Letter sheet printed from the dark Isolate view](Isolate-Letter.png)

| A4 | Mirror | Connections hidden |
|---|---|---|
| ![Same files on A4](Isolate-A4.png) | ![Roles stay attached to their rows when the page reads the other way](Mirror-Letter.png) | ![The mirrored view keeps its five outlines and no wires](Quiet-Letter.png) |

[PDF measurements](audit.json) from Chromium on Linux with background graphics disabled. Each is a single landscape page. The smallest type in these samples measured 9.26 pt on Letter and 9.75 pt on A4. The words are selectable. No embedded pictures, overlapping word boxes or words outside the page. This checks the generated pages at default scale. A printer driver can apply a different scale. No physical print or other browser engine tested.

## Cancel and continue

| Chromium on a virtual desktop | After Escape |
|---|---|
| ![The real Save to PDF preview with one sheet](Dialog.jpg) | ![The original dark view with its sidebar still open](After.jpg) |

The first preview briefly crossed the narrow-screen threshold. It folded the sidebar and left all five cards displaced 212 pixels. A headless save alone had missed that. Now the Explorer responds to the screen width while navigating and ignores those changes during print. The second headed run checked the actual before and after events, all five rectangles, the sidebar, removal of the temporary drawing and Ctrl+P. The local recording is `dist/Print/Print.webm`.

### Making room for Print

![Both search fields, Share and Print on one row at 900 pixels](width-900.png)

The old keyboard and layout tests caught two changes. Tab visits Print after Share on the 2D map. At 900 pixels the two fields now fit on one row even with navigation open. The [test for a growing header](../../../../../../../tests/e2e/local-map-learning.spec.ts#L56) needs an 800-pixel window to exercise the same move. It still demands that the header grows and the original title stays visible at its previous horizontal position. The [width checks](../../../../../../../tests/e2e/print-map.spec.ts#L123) cover both arrangements down to 320 pixels.

The [static visual audit](static-audit.json) also passed all 19 checks across six repository views. The local screenshots it names are under `dist/Print/static-audit/`.

## Cropping, closed folders and large boards

| A 390-pixel screen | Edge cards kept whole |
|---|---|
| ![Only the middle file is fully in view](Crop-source.jpg) | ![The two models and lower controller graze the screen, so the result has four cards and lines continuing past the crop](Crop-1.png) |

Corners show where the drawing ends. A card that just grazes the view can add quite a lot. Use preview to check the exact area before making a physical copy.

![The estate root with three files and six closed folders](Root-source.jpg)

| First sheet | Second sheet |
|---|---|
| ![Closed folders include counts, and dashed connections run on to the second sheet](Root-1.png) | ![The same lines arrive at Portal and the solution file](Root-2.png) |

On large views a repeated strip lets the reader match continuations. Turns in the wires, the places where the lines meet and the order of files come from the existing drawing. The sheet can use different horizontal and vertical scales. A file taller than a sheet can span several. The button asks for a smaller area above 24 pages. The menu explains the same limit in preview.

![The repository's history queries with 16 files](Repo-source.jpg)

| First attempt | Revised layout |
|---|---|
| ![Fifteen pages including sheets with little besides the ends of lines](first.jpg) | ![Eight pages at four across by two down](eight.jpg) |
| ![Packages and src collided at the top](overlap.png) | ![Folders use the actual label positions and the next file fits](Repo-1.png) |

The map had already found room for both names. The first drawing ignored that by labelling the top edge of each folder. When the labels were moved back, a PDF text check on sheet three caught a second problem. The crop was pulling the earlier name onto an unrelated card. It now keeps the name where it belongs. The smaller lettering on the screen does not set the size on paper.

![Third sheet with queries.ts and its neighbouring files](Repo-3.png)

[Eight source views](study.json) produced [18 Letter sheets](boards.json), including two Structure sheets. The root had 12 visible connections, the repository view had 94. For each source path we looked for the same path data on the printed sheets. The comparison checks geometry present before clipping, with the thicker shared underlay excluded. It cannot establish that a human can follow every printed line. The PDF check uses intersections wider than 1 point and taller than 2 points between distinct extracted word boxes. It found none. The crowded group beside queries.ts is still difficult to follow.

## Repeat locally

Run from the repository root with the usual build and a repository scan. The archived [link maker](link.mts) and [checks](check.mts) use the same client and print events as the Explorer. The copy of the estate used here has 38 files. The larger sample uses a 2,015-file snapshot. Later scans may lay it out differently.

```bash
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Screenshots/print
sample=tests/integration/programs/csharp/estate
mkdir -p dist/Print/Boards
npm run live-documentation:generate -- --workspace "$sample" --stored-form "$PWD/dist/Print/Estate.fpk"
npm run live-documentation:visualize -- --workspace "$sample" --from-stored-form "$PWD/dist/Print/Estate.fpk" --single-file dist/Print/Estate.html --read-only --board board.md
npm run live-documentation:visualize -- --workspace . --from-stored-form .live-documentation/scan.fpk --single-file dist/Print/Boards/Repo.html --read-only
npx tsx "$p/link.mts"
node scripts/browser-lane.mjs --label five-files --max-seconds 120 -- npx tsx "$p/check.mts"
node scripts/browser-lane.mjs --label paper-sizes --max-seconds 220 -- npx tsx "$p/study.mts"
node scripts/browser-lane.mjs --label print-preview --max-seconds 90 -- npx tsx "$p/dialog.mts"
python3 "$p/measure.py"
```

[study.mts](study.mts) saves comparison PDFs. [dialog.mts](dialog.mts) uses Xvfb, ImageMagick and Python Xlib on a private display to open and cancel the real dialog. Set `FFMPEG` to an executable with X11 capture to record it. [measure.py](measure.py) uses PyMuPDF to inspect selectable text and render the pages. Those inspection tools are separate from the Explorer.

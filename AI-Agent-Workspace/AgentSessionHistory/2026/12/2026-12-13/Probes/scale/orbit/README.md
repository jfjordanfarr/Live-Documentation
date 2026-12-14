# Can the outside tell us how many windows a system needs?

The owner [asked for a quieter comparison](../../../2026-12-13.1.record.md#turn-20). The scenery in [Sky](../README.md#what-casts-a-shadow) had no source in the scans. Here the three separate projects float above a bare plane. A shadow helps locate a volume. Its area has no scale for cost, risk or importance.

**Open `dist/Scale/Orbit.html`.** Go from **Fixed** to **Sized** and then **Radial**. The offers, depth per reference and camera stay the same. The last two share a spacing rule. Drag to turn all three at once. Select a window, column or project name for the evidence. On a narrow screen switch projects without changing the angle.

## Two different quantities

Above the rim each window marks one offered kind and name. A window can have no known caller. An offer repeated in several places gets the representative file chosen by the board. The [other experiment](../../windows/README.md) has real apertures for matched calls and a live room behind the wall. This comparison uses markers and keeps the three projects separate.

Below the rim every distinct pair of file and label contributes the same volume. **By manifest** counts the labels per file. **By label** counts the files naming that label. The [independent check](../evidence/README.md) matched the file and name of every pair shown. They include assembly references, dev tools and package requests. They cannot tell us what was installed, what ran, or any indirect dependencies. The withheld DNN connection has no name and contributes no volume.

| Scan | Offers | Faces around the rim | Rows | Manifests | Labels | References |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| DNN | 51 | 5 | 3 | 85 | 252 | 1,026 |
| Bitwarden | 1,632 | 24 | 17 | 29 | 110 | 133 |
| WebsitePanel trunk | 542 | 14 | 10 | 69 | 55 | 384 |

## Which changes are legible?

[Fixed](fixed-front-1366.jpg) squeezes the same offers onto equal boxes. [Sized](square-front-1366.jpg) changes the box to fit its rows. [Radial](radial-front-1366.jpg) also varies how many walls there are. With the [SQL views filter](views-1366.jpg) the numbers are 6, 73 and 4. Look for a hexagon on the left and a square on the right. The filter asks what shape the visible offers would make by themselves. Reshaping a system when highlighting a few calls would cost the reader a landmark.

The change from Fixed to Sized tells me more than the change to Radial. DNN shrinks above the rim and keeps its broad base. The regular polygons make it easier to turn the two busy walls at a steady pace. At this distance both read as drums. Counting faces is impractical. It would also be a mistake to erase the [kind chosen by a board author](../../../../../../../../docs/architecture/boards.md) just to obtain even spacing.

Try comparing [manifests](radial-below-1366.jpg) to [labels](labels-1366.jpg) from below. WebsitePanel looks like one spike when grouped by name. Three labels account for it. All 69 manifests in the comparison name System, System.Data and System.Xml. Group by file and the longest column drops to 23. The [longest DNN column](manifest-320.jpg) under that rule belongs to Dnn.React.Common with 52 entries. Bitwarden's Core project has 46. Switch back to labels and its most repeated name occurs in only four files. The order around the centre carries no meaning beyond packing. Occlusion makes volume difficult to compare by eye.

## What if we cannot see the source?

The [owner’s verdict](../../../2026-12-13.1.record.md#turn-21) was to keep a system recognisable as it grows. A scheduler or a cloud service can have [known inputs and outputs](../../../../2026-12-11/2026-12-11.1.record.md#L879) even when the reader has no access to its source.

The [repository board](../../../../../../../../board.md) makes both limits on sizing easy to reproduce. Run `npm run -s live-documentation:board -- --json` after generating the scan. These counts come from the reader at `46e59a856` and will change with the checkout.

| Piece | Shape in the legend | Scanned files | Primary offers | Other evidence |
| --- | --- | ---: | ---: | --- |
| live-documentation | cube | 2,002 | 0 | 197 incidental offers in examples |
| github-pages | sheet | 0 | 1 | Two declared connections. The browser names the download address. The deploy action names only the site. |

A rule based on offers alone would shrink the repository. A rule based on files alone would shrink the service. A useful next test is to follow the download to the site, recognise the deployment connection there and see why the source opens only on the repository. The [current Explorer](../../../../../../../../packages/explorer/src/client/views/worldMap/controller.ts#L2322-L2334) pins a piece without a folder when asked to enter it. The [six shapes](../../../../../../../../packages/explorer/src/client/views/worldMap/layout.ts#L31-L49) still have fixed dimensions. The trial leaves the product unchanged.

## How the shapes are made

The [layout](shape.mjs) uses regular prisms. For up to eight offers there is one row, with a square for zero to two and one face per offer for three through eight. For larger numbers round the square root of the count divided by 5.6 to choose the row count. That aspect ratio, the minimum footprint and a maximum of four windows across a radial face are choices for this trial. Choose the smallest number of faces that can hold the result, at least three. Spread the remainder around the perimeter. Adjacent panes have equal spacing along a given row on one face. Angular spacing at a corner can differ. Each face carries at most one more offer than any other.

The [fit check](fit.mjs) tested all counts from zero through 2,000 plus 8,191 and 10,000 for all three layouts, 6,009 cases. It checked clearances, count and balance. The [three measured examples](fit.tsv) also keep the sum of column depths unchanged. The floor extends just far enough to carry the wider group where needed. The [offline replay](check.cjs) looked for collisions and horizontal overflow in [45 views](visible.tsv) and compared [all the retrieved names and paths](rows.tsv) to the scan tables, both ways round at five widths. An early tap on a window opened a list just before the same gesture chose a second item in it. Opening on click fixed the selection at the same coordinates. A [phone](radial-front-390.jpg) shows one project at a time. Individual windows can be very small. Use the name above them to reach the complete lists. Touch was emulated in Chromium.

## Repeat

First follow the [source check](../evidence/README.md#repeat) on the repaired reader, keeping its shell variables and output directory. The client is packaged with its data. The earlier inputs with the withheld row also build the same page when paired with the original category table.

```bash
o="$p/orbit"
node --import tsx "$o/build.cjs" "$out" dist/Scale "$out/categories.tsv"
node "$o/fit.mjs" "$out" > "$out/fit.tsv"
node scripts/browser-lane.mjs --label orbit-check --max-seconds 270 -- node --import tsx "$o/check.cjs" "$out"
for name in fit visible rows; do cmp "$o/$name.tsv" "$out/$name.tsv"; done
node scripts/browser-lane.mjs --label orbit-film --max-seconds 260 -- node --import tsx "$o/film.cjs" "$out/film"
cat "$out/film/"*.jpg | "$HOME"/.cache/ms-playwright/ffmpeg-*/ffmpeg-linux -loglevel error \
  -f image2pipe -c:v mjpeg -framerate 25 -i pipe:0 -an -c:v libvpx -b:v 3400k \
  -deadline realtime -cpu-used 4 -threads 2 -pix_fmt yuv420p "$out/Orbit.webm"
```

The [425-frame recording](film.cjs) switches to Sized at 1.4 seconds, Radial at 3 seconds, and grouping by name at 8.44 seconds. The last switch filters to SQL views and back. This is a stepped recording with deliberate holds. It gives no measure of live frame rate.

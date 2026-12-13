# Can I follow the wire all the way to the file?

[December 13](../../2026-12-13.1.record.md#turn-4) · Unpack `dist/Through.zip`. **Compare.html** opens on the reply at 2.69 seconds. Scrub both films together. Choose **Both rooms**, then **Request**. **Explore.html** opens the same scan for free exploration. **Start.html** has the guided trip. These are offline studies built on the [earlier Payments comparison](../quiet/README.md).

## No itinerary

The owner [wanted to see someone find their way](../../2026-12-13.1.record.md#turn-6). We opened [all seven interiors](visit-board.jpg) in the 38-file Payments scan with no chosen subject. At that distance I can see where the files cluster but cannot read an operation from the cluster.

A fresh agent got the offline board at 1366 × 720, screenshots, a mouse and this question, with search disabled.

> Which file at the gateway would I look at to see how a customer retrieves an earlier payment, and how did you find it?

1. Click [gateway](01-gateway.jpg). Look under **offers** at the lower edge of the panel. The visitor used the payment ID in `GET api/payments/{paymentId}` to distinguish retrieval from posting.
2. Click [Get](02-get.jpg). The heading identifies `Gateway/Controllers/PaymentsController.cs`. The visitor could see its caller and could not tell how the customer initiated the request. The route is cut short on this row.
3. The upper-left arrow [returned to the panel](03-back.jpg). The visitor closed it and tried Reset layout by mistake. Fit restored the framing. A click on empty space [left the roads visible](07-blank.jpg).

Those were the visitor's [seven actions](visitor.txt). The pictures here come from [replaying them](visitor.cjs). The panel looks the same on return but the images differ at the byte level. Root added one more click on [Clear](08-clear.jpg). Four road groups became zero. That control already looked pressed. In this study it both indicates the current layout and clears connections previously revealed by selecting pieces. Fit controls the camera. Reset layout acts on manually placed pieces. Try separating the action from the indication of state.

The task supplied the name gateway. This result says little about finding the system unaided or the value of showing the interiors. Repeat with the [support question](../lookup/README.md) without naming a system. Compare Frost with clearing just the chosen system and with showing every interior.

### Following a door instead

[Root’s separate visit](visit.cjs) pointed at Portal and then Gateway’s two small square openings, [GET](visit-door1.jpg) and [POST](visit-door2.jpg). The camera held still. The wire lands at a different square and reaches the same two files. Only a single road with one unambiguous file pair gets [the extension into both rooms](explore.ts). When an opening has several possible roads, the ordinary board remains available to choose one. An association between two files proves nothing about which method reads a setting.

Click the second opening, choose **open Post in Local Map**, then use browser Back. The [Local Map](visit-local.jpg) uses the normal jump. The first visit came back with the pair framed but the pin gone. [The free copy](free.patch) now starts with the existing Way Down option to carry the question. On a clean profile [Back restores POST](visit-return.jpg), its panel, the same wire and both names. Saved preferences can override this trial default.

## Through both rooms

The [previous measurement](../quiet/README.md#what-changes-across-the-glass) checked alignment where the two views overlapped. Its wire stopped at a port. The port itself grew into a round or square mask across the screen. Both problems survived the test.

The [revised crossing](room.patch) moves the visible walls out of frame. The [two pictures](crossing.ts) on the board come from the same WebGL renderer as the rooms we visit. We reuse that renderer. The small role marks stay on the chosen road. One stroke joins the two files through those marks while the other interiors stay quiet. The camera pauses on the pair as a marker follows the road. The caller and service keep their roles in both directions.

[Leaving](leaving.jpg) · [Both rooms](together.jpg) · [Entering](entering.jpg) · [Phone](phone.jpg)

The first pass [crossed a filename](label.jpg). Names now sit above the endpoints during the hold. On a narrow screen each name carries its system above the filename, clearing the road on the reply too. The inner chamber outline is still visible within each outer wall. The far endpoint leaves the screen in close-up. The line changes shape quickly as the card folds. The shot uses a projected board during the crossing. It cannot yet show an arbitrary view from inside a room. The itinerary and reply are authored from the example source. This is no measurement of live traffic.

### What the film tests cover

[The probe](watch.cjs) steps the browser clock between the two card folds at steps 3 and 20. It checks that the expanding mask is absent, the file IDs and POST road are correct, both joins meet their port centres within one CSS pixel, and the stroke has full opacity. It samples rendered JPEG colour roughly once per pixel along the onscreen stroke, excluding the nine pixels around each port and the viewport rim. A point counts if a pixel in its 3 × 3 neighbourhood is within 92 RGB units of a role colour. A nearby mark could satisfy that check. Human recognition and the folds need separate judgment.

| Capture | Frames per direction | Both files and both ports in view per direction | Misses, both directions | Longest consecutive miss |
| --- | ---: | ---: | ---: | ---: |
| [1366 × 640, every 32 ms](desktop.tsv) | 172 | 88 | 127 of 160,012 | 1 sample |
| [390 × 844, every 80 ms](phone.tsv) | 69 | 28 | 4 of 63,043 | 1 sample |

Columns are step, frame, phase, both ends in view, opacity, two join errors in pixels, sample counts inside Gateway, between ports and inside Portal, missed counts in the same order, then the longest run of misses. The [player](compare.js) aligns the start and end of the crossings. The new recordings have 274 frames each and the previous ones 258. Only the middle span needs stretching. [Controls](compare.cjs) ran offline at both widths.

The films retain the inspection pace. Twice on desktop the slow walkthrough ran out of the replay’s 9.5 seconds entering Hub. [The interactive copy](pace.patch) shortens the two folds and approaches while keeping the time spent following the marker between the rooms. With the original checks, [both trips](journeys.tsv) reached all 23 stops and returned through the same five pairs of doors. Crossings took 6.80–7.15 seconds on desktop and 6.66–7.01 on the phone. That is still long for a frequent action.

## Reproduce

Build [Quiet](../quiet/README.md#reproduce) first. Run from the repository root with ffmpeg on PATH or use the binary in the Playwright cache. Use a clean browser profile. Keep the earlier films for the comparison.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
d=AI-Agent-Workspace/AgentSessionHistory/2026/12
p="$d/2026-12-13/Probes/quiet"
h="$p/../through"
j="$d/2026-12-12/Probes/journeys"
out=$(mktemp -d AI-Agent-Workspace/tmp/through-XXXXXX)
dest=dist/Through
mkdir -p "$dest/Previous" "$out/visitor"
cp -r dist/Quiet/{Lookup,Branches.html,Depth.html,Journeys.html,Sun.html,Moon.html} "$dest/"
cp dist/Quiet/{Request,Reply}.webm "$dest/Previous/"
cp "$h/Compare.html.in" "$dest/Compare.html"
cp "$h"/{compare.css,compare.js} "$dest/"
node --import tsx "$p/build.cjs" "$out/Film.html" glass film
node --import tsx "$p/build.cjs" "$dest/Start.html" glass through
node --import tsx "$p/build.cjs" "$dest/Explore.html" glass explore
function followPayment() {
  node scripts/browser-lane.mjs --label through --max-seconds 290 -- node --import tsx "$@"
}
followPayment "$h/watch.cjs" "$out/Film.html" "$out/movie" 1366 32
followPayment "$h/watch.cjs" "$out/Film.html" "$out/phone" 390 80
for step in 3 20; do
  title=Request
  if [ "$step" = 20 ]; then title=Reply; fi
  cat "$out/movie/$step"-*.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 31.25 -i pipe:0 -an \
    -c:v libvpx -b:v 4000k -deadline realtime -cpu-used 5 -threads 2 -pix_fmt yuv420p "$dest/$title.webm"
done
for width in 1366 390; do DESKTOP_HEIGHT=640 followPayment "$j/trip.cjs" "$dest/Start.html" "$out/trip" "$width" skins; done
followPayment "$h/visit.cjs" "$dest/Explore.html" "$out"
followPayment "$h/visitor.cjs" "$out/visitor"
followPayment "$h/compare.cjs" "$dest" "$out"
```

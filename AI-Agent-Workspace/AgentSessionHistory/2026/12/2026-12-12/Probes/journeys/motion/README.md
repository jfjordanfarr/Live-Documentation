# Which outline can travel with a file?

Try **Where does a payment go?** in `dist/Passage/Folders.html`. At step 3 find `GatewayClient.cs` on the middle card and follow it up past `Portal/Services` to **Portal**. The small dots are immediately **under** that heading. Press Next. At 20 follow the same crossing back. All the live comparisons start in World with **3D group skins** on. The [earlier brief](../README.md) still opens with them off.

For a close look, `dist/Passage/Scrub.html` replays four one-second passages captured at 1100 × 800. Drag the picture or step with the arrow keys. Switch with 1, 2 and 3. Space plays back and forth. The pictures show the map between the controls. The return is a separate recording. The live page has the whole journey and the interactive cards.

## Where did the dots go?

Correction on December 12 after [Turn 47](../../../2026-12-12.1.record.md#turn-47) and [Turn 48](../../../2026-12-12.1.record.md#turn-48). Both `Walk.webm` and `Short.webm` show the full crossing **with all eight dots moving**. In the latter I had already zoomed out. The height test below explains where those files start when the dots are hidden. It cannot explain the owner’s experience of those two clips. [The matched recordings and a different approach](../depth/README.md) follow the controller and its connection at the same speed.

[Turn 46](../../../2026-12-12.1.record.md#turn-46) challenged the claim that a reader could see all eight. In `dist/Passage/Cells.html`, choose **Where does a payment go?** Press the right chevron alongside the counter twice. At **3 / 23** look above `GatewayClient.cs`, one folder above `Portal/Services`. Press the same chevron again. The movement starts on departure from step 3, before the camera reaches World. The 3D button and the Isolate button take different actions. With reduced motion the journey skips this animation.

[An ordinary visit](walk.cjs) to the same HTML from disk produced three quite different pictures. The route strip takes the same amount of space. The camera centres the card. In the shorter window that puts the heading above the top of the map. The [drawing](cells.patch) only matches a dot that has a visible starting position and a corresponding projected sphere. In the rightmost picture **none** of the eight get that motion. The three crops show 1280 × 800, 1440 × 735 and 1366 × 640, in that order.

![Portal and the dots in full view, under the edge of the route strip, then gone.](heights.jpg)

To see it on the shorter screen, stay on **3 / 23** and press **−** at bottom left twice. In the recording `Short.webm`, this brings the highest dot centre from y = 117 to 192, past the map edge at 151. Press **›** beside the counter. All eight now participate. Dragging an empty patch of the map down also worked without shrinking the text. This is a problem with automatic framing. Before relying on a group to explain motion, the camera needs to show where that group starts.

[Window checks](counts/windows.tsv) count the dots used in each fold, distinct from the 17 named cells elsewhere in the entire 2D drawing. Window dimensions here are the browser content area in CSS pixels. At 1920 × 1080 one of the two Gateway dots also takes part. At 1280 × 800 neither does. These measurements came from ordinary clicks and the page's own clock. The [scrubber](scrub.cjs) uses a stepped clock and captures the same instant in three versions. The [player](scrub.js) starts at 480 ms in Folders. Choose Cells and drag all the way left for the start. Its [offline check](player.cjs) includes the 384 images and the controls at four sizes.

In the same directory as the pages, `Walk.webm` shows the whole window and the clicks at normal speed at 1280 × 800. The gold circle is the pointer. At 14 s it points at the group. At 16 s the dots spread. [Portal.webm](closeup.bash) magnifies a fixed region at one-fifth speed from the 1100 × 800 recording. The first frame has a box around the dots. It cuts from departure to the return leg. Some dots overlap the selected sphere on their way down. Even in slow motion I lose track of which is which.

## Two questions in one picture

[Turn 45](../../../2026-12-12.1.record.md#turn-45) asks whether Structure and Flow could come together to make the transition convincing. On this particular journey [the two ends already use Flow](../journey.patch#L22). The [3D study room](../journey.patch#L1291) takes **every file in the board piece**, including disconnected files. The path gives just twelve files their own cards in 2D, across six systems. Their enclosing folders are real, even in Flow. The Linked skin around the system’s internal connections has already dissolved by the time the cards appear.

The surprise is how much of Structure we already have in that 2D path. We can account for every file in the rooms we enter.

| Board piece | In the 3D room | 2D cards | Other files shown as cells in folder headings |
| --- | ---: | ---: | ---: |
| Portal | 11 | 3 | 8 |
| Gateway | 5 | 3 | 2 |
| Hub | 4 | 1 | 3 |
| Payments | 6 | 3 | 3 |
| SQL Server | 2 | 1 | 1 |
| Oracle | 1 | 1 | 0 |
| Total | 29 | 12 | 17 |

We compared the complete file paths behind the rendered cards and named dots against the union of those six pieces from the embedded scan and board, at 1280 and 390 px. All 29 matched exactly once at both widths. This counts the entire drawing, including the part outside the frame. The estate has 38 files. The Contracts library and three files at the root are outside this trip. On larger folders an [unnamed dot](../../../../../../../../packages/explorer/src/client/views/localView/card-factory.ts#L1005) can stand for several files. It cannot tell us which sphere to follow.

### Follow the other files

![At the same four instants, the file alone, then all the dots, then the outer boundary.](folders.jpg)

Top to bottom, three versions of the same departure. In **Filename**, eight little marks disappear with their folder, and the room reveals other files somewhere else. In [Cells](cells.patch), the eight take off from the heading. In [Folders](rim.patch), those moving files push the boundary out with them. The outline in the bottom row gives the eye something larger to follow. Its hard corners and the speed at which it changes direction still bother me.

Carry one ancestor of the selected file, the widest folder whose files all have a place in both drawings. At 1280 × 800 Portal qualifies here. Two files fall outside the 3D camera’s depth range on the next step. Only `Gateway/Controllers` qualifies. The incoming view has a much smaller outline around just the controller. The boundary fades into the room. There is no attempt to turn a folder into the Linked skin. If we cannot place every file or the outline would catch a foreign file, we leave it out.

[The first outline let two dots escape](escape.jpg). We had interpolated between the two end shapes. The second draws one convex hull around the shrinking folder and the moving children on each frame. [A check of the canvas paths](check.cjs) on the outward and reverse crossings finds 5,376 projected file centres over 768 frames at 1280, 1100 and 390 px. At each 16 ms step every centre was on the expected side. The test checks geometry, including frames when an outline is transparent. This measures neither the visibility of a particular dot nor the ability to distinguish two dots that cross.

Why carry Portal and skip the smaller Services outline? Give `GatewayClient.cs` a rim 16 px out when the card has become a disc. The centres of `PaymentRequestModel.cs` and `Default.aspx` both enter that space at [1280](counts/1280-services.json) and [390](counts/390-services.json). `Default.aspx.designer.cs` just touches it at desktop width. The first 32 ms sample missed one of the two intruders on the phone. [The identities](counts/1280-membership.json) come from comparing the drawing with the board in the embedded scan.

### A single pin in the regular Explorer

![Pinned PaymentsController in 2D and 3D, Flow on the left and Structure on the right, each after Fit.](pin.jpg)

[One pin](pin.txt), [replayed with Fit](pin.cjs) in the ordinary Explorer. The two 2D layouts show the same six cards. In 3D Flow, two of the six files share the Contracts bubble. In 3D Structure the controller has just its parent directories for company. Switching back from there lands on 2D Flow, since each perspective remembers its own choice. The more consequential difference between the bottom pictures is which files qualify to appear.

### Why a folder can survive a change in shape

The [history of membranes](../history.md#what-did-a-membrane-enclose) distinguishes the old documentation convention, directory outlines, hidden groups and the trial’s Linked skin. Follow the owner's questions across those names.

- [November 2025](../../../../../../2025/11/2025-11-24/2025-11-24.md#L1317) asks for linked directories to be close with children still inside their parents. [February](../../../../../02/2026-02-24/2026-02-24.1.md#L2084) considers wrapping a detected cluster instead.
- On [October 2](../../../../../10/2026-10-02/2026-10-02.1.record.md#L919), shared folder outlines during symbol pinning came closest to fusing the concepts. [Ten lines later](../../../../../10/2026-10-02/2026-10-02.1.record.md#L929) the missing directory in the 2D to 3D transition was already the objection. [Later that day](../../../../../10/2026-10-02/2026-10-02.1.record.md#L1085) the owner saw why drawing the whole folder over each 3D cluster would fail.
- On [October 14](../../../../../10/2026-10-14/2026-10-14.1.record.md#L195), having both directory hubs and references pull on the layout gave less organization than expected. [Seeing the wires over the tree](../../../../../10/2026-10-14/2026-10-14.1.record.md#L241) sounded promising. By [November 22](../../../../../11/2026-11-22/2026-11-22.1.record.md#L1409), the owner found this difficult to read.
- On [November 15](../../../../../11/2026-11-15/2026-11-15.1.record.md#L231) the owner chose Cells for closed folders partly to teach this change in perspective. [The next day](../../../../../11/2026-11-16/2026-11-16.1.record.md#L469) they wanted little cells where “+11 files” had been. Those are the dots that can move here. [November 18](../../../../../11/2026-11-18/2026-11-18.1.record.md#L1876) allows groups to form and break as the reader takes new hops.
- [November 22](../../../../../11/2026-11-22/2026-11-22.1.record.md#L1338) distinguishes positioning from revealing wires. [December 4](../../../../2026-12-04/2026-12-04.1.record.md#L78) asks for matching buttons. [Regrouping just the current neighbours](../../../../2026-12-05/2026-12-05.1.record.md#L181) earned [approval after use](../../../../2026-12-06/2026-12-06.1.record.md#L102). The [fixed workplace layout](../../../../2026-12-07/2026-12-07.1.record.md#L210) benefits from revealing wires as you go. The [scale warning](../../../../2026-12-07/2026-12-07.1.record.md#L433) matters before applying it to thousands of files.

### When does the group really change?

[Run the existing community algorithm](groups.cjs) on the largest connected component of each complete file graph in the December 12 brief. This is a comparison with the grouping at scan root in 3D Flow. The guided room itself uses no community detection.

[Results](groups.txt) show three Gateway cards in **three different communities**. Its controller groups with the portal client, its proxy with the hub implementation, and its configuration with the settings. The three files under `Portal/Pages` split across two communities. In the repository scan, among the 1,101 members of the largest component, 61 immediate parent directories have at least two members. 34 of those directories split across communities. All eight communities span several directories. Filters or changes to the scan can change that partition.

A stronger unification would give a folder the same children from either perspective. Keep the file IDs while changing how children are presented as dots, cards or spheres. Let references shape placement in Flow. Reaching a new set of files, or explicitly asking to regroup by connectivity, can change which boundary we see. A change of camera alone gives us no reason to reassign a child. Both arrangements still have a use.

## What the earlier timing change bought

[Turn 44](../../../2026-12-12.1.record.md#turn-44) liked World and found the switches fast. The [production transition](../../../../../../../../packages/explorer/src/client/views/perspectiveTransition.ts#L216) normally takes 1.4 s. The first study shortened that to 440 ms. In the [existing phase order](../../../../../../../../packages/explorer/src/client/views/perspectiveGeometry.ts#L74), that left 97 ms for all levels of folder to fade, then 132 ms for the card. The folder disappears completely before the card starts to shrink.

| Offline page | Fold duration | Largest name step | Largest change at the room | Largest change anywhere in fold |
| --- | ---: | ---: | ---: | ---: |
| First.html | 440 ms | 24.4 px | 86.36 | 86.36 |
| Time.html | 1,000 ms | 10.9 px | 86.37 | 86.37 |
| Start.html · follow the filename | 1,000 ms | 13.6 px | 2.06 | 13.56 |
| Cells.html · carry the other files | 1,000 ms | 13.6 px | 2.06 | 13.56 |
| Folders.html · carry their folder too | 1,000 ms | 13.6 px | 2.06 | 13.54 |

[Four handoffs per version](changes.tsv). The name step measures the maximum displacement of its centre over 32 ms **only during travel with the card fully folded**. The earlier drawings hide the name for part of the fold. Image change is mean absolute difference in greyscale values, on a scale from 0 to 255. [The calculation](changes.cjs) uses the middle 1100 × 550 px of each JPEG from y = 160, reduced to 110 × 55. The join is the pair of frames either side of the change from real room to transition drawing, or back. These are checks for sudden changes. They cannot tell us whether someone understood the motion.

![At the same four instants Gateway vanishes in the top row and remains visible in the bottom row.](threshold.jpg)

In [the revised drawing](room.patch), the [filename travels from its actual title](filename.jpg) into the 3D label. The folder name stays readable when the layout is mirrored. The original phases run over 800 ms. At 752 ms the moving files have reached their destinations and the blend into the lit room begins. It lasts 248 ms. The name moves slightly faster than in the timing-only control. The nominal cost of two longer folds is 1.12 s per system crossing. The 820 ms board pan, 510 ms look and 820 ms aperture movement stay as they were.

[Visits](visits.tsv) record all 23 stops of Start at 1280 and 390 with motion, then 320 and 390 with reduced motion. All selected titles fitted. The ten crossings traversed the expected doors in reverse order on the return. Escape during entry, departure and arrival left the requested card accessible. [Compare.webm](replay.bash) plays the four changes between cards and room at about half speed. It omits the World travel in between. The [original tour](../README.md) covers the evidence for the trip, including the authored return and the limits on inferring traffic.

The [Folders trip](counts/tour.tsv) visits all 23 stops at 1280 × 800 and 390 × 844. Its [canvas observer](observe.cjs) compares the filled path with each projected centre. On frames with a folder and a path alpha over 0.01, 5,237 comparisons on desktop and 4,826 on the phone gave the expected inside or outside answer. Includes entry, the return and the separate Hub question. Some transitions, including `PaymentService/App.config`, have no complete folder to carry. The fold does not enforce a fixed count of outlines.

## Repeat

Use [the same original builds](../README.md#repeat) including `dist/Branches/Estate.html` and `dist/Branches/Repository.html`, ImageMagick, and ffmpeg with libvpx. The WebMs and the self-contained replay go beside the live comparisons, outside Git. Run from the repository root.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/journeys
m=$study/motion
out=AI-Agent-Workspace/tmp/check-travel
dest=dist/Passage
mkdir -p "$out" "$dest"
export TSX_TSCONFIG_PATH=./tsconfig.base.json
for pair in First:first Time:time Start:room Cells:cells Folders:rim; do
  file=${pair%:*}
  node --import tsx "$study/build.cjs" "$dest/$file.html" "${pair#*:}"
  node scripts/browser-lane.mjs --label "pace-$file" --max-seconds 230 -- node --import tsx "$study/crossings.cjs" "$dest/$file.html" "$out/$file" 1100 skins --track
done
node "$m/changes.cjs" "$out/First" "$out/Time" "$out/Start" "$out/Cells" "$out/Folders"
bash "$m/replay.bash" "$out/Time" "$out/Start" "$dest/Compare.webm"
bash "$m/closeup.bash" "$out/Cells" "$dest/Portal.webm"
node "$m/scrub.cjs" "$dest/Scrub.html" "$out/Start" "$out/Cells" "$out/Folders"
node --import tsx "$m/groups.cjs"
function observePayments {
  node scripts/browser-lane.mjs --label payments --max-seconds 300 -- node --import tsx "$@"
}
observePayments "$m/player.cjs" "$dest/Scrub.html" "$out"
observePayments "$m/interrupt.cjs" "$dest"
observePayments "$m/pin.cjs" "$out/pin" --fit
observePayments "$m/check.cjs" "$dest/Folders.html" "$out/measure" 1280,390,1100
observePayments "$study/trip.cjs" "$dest/Start.html" "$out/pass" 1280,390 skins
observePayments "$study/trip.cjs" "$dest/Start.html" "$out/reduce" 320,390 reduce
observePayments "$study/trip.cjs" "$dest/Folders.html" "$out/complete" 1280,390 skins --rims
observePayments "$m/walk.cjs" "$dest/Cells.html" "$out/walk" 1280x800 1366x640 1920x1080 1440x735 390x844 1366x640-zoom 1366x640-drag
cp "$out/walk/Walk.webm" "$out/walk/Short.webm" "$dest/"
```

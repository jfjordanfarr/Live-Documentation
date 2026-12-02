# Pictures of the December 1 pass

*Historical record: pictures taken on 2026-12-02 from the Explorer built at `29e19edb3` (`dist/explorer`, built 16:31 UTC), by a builder, for the root's review of the December 1 UX pass (`e6c9c5a8e`). It describes what was done and what was on screen; it does not judge.*

How the pictures were taken:

- Served with `npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1 --silent`. Every browser run went through `node scripts/browser-lane.mjs --label capture`, with Chromium launched by `browserLaunchOptions()` (`tests/e2e/browser-launch.ts`, the graphics card path).
- Each picture used a fresh browser context: no saved settings, and the continuing search as shipped. The viewport was 1440 x 900. Device scale factor 1, except where a row says 2.
- Stills are JPEG at quality 90. The frame sheets are ImageMagick montages of Chromium screencast pictures (`Page.startScreencast`, JPEG 85, every frame), stamped by ImageMagick and not by the page.
- "At rest" in 2D means: `#map-container` has no `data-camera="moving"`, no `data-arrival`, no `local-look-fading`; `.local-placed` has no `data-moving="true"` and its `data-search-status` is not `running`; and then every card's and closed box's rectangle is unchanged for 300 ms.
- "At rest" in 3D means: `#graph-svg` has `aria-busy="false"` and no `data-building`, still so 1.5 s later.
- The pointer was parked at (1435, 895) before each still unless a row says otherwise.
- Addresses come from `npm run live-docs:link -- … --base http://127.0.0.1:8766`; the exact `?s=` addresses are in the JSON logs where they are long.

## A. 2D Local Map, this repository

| Picture | Address | Gestures, in order | Wait | Facts |
| --- | --- | --- | --- | --- |
| `a1-2d-landing.jpg` | `/` | none | `__worldMap.ready`, `#view-world` opacity 1, then 2.5 s | **The bare address opens the World Map** (`view-world`), not the 2D Local Map. The address bar changed to a `?s=` state. |
| `a1b-2d-local-map-nothing-pinned.jpg` | from a1's page | clicked the sidebar's "Local Map" | at rest (0.85 s) | 2D Local Map, Scan root, "0 pins", look `reading`, zoom k = 1. |
| `a2-2d-client-reading.jpg` | `--open packages/explorer/src/client` | none | at rest (1.7 s) | look `reading`, k = 1, search `settled`, "1 pin". Closed boxes in the picture: bootstrap, history, panels, persistence, search, styles, views. |
| `a3-2d-client-connections.jpg` | same page | pointer to (856, 479); 4 wheel events of deltaY +100, 350 ms apart | at rest (0.34 s) | look `connections` after the 4th event; k 1 → 0.861 → 0.741 → 0.638 → 0.549. |
| `a4-2d-client-overview.jpg` | same page | pointer to (988, 574); 5 more wheel events of +100, 350 ms apart | at rest (0.78 s) | look `overview` after the 5th event (k 0.282 then); at rest k = 0.259. |
| `a5-zoom-out-sheet.jpg`, `a5-zoom-out.log.json` | a2's address, at rest, k = 1 | pointer to (856, 479); 5 wheel events of +100, asked 60 ms apart (they arrived at 0, 91, 187, 275, 375 ms) | until the map's flags cleared and no picture came for 800 ms | 24 cells, evenly spaced from −100 ms to the rest + 100 ms. Each cell is the last picture presented at or before its time, labelled with the cell's time, the picture's time, and the look and fade the page logged. Numbers below. |
| `a6-zoom-in-sheet.jpg`, `a6-zoom-in.log.json` | continued from a5's rest (connections, k 0.472) | 5 wheel events of −100 (arrived at 0, 83, 184, 284, 506 ms) | as a5 | as a5. At rest: look `reading`, k = 1. |
| `a7-closed-directory-cells.jpg` | a2's address, device scale 2 | none | at rest | Crop of the closed box `packages/explorer/src/client/history` (441 x 82 CSS px, plus 14 px around). It has 44 drawn marks (circles and marks counted together) in two rows. Its handle's accessible name is "Open packages/explorer/src/client/history". Defaults: Tuning → Closed Directory is `cells` ("Skin with cells: a cell for each file"), and **Hidden Files is `under` ("Cells under name")**. See the note below on what each setting governs. |
| `a8-cells-picker-open.jpg` | `/?view=local&node=packages/engine/src/live-docs/pathfind.ts` (the address `hidden-file-cells.spec.ts` uses) | Hidden Files left at its default `under`, which is already the value that draws cells; pointer onto the cluster trigger of the handle `packages/engine/src/live-docs/history` (at 1014, 108, 37 x 18 px); mouse down and up | `.local-cells-picker` visible, then 0.5 s | The picture arrived in the `connections` look (k 0.335), not reading. The picker is a 320 x 420 px box at (1014, 132), headed "history · 31 files", with 31 file rows and no directory rows. The list is cut at the box's bottom: the 11th row, "lens.test.ts", is half shown. Twelve triggers stood in the picture, among them `scripts/live-docs` at y = −190 and `tests/integration/live-docs` at y = 1062, both outside the window. |
| `a9-cells-picker-crop.jpg` | as a8, device scale 2 | as a8 | as a8 | Crop of the union of the picker and the history handle, plus 16 px. |
| `a10-hidden-files-each-value.jpg` | rows 1 and 2–3 as below, device scale 2 | each value set by Tuning's select `#tuning-hidden-files` | at rest after each change | **Row 1:** a7's closed box under `under`, `cells` and `count`. The three crops are byte-identical (SHA-1 `2a346d2cc129…`): the setting does not change a closed box. **Row 2:** the pathfind picture's `history` handle as it arrives (connections look). `under` and `cells` are byte-identical: 4 marks beside the name. `count` draws no marks and no count words. **Row 3:** the same handle after 10 wheel events of −100 with the pointer on the handle, which brought the reading look (k 0.709). `under` draws two rows of marks under the path. `cells` draws 4 marks beside the name. `count` draws "+31 files". |

**What Hidden Files governs, read in the code and seen above.** Tuning's "Hidden Files" (`under`, `cells`, `count`; default `under`) applies to the handle of a directory that is drawn only around pinned files (`.local-directory-label`, via `createHiddenCells` / `createHiddenField` in `card-factory.ts`). The bundled cluster trigger (`.local-directory-cells-trigger`) and the `.local-cells-picker` belong to those handles. A closed directory box (`.local-directory-closed`) has no trigger. Its marks follow "Closed Directory" (default `cells`), and the box itself is the open control. In a2's picture no trigger stood at all, because the opened directory draws every file. So a8 and a9 use the pathfind picture.

**A5 / A6 numbers.** Time zero is the first wheel event's `timeStamp` in the page. "Presented" means screencast pictures from 0 ms to the last changed picture.

| | Look change (frame logged) | Rest (last changed picture) | Presented pictures: count, gap p50 / p90 / max | Animation frames: gap p50 / p90 / max | Long tasks > 100 ms after time zero | `local-look-fading` stood |
| --- | --- | --- | --- | --- | --- | --- |
| a5 out, reading → connections | 460.8 ms | 825.3 ms | 30; 20.3 / 25.1 / 195.0 ms | 16.7 / 49.9 / 100 ms | 107 ms at 367.5 ms | 373.6 → 701.6 ms = **328.0 ms** |
| a6 in, connections → reading | 369.5 ms | 801.4 ms | 33; 18.5 / 25.4 / 140.9 ms | 16.7 / 33.4 / 100 ms | 108 ms at 274.0 ms | 277.9 → 580.2 ms = **302.3 ms** |

- In a5 the page logged two long tasks of 150 ms and 644 ms, at −2400 ms and −1982 ms. They come from the page's load, before the gesture, and are in the log.
- In a5 the picture presented at 373 ms stands in every cell from 401 to 538 ms. The next changed picture is at 578 ms.
- In the a5 sheet, the first three cells say "reading (no frame logged yet)": the page's frame log had no frame before the first wheel event's time.

## B. 3D Local Map, this repository

| Picture | Address | Gestures, in order | Wait | Facts |
| --- | --- | --- | --- | --- |
| `b1-3d-fresh.jpg` | `/` | sidebar "Local Map"; at rest; the "3D" button (title "Local Map in 3D") | 3D at rest (4.3 s) | 0 pins, Connections, 0 hops. The counts line reads "142 of 1,430 files shown · 51 groups, 91 alone". The spheres batch holds 142 file spheres, **0 visible wires**, and so 142 spheres with no wire touching them. |
| `b2-3d-zero-hops-file.jpg` | `--pin packages/explorer/src/shared/types.ts --3d` (the path is in the Live Docs) | none | at rest (4.2 s) | 4 spheres: `types.ts` and 3 bubbles (`packages/explorer/src` at 709, 248, radius 107 px; `scripts/layout-lab`; `tests/e2e`). 3 wires. |
| `b3-3d-popped-shell.jpg` | b2's link plus `--pop packages/explorer/src` | none | at rest (4.1 s) | 5 spheres (2 files, 3 bubbles), 4 wires. A dimmed chip "src" stands at (884, 530): a `button.force-graph-label[data-kind="popped"]` titled "packages/explorer/src · opened · Wrap its files again", with the accessible name "Wrap packages/explorer/src again". |
| `b4-3d-rewrapped.jpg` | same page | **a click on that "src" chip** (mouse down and up at its centre) | at rest (4.2 s) | Read in `forceGraphView.ts` (lines 1124–1166): the chip's click calls `wrapShell(directory)`. After the click: 4 spheres, 3 wires, the chip gone. The address after the click is b2's address character for character, except that each `+` is written `%2B`. |
| `b5-3d-pop-by-click.jpg` | b2's link | pointer to the largest neighbour bubble, `shell:packages/explorer/src` at (709, 248), where the page's picker named that bubble; mouse down and up | at rest (4.1 s) | 5 spheres (2 files, 3 bubbles), 4 wires, **0 spheres with no visible wire touching them**. On screen: the chip "src", bubbles "client · 50", "layout-lab · 12" and "e2e · 4". The counts line reads "2 of 1,430 files shown". |
| `b6-3d-hover-bar.jpg` | b2's link, device scale 2 | pointer onto the only file sphere in view, `types.ts` (851, 444; radius 8.5 px), then 1 px further | `.force-graph-actions` visible, then 0.6 s | Crop of the bar and the sphere plus 40 px. The bar is a 114 x 42 px box at (794, 383), named "Actions for types.ts". Its buttons: "Unpin types.ts", "Centre on types.ts", "More actions for types.ts". At zero hops no other file sphere was in view to hover. |
| `b9-3d-one-hop.jpg` | `--pin packages/explorer/src/shared/types.ts --3d --hops 1` | none | at rest (6.2 s) plus 1.5 s | Show Tests checked. 77 spheres (72 files, 5 bubbles), 176 visible wires. One sphere has no visible wire: `tests/integration/live-docs/parity-ledger.json`. |
| `b7-show-tests-off-sheet.jpg` | b9's page, at rest | a real click on `#filter-toggle-tests` (checked → unchecked) | 2.6 s, then at rest (1.0 s more) | 24 cells: 12 evenly over 0–500 ms and 12 over 500–2500 ms after the click's `timeStamp`. Only the canvas part of the window is shown (x 260–1440). The first picture after the press is at 127 ms; the last changed picture before 2.5 s is at 2122 ms. 121 pictures were presented in the first 2.5 s. |
| `b8-show-tests-on-sheet.jpg` | continued | the same checkbox clicked again (unchecked → checked) | as b7 | The first picture after the press is at 90 ms; the last changed picture is at 329 ms. 16 pictures were presented in the first 2.5 s. |
| `b7-b8-displacement.json` | — | — | — | Method below; the per-frame series for both presses. |

**Show Tests displacement (b7, b8).**

- Method: the November 27 measure (per frame, the spheres drawn both before and after the press), taken on the real clock instead of a stepped clock.
- At every animation frame a callback in the page read each sphere's centre from the uploaded instance buffers, as `renderedNodes` does, and projected it with the camera as last rendered. File spheres were taken when enabled and inside the drawn count. Bubbles were taken whenever their entry has a slot.
- Steps are measured against the previous frame. "Total" is from the rest before the press to the rest after it.

| Press | Spheres (staying) | Total displacement, median / p90 / max | Largest single-frame step (at) | Last frame with a step ≥ 1 px | Steps ≥ 5 px | Animation-frame gap p50 / max |
| --- | --- | --- | --- | --- | --- | --- |
| Show Tests OFF | 77 → 48 (48) | 3.21 / 6.43 / 11.10 px | 3.20 px (189.9 ms) | 623.2 ms | none | 16.7 / 66.6 ms |
| Show Tests ON | 48 → 77 (48) | 3.21 / 6.43 / 11.10 px | 1.04 px (175.1 ms) | 208.5 ms | none | 16.7 / 33.5 ms |

- **Return after OFF then ON:** for all 77 spheres the residual against the first rest is 0 px (median, p90 and maximum).
- The farthest movers were the same at both presses: `pin-state.ts` 11.1 px, `pathfind.ts` 10.4 px, `types.ts` 9.9 px, `forceGraphData.ts` 9.4 px.
- The 3 staying bubbles moved 0.99, 0.35 and 2.57 px.

## C. World Map, the estate sample

| Picture | Address | Gestures, in order | Wait | Facts |
| --- | --- | --- | --- | --- |
| `c1-world-rest.jpg` | `/samples/estate/?view=world` | none | `__worldMap.ready`, opacity 1, then 2 s | Light board, zoom k 0.714. Nothing hovered or pinned. Pieces: portal, gateway, contracts, hub, payments, sqlserver, oracle. |
| `c2-world-hover-peek.jpg` | same page | pointer to 30 px above-left of `gateway`, then onto `gateway` (705, 323, from `__worldMap.screenPointOf`) | 1 s | The page's hover is the piece `gateway`. Its peek is the `.world-evidence` box at x 277, y 699.2, 383.1 x 184.8 px: "gateway web · CLOUD / Gateway / offers POST api/payments, GET api/payments/{paymentId} / calls hub / called by portal / stands on contracts, 1 package, 2 references / named in Gateway.csproj / 5 files · 18 symbols". |
| `c3-world-pinned-inspector.jpg` | same page | mouse down and up on `gateway` | 1 s; pointer parked; 0.6 s | Pinned piece `gateway`. **Inspector box: x 277, y 564.8, width 384, height 319.2.** |
| `c4-world-inspector-after-step.jpg` | same page | a click on the link "hub" in the inspector's line "calls hub" (334, 719) | 1.2 s; pointer parked; 0.6 s | Pinned piece `hub`; still the World Map. **Inspector box: x 277, y 527, width 384, height 357.** |
| `c5-world-tunnel-label.jpg` | same address, device scale 2 | none | as c1 | Crop of the labels' union plus 40 px: "IPsec tunnel · declared" (`text.w-tag` at 777, 309) and "ON-PREM" (`text.w-zone` at 849, 475). |
| `c6-world-tunnel-clicked.jpg` | same page | a click at the midpoint (788, 404) of the road the tunnel label belongs to | 1.2 s; pointer parked; 0.6 s | Same crop as c5. See the note below for what the label belongs to and what the click pinned. |
| `c7-world-dark.jpg` | `/samples/estate/?view=world` | the board toolbar's "Dark board" button (moon icon, key D) | 1.5 s | Theme `dark`; the button's `aria-pressed` is true. |

**The tunnel label and the c6 click.**

- The tag "IPsec tunnel · declared" carries `data-tag-road="gateway>hub:net.tcp://hub.onprem.example:8731/PaymentHub:configuration"`, not `data-tag-crossing`.
- No `[data-crossing]` element is drawn. `controller.ts` lines 736–739 skip a crossing's own group when a call road crosses it, and the tunnel's words are then the road's tag.
- So the click went to that road's `path.w-road-hit` and pinned the road.
- Its panel stood at x 277, y 725.2, 384 x 158.8 px, outside the c6 crop. It read: "gateway calls hub · from configuration / net.tcp://hub.onprem.example:8731/PaymentHub · address / IPsec tunnel · CLOUD → ON-PREM / … / Gateway/Web.config → Hub/App.config / 1 reference in the docs".

## Where this did not go as the brief assumed

- `/` opens the World Map on this repository. a1 is that picture; a1b is the 2D Local Map with nothing pinned, reached by the sidebar.
- Hidden Files' default is already "Cells under name", and its trigger and picker exist only on handles of directories drawn around pins, not on closed boxes. a8–a10 are taken on the pathfind picture for that reason.
- The pathfind picture arrives in the connections look, where "Cells under name" draws the same as "Cells beside name" (a10 row 2).
- The wheel events were asked 60 ms apart and arrived about 85–100 ms apart, and one 222 ms apart in a6.
- My first a3 attempt put the pointer at the centre of `#map-container`'s box, which lies at x 2031, outside the 1440 px window, and no look changed in 30 events. The pictures above use the centre of the box's visible part.
- b5's count of spheres with no wire is read from the uploaded buffers, since the page offers no count of its own.
- In b1 the counts line names 51 groups, but the spheres batch carries 142 file spheres and no bubble entries. The legend there shows "Wrapped group"; the groups were not counted separately.
- At zero hops (b6) the only file sphere in view was the pinned subject, so the hover bar shown is the subject's.
- c6's crossing has no element of its own (see above).

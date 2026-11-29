# Seventeen links opened again, cold

This is a record of 2026-11-29. It is historical, not a current document. It records what 17 Explorer links showed a stranger opening each one cold. The previous session (2026-11-27) gave the owner these links. The descriptions were written blind, from the pictures alone, without reading what that session said the links showed.

## Method

- **Page.** `dist/explorer` as it stood, built 2026-11-27 23:11 UTC from commit `cbf4f8287`. It was not rebuilt: `git diff --name-only cbf4f8287 HEAD` names nothing outside `AI-Agent-Workspace/`.
- **Server.** `npx --offline http-server dist/explorer -p 8910 -c-1 --silent`. This is the "Explore Live Documentation" task's own command on a private port. Each link was visited with only `localhost:8999` changed to `localhost:8910`; its path and query were unchanged.
- **Browser.** Chromium from Playwright 1.61.1, launched with `browserLaunchOptions()` from `tests/e2e/browser-launch.ts`, the suite's own launch. This machine has `/dev/dxg` and the D3D12 libraries, so that is the graphics-card path. The renderer string was not recorded. The context uses Playwright's "Desktop Chrome" device with the viewport set to 1440×900 and a device scale factor of 1.
- **Fresh profile.** Each of the 17 links got a new browser context, with no stored state and none of the suite's seeded tuning. The one thing added to every page was a no-op global `__name`. The tool that ran the capture script (`tsx`) wraps the script's in-page functions with a helper of that name, and the page needs to know it.
- **At rest.** The 2D view counted as at rest after `localMapSettled(page, 180 s)` and then `localMapStill(page)`, both from `tests/e2e/still-picture.ts`. The 3D view counted as at rest when `#graph-svg` said `aria-busy="false"`. That is the condition `cameToRest` waits on (`tests/e2e/force-graph-observation.ts`). It was not called directly, because it uses Playwright's `expect` and needs to run inside a test. After that came 300 ms more. Every link came to rest: 2D in 0.2 to 8.7 s, and 3D in 0.5 to 3.0 s after the early picture.
- **Pictures.** One viewport screenshot at rest, `Lnn.png`. For every link the page showed in 3D, `Lnn-early.png` was also taken 1.5 s after the load event.
  - **Kept, by the root on review:** the early pictures of L04, L12, L13 and L16, where the picture rearranges before rest. The nine others (L03, L05, L06, L08, L09, L10, L14, L15, L17) were taken and are not kept: each link's "Early and rest" line below says the two were the same or differed by a small shift, and L08's matched L04's. `state.json` still names every early file as taken.
- **Read-back.** Everything was read from the page after rest: the final address, the active view, the 2D/3D buttons, Connections/Structure, Flow/Folder Grid, the Hops dropdown and its disabled options, the four Display boxes, and Tuning's Palette, Backing Marks and Hops Shown, all read without opening anything. Also read were the pin tray's rows, which are kept in the DOM while the tray is closed, the context line, and visible in-frame words that say something is more or hidden. Console errors, page errors and failed or 4xx/5xx requests were recorded as well.
- **Link statement.** For `?s=` links, the link's statement is decoded with `lz-string` and `decompressSnapshot` from `packages/explorer/src/client/persistence/compressed-url-state.ts`. For plain links it is the query, read as `parseNavigation` in `url-state.ts` reads it: `view=graph` means the Local Map in 3D, and `view=local` without `mode` means 2D.
- **Browser holds.** Five holds of the lane, `node scripts/browser-lane.mjs --label links-seen-again`:
  1. A first try at L01 that failed on `__name`.
  2. L01 alone.
  3. All 17.
  4. All 17 again, after correcting how the 3D button is found. When the 2D picture has backward wires, the button's title changes; the first pass lost it on L02. The pictures from that pass were discarded.
  5. The stored-settings sequences.

  None was cut.
- **Data.** Everything is in [state.json](state.json). For each link it holds the link, the decoded token, the statement, the page's read-back, a field-by-field comparison, divergences, console errors and failed requests. It also holds the stored-settings steps P1 to P7.

## Summary

| Link | View after rest | Pinned, per the pin tray | Divergences |
| --- | --- | --- | --- |
| L01 | Local Map 2D, Folder Grid | 1: directory `packages/explorer/src/client` | 0 |
| L02 | Local Map 2D, Flow | 0 | 0 |
| L03 | Local Map 3D, Connections, 0 hops | 0 | 0 |
| L04 | Local Map 3D, Connections, 0 hops | 1: directory `packages/explorer/src/client` | 0 |
| L05 | Local Map 3D, Connections, 0 hops | 0 | 0 |
| L06 | Local Map 3D, Connections, 0 hops | 0 | 0 |
| L07 | Local Map 2D, Folder Grid, Backing Marks Rings | 1: directory `packages/explorer/src/client` | 0 |
| L08 | Local Map 3D, Connections, 0 hops | 1: directory `packages/explorer/src/client` | 0 |
| L09 | Local Map 3D, Connections, 0 hops | 0 | 0 |
| L10 | Local Map 3D, Connections, 0 hops, tests and assets off | 0 | 0 |
| L11 | Local Map 2D, Flow, tests and assets off | 0 | 0 |
| L12 | Local Map 3D, Connections, 1 hop | 0 | 0 |
| L13 | Local Map 3D, Structure, dropdown "1 hop" | 0 | 2 |
| L14 | Local Map 3D, Connections, 0 hops, Backing Marks Rings | 0 | 0 |
| L15 | Local Map 3D, Connections, 0 hops, Related Docs on | 1: `packages/explorer/src/client/types.ts` | 0 |
| L16 | Local Map 3D, Connections, 1 hop, Related Docs on | 1: `packages/explorer/src/client/types.ts` | 0 |
| L17 | Local Map 3D, Connections, 0 hops | 1: `packages/explorer/src/client/palette.ts` | 0 |

There were no console errors, page errors, warnings or failed requests on any of the 17 links or the 7 stored-settings steps.

Four things hold for every link, apart from the field-by-field divergences:

- **The page rewrites the address.** Every link, plain or `?s=`, ends as a new `?s=` address. That address carries every Layout tuning number, at its default value (`l.localMap` and `l.forceGraph` in full), plus `r:false, j:false`, and an `o` retention order where something is retained. A plain link such as L01 becomes a token about 600 characters long.
- **Hops was not named in the plain 3D links.** L03 and L08 do not name hops. The page shows "0 hops", which is also what a fresh profile has.
- **A subject is not a pin.** Links that name a subject (`n` or `node=`) but no pin show "0 pins". The subject appears in the context line, and in 3D also as the ringed sphere with a label box.
- **The 2D pictures show no wires for a directory.** L01 and L07 are a 2D opened directory in Folder Grid, and they draw no wires between cards. The Flow button carries a dot, and its tooltip reads "46 connections among shown files. Switch to Flow to arrange opened directories by them."

## L01

[http://localhost:8999/?view=local&dir=packages/explorer/src/client](http://localhost:8999/?view=local&dir=packages/explorer/src/client)

```
view=local  dir=packages/explorer/src/client   (Local Map, 2D; directory opened)
```

![L01 at rest](L01.png)

- **View:** Local Map, 2D pressed. Folder Grid pressed. The Flow button carries the unshown-connections dot.
- **Pinned and context:** the pin tray reads "1 pin", the directory `packages/explorer/src/client`. The context line is `packages/explorer/src/client`. The search field reads "client".
- **Display:** Show Tests on, Show Assets off. Related Docs and Citing Docs are hidden in 2D.
- **Tuning:** Palette "Graphite vivid", Backing Marks "Edge and ring", 0 settings changed.
- **Hidden or more cues in frame:** "+2 connected", "+6 connections", "+32 connections", "+158 connections", "+1" and "+3" on test chips, and more.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **Layout.** One big panel headed `packages/explorer/src/client` fills the frame. Inside it are two closed sub-directory tabs, `bootstrap` and `history`, each a strip of dust-sized blue and green dots, and six file cards in two columns: announce.ts, detailPanel.test.ts, graph-helpers.ts, index.ts, palette.ts and pathfind.test.ts.
- **Wires.** There are none. Every connection is a "+N connections" chip.
- **Text.** Card names are readable. Paths are tiny grey text, and every description is cut with an ellipsis.
- **Cut off.** The bottom row, palette.ts and pathfind.test.ts, is cut by the toolbar, and the panel runs off the right edge.
- **Pins and selection.** Nothing looks selected. The only sign of a pin is "1 pin" in the corner.
- **Empty space.** A dead strip about 120 px wide separates the two columns.

## L02

[http://localhost:8999/?view=local&node=packages/explorer/src/client/views/forceGraphLayout.ts](http://localhost:8999/?view=local&node=packages/explorer/src/client/views/forceGraphLayout.ts)

```
view=local  node=packages/explorer/src/client/views/forceGraphLayout.ts   (Local Map, 2D; subject)
```

![L02 at rest](L02.png)

- **View:** Local Map, 2D pressed. Flow pressed; Folder Grid disabled, with the tooltip "Open a directory to switch between Flow and Folder Grid".
- **3D button:** amber cue (`data-backward="many"`), with the title "10 connections run backward in 2D. Explore this scope in 3D."
- **Pinned and context:** the pin tray reads "0 pins". The context line is `packages/explorer/src/client/views/forceGraphLayout.ts`. The search field is empty.
- **Display:** Show Tests on, Show Assets off.
- **Tuning:** Edge and ring, 0 changed.
- **Cues:** "+22 connections", "Connected +13", "All +15", "+4 unconnected" and more.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **Density.** About 25 cards cover the frame, joined by dozens of cyan and green wires that braid into thick bundles between the columns.
- **The subject.** forceGraphLayout.ts is the tall card left of centre, with about 30 symbol rows. It is cut at the bottom by the toolbar. Nothing marks it as the subject except that it is the tallest card: I cannot tell it from its neighbours by any colour or outline.
- **Text.** Card text is about 8 to 9 px. Names can be read with effort; descriptions stop after three or four words.
- **Cut off.** The card at top left is cut by the top edge.
- **3D button.** It glows orange.
- **Empty space.** Very little; this frame is crowded, not empty.

## L03

[http://localhost:8999/?view=graph&node=packages/engine/src/config/liveDocumentationConfig.ts](http://localhost:8999/?view=graph&node=packages/engine/src/config/liveDocumentationConfig.ts)

```
view=graph  node=packages/engine/src/config/liveDocumentationConfig.ts   (Local Map, 3D, Connections; subject)
```

![L03 at rest](L03.png)

- **View:** Local Map, 3D pressed, Connections pressed.
- **Hops:** "0 hops", with no option disabled.
- **Pinned and context:** "0 pins". The context line is `packages/engine/src/config/liveDocumentationConfig.ts`.
- **Display:** Tests on, Assets off, Related Docs off, Citing Docs off.
- **Tuning:** Edge and ring, 0 changed.
- **Cues:** only the legend's "Beyond".
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **The subject.** A blue sphere with a green ring at the centre of the frame, with a dark label box "liveDocumentationConfig.ts". It is plainly the subject.
- **Connections.** Grey wires run from it to six directory shells and two lone files. The shells are explorer/src · 7, integration/live-docs · 29, oracle · 2, engine/src · 24, generator/src · 12 and live-docs · 14. The lone files are knowledge-sources.spec.ts and fixtures.test.ts.
- **Contrast.** Shell and file labels are grey on near-black, and the spheres inside the shells are dim. The dots in integration/live-docs are dust-sized.
- **Overlap.** The subject's label sits on the top edge of the engine/src shell.
- **Empty space.** About 40% of the frame, on both sides.
- **Early and rest.** The early picture and the picture at rest are the same to my eye.
- **Footer.** It reads "3 of 1,402 files shown · 51 groups, 91 alone".

## L04

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeHyANohihLAGtCAcxw0A9DgAexBJhwZZNbLKwIAljgB2AFxABdRkA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeHyANohihLAGtCAcxw0A9DgAexBJhwZZNbLKwIAljgB2AFxABdRkA)

```json
{"v":3,"l":{"forceGraph":{"hops":0}},"q":"3d","d":["packages/explorer/src/client"]}
```

![L04 at 1.5 s](L04-early.png)
![L04 at rest](L04.png)

- **View:** Local Map, 3D, Connections, "0 hops".
- **Pinned and context:** "1 pin", the directory `packages/explorer/src/client`. The context line is `packages/explorer/src/client`. The search field reads "client".
- **Display:** Tests on, Assets off, Related Docs off, Citing Docs off.
- **Tuning:** Edge and ring, 0 changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **The main shell.** A large translucent shell, "client · 280", sits right of centre and low. It is packed with about 250 blue and green spheres of mixed size, overlapping into one mass.
- **Other shells.** Above and left of it are e2e · 83 (a green clump), layout-lab · 18, explorer · 8, Scan root · 2, engine/src · 18, generator/src · 2 and the lone contact-sheet.ts, joined by a few grey wires.
- **Text.** No file inside client is named. I cannot pick out any one file.
- **Pins and selection.** The only sign of the pinned directory is that the "client · 280" label is brighter than the others.
- **Empty space.** The left third of the frame.
- **Footer.** "3 of 1,402 files shown · 51 groups, 91 alone". I cannot square that with a shell that says 280.
- **Early and rest.** Between the two pictures the shells move, and the generator/src · 2 label appears only at rest.

## L05

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HH3EBLPjmk1s0rGj4oF46QgVgcAETRYArgFs5AF0I2FWgMJad4gHQ26jIA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HH3EBLPjmk1s0rGj4oF46QgVgcAETRYArgFs5AF0I2FWgMJad4gHQ26jIA)

```json
{"v":3,"l":{"forceGraph":{"hops":0}},"q":"3d","n":"packages/engine/src/config/liveDocumentationConfig.ts"}
```

![L05 at rest](L05.png)

- **View:** Local Map, 3D, Connections, "0 hops".
- **Pinned and context:** "0 pins". The context line is `packages/engine/src/config/liveDocumentationConfig.ts`.
- **Display:** Tests on, the other three off.
- **Tuning:** Edge and ring, 0 changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.** To my eye this is the same picture as L03, sphere for sphere and label for label: liveDocumentationConfig.ts ringed at the centre, with grey wires to six shells and two lone files. The same faults apply: grey labels, dim spheres, dust-sized dots in integration/live-docs, and the subject's label sitting on the engine/src shell. The footer reads "3 of 1,402 files shown". There is nothing here that L03 does not show.

## L06

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0oftIptfLgDp9dRkA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0oftIptfLgDp9dRkA)

```json
{"v":3,"l":{"forceGraph":{"hops":0}},"q":"3d","n":"packages/explorer/src/client/pathfind.ts"}
```

![L06 at rest](L06.png)

- **View:** Local Map, 3D, Connections, "0 hops".
- **Pinned and context:** "0 pins". The context line is `packages/explorer/src/client/pathfind.ts`.
- **Display:** Tests on, the other three off.
- **Tuning:** Edge and ring, 0 changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **The subject.** A small ringed sphere, "client/pathfind.ts", sits slightly right of centre.
- **Connections.**
  - A thick grey wire goes up-left to a shell, "explorer/src · 6", holding six dim spheres.
  - A short wire goes to a larger, darker sphere, "live-docs/pathfind.ts", just below-left. Its ring is muted, so it looks faded rather than shown.
  - A hairline goes to a dust dot, "parity-ledger.json", upper right.
- **Crowding.** The subject's label box touches the live-docs/pathfind.ts sphere.
- **Empty space.** About two thirds of the frame.
- **Early and rest.** The two pictures are the same.

## L07

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgQewMYEMEFlMAdkQAjTdAawEsA7AczwCdyBnKEBm21gX2-gBMoAbRD4y5TLQCmzAPRSAHvjQMpDWcwbpZ6BJSnUALiAC63IA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgQewMYEMEFlMAdkQAjTdAawEsA7AczwCdyBnKEBm21gX2-gBMoAbRD4y5TLQCmzAPRSAHvjQMpDWcwbpZ6BJSnUALiAC63IA)

```json
{"v":3,"l":{"localMap":{"backingMarks":"rings"}},"d":["packages/explorer/src/client"]}
```

![L07 at rest](L07.png)

- **View:** Local Map, 2D (the link names no `q`), Folder Grid.
- **Pinned and context:** "1 pin", the directory `packages/explorer/src/client`. The context line is `packages/explorer/src/client`.
- **Display:** Tests on, Assets off.
- **Tuning:** Backing Marks reads "Rings (a trial)". The Tuning heading shows "1" setting changed from its default.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **Layout.** The same cards, places and cut-offs as L01: the `client` panel, the bootstrap and history strips, and six cards with the bottom row cut by the toolbar.
- **What differs from L01.** Documented cards (detailPanel.test.ts, index.ts, graph-helpers.ts, palette.ts) now carry a purple glow outside the card. graph-helpers.ts and palette.ts carry a green and a purple band together, which makes thick, busy borders. The legend's "Documented" swatch shows a ring, and the Tuning heading has a "1" badge.
- **Wires.** There are still none.

## L08

[http://localhost:8999/?view=graph&dir=packages/explorer/src/client](http://localhost:8999/?view=graph&dir=packages/explorer/src/client)

```
view=graph  dir=packages/explorer/src/client   (Local Map, 3D, Connections; directory opened)
```

![L08 at rest](L08.png)

- **View:** Local Map, 3D, Connections, "0 hops". The link names no hops; 0 is the default.
- **Pinned and context:** "1 pin", the directory `packages/explorer/src/client`. The context line is `packages/explorer/src/client`.
- **Display:** Tests on, the other three off.
- **Tuning:** Edge and ring, 0 changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.** At rest, this is the same picture as L04. The "client · 280" shell is a mass of about 250 overlapping blue and green spheres, with none of them named. The same smaller shells sit above and left: e2e · 83, layout-lab · 18, explorer · 8, Scan root · 2, engine/src · 18, generator/src · 2 and contact-sheet.ts. The left third of the frame is empty, and the footer again says "3 of 1,402 files shown". The early picture matches L04's early picture too: shells in different places, and no generator/src label yet.

## L09

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0oQhz79OAHT66jIA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0oQhz79OAHT66jIA)

```json
{"v":3,"l":{"forceGraph":{"hops":0}},"q":"3d","n":"packages/explorer/src/client/palette.ts"}
```

![L09 at rest](L09.png)

- **View:** Local Map, 3D, Connections, "0 hops".
- **Pinned and context:** "0 pins". The context line is `packages/explorer/src/client/palette.ts`.
- **Display:** Tests on, the other three off.
- **Tuning:** Edge and ring, 0 changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **The subject.** A palette.ts sphere left of centre, with a green ring and a thin purple ring, labelled in a dark box.
- **Connections.**
  - A thin wire goes up to a dim lone dot, "contact-sheet.ts".
  - Two wires go into a large translucent shell, "explorer · 17", whose spheres are all dim blue. Those wires end inside the shell without reaching a visible sphere, so I cannot tell which files they reach.
  - One wire goes to a small "e2e · 5" shell at the right edge, with green dots.
- **Empty space.** The left half of the frame.
- **Footer.** "2 of 1,402 files shown".
- **Early and rest.** The early picture differs only by a small shift.

## L10

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0oQhz79OAHT668FFADa9WPQC6jIA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0oQhz79OAHT668FFADa9WPQC6jIA)

```json
{"v":3,"l":{"forceGraph":{"hops":0}},"q":"3d","n":"packages/explorer/src/client/palette.ts","f":[0,0]}
```

![L10 at rest](L10.png)

- **View:** Local Map, 3D, Connections, "0 hops".
- **Pinned and context:** "0 pins". The context line is `packages/explorer/src/client/palette.ts`.
- **Display:** Show Tests off, Show Assets off, Related Docs off, Citing Docs off.
- **Tuning:** Edge and ring, 0 changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **What is drawn.** Only the ringed palette.ts sphere and one shell, "explorer · 16", sitting just below it. contact-sheet.ts and the e2e shell are gone.
- **Wires.** One wire runs from palette.ts into the shell and ends at no visible sphere. A second stub is about 20 px long.
- **Overlap.** The palette.ts label sits on the top edge of the shell.
- **Empty space.** About 70% of the frame.
- **Footer.** "2 of 888 files shown · 46 groups, 74 alone".
- **Early and rest.** The early picture is the same.

## L11

[http://localhost:8999/?s=N4IgbiBcDMA0IDsogA4EMDGBrNBzApgM4D0+AHigDYD2ATvrcYbRsRpQJb4IAux6lfDx74AdD0Ih4AMygBtAAywFAXQC+QA](http://localhost:8999/?s=N4IgbiBcDMA0IDsogA4EMDGBrNBzApgM4D0+AHigDYD2ATvrcYbRsRpQJb4IAux6lfDx74AdD0Ih4AMygBtAAywFAXQC+QA)

```json
{"v":3,"n":"packages/explorer/src/client/palette.ts","f":[0,0]}
```

![L11 at rest](L11.png)

- **View:** Local Map, 2D (the link names no `q`), Flow.
- **Pinned and context:** "0 pins". The context line is `packages/explorer/src/client/palette.ts`.
- **Display:** Show Tests off, Show Assets off.
- **Tuning:** Edge and ring, 0 changed.
- **Cues:** "+165 connections", "+75 connections", "Connected +15", "All +17" and more.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **The subject.** palette.ts is a tall narrow card at the left, with about 28 symbol rows, running from the top edge to the toolbar.
- **Text.** Its symbol names wrap into two lines at about 8 px ("palette Stylesheet", "DEFAULT_ PALETTE"), and each description is cut after one or two words.
- **Wires.** A fan of cyan and green wires leaves its right side for about 15 cards spread across the frame: types.ts, dom.ts, controller.ts, forceGraphAppearance.ts, card-factory.ts, spatial-legend.ts, forceGraphView.ts and others. Many wires converge on the same card edge, so I cannot follow a single one.
- **Cut off.** Cards along the top (scannerBuilder.ts and others) are cut by the top edge, and the directory header "client" above palette.ts is cut as well.
- **Pins and selection.** Nothing marks palette.ts as the subject except its size and its place.

## L12

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoBGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0-QE9iUgHT66jIA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoBGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0-QE9iUgHT66jIA)

```json
{"v":3,"l":{"forceGraph":{"hops":1}},"q":"3d","n":"packages/explorer/src/client/types.ts"}
```

![L12 at 1.5 s](L12-early.png)
![L12 at rest](L12.png)

- **View:** Local Map, 3D, Connections, "1 hop". Tuning's Hops Shown is 1, and the 3D map's own layout settings say `hops: 1`.
- **Pinned and context:** "0 pins". The context line is `packages/explorer/src/client/types.ts`.
- **Display:** Tests on, the other three off.
- **Tuning:** Edge and ring. The Tuning heading shows "1" setting changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **Layout.** A starburst. types.ts sits at the centre, with about 60 grey wires radiating to ringed blue spheres. They lie over a huge translucent shell, "explorer · 143", on the left, which is full of dim spheres.
- **Text.** Only four names are readable: client/types.ts, layout-presets.ts, tuning.ts and local-storage.ts. Every other sphere is unnamed.
- **The subject.** The subject sphere is small and buried in the knot of wires; I find it only by its label.
- **Overlap.** Spheres on the wires overlap the shell, so I cannot tell which are inside it.
- **Footer.** "92 of 1,402 files shown".
- **Early and rest.** The early picture has an "engine/src · 9" shell on the right and a "forceGraphScope.ts" label; both are gone at rest. A thin bright line runs under the search bar in the early picture.

## L13

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeATw40ALhgCuWIaIw5eIAHYdihLAGtCAcxw0A9DgAexBJhwZtNbNqwIAljjlDtSoaRTW5XAHRC6jIA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeATw40ALhgCuWIaIw5eIAHYdihLAGtCAcxw0A9DgAexBJhwZtNbNqwIAljjlDtSoaRTW5XAHRC6jIA)

```json
{"v":3,"l":{"forceGraph":{"hops":0}},"q":"3d","y":"structure","n":"packages/explorer/src/client/pathfind.ts"}
```

![L13 at 1.5 s](L13-early.png)
![L13 at rest](L13.png)

- **View:** Local Map, 3D, Structure pressed. The Connections button carries a dot, with the title "46 references among shown files. Switch to Connections to arrange by them."
- **Hops:** the dropdown shows "1 hop", and its "0 hops" option is disabled. Tuning's Hops Shown range reads 1. The 3D map's own `data-layout-settings` says `hops: 0`, and so does the address the page rewrote.
- **Pinned and context:** "0 pins". The context line is `packages/explorer/src/client/pathfind.ts`.
- **Display:** Tests on, the other three off.
- **Tuning:** Edge and ring. The Tuning heading shows no changed count.
- **Errors:** none.

**Divergences.**
- The Hops dropdown: the link says 0 hops, and the page shows "1 hop", with 0 offered as disabled.
- Tuning's Hops Shown: the link says 0, and the page shows 1.

The page's own 3D container and the address it rewrote both keep 0, so the page holds two values for Hops at once. I cannot tell from the picture which of the two it drew.

**Seen.**
- **The look.** This differs from the other 3D links. An orange label, "packages/explorer/src/client", marks a hub with orange hairlines radiating to clumps of directories: views · 174 (a dense blue and green ball at the top), panels · 19, persistence · 12, history · 24, search · 6 and styles · 11, plus a dozen loose small spheres.
- **The subject.** pathfind.ts is a small sphere at the lower right with a label box. Nothing else distinguishes it from the loose spheres around it.
- **Contrast.** The orange hairlines are thin and faint against the dark ground.
- **Empty space.** Large areas on both sides.
- **Footer.** "30 of 1,402 files shown".
- **Early and rest.** The early picture has bootstrap · 4 and no panels, persistence or styles labels. The clumps rearrange before rest.

## L14

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgQewMYEMEFlMAdkQAjTdAawEsA7AczwCdyBnKEBm21gX3gDNUDdAFMA4gwIALIpNT5WkAAzdeIAI5toAExDxqbfGXKZaw5gHphAD3xoGwhueZDz6BJWHUALucMJhXl7CAHRePEA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgQewMYEMEFlMAdkQAjTdAawEsA7AczwCdyBnKEBm21gX3gDNUDdAFMA4gwIALIpNT5WkAAzdeIAI5toAExDxqbfGXKZaw5gHphAD3xoGwhueZDz6BJWHUALucMJhXl7CAHRePEA)

```json
{"v":3,"l":{"localMap":{"backingMarks":"rings"},"forceGraph":{"hops":0}},"q":"3d","n":"packages/explorer/src/client/palette.ts"}
```

![L14 at rest](L14.png)

- **View:** Local Map, 3D, Connections, "0 hops".
- **Pinned and context:** "0 pins". The context line is `packages/explorer/src/client/palette.ts`.
- **Display:** Tests on, the other three off.
- **Tuning:** Backing Marks reads "Rings (a trial)". The Tuning heading shows "1" setting changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.** This is the L09 picture: palette.ts left of centre, contact-sheet.ts above, the explorer · 17 shell with wires ending at no visible sphere, and e2e · 5 at the right. The only difference is that the palette.ts sphere now carries a wide purple outer ring around its green ring. The legend's "Documented" swatch is a ring, and Tuning shows "1". The left half of the frame is empty.

## L15

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgygBcMBXHeARyghoAExDwAdoOKEsAa0IBzHDQD0OAB7EEmHBhU1sKrAgCWOcexXsAnsWUA6dnXjEoAbVCTIIaXMXK1TW0MXX1DYzMLK1sHJzEQOm8AKhBGAF1GIA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgygBcMBXHeARyghoAExDwAdoOKEsAa0IBzHDQD0OAB7EEmHBhU1sKrAgCWOcexXsAnsWUA6dnXjEoAbVCTIIaXMXK1TW0MXX1DYzMLK1sHJzEQOm8AKhBGAF1GIA)

```json
{"v":3,"l":{"forceGraph":{"hops":0}},"r":true,"q":"3d","n":"packages/explorer/src/client/types.ts","p":[{"n":"packages/explorer/src/client/types.ts","s":"*"}]}
```

![L15 at rest](L15.png)

- **View:** Local Map, 3D, Connections, "0 hops".
- **Pinned and context:** "1 pin", `packages/explorer/src/client/types.ts`. The context line is the same file. The search field reads "types.ts".
- **Display:** Tests on, Assets off, Related Docs on, Citing Docs off.
- **Tuning:** Edge and ring, 0 changed.
- **Cues:** none in frame.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **The subject.** A ringed types.ts sphere at the centre, with a pin icon in its label box.
- **Documents.** Five purple document dots carry white-bordered labels: architectural-decisions.mdmd.md, change-over-time.mdmd.md, 2026-10-19.1.SUMMARIZED.md, directory-flow-trial/README.md and live-documentation-explorer.mdmd.md. A sixth purple dot, near layout-lab, has no label.
- **Code shells.** explorer/src · 61 sits above and dim, layout-lab · 8 close by, and e2e · 19 below is a dust-green clump.
- **Contrast.** The document labels are brighter than the code labels, so the documents read as more important than the code.
- **Footer.** "1 of 1,402 files shown".
- **Early and rest.** The early picture is the same.

## L16

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoBGAX0fgygBcMBXHeARyghoAExDwAdoOKEsAa0IBzHDQD0OAB7EEmHBhU1sKrAgCWOcexXsAnsWUA6dnXjEoAbVCTIIaXMXK1TW0MXX1DYzMLK1sHJzEQOm8AKhBGAF1GIA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoBGAX0fgygBcMBXHeARyghoAExDwAdoOKEsAa0IBzHDQD0OAB7EEmHBhU1sKrAgCWOcexXsAnsWUA6dnXjEoAbVCTIIaXMXK1TW0MXX1DYzMLK1sHJzEQOm8AKhBGAF1GIA)

```json
{"v":3,"l":{"forceGraph":{"hops":1}},"r":true,"q":"3d","n":"packages/explorer/src/client/types.ts","p":[{"n":"packages/explorer/src/client/types.ts","s":"*"}]}
```

![L16 at 1.5 s](L16-early.png)
![L16 at rest](L16.png)

- **View:** Local Map, 3D, Connections, "1 hop". Tuning's Hops Shown is 1, and the map's layout settings say `hops: 1`.
- **Pinned and context:** "1 pin", `packages/explorer/src/client/types.ts`.
- **Display:** Tests on, Assets off, Related Docs on, Citing Docs off.
- **Tuning:** Edge and ring. The Tuning heading shows "1" setting changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.**
- **Layout.** The L12 starburst, shifted left: client/types.ts (with a pin icon), with wires to about 60 ringed spheres. Purple document dots are scattered among them, and none of the documents is named, unlike in L15.
- **Shells.** The right half of the frame is filled by explorer · 150, engine · 53, integration · 28, Scan root · 4, generator/src · 6 and e2e · 73. They overlap one another into a grey fog, so I cannot tell which sphere belongs to which shell.
- **Cut off.** A shell and its spheres are cut by the right edge of the frame, at x of about 1420 to 1440.
- **Text.** Readable names are client/types.ts, layout-presets.ts, tuning.ts and local-storage.ts.
- **Footer.** "92 of 1,402 files shown".
- **Early and rest.** The early picture has "workflows · 2" at the left edge, with spheres cut by the left frame, and oracle · 2 and live-docs · 6 at the right. Neither group is labelled at rest.

## L17

[http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0oQhz79OAHT668YlADaoAZBBDREqbIVKMKtRq1dAyNCEzNLa14QOhcAKhBGAF1GIA](http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HAA9iCTDgzSa2aVgQBLHHwAu0oQhz79OAHT668YlADaoAZBBDREqbIVKMKtRq1dAyNCEzNLa14QOhcAKhBGAF1GIA)

```json
{"v":3,"l":{"forceGraph":{"hops":0}},"q":"3d","n":"packages/explorer/src/client/palette.ts","p":[{"n":"packages/explorer/src/client/palette.ts","s":"*"}]}
```

![L17 at rest](L17.png)

- **View:** Local Map, 3D, Connections, "0 hops".
- **Pinned and context:** "1 pin", `packages/explorer/src/client/palette.ts`. The search field reads "palette.ts".
- **Display:** Tests on, the other three off.
- **Tuning:** Edge and ring, 0 changed.
- **Errors:** none.
- **Divergences:** none.

**Seen.** This is the L09 picture again: palette.ts left of centre, contact-sheet.ts above, wires into the explorer · 17 shell that end at no visible sphere, and e2e · 5 at the right. The left half of the frame is empty. The only changes are a pin icon and a white border on the palette.ts label box, and "1 pin" in the corner. The early picture differs only by a small shift.

## Does a link change what the browser remembers

The owner's rule (2026-11-16): "Opening a sent link shouldn't cause your local settings to change."

**How it was measured.** Each sequence ran in one browser context, kept across its steps, starting from a fresh profile. Each step opened an address, waited for rest by the rules above and waited a further 1.5 s. It then read every `localStorage` and `sessionStorage` key with its value, and the settings as the page reports them.

**What was stored.** In all seven steps, `sessionStorage` was empty and `localStorage` held exactly one key, `live-docs-explorer:nav:v1`. No tuning key was ever written: the Backing Marks and Hops choices were not stored.

### First sequence, with L14 (Backing Marks Rings)

| Step | Opened | View | Pinned | Backing Marks | Hops | Tuning changed |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | L01 | Local Map 2D | 1: directory `packages/explorer/src/client` | Edge and ring | 0 hops | 0 |
| P2 | L14 | Local Map 3D | 0 (subject palette.ts) | Rings (a trial) | 0 hops | 1 |
| P3 | L01 again | Local Map 2D | 1: directory `packages/explorer/src/client` | Edge and ring | 0 hops | 0 |
| P4 | `/` (bare) | Local Map 2D | 1: directory `packages/explorer/src/client` | Edge and ring | 0 hops | 0 |

**P1, the stored key:**

```json
{"version":1,"view":"map","perspective":"2d","spatialLayout":"connections","openDirectories":["packages/explorer/src/client"],"nodeId":null,"inspection":null,"discovery":null}
```

**P2.** The same key, with three fields changed:
- `perspective`: `"2d"` became `"3d"`.
- `openDirectories`: `["packages/explorer/src/client"]` became `[]`.
- `nodeId`: `null` became `"packages/explorer/src/client/palette.ts"`.

**P3.** The key is back to P1's value exactly.

**P4.** The key is unchanged from P3. The bare address opened the Local Map in 2D on `packages/explorer/src/client`, with that directory pinned, which is the place the last link left. The page rewrote the address to a `?s=` link.

![P3: L01 opened after L14](P3.png)
![P4: the bare address after P3](P4.png)

**Finding for L14.** Opening L14 changed the stored navigation key (2D or 3D, the subject, the open directories) and stored no tuning. L01 opened afterwards showed Backing Marks "Edge and ring", P1's value, not L14's "Rings". The bare address then opened where the last link had been, from the navigation key.

### Second sequence, with L12 (Hops 1)

| Step | Opened | View | Pinned | Backing Marks | Hops | Tuning changed |
| --- | --- | --- | --- | --- | --- | --- |
| P5 | L01 | Local Map 2D | 1: directory `packages/explorer/src/client` | Edge and ring | 0 hops | 0 |
| P6 | L12 | Local Map 3D | 0 (subject types.ts) | Edge and ring | 1 hop | 1 |
| P7 | L01 again | Local Map 2D | 1: directory `packages/explorer/src/client` | Edge and ring | 0 hops | 0 |

**P5.** The key is the same as P1's.

**P6.** The same key, with three fields changed:
- `perspective`: `"2d"` became `"3d"`.
- `openDirectories`: `["packages/explorer/src/client"]` became `[]`.
- `nodeId`: `null` became `"packages/explorer/src/client/types.ts"`.

**P7.** The key is back to P5's value exactly.

![P7: L01 opened after L12](P7.png)

**Finding for L12.** Opening L12 changed the stored navigation key in the same way and stored no Hops. L01 opened afterwards showed "0 hops", P5's value, not L12's "1 hop".

The three pictures P3, P4 and P7 are the same to my eye as L01's: the `client` panel in Folder Grid with no wires, and "1 pin".

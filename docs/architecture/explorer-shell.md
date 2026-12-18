# Explorer Shell, State, Search, and Bundle

_Current as of 2026-12-18. This specification covers the Explorer's single-frame application shell, bootstrap, URL and View Code sharing, printing, browser state, Knowledge Center overlay, Search and Path bar, Evidence reader, segmented Key (Appearance, Show, Legend), surviving Tuning controls, and static/scanner bundle security. Part of the split Explorer architecture alongside [2D Local Map](explorer-2d-local-map.md), [3D Local Map](explorer-3d-local-map.md), [World Map](world-map.md), and [Change over Time](change-over-time.md). Visual and interaction rules live in [the Design System](../design-system/design-system.md)._

## 1. Views, Navigation, and Bootstrap

The Explorer renders a full-bleed single-frame shell inside `#main` (`packages/explorer/src/shared/template.html`) with no left sidebar:

1. **World Map** (`view = "world"`): system-level isometric board when a board file or synthesized single/multi-folder board is present (see [World Map](world-map.md)). Outermost crumb in `#frame-crumbs`.
2. **Local Map** (`view = "map"`): file- and symbol-level exploration in **2D** or **3D**, with shared pins, subject, path, filters, and history. Reached by entering a World Map building, pressing a directory/file crumb, or searching.
3. **Knowledge Center** (`#view-sources`, toggled via `#knowledge-center-btn` carrying `#stats-line` visibly in the top bar): press-only overlay keeping the active map mounted at identical size underneath (modal sheet at `<= 760 px` or short height). Leads with unified eight-reason **Reading Stops** (`stopsOf(graph)`), followed by Blank Copy (on hosted pages), bundle totals, entry points, reachability walk, disconnected groups, unreferenced symbols, related Markdown tree, and JSON/Markdown/ZIP exports.

**Landing resolution (`client/bootstrap/landing.ts`, `entry-heuristics.ts`):**
- An explicit URL state (`?s=`, `#s=` or `?view=`) takes precedence over everything.
- The hosted Explorer otherwise restores its remembered place when the targets still exist in the bundle. A standalone scanner, saved workbench or read-only HTML file opens fresh without reading or writing that place.
- On a fresh visit with no saved place: bundles carrying a board open on **World Map**; others open on **Local Map** using the Live Docs' `Entry` declarations (`landing.ts`, ignoring `sampleRoots`), falling back to filename heuristics (`entry-heuristics.ts`) or the workspace root. Entering a lone-folder World Map building when WebGL is refused opens the 2D Structure folder grid directly.

**Single-frame shell (`panels/frame.ts`, `panels/frame-crumbs.ts`, `root-name.ts`):**
- The retired left sidebar (`#sidebar`, `.nav-item`, `#context-bar`, `#frame-views`, `Tuning → Page → Frame`) is gone. Every control is authored once in place:
  - **Top bar (`#frame-header`):** Single-row **`48 px`** desktop header (`> 980 px`) divided into three equal-flank zones around a centred search field (`400 px` centre at `>= 1400 px` → `x16–504 / 520–920 / 936–1424` at `1440`; `352 px` centre at `981–1399 px` → `x16–448 / 464–816 / 832–1264` at `1280`):
    - **Left (`#frame-crumbs`, `nav[aria-label="Places"]`):** `#history-back`, `#history-forward`, narrow `#frame-out`, outermost World Map crumb, real sanitized folder basename via `rootDisplayName` rather than `"Scan root"`, collapsing middle ancestors, current `[aria-current="location"]` crumb, and `#frame-board-slot` carrying the World Map board-reader book beside the board crumb.
    - **Centre (`#search-bar`, `role="search"`):** centred `34 px` Subject search field; when a subject is pinned, `#search-destination-field` (`Path to…`) shares the same single-row centre track (expanding slightly toward whichever input has focus).
    - **Right (`#frame-actions`):** compact `#knowledge-center-btn` showing the primary scan count (`.stats-primary`, keeping `.stats-detail` in the DOM for `aria-label` and `title` while the full breakdown lives inside Knowledge Center), `#scan-actions-slot` (`Scan` on hosted copies; `Scan` menu or read-only provenance chip on standalone scanner copies), `#share-view-btn`, `#print-map-btn` where supported, off-map `#frame-appearance-btn` (hidden on Local Map and boarded World Map where the bottom dock owns Appearance), and `#frame-more-btn` / `#frame-more-menu` (holding `Blank copy` download on hosted copies and `Save Copy` on writable standalone scanner copies; omitted when empty).
    - Below `980 px` (`<= 980 px`): two purposeful rows (places + scan count above; search + utility actions below) preserving `44 px` touch targets down to `390 px` / `320 px` with zero horizontal overflow.
  - **Unified bottom-centre dock & popovers:** Both the Local Map (`.perspective-controls`) and the World Map (`.world-tools`) share one `48 px` floating dock grammar centred strictly on the viewport (`16 px` above the bottom, `36 px` control targets, `18 px` icons, single outer boundary, `10 px` radius, sparse dividers, filled pressed state, no resting borders around individual icons). **Key** (`#frame-key`, segmented into **Appearance** [`#tuning-palette`, plus the **Dark board** (`D`) switch whenever a boarded World Map is active], **Show** [5 file-type checkboxes], and **Legend** [`#map-legend`]) opens upward from the Local Map dock (all three sections) or from the World Map dock's **Appearance** button (**Appearance** only), and downward from `#frame-appearance-btn` when off-map (for example inside Knowledge Center). **Tuning** (`#frame-sheet`) opens upward on Local Map. `<a class="skip-link" href="#views">` remains the first keyboard Tab stop.

## 2. Persistence, Shared Links (`?s=`), and Viewer Isolation

### Viewer-local storage (`persistence/local-storage.ts`)
Stored inside guarded `try/catch` blocks so blocked storage degrades cleanly to defaults:
- `live-docs-explorer:ui:v2`: Display filters, scene-wide `showDescriptions`, per-surface `showConnections` overrides (`3d-flow`, `3d-structure`, `2d-structure`, `2d-flow`), and Tuning levers that differ from shipped defaults, plus viewer-only preferences (`palette`, `marbles`, 2D `reads` mirror preference).
- `live-docs-explorer:nav:v1:<data path>` holds the hosted Explorer's active view, 2D/3D perspective, 3D layout, subject, opened directories, evidence reader target, discovery target and reading choices.
- `live-docs.world.theme`: World Map sky (`"light"` or `"dark"`, synced to `html[data-world-sky]`).
- `<board key>.positions` and `.connections` hold manual piece coordinates and the World Map's `Show connections` preference. A newly scanned board, including one extended with Add Folder, keeps these in the tab until closed or replaced.

**Hosted bundles** use the resolved pathname of the data file. Opening a sample directly or pointing the site's Explorer at it with `?data=` returns to the same place. The board key combines that pathname with the board's own path. Two bundles served from the same data pathname at different times share a place.

**Standalone copies** (`persistence/storage-scope.ts`) use a digest of the page address without query or fragment, the saved root names in order and any authored board's path and text. Changing source files under those roots preserves the layout. Changing the path, root names, root order or authored board starts fresh. Order matters when two names simplify alike and the second piece gets a suffix. Replacing a page in place with those same identifiers is indistinguishable from an update. Add Folder and New Scan remember the exclusion list and case setting together under the opening document's key (`.leave-out`). Viewer preferences including the sky remain shared wherever the browser shares storage.

### Compressed URL state (`persistence/link-format.ts`, `persistence/link-resolve.ts`, schema `v: 4`)
On a published map the `lz-string` compressed `?s=` query parameter carries a Format 4 payload (`LINK_FORMAT = 4`). View codes use the same packed text after `ld:`. The reader (`readLinkText`) checks the URI-safe alphabet, bounds unpacked length with `unpacksWithin` (`MAX_VIEW_STATE_CHARACTERS`) before decompressing, accepts only `v: 4` (with up to `MAX_LINK_NAMES = 2000` names and `MAX_LINK_SETTINGS = 256` layout settings), and rejects any unknown key, wrong address kind, or invalid value in one line repeating nothing of the link. Only unknown or out-of-kind layout settings in `look.settings` are dropped and reported in `droppedSettings`, so retiring a Tuning lever does not break existing links. Every name is then resolved against the recipient's scan through one gate (`resolveLink`) using exact, case-sensitive `"link"` addressing; absent or ambiguous names stay in `notFound` and `ambiguous` so surviving held items can still open.

| Key | Meaning |
| --- | --- |
| `v` | Schema version (`4`) |
| `scan` | Optional 8 lower-case hexadecimal character tag naming the scan or estate the link was made on. Informs `scanMismatch` only; decides nothing about resolution. |
| `ask` | Required group describing what is held and asked (canonical addresses unless noted): |
| `ask.subject` | Selected subject `file` address (need not be held). |
| `ask.held` | Held items, oldest first: canonical addresses (`file`, `folder`, `row`, `internals`, or board kinds) or board-road references (`a -> b -> kind label`). |
| `ask.to` | Path destination (`file`, `row`, or `folder`), starting from the newest held file, row, or folder (requires a valid path start in `ask.held`). |
| `ask.via` | Chosen reference (`a -> b -> kind label`) among several joining the same two endpoints (only with `ask.to`). |
| `ask.at` | Chosen step stood on: `{ step, address }` with zero-based `step` (`0..100000`) and `file` or `row` address (the UI counter and `link --step` count from 1; only with `ask.to`). |
| `ask.compare` | Stationary row comparison: `{ rows: [rowA, rowB], with, front: 0 \| 1 }` where both distinct `row` addresses and `with` (`file`, `row`, or `folder`) are in `ask.held`. |
| `ask.read` | Open evidence reader target: `{ of, as?: "document", section?: string }` (`file`, `row`, `internals`, or `folder`; `as: "document"` requires a `file` and may carry a `section` anchor without control characters). |
| `ask.found` | Last discovered `file` or `folder` (independent of reader open state). |
| `ask.reachFrom` | Knowledge Center `"Reachable from"` walk start (`file`, `row`, or `folder`). |
| `ask.group` | `true` to expand indirect neighbours of what is held in 3D Flow (omitted when off). |
| `ask.when` | Historical commit SHA (`7` to `64` lower-case hexadecimal characters). |
| `ask.hidden` | Hidden file kinds, strictly in canonical order `["code", "tests", "assets", "docs", "unsupported"]` without duplicates (omitted when all five are shown). |
| `ask.builtOn` | `true` when the World Map `Built on` layer is active. |
| `ask.slice` | Derived World Map subset: `{ of, show }` where `of` lists distinct `system:` or `region:` seed addresses and `show` is `"only"`, `"uses"`, `"usedBy"`, or `"both"`. |
| `start` | Required group describing where the link opens: |
| `start.picture` | `"world"` (World Map), `"room"` (3D Local Map), `"cards"` (2D Local Map), or `"center"` (Knowledge Center). |
| `start.arranged` | Optional `"structure"` or `"flow"` (allowed only when `start.picture` is `"room"` or `"cards"`; omitted leaves the viewer's own arrangement). |
| `look` | Optional group describing how the sender was looking (omitted when empty): |
| `look.room`, `look.cards` | Arrangement (`"structure"` or `"flow"`) for the *other* Local Map perspective (forbidden when `start.picture` already opens that perspective). |
| `look.picture` | Local Map perspective (`"room"` or `"cards"`) kept behind `"world"` or `"center"` (only when `start.picture` is `"world"` or `"center"`). |
| `look.dialog` | `true` when the open reader stands as a reading dialog over 2D cards. |
| `look.rows` | Cards with revealed rows: `{ of, show: "connected" \| "all" }[]` (`file` address). Retained through 3D; does not pin a file. |
| `look.unfolded` | Closed `folder` addresses explicitly unfolded in 2D via hub-folding pills (`link --open-connected`). |
| `look.popped` | `folder` addresses whose 3D Flow `Directory Skin`s stand popped open (`link --pop`). Emergent community shells in unscoped 3D Flow are excluded from `look.popped` and persisted only in `window.history.state` because they are not directory addresses. |
| `look.descriptions` | `false` when inline descriptions are folded globally (omitted when shown). |
| `look.described` | Per-item reading-disclosure overrides: `{ of, open: boolean }[]` (`file`, `row`, or `internals`). |
| `look.connections` | `{ world?: boolean, map?: boolean }` overriding resting `Show connections` where it differs from the active surface default (`world: false`, `3d-flow: false`, `3d-structure: false`, `2d-structure: false`, `2d-flow: true`). |
| `look.authors` | `true` when the history step panel displays commit authors. |
| `look.settings` | Layout settings from Tuning (`LayoutSettings`). Omitted with `link --without-tuning` or when the sender unchecks **Include layout settings** (leaving the viewer's own settings). |

**Context-aware Share popover, portable View Code (`ld:<compressed>`), and host-safe URLs (`persistence/view-code.ts`, `panels/share-popover.ts`, added 2026-12-10):**
- One quiet **Share view** icon button (`#share-view-btn`) in the right header zone (`#frame-actions`) opens the Share popover across World Map, Local Map, and Knowledge Center.
- On a map the HTTP(S) host can reopen (`isShareableWebSurface` and no local scan or history attached), the popover offers **Share link** (full `?s=` URL), **View code** (`ld:<compressed>`, reusing the exact `?s=` payload), and **Open shared view** (paste either a `ld:...` code or a `?s=`/`#s=` URL).
- **Include layout settings** starts checked each time Share opens, even at defaults. Unchecking it omits only `look.settings` from the link and code. Structure or Flow, pins, opened folders, filters and path stay in both. The address bar, browser history and paste field stay as they were. The command line sends a fresh page’s settings unless given `--without-tuning`.
- Standalone read-only HTML exports (`data-read-only-share="true"`), `file://` opens, `blob:` URLs, SharePoint `/_layouts/` viewers, in-page scans and locally attached histories offer **Copy view code** and **Open shared view**. These views omit **Share link**. A recipient needs the corresponding data to follow a code.
- URL readers (`readUrlState`, `parseNavigation`) fall back passively to `#s=` when `?s=` is absent, and `writeUrlState` preserves every foreign query parameter (`?data=`, `?csf=1&web=1&e=...`) while updating only Explorer-owned keys. Pasting a `ld:...` code or `?s=`/`#s=` URL into the top search bar (`Ctrl+K` / `/`) also surfaces a direct `"Open shared view"` action row.

**Exporting a 2D Local Map to PDF** (`panels/print-map.ts`, `styles/print.css`)

**Export to PDF** beside **Share view** opens a non-blocking popover (Ink: Monochrome/Color; Paper: Auto, Letter, A4, Tabloid, A3, Arch D, A1, A0; Orientation: Landscape/Portrait; plus Facing vs. Visible sheets during stationary Compare) and invokes the browser's native print dialog (`window.print()`, where users choose *Save as PDF* or a printer). Pan and zoom to choose a segment, or use **Fit current scope** first. A card touching the edge prints in full, and multi-sheet views ask before opening preview. Both `Ctrl+P` / `⌘+P` and the browser’s own Print menu use the exact same `@page local-map` sheets (`Ctrl+K` and `/` focus Search).

The page reads the settled map before switching to print media. A named page with zero page margins and `color-scheme: only light !important` keeps browser headers, local `file://` paths, and dark-mode strips off printed sheets. Print preview can change the browser's reported viewport width, so only screen changes may move focus into a narrow reader. Closing preview removes the temporary drawing. The map's camera, colours, history and saved preferences stay in place.

**Viewer isolation (`persistence/own-settings.ts`):**
Opening a link or code, including via Back or Forward, applies the filters it specifies. Layout settings start from the viewer’s own choices each time, then apply any settings the sender included. Only changes the viewer makes to individual controls update their saved preferences (verified by `tests/e2e/link-settings-not-saved.spec.ts`). Palette, Marbles, Mirror, and World Map theme/positions never travel in links.

**Browser history (`persistence/place.ts`, `persistence/history.ts`):**
Moves between places push a browser history entry; refinements within a place (pan, zoom, single-setting adjustments) replace the current entry in place. Releasing others (`Fold others away` / `Unpin others`) pushes a reversible step. Choosing a different reference or opening the reader adds a place. Stepping along a path updates the current entry, including an already open reader. On return, check the step's index, file and row against the recomputed route. A stale step falls back to the start. A missing reference gets an explicit message so the page cannot quietly substitute another reference.

**Locally supplied data.** Choosing a folder, adding another folder, picking a scan file or attaching a history file keeps subsequent exploration in this tab. The browser can return to those places with Back and Forward. Reloading a hosted page must never carry a local selection to the host in the request URL. This applies to file and directory actions as well as automatic address updates. A scan or history already supplied by the page can still open at a bookmarked place. Verify both cases in [the browser](../../tests/e2e/scanner-navigation.spec.ts).

## 3. Search Bar and Shared Path Report

One top search bar (`search/search-bar.ts`, `search/search-field.ts`, `search/graph-search.ts`), focused from anywhere by `Ctrl+K` / `⌘+K` or `/`, serves every view:

- **Subject search:** matches directories by name or trailing path segments (e.g., `live-docs/history`, `history/`), files by name (with or without extension) and path, and public symbols. Results group hierarchically (directory → file → matched symbols), keeping the top 12 files with explicit expandable fold rows counting omitted symbols, files, and directories. Choosing a result opens Local Map (if elsewhere) and makes it the newest pin.
- **Path destination** appears once a file, symbol or directory is pinned. The shared [engine walk](../../packages/engine/src/live-docs/pathfind.ts) tries uses, then users. It seeks continuous row evidence in both directions before accepting a file route. Counts in the suggestions include both endpoints. Unreachable matches fold behind an explicit count. **File path only** identifies a limit in the evidence, keeping the original question in the fields and unsupported names off the strip. History answers with file connections from that commit.
- **Shared path report (`#path-report`, `search/path-hops.ts`):** sits above both 2D and 3D maps, naming hops left-to-right from the asked start to the asked destination with explicit relation words (`uses` or `is used by`). When multiple hops share a basename (e.g. `App.config`), `disambiguateHopContexts` prints the shortest distinguishing trailing directory suffix beneath each colliding hop. Each hop is a keyboard button inspecting that file without clearing the path; **Clear** drops the path, preserves pins, and returns focus to the destination input.

## 4. Evidence Reader and Knowledge Center

- **Board book.** When the bundled document matches the displayed board, the book opens that Markdown in the reader. The board text travels as an ordinary reader target. The book copies its path. Use Ctrl+C over a named address to copy the complete address. A text selection or focused input keeps native copy.
- **Evidence reader (`detailPanel.ts`, `reader-links.ts`, `reader-sections.ts`, `markdown.ts`):** displays authored `Purpose` / file description, a unified scrollable **Public Symbols** section (structured entries with kind, non-circular `L<line>` badge, openings/contracts, linked parameter/return signatures, and full Markdown descriptions; compact rows/wrapped chips folded past 32 for bare undescribed runs; collapsible `Jump to symbol · N` index for `>= 8` symbols; in-place `.is-inspected` highlight and scroll-to-symbol instead of a duplicate top block), navigable **Re-Exports** (`file.reExports`), dependencies (including italic dashed `Left Unlinked` reasons), dependents, authored `Notes`, and related/citing Markdown. Raw HTML in docs renders strictly as text; external URLs open only on user click; internal doc links navigate inside the reader with its own Back/Forward stack without moving the map. On narrow (`<= 760 px`) or short (`<= 480 px`) viewports, or when opened as the reading dialog, the reader runs as a modal dialog trapping Tab and setting the map `inert`. Footer provides `Download Markdown`.
- **Knowledge Center (`panels/sources-facts.ts`, `panels/sources-view.ts`, `download.ts`):** opens as a press-triggered overlay anchored to `#knowledge-center-btn` while keeping the active map mounted underneath (zero hover camera movement). Computes all facts purely from the graph index, leading with unified eight-reason **Reading Stops** (`stopsOf(graph)`: `Unanswered`, `Ambiguous`, `Runtime value`, `Internal code`, `Not read`, `Unsupported`, `Left out` [count-only], `Unresolved`), followed on hosted multi-sample static sites by curated **Walkthroughs** (`data-section="walkthroughs"`, suppressed on `file://` standalone copies), Blank Copy (on hosted pages), (e.g., `history`, `none (not included in this snapshot)` on CLI-packed read-only snapshots, or `none (scanned in browser)`), collapsible `<details>` inventory breakdowns (`By directory`, `By extension`), entry points by reason, interactive **Reachable from** walk, disconnected groups, unreferenced symbols, keyboard-accessible related Markdown tree, untrusted-data **Copy for agent**, and local `blob:` downloads (JSON facts, flattened Markdown, or ZIP archive).

## 5. Segmented Key (Appearance, Show, Legend) and Surviving Tuning Controls

### Key (`#frame-key`: Appearance, Show, Legend)
Opened upward from the bottom dock on Local Map (all three visually separated sections) or from the World Map bottom dock's **Appearance** control (**Appearance** only), or downward from `#frame-appearance-btn` off-map (**Appearance** only):
- **Appearance (`#frame-key-appearance`):** `Palette` (`#tuning-palette`, 7 palettes: `Graphite vivid` default, `Moonlit ink`, `Slate structure`, `Legacy`, `Aurora night`, `Rosewood jade`, `Paper`). Viewer-owned: excluded from Tuning's changed count, Tuning Reset, and shared links.
- **Show (`#frame-key-display`, 5 unified checkboxes — all `true` by default):** driven by one shared predicate (`fileAllowedByFilters`) across both 2D and 3D:
  1. **Show Code** (`#filter-toggle-code`) — working source code archetypes.
  2. **Show Tests** (`#filter-toggle-tests`) — test files (`test` / `testing`).
  3. **Show Assets** (`#filter-toggle-assets`) — binary assets (`asset`).
  4. **Show Docs** (`#filter-toggle-docs`) — projects hand-authored related and citing documents into both 2D cards and 3D spheres. Turning it off hides document nodes while leaving `Documented` backing marks on code files.
  5. **Show Unsupported Files** (`#filter-toggle-unsupported`) — files no reader handled (`archetype: unsupported`).
  Explicitly pinned, selected, or path-member files stay visible even if their kind is unticked.
- **Legend (`#frame-key-legend` / `#map-legend`):** live 2D or 3D visual encoding key matching the active reading direction.

### Surviving Tuning Panel (`#frame-sheet`, `shared/template.html`, `panels/tuning.ts`)
Changed settings are badged on the Tuning header (`panels/tuning-changes.ts`) and reversed via **Reset to defaults** with one-click undo (`panels/tuning-reset.ts`), preserving viewer-owned `palette` and `reads`. `Export layout settings` (`#export-layout-settings`) downloads current values as JSON.

The legacy `Compact` / `Relaxed` preset buttons were retired in November 2026, **20 settled Bucket A controls** were removed on 2026-12-06, `Text Resistance`, `Name Growth`, and `Control Resistance` left on 2026-12-11, `Structure Lines` left on 2026-12-15, and `Colour` / `Page` (`Frame`) left on 2026-12-16 (with `Palette` moving to Key → Appearance and `Marbles` moving into `3D Layout → Appearance`). The surviving controls are:

- **2D Wires:** `Stub Factor` (`0.8`), `Stub Min` (`8`), `Stub Max Offset` (`40`), `Vertical Offset` (`0`), `Direction Marks` (`None` default / `Along` / `Against`).
- **2D Layout:** `Column Gap` (`100`), `Membrane Evenness` (`2`), `Card Gap` (`24`), `Directory Gap` (`28`), `Height Cost` (`5`), `Width Cost` (`5`), `Return Cost` (`1500`), `Membrane Simplicity` (`200`), `Row Levelness` (`2`), `Hover Dim (Symbols)` (`0.5`), `Hover Dim (Lines)` (`0.1`), `Lace Reach` (`18`), `Lace Curl` (`12`), `Lace Width` (`2.5`), `Lace Taper` (`0.5`), `Symbol Order` (`Layout` / `Alphabetical` / `Order of appearance`), `Move` (`450 ms`), `Way Down` (`Folder Alone` / `Carries The Question`), `Arrival` (`Reading, Then Neighbours` default / `Reading` / `Neighbours`), `Arrival Waits` (`While Pointed At Or Focused` default), `Arrival Rest` (`1.5 s`), `Framing` (`By Hand` default / `Follows Pins` / `Follows Pins, Out To Files`), `Step` (`With Its Lines` default / `Whole` / `Least Pan`), `Pin That Many Use` (`Folders` default / `Every connected file a card`), `Slot Lines` (`2`), `Starts Before The Picture` (`8`), `Search Starts` (`32`), `Search Patience` (`8`), `Least Gain` (`0.1`), `Churn Cost` (`100`).
- **3D Layout:**
  - *Discovery:* `Group Wrappers` (`Skin` default / `Off`), `Shell Depth` (`2`), `Reveal Frames` (`60`), `Scan Growth` (`Off` / `Path order` / `First-commit order`), `Scan Pace` (`As measured` / `Four times slower`).
  - *Forces:* `Repulsion` (`160`), `Spring Strength` (`0.3`), `Flow Polarity` (`Hyphae` default / `Gentle` / `Outward` / `Off`), `Door Pull` (`4`), `Gravity` (`0.015`), `Group Separation` (`0.2`), `Tether` (`0.02`), `Settle Hold` (`0.02`), `Citing Pull` (`1`), `Repulsion Reach` (`0`), `Update Energy` (`1`), `Approximation` (`0.3`).
  - *Spacing:* `Link Gap` (`110`), `Coupling` (`1.6`), `Clearance` (`8`).
  - *Appearance:* `Base Radius` (`4`), `Symbol Scaling` (`1`), `Wire Thickness` (`1.5`), `Node Zoom Resistance` (`0.3`), `Name At` (`12`), `Wire Zoom Resistance` (`0.9`), `Membrane Frost` (`0.65`), `Chamber` (`Terrarium` default / `Off`), `While Moving` (`Full Size` / `Half When Slow` / `Two Thirds When Slow`), `Marbles` (`Off` default / `On`).
- **History:** `Axis` (`By date` default / `By step`), `Ticks` (`Automatic`), `Play Rate` (`2`), `Changed Files` (`Dim the rest` default / `Glow` / `Glow and dim the rest` / `No emphasis`).

## 6. Bundle Delivery and Content Security Policy

- **Multi-file static site (`shared/staticBuilder.ts`, `shared/staticExplorerData.ts`):** `live-documentation:visualize` writes `index.html`, `explorer-data.json`, `static/{index.js,styles.css}`, optional history payloads, and a blank `live-documentation-scanner.html`. Served over HTTP; opening `index.html` over `file://` triggers a clear one-sentence `role="alert"` refusal (`errors.ts`). Hosted Blank Copy controls navigate to the scanner in the same tab (with `Back to Explorer` return) while keeping one-click `.html` download intact.
- **Single-file scanner, multi-folder World Map & Dual `Save Copy` (`shared/scannerBuilder.ts`, `client/scanner-entry.ts`, `client/scanner-ui.ts`, `client/stored-scan.ts`, `client/scan-worker.ts`):** embeds the Explorer, host-neutral `FileHost` engine, the Tree-sitter runtime and eight language grammars into one Portable Workbench HTML file that runs directly from `file://` with zero server (see [Engine and Hosts](engine-and-hosts.md)). Supports same-tab `+ Add Folder` scanning that merges scans into one canonical `.fpk` (linking cross-folder openings via `estateGraph.ts`) and synthesizes a live World Map board, plus dual `Save Copy` output: **Lightweight Share (.html)** (read-only snapshot stripping the scan worker and nine WebAssembly payloads, cutting ~3.5 MB while preserving the exact SHA-256 CSP hash, also available via `build-scanner --read-only` / `visualize --single-file --read-only`) alongside **Portable Workbench (.html)**, **Blank Copy (.html)**, and **Stored Scan (.fpk)**.
- **What travels with a copy.** Both filled HTML formats embed the same scan bytes, including facts outside the displayed scope. A single-file export includes a board only on explicit request. The embedded metadata carries its workspace-relative path and text. Sample folders come from an explicit workspace or configuration and must contain files in this scan. Saving another copy of the original scan preserves its bundled board and history. Replacing the scan or making a blank copy drops both. A history file attached during exploration stays separate.
- **Strict CSP (`shared/template.html`):** `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'`. No inline event handlers; `?data=` and history URLs must be same-origin; enforced across every bundle by `tests/e2e/no-network.spec.ts`.

## 7. Key Shell Modules

- **Bootstrap & Core:** `client/index.ts`, `client/types.ts`, `client/root-name.ts`, `client/dom.ts`, `client/errors.ts`, `client/announce.ts`, `client/palette.ts`, `client/layout-presets.ts`, `client/graph-helpers.ts`, `client/pathfind.ts`, `client/reference.ts`, `client/bootstrap/{index,landing,entry-heuristics}.ts`.
- **Copy-paste (`Ctrl+C` without selecting):** `client/copy/{subject,keyboard,clipboard}.ts`.
- **Search & Reader:** `client/search/{graph-search,search-field,search-bar,path-hops}.ts`, `client/detailPanel.ts`, `client/reader-links.ts`, `client/reader-sections.ts`, `client/markdown.ts`, `client/reading-state.ts`.
- **Panels & Persistence:** `client/panels/{arrival-bar,sources-facts,sources-view,share-popover,print-map,tuning,tuning-changes,tuning-levers,tuning-reset,frame,frame-crumbs,pin-tray,item-menu,icon-button,spatial-legend,stats-line}.ts`, `client/persistence/{link-format,link-resolve,link-summary,plain-address,lz-bound,view-code,local-storage,storage-scope,own-settings,place,history,navigation}.ts`, `client/download.ts`.

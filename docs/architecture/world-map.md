# World Map

_Contributor guide, updated 2026-12-17. Describes the shipped World Map view, its entry rules into the Local Map, and the remaining multi-repository design questions. Open product forks live in [direction.md](../../AI-Agent-Workspace/Memory/direction.md)._

## Purpose

What the World Map is for and how it works: the outside of everything, where systems are pieces on a board wired by their doors, and where a person understands connectivity across systems and deployment shapes before zooming inside. Its board-file grammar lives in [Boards](boards.md); its high-level picture is in [the vision](../vision.md); the probes that settled the geometry are under `AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Probes/`.

## Shipped view and interaction

- **Reading the board.** When the reader carries the exact board text, the book opens the author's account. Its tooltip gives the board title and counts. Issues remain visible beside it. A board beside the scan root can assign that entire folder to one piece with `From: .`. A more specific piece still owns its own files.
- **Show connections (`CONNECTIONS_ICON`, default `On`).** One unified **Show connections** toggle replaces the earlier road-only `Structure`/`Flow` pair on the World Map without moving any piece. `On` draws pieces alongside every road and region crossing; `Off` keeps the board quiet at rest and reveals connections interactively for any hovered, focused, or pinned piece, door, road, or crossing (plus dotted library `stands` lines while `Built on` is pressed). Whenever resting roads or standalone crossings are hidden, **Show connections** wears the shared `.has-unshown-connections` dot counting the exact number hidden (`quietConnections` in `model.ts`). The toggle persists per board under `${storageKey}.connections` beside each board's own piece positions because different boards carry very different road densities, while incoming `?s=` (`wm.c`) links override the session without mutating saved preferences.
- **Multi-pin hop-by-hop trail & 1-hop framing.** Clicking pieces, doors, roads, or panel neighbour links appends to an ordered pin trail (`pins`), keeping the active hop's direct connections bright while dimming earlier hops' non-direct roads (`.dim-trail`, never snapping them off). Clicking an earlier pin promotes it; clicking the active pinned item unpins it cleanly (double-clicking still enters the piece/door). Clicking empty board, pressing `Esc`, or pressing the plain `Clear N pins` control in a multi-pin panel header clears all pins. Pinning gently pans and zooms out at the current bearing (`framePinSubjects` in `layout.ts`, `scale ∈ [0.45, 1]` on desktop, clamped `>= 0.80` on `<= 760 px` viewports) so 1-hop neighbours and touching roads clear the bottom-left dock, cancelling immediately on any manual pan, orbit, wheel, or camera key.
- **What a wire means.** A scanned wire groups file references. It shows who uses what and whether the evidence comes from source, configuration or a contract. It cannot establish what ran. References through doors (`road.kind === "call"` internally) hang between them. Square doors offer and round doors use. The palette’s role colours and moving dashes lead from the offering door to the using door. The shapes remain when motion stops. A warm sleeve marks a crossing the author drew. An author-declared connection keeps the role colours with a still, broken stroke. It has no file evidence. Point to or pin a declared wire or an end to see the author’s `over` label on the line when it fits. The full label and any address remain in the panel.
- **Code dependencies.** Dotted lines on the board (`stands`) start with a filled dot under the using piece. A clear run stays straight. A direct dependency bends around intervening stations so it stands apart from a chain. Reciprocal dependencies depart on opposite sides. An author can draw a dependency with `depends on`. It stays on the ground with longer dashes, keeping bundled code distinct from an external service. The curves live on the board and turn with it.
- **Tests and samples.** A containing system keeps these files in its count. Its panel separates their openings, unmatched references and packages from its own. A reference involving those files has a separate dot-and-dash line on the ground, with no door on the host. A parallel link bends away from the ordinary one. Select the wire directly or open **In tests and samples** to follow the evidence. Entering the host does not automatically pin files from those wires. A piece explicitly inside a sample describes that sample in its own right.
- **Systems outside the scan and unmatched references.** A piece with no `From` renders hollow with dashed edges. The board can describe something planned or something outside the scan. A declared door with no known users draws dashed with an outward stub. An **unmatched reference** (historically called a *ghost* in internal `ghost:` / `door:P?basis.L` keys) is a route, address, or database object that nothing on the board provides. It draws as a dashed consumer door facing outward with a stub into the air; when `4` or more share one wall (`GROUPED_UNMATCHED_MIN = 4`), they collapse into a single counted `20 px` capsule registered with `settleLabels()` chrome clearance and opening one consolidated `N unmatched references` panel (syncing as a single pin in the Pin Tray without leaking into canonical Format 4 links).
- **Nested repositories & submodules (`nested-repos.ts`, `model.ts`, `controller.ts`, 2026-12-17).** When a scan carries `nestedRepositories`, each entry is assigned strictly to its deepest owning piece (`assignNestedReposToPieces`, matching `countPinsByPiece`) with zero extra building shapes and zero DOM cost when absent. Pieces with nested repos show a muted-ink inline SVG `─○─` glyph (`g.w-nested-glyph`, reusing `NESTED_REPO_GLYPH_PATHS` beside `.w-name`, keeping `textContent` pure) at `L1`–`L3` (hidden at `L0`, mirrored in print export, off roofs/walls); hover peeks list honest status (`Pinned by <parent> · <sha8> · working copy not diffed`, `Not checked out`, or `Separate repository · working copy not diffed`), and pinned panels offer click-through links into initialized directories.
- **Sky theme and doorway coupling.** The World Map defaults to a light daytime board and offers a dark moonlit board whose deep sky (`.world-sky`) renders an analytical crescent moon (`w-moon`) with radial glow and three distant pinpoints of starlight. `html[data-world-sky]` records the remembered sky (`"light"` or `"dark"`) so 2D Local Map doorway sunlight/moonlight beams match the World Map's sky across deep zoom (still open for the owner's longer evaluation before locking).
- **Camera, continuous semantic zoom LOD, and legibility (`projection.ts`, `layout.ts`, `controller.ts`, `world.css`, updated 2026-12-17).** Looking straight down squares the board to the nearest right angle. Looking back up restores the previous framing if the pin, turn and window size stayed the same. A phone in portrait starts closer to overhead and leaves room below for a pin. Drag turns pivot around the actual hit 3D roof or wall surface (`OrbitPivot3D`, `hitPieceSurface3D`, `turnScreenAroundPivot`) rather than viewport-center `z = 0`, redrawing once per frame, and pure pan moves skip fixed-glyph walks and synchronous label settling until pointer release (`cameraUpdateNeedsSettle`). Wheel zooms smoothly without automatically leaving the World Map; entering a piece or door happens via double-click, keyboard activation, or the pinned panel action. On unpositioned boards, `autoPlace` keeps 1–3 region groups stacked vertically and wraps 4 or more into a compact multi-row grid chosen to minimize empty slots (preferring a ratio near `1.5`, e.g. `4 -> 2×2`, `6 -> 3×2`, `8 -> 4×2`, `9 -> 3×3`, `12 -> 4×3`) so large boards avoid long diagonal strips or lonely corners. Zoom reaches down to `WORLD_MIN_ZOOM = 0.08` so 50–200 piece boards fit cleanly, classifying projected piece span (`piecePx = 84 * k`) with hysteresis into four continuous LOD bands (`worldZoomLodBand`): `L0` Macro (`< 26 px`, dropping per-piece blur filters, strands, subtitles, and unfocused labels/doors while setting bold `13px` region names), `L1` Neighborhood (`26–39 px`, hiding subtitles, hiding unfocused door groups on dense boards with more than 20 pieces, promoting bold region names with stronger halos, compacting door ports `3.5→5 px`, pausing unfocused `.w-flow` animations), `L2` Building (`39–150 px`, full names, subtitles, hiding dimmed background door groups on dense boards, and keeping region names at `11px` on small boards and `12px` on dense boards), and `L3` Close-up (`>= 150 px`, growing and shearing wall ports physically into the building wall plane via `projectWallAperture` / `doorPortSvgTransform`). Dense walls with 6 or more doors widen usable wall slots toward `0.10..0.90`, and `clampDoorPortRadiusPx` bounds port radius against projected vertical wall height on thin slabs, per-port pitch on walls with 5 or more doors, and the outer corner inset on walls with 6 or more doors (applied across `L1`–`L2` on dense boards with more than 20 pieces and across `L3` on all boards). On dense boards, resting wires soften by LOD band (keeping focused wires at full opacity), and inactive region headers dim alongside unfocused pieces. Dense boards (`> 20` pieces) also aggregate 2 or more inter-zone roads sharing an ordered `(fromZone, toZone)` pair and relationship family (`call`, `declared`, or `stands`) into directional curved bundles (`w-layer-bundles`, `buildZoneRoadBundles`) anchored along each zone mat's facing perimeter edge (`zoneBundleEndpoints`, sorted by slope with reciprocal/sibling tie-breaks so ribbons never converge on one interior knot or cross at exit), composited under a single isolated layer opacity (`0.36` light, `0.22` dark, lifting to `1` while focused with dimmed siblings at `0.12`/`0.10`) so overlapping ribbons never stack into bright hotspots. Bundles use sublinear stroke width (`1.8 + 1.15 * log2(count)`, capped at `7.5 px`), a midpoint direction chevron, and exact counts plus individual road links on hover or click (without emitting synthetic links). Bundles stay active at `L0` and at crowded `L1` (`visiblePieces > 24` or `piecePx < 34`, `shouldBundleZoneRoads`), expand immediately on focus or once density clears, and honor **Show connections**, **Built on**, and print export. On dense boards (`> 20` pieces), walls with 2 or more ports whose pitch drops below `9.0 px` or whose projected vertical wall height drops below `6 px` collapse into a compact `13 px` neutral-bordered (`--w-muted` when mixed, role-colored when single-role, dashed when every port is virtual/unmatched) count capsule (`shouldCollapseWallPorts`, `.w-wall-capsule`, flatter `rx = 3.5` on thin slabs) registered as a hard label-settling obstacle; resting `L0`/`L1` capsules stay hidden, while focused pieces keep tight walls collapsed across `L0`–`L3` until zoom/space fits individual ports (the evidence panel already lists every door). At `L3` and dense `L2`, `clampDoorPortRadiusPx` reserves the port stroke plus at least `2 px` of visible background gap between adjacent ports on walls with 5 or more doors, single ports on thin slabs clamp inside their vertical wall silhouette, and dense tank rims (`5+` doors) step inward to `0.34 rad` from the silhouette tangent. Both `.w-door-group` and `.w-wall-capsule` mount inside per-piece nested `.w-door-clip` exclusion wrappers (`nearerOccludingPieces`, `40`-unit pad) reusing each nearer opaque piece's `world-excl-` `<clipPath>` so rear-building ports never stamp across foreground faces. `draw()` caches fixed-size glyph refs, stub arms, road/piece/token/zone DOM refs, piece silhouettes, external floating HUD controls (`.pin-tray-toggle`, `#world-add-folder-lot`), and projected wire samples so wheel ticks, hovers, and `panelAvoid` avoid repeated DOM queries; wheel zooms also cancel pending hover-rest timers so peeks never pop mid-zoom. Dense top-level region headers anchor on unobstructed outer board perimeter edges (`zoneHeaderAnchor`) facing open canvas, stay bold `13px` across both `L0` and `L1` (matching print export), and hide at `L3` once zoomed inside a single zone. `placeCamera` skips off-viewport fixed-glyph transform writes on boards with more than 24 pieces (catching up newly visible glyphs on pan release or print export), while `settleLabels` skips hidden LOD bands (and far off-viewport labels on boards with more than 24 pieces, re-settling on pan release), queries wire samples, outlines, and placed boxes through uniform 2D spatial-hash grids (`createSpatialPointGrid`, `createSpatialBoxGrid`), avoids HUD chrome and visible port capsules, and settles region headers before piece names at `L0`/`L1` and on boards with 16 or more pieces. At `L1`–`L3` on boards with 16 or more pieces, piece names settle in priority order (focused or hovered, direct neighbor, higher connection degree, nearer depth), capping non-focused resting names at `6` per top-level region on `L1` (`DENSE_L1_MAX_NAMES_PER_REGION`), keeping focused labels clear of region headers, shifting slots inward away from a `6 px` viewport inset, and culling non-priority names (`data-lod-culled="true"`) when every candidate slot clips the viewport or collides with HUD chrome/capsules or an already-placed name or region header (`18 px × 12 px` padding at `L1`, `8 px × 4 px` at `L2`/`L3`), restoring them automatically as space opens or on hover/focus. Barely-peeking off-screen pieces (`isBarelyPeekingPiece`, center outside viewport and `< 24 px` visible width or height) never stamp labels over a different visible piece's silhouette. Hover waits for a 350 ms rest. Clicking a name, region, door label or wire caption pins what it names.
- **Derived board slices (`ask.slice`, `sliceWorldModel`).** Pinning any piece or region whose slice hides at least one system offers a plain action (`pieceFilterAction`: **Only connected**, **Only this region**, or **Filter connections**), deriving an on-the-fly subset of the board (`only`, `uses`, `usedBy`, or `both`) without duplicating board data. Slices stay strictly orthogonal to pinned trails and scan leave-out redaction: hidden pieces keep their positions, a top chip (`Showing M of N` with inline `Only` / `Both` / `Uses` / `Used by` / `Show all` toggles, wrapping cleanly above the toolbar on `<= 760 px` viewports) reports the exact hidden count, honest dashed boundary stubs mark wires crossing outside the slice, and the slice travels cleanly in Link Format 4 (`ask.slice`).
- **Authored external links vs. in-map navigation pills.** Pinned piece **and region** panels visually separate authored external web links (`- Links:` on `board.md`, valuable even on dark unscanned third-party pieces) as standard underlined hyperlinks with an external-tab icon (`target="_blank" rel="noopener noreferrer"`, strict `http://`/`https://` only, plus a copy-URL button) from rounded internal navigation pills (`.world-nav-pill`) that smoothly pan and pin another piece or region inside the board.
- **Door names.** A piece shows as many of its door names as fit closer to their own port than to a neighbour’s. Selecting a port singles out that door. Selecting a scanned wire names the doors at both ends. In these closer looks a file count or kind can give way to a name. If the name cannot fit clear of the other labels and the pinned panel, the port remains and the panel carries the name.
- **Selecting a wire.** Solid pieces and doors take precedence. Where several visible strokes share a hit area, the nearest wins in the current view. Within three screen pixels of a tie, the selection's own wires come first and a click offers the other wires in the panel. A shared pin carries only the chosen wire, including the declared destination and transport where supplied. Hidden wires take no pointer.
- **Regional crossings.** A single sleeve can represent several declarations. The panel lists each one separately on either region and on wires crossing their boundary. A regional declaration alone cannot tell us which transport an individual call uses.
- **Docked evidence.** A peek prefers the bottom left when clear, trying other corners and then a place beside its subject. A pinned panel stays in the lower left. A shadow at the bottom indicates more to scroll. A pin or a shared arrival can pan the camera to clear the selected ends and wire, scaling down if needed to keep a previously complete set of pieces in view. A deliberate pan, turn or zoom still wins.
- **Following a connection.** From either piece, choose a neighbour’s name to visit it or its wire button to see the evidence, even when the drawing is completely obscured. Tab and Enter reach the same choices. Scanned dependencies and author declarations appear separately. The file, package and sample lists load on first opening.
- **Entry into the Local Map.**
  - **Following a reference** opens the two files together with the exact reference selected. If the scan names a symbol, use its stored identifier and display its name. A file import and a parameter can mention the same type in the same pair of files. The reference key distinguishes them on a shared journey. Back returns to the pinned wire and marks the matching row in the panel once the scan confirms the reference. Either file link still opens just that file. The `Way Down` trial can also open all files on the wire.
  - **Entering a door** (`resolveDoorTarget` / `resolveDoorSymbol` / `doorServingCandidates`) opens the declaring or primary using file and any documented symbol identified by `symbolDoors`. When multiple files in a piece serve the same `(kind, name)` opening, `boardGraph` preserves every serving file (`servedDoors` keyed by `(kind, name, file)`), `resolveDoorTarget` prefers scanned wire evidence when it uniquely identifies one serving file, and refuses to guess alphabetically when two or more serving files remain ambiguous (listing each serving file in the door panel instead). Within one file the same holds for rows (2026-12-16): the door names a row only when exactly one row of the file answers and that row's heading is its own; when two rows serve the same opening, the file opens with no row named, where before the first row in the file's order was taken.
  - **Entering a system tile** (`resolveWorldThingEntry`, decoupled from World Map road visibility):
    - Under Tuning's `Way Down = Carries The Question` when the piece has file-backed wires (budget `WAY_DOWN_CARDS = 24`, prioritizing `call` wires over `stands` so a library is never opened empty-handed), entry lands in **2D Flow** with the wire-carrying files pinned.
    - Under `Folder Alone` (or when a piece has no file-backed wires), entry preserves the viewer's remembered Local Map perspective and layout preference (`directoryLayout` in 2D, `spatialLayout` in 3D).
  - `Way Down` remains a Tuning lever pending the owner's decision on whether to retire it once entry defaults settle.

### How held board things are written

Every board focus translates losslessly to and from the shared address and reference spelling ([address.ts](../../packages/engine/src/live-docs/address.ts)) through pure functions in [model.ts](../../packages/explorer/src/client/views/worldMap/model.ts) (`focusHeld`, `heldFocus`, and `onThisBoard`), relying on board names containing only `[A-Za-z0-9_-]+` (no `.`, `:`, `>`, `?`, or space):

| Board focus | Page id | Held spelling |
| --- | --- | --- |
| Piece (`gateway`) | `gateway` | `system:gateway` |
| Region (`CLOUD`) | `CLOUD` | `region:CLOUD` |
| Shared token | `<label>` | `token:<label>` |
| Offering door (and doorless `from C`) | `offers:P:N` | `door:P.N` |
| Using door | `uses:A:B` | `door:A>B` |
| Ghost door (unmatched `contract` / `configuration`) | `ghost:P:basis:L` | `door:P?basis.L` |
| Scanned road (no door) | `hub>contracts::source` | `system:hub -> system:contracts -> source` |
| Scanned road (to a door) | `portal>gateway:POST api/payments:contract` | `system:portal -> door:gateway.POST api/payments -> contract` |
| Scanned road (tests / samples only) | `explorer>engine::source:incidental` | `system:explorer -> system:engine -> source incidental` |
| Declared road (`to` with door and transport) | `a>b:["to","N","https"]` | `system:a -> door:b.N -> declared over https` |
| Declared road (`depends on`) | `a>b:["depends on",null,null]` | `system:a -> system:b -> declared depends on` |
| Declared crossing between regions | `x>y:["to",null,null]` | `region:x -> region:y -> declared` |

The character immediately after the system name distinguishes the three door forms (`.` offers, `>` uses, `?` ghost), and the near end distinguishes a road (`system:`) from a crossing (`region:`). A declared road's label carries `depends on`, `over <transport>`, or `depends on over <transport>` as needed; a reference written without a kind (`system:a -> system:b`) resolves through `onThisBoard` to every matching road between the two so the caller can offer candidates.

## The scenarios

Sources are the chat record; the full index is [the mined scenarios](../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/Research/owner-scenarios-mined.md).

1. **The estate at work.** Portal (WebForms + Web API 2) to Gateway to WCF Hub to WCF PaymentService to SQL Server to Oracle across several repositories in a TFS monorepo, where Oracle and the linked server are never scannable. Facts no disk scan can reach (SQL stored as database rows; values moved into external key vaults) ride as declared connections beside scanned evidence.
2. **This repository.** Its [own board](../../board.md) shows one repository, the services that publish the Explorer, and what the downloaded scanning page uses locally. The [earlier package sketch](../../tests/e2e/package-board.ts) exercises crowded wiring in tests.
3. **Two directories, no board.** Pointing at one folder creates a board and scans it; pointing at another scans it alone and joins across scans.
4. **Nested and sibling projects.** Sibling solutions are scanned alone; a subproject inside a scanned solution is a carve on the board; nested scans are refused with a warning.
5. **An imagined system.** Pieces with no `From`, kinds through the legend, doors and wires declared hollow before code exists.
6. **Shared out.** Detached bundles carrying the board and graphs, and readable links to views or multi-hop paths.
7. **Sent back changed.** Colleagues edit the board and send it back as a mergeable diff.
8. **CI/CD and infrastructure files as a source.** Pipeline, ARM/Bicep, OpenAPI, and Aspire files parsed offline as evidence with basis (never over the network, never silently overriding a board).
9. **An SBOM in a piece's folder.** Read from disk only as manifest-family Live Docs hanging beneath the piece; never generated or network-enriched.
10. **The blank file.** A self-contained page starting from one empty piece asking for a folder, scanning locally with zero server.
11. **No authored content anywhere.** Folder names, `From` lines, doors, and wires drawn with zero hand-written prose.
12. **Opened on a phone.** Responsive pan, zoom, and tap without relying on hover.
13. **An agent reads the board.** Headless `live-documentation:board` text/JSON and exported data as first-class peers of the UI.

## The standing rules

The compact binary stored form (`<root>/scan.fpk`, derived and gitignored) is the sole base substrate, with Markdown exported on demand; the graph is derived afresh from those canonical scan facts. Headless CLI and UI are peers: what a person can learn or do on the board is available through commands and exported data, with AI agents as the primary CLI user. A scan is never hidden; a declaration is drawn beside it. Orientation is kept across every move. Nothing reaches the internet — no CDN and no fetch — and tests prove it. The World Map reads a board and the graphs its pieces name, never source code; [imports.test.ts](../../packages/explorer/src/client/views/worldMap/imports.test.ts) holds its modules to that boundary.

## Decisions so far

One line each; full history is in [direction.md](../../AI-Agent-Workspace/Memory/direction.md) and [Architectural Decisions](architectural-decisions.md).

- The picture: pieces on a board, doors, wires door to door, the inside reached by entering a piece or door (2026-09-28).
- The board text: two nouns, kinds through a legend, layout as positions only (2026-09-28).
- Doors, wires and their bases; manifests as what a piece stands on (2026-09-28).
- One palette-chosen role colour offers and another uses wherever role colour is drawn (blue and green by default; no code assumes a hue) (2026-09-29, palette generalization 2026-12-02).
- The World Map is for connectivity between systems and deployment shapes; change over time belongs to the Local Map (2026-10-08).
- Trimming before sharing waits until it is a real problem (2026-10-09).
- SBOMs are read from files already on disk, never generated by a bundled tool or enriched over the network (2026-10-09).
- A piece is what a person puts on the board; each outermost `From` is scanned alone and a `From` inside another is a carve; a file's address is its piece name and path (T1, 2026-10-09).
- A piece on the board is a directory of interconnected files (or one that will be); an imagined piece is drawn hollow, and a declared door draws whether or not anything uses it (T2, 2026-10-10).
- Database scoping guidance: one database = one scanned piece (alone or with the single application that owns it), because bare SQL names resolve within one database scope (2026-11-21 Turn 6).
- Four-state detached-piece taxonomy: a detached piece (such as on a hosted static site) retains its full scanned graph and opens normally, owing only a mark of when and from what it was scanned. The board must distinguish four states: (1) **scanned and reachable**, (2) **scanned and detached**, (3) **imagined / proposed** (hollow), and (4) **gone from a newer scan** (2026-11-21 Turn 11).

## Open questions

### Multi-repository onboarding and wiring (migrated from the retired Work trial)

1. **One-command multi-folder board creation.** Walked cold on 2026-11-19 ([the probe](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/many-scans/README.md)), assembling several folders into one World Map took ten commands and a hand-written board refused four times. Needed: one command (or the blank scanning page opening with one piece ready to point at a solution directory) that scans each solution folder alone and wires them into a board without reading a spec. Also requested by the owner (2026-11-21 Turn 6): an **"update all"** control to rescan every reachable piece whose directory handle still exists.
2. **Remaining faults from the 2026-11-19 probe.** `From: .` now includes the whole scan. The [other cases](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/many-scans/README.md) include boards beside their things, Windows paths and folder names containing a dot.
3. **Cross-piece wiring with suggestions, never false-positive storms** (2026-11-21 Turn 8): the owner wants *"good intellisense into each scanned object and some recommendations for what symbols and things we think might touch each other (noting that false positives are very high, making intellisense-like suggestions the very best we could do on our own in many cases)"*. Match ghosts in one piece against declarations in another, present candidates with the exact source line they rest on, draw a connection only once accepted (a suggestion never creates a piece or wire silently), and expose the same suggestions through the CLI for agents and pipelines.
4. **Readable automatic default placement.** With no `Layout` section, `autoPlace` places pieces in grid rows (wrapping 4 or more region groups into a compact 2D matrix) without routing for connectivity, so small boards can still place two cubes in front of two others with wires hidden behind them, and entering a piece gives no sign of sibling pieces.

### Visual, direction, and UX forks

- **World Map dashes direction (open fork).** On 2026-09-28 dashes flowed with the request (*"I absolutely adore the motion from outputs to inputs"*). On 2026-09-29, when colours swapped, an agent silently flipped the wires so dashes now flow from offering back to caller — meaning `"sqlserver calls oracle"` animates dashes from Oracle back to SQL Server ([archaeology note](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/line-direction/README.md#where-the-record-contradicts-itself)). Open fork for the owner: keep dashes moving with the offering, or run them with the request while keeping role colours unchanged.
- **SQL verb kind.** `"calls oracle"` on a read-only balance query was misread as a write by 3 of 6 blind testers. Distinguishing read, write, and execute from SQL statements in the reader and graph format remains open.
- **Unmatched references.** Plain UI panels now read `"unmatched reference"` and `"from a service contract"` (2026-12-16, retiring `"a ghost"` / `"from a contract"` from user-facing copy); the internal `ghost:` and `door:P?basis.L` keys remain unchanged.
- **Draw order on connectors.** For every `call` wire (scanned or declared) leaving or arriving at an opaque front-facing wall, its projected cubic is split at the first outward crossing of the owning piece's silhouette (`splitFrontWallRoadSegments`) and that short segment is painted in `w-layer-roads-front` between pieces and doors, phase-locked to the parent curve's dash and flow offsets (`dashPhaseOffsetPx`) and clipped against nearer foreground silhouettes via nested `evenodd` exclusion clip paths (auto-namespaced on print). Mid-span wire crossings behind intervening pieces and `stands` floor lines remain in `w-layer-roads` rather than full depth-sorting with pieces.
- **Long door names and label overlaps.** Long door names (such as full URLs) still extend past their piece, and labels can collide where board rows align along the line of sight.

### Remaining architectural tickets (T3–T12)

- **Closed:** **T1** (multi-scan estate graph in `estateGraph.ts` + ghost doors, 2026-10-09/10) and **T2** (this repository's delivery-shape board + hollow imagined pieces + declared doors, 2026-10-10).
- **T3 (Where declared facts live, and who writes positions).** Open talk; blocks T6 and T11.
- **T4 (CI/CD and infrastructure files as a source).** Open research/talk. Must handle disabled pipelines and non-deploying database projects as attributed evidence that never silently rewrites the board.
- **T5 (What a closed region shows on its boundary).** Open talk; survey in `2026-09-28/Research/groups-and-nested-boards.md`.
- **T6 (Traded self-saving board file & readable link)** and **T7 (Merging a board sent back changed).** Blocked by T3 / T6.
- **T8 (World ↔ Local orientation and transition gesture).** Partially answered by scale-consistent `way-down.ts` entry and door-to-symbol routing; scroll-zoom switching into 3D was removed on 2026-10-12 and wheel-in piece entry was removed on 2026-12-17, while the `Way Down` lever remains open for owner sign-off.
- **T9 (Nested projects, subtrees, submodules, and a board as a piece).** Open beyond T1's refusal of nested scans.
- **T10 (SBOM file read from disk as a manifest-family Live Doc).** Low priority stretch goal; offline only.
- **T11 (A piece whose docs come from outside the workspace or carry their own config).** Blocked by T3.
- **T12 (Cross-system path, symbol to symbol).** Blocked by T8.

## Not yet specified

- Vocabulary settlement: piece vs. thing, region vs. district, crossing vs. tunnel, imagined vs. proposed.
- Touch interaction model on phones (Scenario 12); unauthored-only board behavior (Scenario 11); security-surface reading of internet-facing doors (Scenario 1).
- Knowledge Center as the linear multi-scan hub listing every board and scan with its folder, timestamp, and file count (owner, 2026-10-09).
- Whether markdown remains the sole board format once in-view authoring arrives (JSON or canvas-like formats remain open).
- Delivery-shape door kinds beyond network/SQL openings and distinguishing declared `Holds` regions from scanned containment.

## Out of scope

- Trimming a board before sharing (until it becomes a real problem).
- Facts that live only inside a running database (e.g., dynamic SQL rows) — represented only as declared board connections.
- World Map trajectory timelapse (change over time belongs to the Local Map).
- Network-fetched vulnerability enrichment or precomputed open-source indexes (offline rule).
- Animated flyovers and hosted multi-tenant showcase services.

## Failed ideas

- **Committed git churn counts in docs** (2025-11-08/10): non-reproducible across clones; ephemeral views only.
- **Code generation from docs / in-Explorer code editing** (2025-10 to 2026-02): de-scoped.
- **Built-in LLM features** (2025-11 to 2026-02): replaced by "bring your own assistant" via CLI and exported data.
- **Hosted public-repo scanning service** (2025-11-15): parked; local-first only.
- **Directory-level authored docs** (2026-02 to 2026-03): parked after repeated waffling.
- **Animated flyover** (2026-09-26): out of scope.

## System References

### Components

- [packages/engine/src/live-docs/board.ts](../../packages/engine/src/live-docs/board.ts)
- [packages/engine/src/live-docs/boardGraph.ts](../../packages/engine/src/live-docs/boardGraph.ts)
- [packages/engine/src/live-docs/estateGraph.ts](../../packages/engine/src/live-docs/estateGraph.ts)
- [packages/explorer/src/client/views/worldMap/controller.ts](../../packages/explorer/src/client/views/worldMap/controller.ts)
- [packages/explorer/src/client/views/worldMap/layout.ts](../../packages/explorer/src/client/views/worldMap/layout.ts)
- [packages/explorer/src/client/views/worldMap/model.ts](../../packages/explorer/src/client/views/worldMap/model.ts)
- [packages/explorer/src/client/views/worldMap/way-down.ts](../../packages/explorer/src/client/views/worldMap/way-down.ts)
- [scripts/live-documentation/board.ts](../../scripts/live-documentation/board.ts)

### Related

- [Boards](boards.md)
- [Openings](openings.md)
- [Explorer Shell](explorer-shell.md)
- [Explorer 2D Local Map](explorer-2d-local-map.md)
- [Architectural Decisions](architectural-decisions.md)
- [The vision](../vision.md)

## Evidence

- [Watching the board turn on desktop and phone](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/board-views/motion/README.md)
- [Pointer and camera comparisons](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/follow-reference/board/README.md)
- [tests/e2e/world-map-estate.spec.ts](../../tests/e2e/world-map-estate.spec.ts)
- [tests/e2e/world-map.spec.ts](../../tests/e2e/world-map.spec.ts)
- [tests/integration/live-docs/board.test.ts](../../tests/integration/live-docs/board.test.ts)
- [tests/integration/live-docs/estate.test.ts](../../tests/integration/live-docs/estate.test.ts)

# World Map

## Metadata

- Layer: 3
- Audience: Contributors

_Current as of 2026-12-07. Describes the shipped World Map view, its entry rules into the Local Map, and the remaining multi-repository design questions. Open product forks live in [direction.md](../../AI-Agent-Workspace/Memory/direction.md)._

## Authored

### Purpose

What the World Map is for and how it works: the outside of everything, where systems are pieces on a board wired by their doors, and where a person understands connectivity across systems and deployment shapes before zooming inside. Its board-file grammar lives in [Boards](boards.mdmd.md); its high-level picture is in [the vision](../layer-1/vision.mdmd.md); the probes that settled the geometry are under `AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Probes/`.

### Shipped view and interaction

- **Two board layouts (`Structure` and `Flow`).** The World Map opens in `Flow`, drawing pieces alongside every road and region crossing. Switching to `Structure` hides roads and standalone crossings at rest, revealing connections only for the focused piece, door, road, or crossing (plus dotted library `stands` lines while `Built on` is pressed). While `Structure` hides connections, the `Flow` toggle carries the shared `.has-unshown-connections` cue counting hidden roads and crossings (`quietConnections` in `model.ts`).
- **Network calls vs. code dependencies.** Calls between services, routes, and database doors (`road.kind === "call"`) draw as airborne sagging wires (`w-road`) in the active palette's role gradient from offering door to using door, with animated flow dashes (`w-flow`) and a warm sleeve where they cross regions. Code/library dependencies (`road.kind === "stands"`) draw as dotted ground-plane lines (`w-stand` + `w-station` dot) with no animated dashes.
- **Imagined pieces and ghosts.** An imagined piece (no `From`) renders hollow with dashed edges and its kind underneath. A door declared on the board that nothing calls draws dashed with an outward stub. A ghost (a call to a route, address, or database object that nothing on the board serves) draws as a dashed consumer door facing outward with a stub into the air.
- **Sky theme and doorway coupling.** The World Map defaults to a light daytime board and offers a dark moonlit board whose deep sky (`.world-sky`) renders an analytical crescent moon (`w-moon`) with radial glow and three distant pinpoints of starlight. `html[data-world-sky]` records the remembered sky (`"light"` or `"dark"`) so 2D Local Map doorway sunlight/moonlight beams match the World Map's sky across deep zoom (still open for the owner's longer evaluation before locking).
- **Camera and legibility.** Looking straight down squares the board to the nearest right angle; looking back up restores the previous orbit. Drag turns redraw once per frame and settle labels in a single layout read. Labels anchor above each piece's projected convex silhouette (`labelAnchor`) and step clear of outlines and HUD controls (`settleLabels`). Hover intent waits 350 ms on a rested pointer; clicks pin immediately.
- **Docked evidence panel.** Hover peeks prefer the bottom-left corner when clear of the subject and obstacles (`panelDocked`), matching the pinned evidence inspector and falling back to other clear corners then `panelBeside`. Pinned panels lead with what the piece is and who it talks to, then the way inside, with the file list folded behind its count; height is capped to half the viewport and scrolls internally.
- **Scale-consistent entry into the Local Map (`way-down.ts`).**
  - **Entering a door** (`resolveDoorTarget` / `resolveDoorSymbol`): resolves the door to its declaring (or primary calling) file and real documented symbol via `symbolDoors`, opening the Local Map pinned directly to that file and symbol.
  - **Entering a system tile** (`resolveWorldThingEntry`):
    - Under Tuning's `Way Down = Carries The Question` when the piece has file-backed wires (budget `WAY_DOWN_CARDS = 24`, prioritizing `call` wires over `stands` so a library is never opened empty-handed), entry lands in **2D Flow** with the wire-carrying files pinned.
    - When the World Map is in `Structure` (with no wire-bearing override), entry lands in **3D Structure** (falling back to **2D Structure** where WebGL is unavailable) scoped to the system's folder.
    - When the World Map is in `Flow` (with `Folder Alone` or no wire files), entry preserves the viewer's remembered Local Map perspective and layout preference.
  - `Way Down` remains a Tuning lever pending the owner's decision on whether to retire it once entry defaults settle.

### The scenarios

Sources are the chat record; the full index is [the mined scenarios](../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/Research/owner-scenarios-mined.md).

1. **The estate at work.** Portal (WebForms + Web API 2) to Gateway to WCF Hub to WCF PaymentService to SQL Server to Oracle across several repositories in a TFS monorepo, where Oracle and the linked server are never scannable. Facts no disk scan can reach (SQL stored as database rows; values moved into external key vaults) ride as declared connections beside scanned evidence.
2. **This repository.** Its [own board](board.mdmd.md) draws shipped packages beside imagined delivery targets; imagined pieces fill in as real folders arrive.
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
13. **An agent reads the board.** Headless `live-docs:board` text/JSON and exported data as first-class peers of the UI.

### The standing rules

Today Markdown is the checked-in substrate while the scanning page and stored-form commands run directly on `.fpk`; the committed direction (2026-12-06) is graduating `.fpk` to base substrate with Markdown exported on demand. Whatever the substrate, the graph is derived afresh from canonical scan facts. Headless CLI and UI are peers: what a person can learn or do on the board is available through commands and exported data, with AI agents as the primary CLI user. A scan is never hidden; a declaration is drawn beside it. Orientation is kept across every move. Nothing reaches the internet — no CDN and no fetch — and tests prove it. The World Map reads a board and the graphs its pieces name, never source code; [imports.test.ts](../layer-4/packages/explorer/src/client/views/worldMap/imports.test.ts.mdmd.md) holds its modules to that boundary.

### Decisions so far

One line each; full history is in [direction.md](../../AI-Agent-Workspace/Memory/direction.md) and [Architectural Decisions](architectural-decisions.mdmd.md).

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

### Open questions

#### Multi-repository onboarding and wiring (migrated from the retired Work trial)

1. **One-command multi-folder board creation.** Walked cold on 2026-11-19 ([the probe](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/many-scans/README.md)), assembling several folders into one World Map took ten commands and a hand-written board refused four times. Needed: one command (or the blank scanning page opening with one piece ready to point at a solution directory) that scans each solution folder alone and wires them into a board without reading a spec. Also requested by the owner (2026-11-21 Turn 6): an **"update all"** control to rescan every reachable piece whose directory handle still exists.
2. **Ten walked-road faults** (from the 2026-11-19 probe): `From: .` owns no files; a board sitting beside its things reads nothing and renders cubes of `"0 files"`; Windows paths in `From` are unread; folder names containing a dot are refused as piece names; and six companion path/validation faults documented in `many-scans/README.md`.
3. **Cross-piece wiring with suggestions, never false-positive storms** (2026-11-21 Turn 8): the owner wants *"good intellisense into each scanned object and some recommendations for what symbols and things we think might touch each other (noting that false positives are very high, making intellisense-like suggestions the very best we could do on our own in many cases)"*. Match ghosts in one piece against declarations in another, present candidates with the exact source line they rest on, draw a connection only once accepted (a suggestion never creates a piece or wire silently), and expose the same suggestions through the CLI for agents and pipelines.
4. **Readable automatic default placement.** With no `Layout` section, `autoPlace` currently stacks two cubes in front of two others with most wires hidden behind them, and entering a piece gives no sign of sibling pieces.

#### Visual, direction, and UX forks

- **World Map dashes direction (open fork).** On 2026-09-28 dashes flowed with the request (*"I absolutely adore the motion from outputs to inputs"*). On 2026-09-29, when colours swapped, an agent silently flipped the wires so dashes now flow from offering back to caller — meaning `"sqlserver calls oracle"` animates dashes from Oracle back to SQL Server ([archaeology note](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/line-direction/README.md#where-the-record-contradicts-itself)). Open fork for the owner: keep dashes moving with the offering, or run them with the request while keeping role colours unchanged.
- **SQL verb kind.** `"calls oracle"` on a read-only balance query was misread as a write by 3 of 6 blind testers. Distinguishing read, write, and execute from SQL statements in the reader and graph format remains open.
- **Small misread signs.** `"a ghost until something does"` read as an error/fault to both Opus blind testers; clicking a piece's name label on the World Map currently does nothing.
- **Draw order on connectors.** Roads currently paint in a layer below pieces and doors in a layer above, so an airborne wire can disappear behind a nearer piece while a door ring sits over it; fixing this requires depth-sorting with pieces rather than flat layers.
- **Long door names and label overlaps.** Long door names (such as full URLs) still extend past their piece, and labels can collide where board rows align along the line of sight.

#### Remaining architectural tickets (T3–T12)

- **Closed:** **T1** (multi-scan estate graph in `estateGraph.ts` + ghost doors, 2026-10-09/10) and **T2** (this repository's delivery-shape board + hollow imagined pieces + declared doors, 2026-10-10).
- **T3 (Where declared facts live, and who writes positions).** Open talk; blocks T6 and T11.
- **T4 (CI/CD and infrastructure files as a source).** Open research/talk. Must handle disabled pipelines and non-deploying database projects as attributed evidence that never silently rewrites the board.
- **T5 (What a closed region shows on its boundary).** Open talk; survey in `2026-09-28/Research/groups-and-nested-boards.md`.
- **T6 (Traded self-saving board file & readable link)** and **T7 (Merging a board sent back changed).** Blocked by T3 / T6.
- **T8 (World ↔ Local orientation and transition gesture).** Partially answered by scale-consistent `way-down.ts` entry and door-to-symbol routing; scroll-zoom switching into 3D was removed on 2026-10-12, while the `Way Down` lever and wheel-into-piece switch remain open for owner sign-off.
- **T9 (Nested projects, subtrees, submodules, and a board as a piece).** Open beyond T1's refusal of nested scans.
- **T10 (SBOM file read from disk as a manifest-family Live Doc).** Low priority stretch goal; offline only.
- **T11 (A piece whose docs come from outside the workspace or carry their own config).** Blocked by T3.
- **T12 (Cross-system path, symbol to symbol).** Blocked by T8.

### Not yet specified

- Vocabulary settlement: piece vs. thing, region vs. district, crossing vs. tunnel, imagined vs. proposed.
- Touch interaction model on phones (Scenario 12); unauthored-only board behavior (Scenario 11); security-surface reading of internet-facing doors (Scenario 1).
- Knowledge Center as the linear multi-scan hub listing every board and scan with its folder, timestamp, and file count (owner, 2026-10-09).
- Whether markdown remains the sole board format once in-view authoring arrives (JSON or canvas-like formats remain open).
- Delivery-shape door kinds beyond network/SQL openings, declared `"stands on"` edges (currently declared connections are always airborne calls), and distinguishing declared `Holds` regions from scanned containment.

### Out of scope

- Trimming a board before sharing (until it becomes a real problem).
- Facts that live only inside a running database (e.g., dynamic SQL rows) — represented only as declared board connections.
- World Map trajectory timelapse (change over time belongs to the Local Map).
- Network-fetched vulnerability enrichment or precomputed open-source indexes (offline rule).
- Animated flyovers and hosted multi-tenant showcase services.

### Failed ideas

- **Committed git churn counts in docs** (2025-11-08/10): non-reproducible across clones; ephemeral views only.
- **Code generation from docs / in-Explorer code editing** (2025-10 to 2026-02): de-scoped.
- **Built-in LLM features** (2025-11 to 2026-02): replaced by "bring your own assistant" via CLI and exported data.
- **Hosted public-repo scanning service** (2025-11-15): parked; local-first only.
- **Directory-level authored docs** (2026-02 to 2026-03): parked after repeated waffling.
- **Animated flyover** (2026-09-26): out of scope.

## System References

### Components

- [packages/engine/src/live-docs/board.ts](../layer-4/packages/engine/src/live-docs/board.ts.mdmd.md)
- [packages/engine/src/live-docs/boardGraph.ts](../layer-4/packages/engine/src/live-docs/boardGraph.ts.mdmd.md)
- [packages/engine/src/live-docs/estateGraph.ts](../layer-4/packages/engine/src/live-docs/estateGraph.ts.mdmd.md)
- [packages/explorer/src/client/views/worldMap/controller.ts](../layer-4/packages/explorer/src/client/views/worldMap/controller.ts.mdmd.md)
- [packages/explorer/src/client/views/worldMap/layout.ts](../layer-4/packages/explorer/src/client/views/worldMap/layout.ts.mdmd.md)
- [packages/explorer/src/client/views/worldMap/model.ts](../layer-4/packages/explorer/src/client/views/worldMap/model.ts.mdmd.md)
- [packages/explorer/src/client/views/worldMap/way-down.ts](../layer-4/packages/explorer/src/client/views/worldMap/way-down.ts.mdmd.md)
- [scripts/live-docs/board.ts](../layer-4/scripts/live-docs/board.ts.mdmd.md)

### Related

- [Boards](boards.mdmd.md)
- [Openings](openings.mdmd.md)
- [Explorer Shell](explorer-shell.mdmd.md)
- [Explorer 2D Local Map](explorer-2d-local-map.mdmd.md)
- [Architectural Decisions](architectural-decisions.mdmd.md)
- [The vision](../layer-1/vision.mdmd.md)

## Evidence

- [tests/e2e/world-map.spec.ts](../layer-4/tests/e2e/world-map.spec.ts.mdmd.md)
- [tests/integration/live-docs/board.test.ts](../layer-4/tests/integration/live-docs/board.test.ts.mdmd.md)
- [tests/integration/live-docs/estate.test.ts](../layer-4/tests/integration/live-docs/estate.test.ts.mdmd.md)

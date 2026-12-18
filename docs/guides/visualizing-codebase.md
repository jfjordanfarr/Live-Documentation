# Visualizing Your Codebase

_Current as of 2026-12-18._

The Explorer is a self-contained static web page that renders your Live Doc graph. This guide covers its views, how to share an exploration, and how to publish or scan locally.

---

## Opening the Explorer

- **Served static site:** run `npm run live-documentation:visualize`, serve `dist/explorer/` (`npx --no-install http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1`, or any static file server), and open `http://127.0.0.1:8766/`. Multi-file bundles must be served over HTTP because browsers block `fetch()` from `file://`.
- **Single-file local scanner:** open `live-documentation-scanner.html` directly from disk (`file://`) in Chrome or Edge to scan a local folder in-browser or open a saved `.fpk` / filled HTML copy without any server.

---

## The Views

A fresh page opens on the **World Map** when the bundle carries a board (configured as `board` or passed via `--board <board.md>`), otherwise on the **Local Map** at its entry point or workspace root. A shared link or remembered place takes precedence. The sidebar switches between three views: **World Map**, **Local Map**, and **Knowledge Center**. Browser **Back** and **Forward** retrace places; pan and zoom adjust the camera without adding history entries.

### World Map

The outside of an estate: each system is a closed piece on an isometric orthographic board (cubes for services, tiles for libraries, drums for databases, hollow dashed forms for imagined systems). Doors wear the palette's offering and using colours (blue and green in the default palette); wires connect doors across the board; regions tint districts; declared crossings mark tunnels; dependency beards hang beneath each piece.

- **Show connections** toggles the roads between pieces. The pieces stay in place.
- **Sky lighting:** light palettes illuminate the board with a daytime sky; dark palettes use a quiet deep board, and the sky state (`data-world-sky`) also styles doorway beams in the Local Map.
- **Navigation:** drag to pan, right-drag or Shift-drag to orbit, scroll to zoom, and drag pieces to reposition them. Hover peeks; click retains the docked bottom-left evidence inspector. Zoom into a piece, double-click it, or follow its inspector link for **scale-consistent entry** into that system's **Local Map** in your remembered 2D or 3D representation.
- **Save board** downloads updated board markdown with piece positions written in. See [World Map](../architecture/world-map.md) and [Boards](../architecture/boards.md).

A minimal two-system `board.md` looks like this (doors and wires between `web` and `api` come from the scanned code; `Serves` declares an extra opening if one is not inferred):

```markdown
# Orders board

## Metadata
- Layer: 3

## Authored
### Purpose
Storefront web app calling the orders service.

## Declared

### Things

#### `web`
- Kind: web
- From: `apps/web`

#### `api`
- Kind: service
- From: `services/api`
- Serves: `GET /api/orders` (route)

### Connections
- `web` to `api` over `HTTPS`
```

### Local Map

One view with two explicit representations, **2D** and **3D** (remembered locally and carried in share links). Scrolling zooms within the active representation and never switches perspectives automatically.

#### 2D Local Map

Files appear as cards with public symbol rows inside directory membranes. By default, providers stand on the left and consumers on the right, with pins and wires in the palette's offering and using colours.

- **Structure, Flow, and Show connections:** **Structure** (the default) arranges opened directories — and pinned files too — in a calm folder grid without resting wires; **Show connections** carries a cue dot counting hidden connections and toggles resting wires on demand. **Flow** places files into provider-to-consumer columns with bundled wires and Network Simplex placement (with opt-in Quiet Isolate when **Show connections** is toggled `Off`).
- **Mirror and route direction:** **Mirror** exchanges left and right sides while preserving offering/using colours. When you trace a path starting from a consuming file, 2D **transiently mirrors** so the route reads left-to-right from your chosen start without overwriting your saved Mirror setting.
- **Reading cards and wires:** tap a file, symbol, or directory name to toggle its description or inspect evidence; **Pin** retains connections; **Centre** frames a subject deliberately; **More** opens contextual actions. Unreferenced symbols fold behind `+N symbols` (expandable and refoldable). Resting the pointer on or clicking a wire shows **Wire Answers** — which file uses which and which symbols cross it. High-degree hubs fold cleanly under the performance budget (`HUB_LIMIT = 48`) with `Show ● N` / `Fold ● N` pills and hip-level connector pins.
- **Framing and arrival:** opening a subject arrives at reading scale, rests briefly (waiting while your pointer or keyboard focus remains on the card), and eases back to show its neighbourhood. **Fit current scope** frames everything shown; **Return to reading size** (bottom left) returns to reading scale. When backward or cyclic connections exist, the **3D** button lights amber with their count without switching automatically.

#### 3D Local Map

Files are kind-coloured spheres (hollow rings for unsupported files) with neutral resting wires aggregated per file pair.

- **Structure, Flow, and Show connections:** **Structure** (the default) shows the directory hierarchy as a tree of hubs surrounded by concave `Directory Skin`s, nested `Inner Chamber`s, and 3D kind-density `Veiled Leaf` pods (`DRAWN_FILES = 4096`), revealing wires on hover, pins, or paths. **Flow** arranges spheres by documented connectivity, weighted `Flow Tunnel`s, and emergent Leiden communities, defaulting to quiet rest (`Show connections: Off`) while revealing direct wires on interaction or on toggle.
- **Progressive reveal (`0 hops` default):** at `0` hops with **Skin** wrappers on, what you asked about stands open while immediate neighbours appear as directory bubbles (or lone spheres) connected by one line each; clicking a bubble pops it open. Raise **Hops shown** beside the layout toggle to expand spheres directly. (With wrappers off, or in Structure on a single file, the minimum effective view is 1 hop.)
- **Navigation and fallback:** drag to orbit, scroll to zoom, use **Fit current scope** to recover framing without changing pins. If a browser refuses WebGL or loses its WebGL context, the Explorer falls back cleanly to 2D on the same subject.

#### Display Filters and Tuning

The **Display** bar offers five switches — **Code**, **Tests**, **Assets**, **Docs**, and **Unsupported** — all **on by default**. **Show Docs** is unified across both 2D and 3D (displaying both authored related documents and generated `Cited By` documents; hiding them omits document nodes while leaving `Documented` backing marks on code cards). **Show Unsupported** toggles files no reader handled (`archetype: unsupported`). **Tuning** holds palette selection (seven palettes), remaining layout/physics controls, and settings export.

### Knowledge Center

Reports the bundle's inventory, declared entry points, reachability walk (reached, test-only, unreachable), **Unsupported** files (no reader), **Partly read** / **Not read** files, disconnected groups, unreferenced symbols, related documentation, and downloads. **Reachable from** runs the same walk from any chosen file or directory. Counts reflect what the static graph knows, not proof that an unreferenced file is dead code.

---

## Search, Paths, and Evidence

The search bar finds files, symbols, and directories (matching path segments as well as basenames). Selecting a result brings it into the Local Map as the newest pin. With a pin present, **Path to** lists reachable destinations with hop counts and discloses unreachable matches. Both 2D and 3D display the clickable hop strip above the map told from start to destination (`uses` or `is used by`); in 2D, consumer-origin routes transiently mirror so the drawing matches the reading order. See [Tracing Impact](tracing-impact.md#paths-in-the-explorer).

The evidence reader shows the file's top-level description, public symbols, dependencies, and related documents with its own link navigation that leaves your map place intact. On narrow or short screens it opens full-screen with a **Close** button.

---

## History

When a bundle includes generated history (`npm run live-documentation:history`) or when a user attaches a local `.fpk` companion via **Knowledge Center → History → Open history (.fpk)**, **History** is available in both 2D and 3D Local Map. The scrubber steps or plays through commits (with calendar-time or step spacing, track zoom, and speed control), and the collapsible step panel lists what changed. Switching between 2D and 3D preserves the selected commit; both 3D spheres and 2D cards display truthful historical `Test-backed` and `Documented` marks (derived from each moment's own edges and document links without leaking today's prose), and 3D sphere sizing tracks each commit's file byte footprint. Leaving the Local Map returns to today's graph. See [Change over Time](../architecture/change-over-time.md).

---

## Sharing and Exporting

Choose what you want a colleague to receive.

- **A picture of part of the map.** In the 2D Local Map, frame the cards and choose **Print visible map**. Review the preview before printing or saving a PDF. Even a card touching the edge prints in full.
- **A place on a map you both have.** Choose **Share view** beside search. A colleague can paste the view code into **Open shared view**. A hosted map also offers a link when the site can reopen that view. If you pick a local folder, scan or history file, you can retrace your steps with Back and Forward in this tab. The site cannot reopen those files from a bookmark. A code can include paths, symbol names, pins, a selected connection and a commit ID. Clearing **Include layout settings** leaves those details in place, as does `--without-tuning` on the [link command](cli-reference.md#live-documentationlink).
- **A copy to explore.** **Save Copy** includes the entire scan in both **Lightweight Share** and **Portable Workbench**. The lighter file omits the scanner. A recipient can still explore files outside your current view. Check paths, service addresses, comments, documentation and any included board or history before sharing. **Blank Copy** gives someone an empty scanner.
- **A smaller scan.** Start a new scan and use **Leave Out** before scanning. Check the resulting map and the text in the files you kept. A comment in a kept file can mention another system. Folding rows, hiding connections or switching off a Display filter affects only the picture.
- **Graph data and exports:** `<root>/scan.fpk` holds the derived scan; **Knowledge Center** exports the graph as JSON and downloads flattened Markdown or structured ZIP archives of exported Live Docs and related Markdown.

### Share a map from CI

To publish a lightweight, self-contained HTML artifact on every build (with no server required at view time — colleagues can open it from disk or directly inside Microsoft Teams file preview, fully offline), copy the entire `dist/cli/` folder (`live-documentation.cjs` and its sibling `assets/` directory together) to your runner and invoke it with Node 26 (no `node_modules/` required):

```bash
node dist/cli/live-documentation.cjs scan --workspace "$TARGET_REPO" --stored-form out/scan.fpk
node dist/cli/live-documentation.cjs pack --workspace "$TARGET_REPO" --from-stored-form out/scan.fpk --single-file out/map.html --read-only
```

Upload `out/map.html` as a pipeline artifact (add `--board board.md` to open on a World Map, or omit `--read-only` to include the in-browser scanner worker and grammars so recipients can re-scan locally).

---

## Publishing the Bundle

`npm run live-documentation:visualize` (or `live-documentation pack`) writes a static site to `dist/explorer/` in the current directory:

| Path | Contents |
| --- | --- |
| `index.html` | The served Explorer viewer |
| `live-documentation-scanner.html` | Blank single-file browser scanner that runs directly from `file://` (omitted with `--no-scanner`) |
| `explorer-data.json` | Graph index and admitted related Markdown |
| `static/` | Scripts and stylesheets |
| `explorer-history.fpk` | Selected commit history companion with embedded chunked shapes, symbol rows, and directory prose (when included) |

Copy `dist/explorer/` to GitHub Pages or any static host. Control bundle size with `bundleExclude` in `.live-documentation.config.json` and `--history none|all|since <date>|last <n>`. The page enforces a strict Content Security Policy and never makes external network requests.

---

## Current Limits

- **2D vs 3D path detail:** 2D draws symbol-level connections along routes; 3D draws aggregated file-pair lines.
- **2D History grain:** past commits in 2D display file-level cards and symbol counts rather than historical symbol rows.
- **World Map labels and keyboard focus:** wires can still pass behind World Map text labels, and World Map wires/doors are not yet keyboard stops.
- **Software WebGL performance:** 3D settle time and frame rate depend on graph size and GPU availability.

---

## Troubleshooting

- **Stale data:** bundles are snapshots — re-run `live-documentation:generate` and `live-documentation:visualize`.
- **Missing files:** verify `.live-documentation.config.json` / leave-out rules, Display filter checkboxes (`Code`, `Tests`, `Assets`, `Docs`, `Unsupported`), opened directories, and whether History is pinned to an older commit.
- **Dense 3D scenes:** use **Fit current scope**, keep **Hops shown** at `0` or `1`, toggle **Structure** vs **Flow**, or switch to **2D** for exact symbol-level inspection.

---

## Related Guides

- [Getting Started](getting-started.md)
- [Tracing Impact](tracing-impact.md)
- [CLI Reference](cli-reference.md)

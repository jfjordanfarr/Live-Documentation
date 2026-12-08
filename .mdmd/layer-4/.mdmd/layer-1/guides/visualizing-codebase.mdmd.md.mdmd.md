# `.mdmd/layer-1/guides/visualizing-codebase.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-1/guides/visualizing-codebase.mdmd.md`
- File Bytes: 10801
- Generated At: 2026-12-08T22:05:34.771Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-07._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Visualizing Your Codebase` {#symbol-visualizing-your-codebase}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L1)

##### `Visualizing Your Codebase` — Summary
_Current as of 2026-12-07._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L5)

#### `Opening the Explorer` {#symbol-opening-the-explorer}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L14)

#### `The Views` {#symbol-the-views}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L21)

##### `The Views` — Summary
A fresh page opens on the **World Map** when the bundle carries a board (configured as `board` or passed via `--board <board.md>`), otherwise on the **Local Map** at its entry point or workspace root. A shared link or remembered place takes precedence. The sidebar switches between three views: **World Map**, **Local Map**, and **Knowledge Center**. Browser **Back** and **Forward** retrace places; pan and zoom adjust the camera without adding history entries.

#### `World Map` {#symbol-world-map}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L25)

##### `World Map` — Summary
The outside of an estate: each system is a closed piece on an isometric orthographic board (cubes for services, tiles for libraries, drums for databases, hollow dashed forms for imagined systems). Doors wear the palette's offering and using colours (blue and green in the default palette); wires connect doors across the board; regions tint districts; declared crossings mark tunnels; dependency beards hang beneath each piece.

#### `Local Map` {#symbol-local-map}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L34)

##### `Local Map` — Summary
One view with two explicit representations, **2D** and **3D** (remembered locally and carried in share links). Scrolling zooms within the active representation and never switches perspectives automatically.

#### `2D Local Map` {#symbol-2d-local-map}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L38)

##### `2D Local Map` — Summary
Files appear as cards with public symbol rows inside directory membranes. By default, providers stand on the left and consumers on the right, with pins and wires in the palette's offering and using colours.

#### `3D Local Map` {#symbol-3d-local-map}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L47)

##### `3D Local Map` — Summary
Files are kind-coloured spheres (hollow rings for unsupported files) with neutral resting wires aggregated per file pair.

#### `Display Filters and Tuning` {#symbol-display-filters-and-tuning}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L55)

##### `Display Filters and Tuning` — Summary
The **Display** bar offers five switches — **Code**, **Tests**, **Assets**, **Docs**, and **Unsupported** — all **on by default**. **Show Docs** is unified across both 2D and 3D (displaying both authored related documents and generated `Cited By` documents; hiding them omits document nodes while leaving `Documented` backing marks on code cards). **Show Unsupported** toggles files no reader handled (`archetype: unsupported`). **Tuning** holds palette selection (seven palettes), remaining layout/physics controls, and settings export.

#### `Knowledge Center` {#symbol-knowledge-center}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L59)

##### `Knowledge Center` — Summary
Reports the bundle's inventory, declared entry points, reachability walk (reached, test-only, unreachable), **Unsupported** files (no reader), **Partly read** / **Not read** files, disconnected groups, unreferenced symbols, related documentation, and downloads. **Reachable from** runs the same walk from any chosen file or directory. Counts reflect what the static graph knows, not proof that an unreferenced file is dead code.

#### `Search, Paths, and Evidence` {#symbol-search-paths-and-evidence}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L65)

##### `Search, Paths, and Evidence` — Summary
The search bar finds files, symbols, and directories (matching path segments as well as basenames). Selecting a result brings it into the Local Map as the newest pin. With a pin present, **Path to** lists reachable destinations with hop counts and discloses unreachable matches. Both 2D and 3D display the clickable hop strip above the map told from start to destination (`uses` or `is used by`); in 2D, consumer-origin routes transiently mirror so the drawing matches the reading order. See Tracing Impact.

#### `History` {#symbol-history}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L73)

##### `History` — Summary
When a bundle includes generated history (`npm run live-docs:history`), **History** is available in both 2D and 3D Local Map. The scrubber steps or plays through commits (with calendar-time or step spacing, track zoom, and speed control), and the collapsible step panel lists what changed. Switching between 2D and 3D preserves the selected commit; in 2D, past commits render at file level with symbol counts and change highlights (solar gold). Leaving the Local Map returns to today's graph. See Change over Time.

#### `Sharing and Exporting` {#symbol-sharing-and-exporting}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L79)

#### `Publishing the Bundle` {#symbol-publishing-the-bundle}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L86)

##### `Publishing the Bundle` — Summary
`npm run live-docs:visualize` writes a static site to `dist/explorer/`:

#### `Current Limits` {#symbol-current-limits}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L103)

#### `Troubleshooting` {#symbol-troubleshooting}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L112)

#### `Related Guides` {#symbol-related-guides}
- Type: heading
- Source: [source](../../../../layer-1/guides/visualizing-codebase.mdmd.md#L120)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`cli-reference.mdmd`](./cli-reference.mdmd.md.mdmd.md)
- [`getting-started.mdmd`](./getting-started.mdmd.md.mdmd.md)
- [`tracing-impact.mdmd.Paths in the Explorer`](./tracing-impact.mdmd.md.mdmd.md#symbol-paths-in-the-explorer)
- [`boards.mdmd`](../../layer-3/boards.mdmd.md.mdmd.md)
- [`change-over-time.mdmd`](../../layer-3/change-over-time.mdmd.md.mdmd.md)
- [`world-map.mdmd`](../../layer-3/world-map.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->

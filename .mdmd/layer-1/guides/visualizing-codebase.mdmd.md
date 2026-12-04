# Visualizing Your Codebase

_Current as of 2026-11-24._

## Metadata

- Layer: 1
- Guide Type: task-tutorial

The Explorer is a static web page that renders your Live Doc graph. This guide covers its views, how to share an exploration, and how to publish the bundle.

---

## Building and opening the Explorer

```bash
npm run live-docs:visualize
npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1
```

`live-docs:visualize` reads the mirror and writes a self-contained bundle to `dist/explorer/`; then open `http://127.0.0.1:8766/`. Any static server will do, but the folder must be served: a page opened as a file cannot load its data, and says so.

---

## The Views

A fresh page opens on the **World Map** when the bundle carries a board (the one the configuration names as `board`, or `--board <board.md>`), otherwise the **Local Map** at its entry point or workspace root. A shared or remembered place takes precedence. The sidebar has three views: World Map, Local Map and Knowledge Sources. **Back** and **Forward** retrace places; pins, pan and zoom change the current place without adding a step.

### World Map

The outside of an estate: each system is a piece on a board, with a door in one colour where it offers an opening and in another where it uses one (blue and green in the default palette). Wires connect doors; regions group pieces; declared crossings describe connections between regions. What a piece stands on hangs beneath it. Imagined pieces are hollow and dashed.

Drag to pan, right-drag or Shift-drag to orbit, and scroll to zoom; drag a piece to move it. Hover peeks; click retains an evidence panel. Wheel in on a piece, double-click it, or use the link in its panel to open its folder in the **Local Map**, in the remembered 2D or 3D representation. **Save board** downloads board text with the positions written in. See [Boards](../../layer-3/boards.mdmd.md).

### Local Map

One view has two representations, chosen by the explicit **2D** and **3D** controls. The choice is remembered and travels in shared links. Scrolling zooms within the active representation; it does not switch between them.

In **2D**, files are cards with public symbols as rows and directories as bands behind them. Providers stand to the left of consumers: a wire leaves the offering file's pin and enters the using file's pin, each in its role's colour (blue and green in the default palette). **Mirror** (beside Fit in 2D) exchanges the left and right sides so consumers can lead on the left while keeping each role's colour. Resting the pointer on or clicking a wire shows **Wire Answers** — which file uses which and which symbols it carries. How an opened directory is arranged is the toolbar's choice of **Structure** (the default: its files in a grid by folder, with no line until a file is pinned) or **Flow** (provider-to-consumer columns with pair lines between files, holding unpinned columns steady when a file is pinned); while Structure leaves connections among the shown files undrawn, a small dot on Flow says how many. Pinned files and paths always stand in flow order. On whole-file cards, symbols with no references anywhere in the graph default to **Folded** behind a quiet `+N symbols` count; clicking it reveals every row and places a `−N symbols` control at the top of the list to refold. A card's framed count of connections outside the view, such as **+21 connections** beside the Pin icon, pins the file to draw them. The map arrives at reading size, rests briefly, then eases back to frame the neighbourhood in the connections look (waiting while the pointer or keyboard focus rests on the subject card; Tuning → Arrival also offers Reading Size and Neighbours). **Fit current scope**, the toolbar's first control, frames everything it shows, and **Return to reading size** (bottom left) frames the subject or newest pin at reading scale. When the 2D picture draws backward or cyclic connections, the **3D** button lights amber with the count in its tooltip without switching automatically.

Click a file, symbol or directory name to **inspect** its evidence. The separate **Pin** action retains its connections; **Centre** deliberately changes the map subject or frames the directory. **More** exposes contextual actions. Inspection, retention and navigation are separate, so reading another file need not move the map. Retaining several files shows their relevant neighbourhoods and references together. Hovering previews connections by fading irrelevant content.

In **3D**, files are spheres and references are aggregated into counted lines between file pairs. The same two buttons, with the same icons, choose how the picture is arranged: **Structure** (the default since December 4, 2026), directory hubs joined by containment, or **Flow** (called Connections until then), the layout shaped by documented references. Each map remembers its own choice. In Structure, references are revealed for hover, retained files and paths. Drag to orbit and scroll to zoom. Search or Centre frames the subject with its immediate connections while preserving the viewing direction. **Fit current scope** recovers the current path, retained scope or subject neighbourhood after orbiting or zooming away, without changing pins or the question. File and directory names stay at reading size: the subject, pins and path endpoints have priority, with further names revealed where they fit. A file name toggles its pin, as its sphere does; More → Inspect opens evidence, and the tooltip gives the full path. In Structure, a bare directory hub toggles directory discovery, while a frontier directory skin opens that directory one level. The reader and pin tray provide ways to inspect and return.

Fresh 3D settings use **Skin** for Group Wrappers (November 8, 2026) and **0** for Hops shown (November 27, 2026; it was 1 from November 8). Skin shows the files inside a collapsed group or directory; Hops shown controls how far the explicit neighborhood grows. At 0, what you asked about stands as itself, a directory as one bubble of its files, and what is one step away stands around it as a bubble for each directory, or a lone file named beside it, one line to each; a click on a bubble opens it. Raise Hops shown to see the files around it as spheres of their own. With Group Wrappers Off there are no bubbles, and in Structure a file at 0 would stand alone with its folder, so in either the smallest picture is one hop (November 27, 2026): a 0 you chose is drawn at 1, the selector and Tuning read 1 and show 0 as unavailable, and your 0 is kept, so Flow with a wrapper on shows 0 again. With nothing asked about, the start is the same at any hop count: in Structure the root with its children, in Flow every group's seed. Choose Off or another hop count in Tuning; the hop selector also sits beside Structure/Flow. Saved settings and shared links keep their explicit choices.

The filters distinguish tests, binary assets and related markdown. Text manifests such as `package.json` are documented files, not binary assets. Related documents can enter through a Live Doc's authored links or the generated **Cited By** section; the controls distinguish these directions. Tuning holds layout settings and an export of their values.

### Knowledge Sources

The bundle's inventory, entry points, reachability, disconnected groups, unreferenced symbols, related documentation and exports. Entry points are declared by the docs; the engine's walk says what they reach, what only tests reach and what no entry reaches. **Not read** separates files no adapter understands from files the graph can judge unreachable. **Reachable from** asks the walk from a chosen file or directory. Counts and lists report the graph's knowledge, not a proof that an unreferenced file is dead code.

---

## Search, paths and evidence

The search bar finds files, symbols and directories. Choosing a subject brings it into the Local Map and makes it the newest pin. With a pin present, **Path to** asks for a destination from the newest pin; it lists connected matches and discloses matches for which no path exists. Both Local Map representations show the answer and a row of named hops, from the end you asked from to the end you asked for. A path is answered whichever way it runs: the 2D drawing always sets what offers before what uses it, and the row says between the names which way it reads: "is used by" where your question runs as the drawing does, "uses" where it runs against it. A disconnected result says no path either way. Tab reaches Clear and the hop inspection buttons; long routes scroll to keep the focused hop visible. The 2D drawing also shows relevant symbol connections. See [Tracing Impact](tracing-impact.mdmd.md#paths-in-the-explorer).

The reader shows authored Purpose and Notes, public symbols, dependencies and related documents. Its own navigation lets you read linked evidence while keeping the map's place. On narrow or short viewports it fills the screen and provides Close to return to the map.

### Current limits

- **2D vs 3D path detail:** Both representations share the path report and clickable hop strip; use **2D** for symbol-level connections along the route, as **3D** draws aggregated file-pair lines.
- **2D History grain:** History works in both 2D and 3D, but past moments in 2D render at file level (symbol counts rather than historical symbol rows or descriptions).
- **World Map labels and keyboard focus:** Wires and dotted built-on lines can still pass behind World Map text labels, and wires and doors are not yet keyboard stops.
- **3D performance:** Settle time and frame rate depend on graph size and hardware; software WebGL renderers slow down on large repositories.

---

## History

When the bundle carries history, the **Local Map** offers **History** in both **2D** and **3D**. Its scrubber steps or plays the sequence (with track zoom and playback speed), and its collapsible step panel explains each commit. The default axis follows calendar time; Tuning also offers spacing by step and tick granularity. The address carries the selected commit, and switching between 2D and 3D holds the same historical moment continuously. In 2D, past moments render at file level: cards count their symbols then without showing today's authored prose, closed directories holding a change light up, and dragging the scrubber thumb holds cards in place with change emphasis until release. Retained pins that did not exist at the displayed commit are marked in the pin tray and search bar. Leaving the Local Map (for World Map or Knowledge Sources) returns to today's graph and closes the scrubber. A bundle without history names `npm run live-docs:history` in Knowledge Sources. See [Change over Time](../../layer-3/change-over-time.mdmd.md).

---

## Sharing what you see

Copy the address bar to share the view, subject, pins, representation, path and inspection carried by its state. The recipient needs the same bundle and, for a historical moment, that moment in its history. A link restores the exploration; it does not promise identical physics coordinates or pixels on another viewport.

### The graph as data

The generator writes the graph index to `<root>/index.json` (`.mdmd/index.json` in this repository). It holds parsed Live Docs, resolved links and inbound and outbound neighbours. It is derived and never committed; regenerate it to refresh the data. CLI inspection reads the same graph. Knowledge Sources exports its facts as JSON.

---

## Publishing the bundle

```bash
npm run live-docs:visualize
```

| Path | Contents |
| --- | --- |
| `index.html` | The viewer |
| `explorer-data.json` | The graph index and admitted related markdown |
| `static/` | Scripts and styles |
| `explorer-history.json` | The selected history, when included |
| `explorer-history-words/` | Authored and symbol text for historical steps, split by directory when history is included |

Copy `dist/explorer/` to a static host. This repository's own Explorer is published to GitHub Pages by `pages.yml`. Bundle size depends on graph, admitted documents and history. Use `bundleExclude` to leave out large or private markdown, and `--history none|all|since <date>|last <n>` to choose history coverage. See [configuration](getting-started.mdmd.md#configuration). The page reads only its own site; links do not grant permission to fetch arbitrary external content.

---

## Exporting documentation

Knowledge Sources downloads a flattened markdown file or a ZIP preserving directory structure, for Live Docs, related markdown, or both. These exports preserve the underlying evidence even when the picture shows only part of it.

---

## Troubleshooting

### The Explorer shows stale data

The bundle is a snapshot. Regenerate Live Docs, then rebuild with `npm run live-docs:visualize`.

### Files are missing

Check discovery configuration and regenerate. In the page, check filters, directory disclosure and the historical moment as well: a documented file can be outside the current picture.

### The 3D picture is difficult to read

Use **Fit current scope** to recover the relevant scene, narrow **Hops shown** or switch between **Structure** and **Flow**, move closer to reveal more names, or switch to **2D** for file and symbol detail. The reader supplies full evidence. Performance depends on graph size and hardware; software WebGL renderers slow down on large repositories, and there is no fixed file-count threshold that establishes usability.

---

## Related Guides

- [Getting Started](getting-started.mdmd.md)
- [Tracing Impact](tracing-impact.mdmd.md)
- [CLI Reference](cli-reference.mdmd.md)

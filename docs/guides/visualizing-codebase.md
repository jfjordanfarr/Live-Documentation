# Visualizing Your Codebase

_Current as of 2026-12-31._

The Explorer is a self-contained static web page that renders your Live Doc graph. This guide covers its views, how to share an exploration, and how to publish or scan locally.

---

## Opening the Explorer

- **Served static site.** Run `live-documentation pack` after scanning. Serve `dist/explorer/` over HTTP and open the address your server prints. For example, in a source checkout run `npx --no-install http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1` and visit `http://127.0.0.1:8766/`. A multi-file site needs HTTP to load its data.
- **Single-file local scanner:** open `live-documentation-scanner.html` directly from disk (`file://`) in Chrome or Edge to scan a local folder in-browser or open a saved `.fpk` / filled HTML copy without any server.

---

## The Views

A fresh page opens on the **World Map** when it carries a board. Otherwise it opens on the **Local Map**. A shared link or remembered place takes precedence. Use the top bar to follow a folder back up or open **Knowledge Center**. **Back** and **Forward** retrace places. Pan and zoom move the camera without adding history entries.

### World Map

Use the board to see several systems at once. A cube represents a service, a tile a library and a drum a database. A black piece is there, and this scan has not read what is inside. A clear one is only proposed. Look at the doors and the wires between them to see where systems meet. **Built on** reveals dependencies below the pieces.

- **Show connections** toggles the roads between pieces. The pieces stay in place.
- **Dark board**, the moon on the toolbar or the D key, switches between day and night independently of your colour palette. A link from **Share view** opens on the board as you see it, and leaves the other person's own setting as it was.
- **Move around.** Drag the background to pan, right-drag or Shift-drag to orbit, and scroll to zoom. Drag a piece to move it. Hover to peek or click to pin its details. Double-click a system or choose **Open** in its panel to enter its Local Map. Double-click a door to follow its symbol into the 2D map.
- **Save board** downloads a new board file with the positions you chose. This command is absent in read-only copies.

Try this two-system `board.md` after adapting the folder paths to your project. The last line declares a connection. You can inspect its evidence separately from what the scan finds.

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

A folder opens as a quiet grid of cards, one for each file, with no wires until you ask.

- **Open a folder** to see its files side by side. Point to a file to see who uses it and what it uses. Dashed wires reach closed folders that hold other partners. Click the body of a card to hold that preview.
- **Pin a file** to see only what it touches: what it uses on the left, what uses it on the right, and a line from name to name. An outline goes round the files of each folder. When there are many files, their folder lists them by name. Press one to bring it out. Press a folder's name to see everything in it, and again to put it back. Pin a second file to add its connections. Release the pins and the folder comes back as you left it. You can also pin a single row of a card.
- **See what a name is made of.** Point at a name: a small arrow beside it says that it holds something. Its fields, arguments or keys come out below the card, and any of those that holds something opens the same way, down to the last plain type. A sheet with two more behind it stands for a list. Press the arrow again to put it all back.
- **Open a folder after pinning** to put it beside your pins. **Show connections** draws everything at once. A dot on it means some connections among the files you see are hidden.
- **Mirror and route direction:** **Mirror** exchanges left and right sides while preserving offering/using colours. When you trace a path starting from a consuming file, 2D **transiently mirrors** so the route reads left-to-right from your chosen start without overwriting your saved Mirror setting.
- **Read a file.** Click its name to open the reader. **Pin** keeps a file on the map. **Centre** moves it into view. Open a folder to look inside. Hover over a wire or click it to see which files and symbols it connects.
- **Where the picture stands:** a pinned file and its neighbours open whole where they fit at a size you can read. Otherwise the pinned file is shown first, from its title. What you press stays under your pointer while the rest makes room. **Fit current scope** frames everything shown; **Return to reading size** (bottom left) returns to reading scale. When backward or cyclic connections exist, the **3D** button lights amber with their count without switching automatically.

#### 3D Local Map

Files are kind-coloured spheres (hollow rings for unsupported files) with neutral resting wires aggregated per file pair.

- **Structure** nests files in their folders. **Flow** brings connected files together, even across folders. Hover over a file to see its neighbours. Use **Show connections** to keep wires visible.
- **Look inside a group.** In Flow, open a bubble to reveal the files it contains. Use **Connected group** to include indirect neighbours or **Whole** to see the larger picture.
- **Move around.** Drag the background to pan, right-drag or Shift-drag to orbit, and scroll to zoom. Use **Fit current scope** to bring the picture back into view. If WebGL is unavailable, the Explorer opens the same subject in 2D.

#### Display Filters and Tuning

Open **Key** at the bottom of the map. **Appearance** holds your palette. **Show** has five switches for Code, Tests, Assets, Docs and Unsupported files. They start on and apply in 2D, in 3D and in the one scene, where a kind that is hidden is not heard either. Hiding documents leaves the **Documented** mark on the files they describe. Pinned or selected files can stay visible through a filter. Open **Layout tuning** to adjust spacing and movement.

### One scene

The button with a ball in a box, beside **Knowledge Center**, joins all of the above in one picture. You begin where you are. Going nearer is all there is to going in.

- **Go in and out.** Turn the wheel over a building and you come through its wall into its room, through the skin of a folder, and at last into the 2D map of a file. Turn it the other way to go back out. Search for a file and the picture flies there. The names at the top left say where you are, and each leads back to its place. **Back** does too, and the address in your browser always leads to where you stand. Press the button again to have the other views.
- **2D and 3D.** The two buttons lead down to the map of the file you hold, and up again.
- **Stay above the code.** Switch off **Down to functions** in the **Key** to share or show the shape of things without going down to functions. Add `&above` to the address to open it so.
- **The board says how it is.** On the ground before a building stand up to three numbers: what is missing, what was read only in part, and what no reader knows. Press one for the files. The roots beneath a building are the packages it uses, and hanging on them whatever those bring along; two buildings that use the same one meet there. Press a root for what it is, who uses it and who brought it. Go through the days of a history, and they grow and draw back.
- **Who uses whom.** Rest the pointer on a building to see its ways to the others, and press it to keep them. The button for connections draws all of them, and inside a building every tie between two files. **Flow** lets every file go to where its connections alone would have it, and **Structure** puts it back into its folder.
- **See it grow.** Where a site carries a prepared history (`pack --scene`), a bar at the bottom holds its calendar. A mark is as tall as its day was large, for the place you are in. The largest are lit, and the outermost buttons go from one to the next. Press play, and choose how long the whole of it takes. What changed on a day lights up. A file you hold on a past day tells what it was called and whom it used then.
- **Hear it grow.** Sound is off until you press **Sound** or the M key. Every file has a note of its own, and a change is heard as its files are struck. A new connection is drawn as its string sounds: plucked between two files, bowed between two buildings. A new package is blown, the lower the more it brings along. Outside a building you hear it through the wall. Two buildings that changed on one day sound together. **Layout tuning** on the toolbar opens the sound desk, with other instruments and scales. On small speakers press **Laptop** or **Phone** under **Speakers** at the sound desk: what they cannot play is put up by whole octaves.
- **Keep it as a song.** The note beside the speed saves the whole history as an MP3 file, in the instruments you chose and without the kinds you hide, with its chapters and their dates in it. The ring closes as it goes; press it again to stop. In the file every building is heard from close by, wherever you stand. **MIDI** at the sound desk saves the notes for a music program.
- **Put another folder beside it.** In the scanning page, rest the pointer on free ground and press the four spots that appear. Choose a folder and read it. The new building stands where you put it, with the connections between the two drawn, and a saved copy keeps it there.
- **Take a story.** A story of the board leads from place to place, and through time where its author dated its steps. You go at your own pace. Where nobody wrote one through time, **Its largest changes** is made from the history itself.

### Knowledge Center

Reports the bundle's inventory, declared entry points, reachability walk (reached, test-only, unreachable), **Unsupported** files (no reader), **Partly read** / **Not read** files, disconnected groups, unreferenced symbols, related documentation, and downloads. **Reachable from** runs the same walk from any chosen file or directory. Counts reflect what the static graph knows, not proof that an unreferenced file is dead code.

---

## Search, Paths, and Evidence

The search bar finds files, symbols, and directories (matching path segments as well as basenames). Selecting a result brings it into the Local Map as the newest pin. With a pin present, **Path to** lists reachable destinations with hop counts and discloses unreachable matches. Both 2D and 3D display the clickable hop strip above the map told from start to destination (`uses` or `is used by`); in 2D, consumer-origin routes transiently mirror so the drawing matches the reading order. See [Tracing Impact](tracing-impact.md#paths-in-the-explorer).

The evidence reader shows the file's top-level description, public symbols, dependencies, and related documents with its own link navigation that leaves your map place intact. On narrow or short screens it opens full-screen with a **Close** button.

---

## History

When a bundle includes generated history (`live-documentation scan history`) or when a user attaches a local `.fpk` companion via **Knowledge Center → History → Open history (.fpk)**, **History** is available in both 2D and 3D Local Map. The scrubber steps or plays through commits (with calendar-time or step spacing, track zoom, and speed control), and the collapsible step panel lists what changed. Switching between 2D and 3D preserves the selected commit; both 3D spheres and 2D cards display truthful historical `Test-backed` and `Documented` marks (derived from each moment's own edges and document links without leaking today's prose), and 3D sphere sizing tracks each commit's file byte footprint. Leaving the Local Map returns to today's graph.

---

## Sharing and Exporting

Choose what you want a colleague to receive.

- **A picture.** On the 2D Local Map or World Map, choose **Export to PDF**. Choose the paper, ink and orientation. Check the sheet count before you export, then choose **Save as PDF** in the browser’s print dialog. To include the whole 2D map, use **Fit current scope** first. The map can span several sheets. Match the same wire number across an edge. A crowded row lists the next sheet once for the whole row. If the map needs more than 24 sheets or the wire numbers cannot fit, choose larger paper or zoom in on a smaller area.
- **A place on a map you both have.** Choose **Share view** beside search. A colleague can paste the view code into **Open shared view**. A hosted map also offers a link when the site can reopen that view. If you pick a local folder, scan or history file, you can retrace your steps with Back and Forward in this tab. The site cannot reopen those files from a bookmark. A code can include paths, symbol names, pins, a selected connection and a commit ID. Clear **Include how I arranged it** to send the question and starting picture without layout settings, descriptions or connection switches. Names you opened and file filters travel either way. The [link command](cli-reference.md#live-documentation-link) lets you omit just the layout settings with `--without-tuning`.
- **A copy to explore.** **Save Copy** includes the entire scan in both **Lightweight Share** and **Portable Workbench**. The lighter file omits the scanner. A recipient can still explore files outside your current view. Check paths, service addresses, comments, documentation and any included board or history before sharing. **Blank Copy** gives someone an empty scanner.
- **A smaller scan.** Start a new scan and use **Leave Out** before scanning. Check the resulting map and the text in the files you kept. A comment in a kept file can mention another system. Folding rows, hiding connections or switching off a Display filter affects only the picture.
- **Graph data and exports:** `<root>/scan.fpk` holds the derived scan; **Knowledge Center** exports the graph as JSON and downloads flattened Markdown or structured ZIP archives of exported Live Docs and related Markdown.

### Return to your own settings

A dot on **Share view** means a link, view code or history entry changed how the page looks. Hover over the button or open it to see which settings differ. Choose **Use my settings** to restore your own filters, layout settings, descriptions and connections. Your pins, path, open rows and 3D layout stay in place. **Back** brings the shared display back. Opening a link leaves your preferences saved, and a control you change updates just that preference.

### Share a map from CI

On your build machine, copy the entire `dist/cli/` folder, including `assets/`, and use Node 26. Set `TARGET_REPO` to the source folder. The resulting HTML opens directly from disk. In a file preview that blocks scripts, download the copy and open it in the browser.

```bash
node dist/cli/live-documentation.cjs scan --workspace "$TARGET_REPO" --stored-form out/scan.fpk
node dist/cli/live-documentation.cjs pack --workspace "$TARGET_REPO" --from-stored-form out/scan.fpk --single-file out/map.html --read-only
```

Upload `out/map.html` as a pipeline artifact (add `--board board.md` to open on a World Map, or omit `--read-only` to include the in-browser scanner worker and grammars so recipients can re-scan locally).

---

## Publishing the Bundle

`live-documentation pack` writes a static site to `dist/explorer/` in the current directory:

| Path | Contents |
| --- | --- |
| `index.html` | The served Explorer viewer |
| `live-documentation-scanner.html` | Blank single-file browser scanner that runs directly from `file://` (omitted with `--no-scanner`) |
| `explorer-data.json` | Graph index and admitted related Markdown |
| `static/` | Scripts and stylesheets |
| `explorer-history.fpk` | Selected commit history companion with embedded chunked shapes, symbol rows, and directory prose (when included) |
| `explorer-scene.json` | The one scene prepared ahead, with its past and its sound (with `--scene`). Fetched only when somebody opens the scene |

Copy `dist/explorer/` to GitHub Pages or any static host. Control bundle size with `bundleExclude` in `.live-documentation.config.json` and `--history none|all|since <date>|last <n>`. The page enforces a strict Content Security Policy and never makes external network requests.

---

## Current Limits

- **2D vs 3D path detail:** 2D draws symbol-level connections along routes; 3D draws aggregated file-pair lines.
- **2D History grain:** past commits in 2D display file-level cards and symbol counts rather than historical symbol rows.
- **World Map labels and keyboard focus:** wires can still pass behind World Map text labels, and World Map wires/doors are not yet keyboard stops.
- **Software WebGL performance:** 3D settle time and frame rate depend on graph size and GPU availability.

---

## Troubleshooting

- **Stale data.** Rebuild the scan with `live-documentation scan`, then run `live-documentation pack` again.
- **Missing files:** verify `.live-documentation.config.json` / leave-out rules, Display filter checkboxes (`Code`, `Tests`, `Assets`, `Docs`, `Unsupported`), opened directories, and whether History is pinned to an older commit.
- **Dense 3D scenes.** Use **Fit current scope**, switch between **Structure** and **Flow**, or return to **2D** to inspect individual symbols.

---

## Related Guides

- [Getting Started](getting-started.md)
- [Tracing Impact](tracing-impact.md)
- [CLI Reference](cli-reference.md)

# Copying names and paths: where the page draws them, 2026-12-02

_Historical record of 2026-12-02, written by the builder of copy by Ctrl+C and the menus' Copy entries, from the code at `4163fc659` and the build of that day's work. The current rule is in [Interaction and Accessibility](../../../../../../../.mdmd/layer-2/design-system/interaction-and-accessibility.mdmd.md), under "A name on the page is copied with Ctrl+C"._

The owner, 2026-11-30: "I am a copy-paste monster in most of my work, and it saves me tons of typo grief" ([Turn 5](../../../../11/2026-11-30/2026-11-30.1.record.md#turn-5)); 2026-12-02, on Copy name and Copy path in a card's More: "Bah, I guess. It really should be easier than that. The best softwares are the ones which are just copypaste heaven." ([Turn 2](../../2026-12-02.1.record.md#turn-2)).

## What was built

- **Ctrl+C (⌘+C) with nothing selected** copies the thing attended to: the thing holding the keyboard's focus when that focus came from the keyboard (`:focus-visible`), else the thing under the pointer, else the thing holding the focus at all. A selection, or a field with the focus, keeps the browser's own copy. The page answers the browser's `copy` event (`event.clipboardData.setData`), so no permission is asked.
- **What it copies** is the command line's form: a file's workspace-relative path; `path#Symbol` for a symbol's row; a directory's path, `.` for the scan root; a World Map thing's folder; a region's board name. Internals copy the file's path, since no `#Symbol` names them at the command line.
- **Menus**: a file's menu (2D card More, right-click, hold; a 3D sphere's menu, which is the same function) ends with Copy path and Copy name; a symbol row's menu with Copy reference and Copy name; a directory's menu with Copy path and, where the last segment is other text, Copy name.
- **The sign**: "Copied" and the text, above the thing, for 1.5 s, no pointer events, no focus, and the same words in the page's status region (`#page-status`, the page's one live region).

## The table

"Select" is whether a drag of the pointer selects the words today. "Ctrl+C" is what Ctrl+C with nothing selected copies after this work. "Seen" marks a row checked in Chromium on the built page that day; the others are read from the code.

| Where | Element and file | Select | Ctrl+C | Seen |
| --- | --- | --- | --- | --- |
| 2D card, reading look: file name | `.local-file-name` button in `.node-card[data-id]` (`views/localView/card-factory.ts`) | yes (`user-select: text`, `styles/local.css`) | the file's path | yes |
| 2D card, reading look: path line | `.node-path` | yes | the file's path | yes |
| 2D card, reading look: symbol's name | `.symbol-label` in `.symbol-row[data-node-id][data-symbol]` | yes | `path#Symbol` | yes |
| 2D card, Internals row | `.symbol-row.internals-row` (`data-symbol="__internals__"`) | yes | the file's path | no |
| 2D card, connections look: file name | `.local-file-name-held::after` (`views/localView/card-reading.ts`, `styles/reading.css`) | no: drawn by the stylesheet from an attribute; left alone on purpose, the persistent-name work will change it | the file's path (the card) | |
| 2D card, overview look: file name | the same held copy | no, as above | the file's path (the card) | |
| 2D directory: open handle | `.local-directory-label[data-directory]` > `button.local-directory-handle` (`views/localView/branch-renderer.ts`) | no: a button, whose words a drag does not begin to select | the directory's path | yes |
| 2D closed directory: name | `.local-directory-closed[data-directory]` > `button.local-directory-closed__name` (`card-factory.ts`) | no: a button; at the farther looks a held copy (`.local-directory-closed__held`) | the directory's path | |
| 2D closed directory's cells and their tooltips | `.local-directory-cells-trigger[data-directory]`; the picker's `.local-cells-picker__item[data-kind][data-path]` | a tooltip (`title`) is drawn by the browser and is never selectable; the picker's items are buttons | the trigger: the directory's path; a picker item: its own file's or directory's path | |
| Frame (Bare trial): crumbs | `button.frame-crumb` (`panels/frame.ts`), now with `data-copy-file` or `data-copy-directory` | no: buttons | the crumb's path; the views' crumbs nothing | |
| Sidebar's "Context:" | `#context-name` (`shared/template.html`, written in `index.ts`) | yes | nothing of ours: it can name several open directories at once; select it and copy | |
| Search field | `#search-subject` | yes, in the field | the browser's own (the field holds the focus) | yes |
| Search results | `.search-row` in the field's listbox (`search/search-field.ts`) | no: options of a listbox | nothing of ours: the list lives while its field holds the focus, and a field keeps the browser's copy by the rule. Ctrl+C on the chosen thing's card, after Enter, copies it | |
| Pin tray | `.pin-tray-row` (`panels/pin-tray.ts`), now with `data-copy-*` | no: the row's name is a button | the pin's path, `path#Symbol` for a symbol, the directory's path | yes (a file's pin) |
| Path strip | `button.pathfind-path-hop` (`search/search-bar.ts`), now with `data-copy-file` | no: a button | the hop's file's path (its `→ Symbol` is not added: it is not certain that symbol is this file's) | |
| Wire's answer panel | `.wire-answer` (`views/localView/wire-answers.ts`) | yes (`user-select: text`, `styles/local.css`) | nothing of ours: its names are words in one sentence, not marked as files; select and copy | |
| Detail panel title | `#detail-title`, now with `data-copy-*` (`detailPanel.ts`) | yes | the file's path, `path#Symbol` when a symbol is read, the directory's path, a bundled document's path | tried, not seen: the probe found no point where the title was the top element once the reader opened (it was not looked into further) |
| Reader links | `a.node-link[data-node-id][data-symbol]`, `a.directory-link[data-directory]` (`reader-links.ts`, `detailPanel.ts`) | yes (links) | the file's path or `path#Symbol`; the directory's path | |
| Knowledge Sources: the bundled documents' tree, and links to a bundled document | `.bundled-tree-folder-header`, `.bundled-tree-file[data-doc-path]` (`panels/sources-view.ts`), `a.bundled-doc-link[data-doc-path]` (`reader-links.ts`) | yes, since this work (it was `user-select: none`, see below) | a document's path; a folder's header nothing (it carries no path) | |
| Knowledge Sources: files | `button.sources-file[data-node-id]` (`panels/sources-view.ts`) | no: buttons | the file's path | yes |
| Knowledge Sources: groups | `details.sources-group[data-directory]`, `[data-file]` | the summary's words yes | the directory's or file's path | |
| History panel: files | `button.history-file[data-file]` (`history/step-panel.ts`) | no: buttons | the file's path at that step | |
| World Map: things | `.w-piece[data-piece]`, `.w-label[data-piece]`, `[data-focus]` (`views/worldMap/controller.ts`) | no: the board's SVG is `user-select: none` (`styles/world.css`), the surface a press pans and a piece is dragged on | the thing's folder (every thing on the estate's board has one) | yes |
| World Map: regions | `polygon.w-region[data-region]` | no, as above | the region's name | yes |
| World Map: doors, wires, crossings, tokens | `[data-door]`, `[data-road]`, `[data-crossing]`, `[data-token]`, `text.w-doorlabel` | no, as above | nothing: no form was chosen (see the forks) | |
| World Map: the thing's panel | `.world-evidence` links `a.file[data-file]`, `a.pin[data-pin-kind][data-pin-id]` | yes (HTML) | a file link: its path; a thing's link: its folder; a region's: its name | |
| 3D map: file names | `button.force-graph-label[data-node-id]`, `.force-graph-focus[data-node-id]` (`views/forceGraphView.ts`) | no: `user-select: none` (`styles/graph.css:39`, the 3D builder's) | the file's path, read from the same marks; not changed in any 3D file | yes (Rosetta's `processor.ts` in 3D) |
| 3D map: directory chips | `button.force-graph-label[data-directory]` (`forceGraphView.ts:1149-1152`) | no, as above | the directory's path | no: none stood in the window of the picture tried |
| 3D map: the hovered sphere's action bar | the strip with `data-node-id` (`forceGraphView.ts:1533`) | no | the file's path | |
| 3D map: a sphere, a bubble, the hover name drawn in WebGL | the canvas | no | nothing: what the pointer is on is known only inside `forceGraphView.ts` (its picking, near `:759`). The view would have to name it, for example by setting `data-node-id` or `data-directory` on the canvas's host while the pointer rests on a sphere or a bubble, or by offering a function that answers which thing is under a point. **Done later the same day** (`1ed210f84`): the view marks the canvas itself from the pick it has already made, and Ctrl+C copies a sphere's path, a bubble's or a shell's directory and a document's path | |

### `user-select: none` met in these files

- `styles/sources.css`, `.bundled-tree-folder`: no comment, and no reason in its history: it came with the tree in `4d7ae6878` (2026-01-07, "Related Documentation bundling in server mode"), whose message says nothing of it, and was carried through the rename of 2026-09-28. It stood on the whole folder, so every document's name in the tree could not be selected either. **Removed**, with a comment saying why. A double click on a folder's header, which opens and closes it twice, now also selects a word, as on a page.
- `styles/world.css`, `.world-svg`: the board is a surface a press pans and a piece is dragged on (`cursor: grab`, `touch-action: none`, `.panning`); the reason is in the code beside it. Left.
- `styles/graph.css`, `.force-graph-label`: a 3D name is a press target that pins its sphere; the 3D builder's file. Left.
- `styles/shell.css`, `.filter-toggle`, and `styles/scanner.css`, `.scanner-gutter`: no name of the code's. Left.

# Explorer 2D Local Map

_Current as of 2026-12-23. How the 2D Local Map chooses what to draw, how a name opens into what it is made of, where things stand, and how the picture moves. The [Explorer Shell](explorer-shell.md) covers the page around it and the [3D Local Map](explorer-3d-local-map.md) the room beside it. Standing visual rules live in [Visual Foundations](../design-system/visual-foundations.md) and [Interaction and Accessibility](../design-system/interaction-and-accessibility.md)._

## 1. What You Pin Is What You See

The 2D map has no layout to choose. It is arranged by what a person asks of it, one press at a time. `#map-container .local-layout[data-picture]` names the picture that stands.

| Asked | Picture | Drawn by |
| --- | --- | --- |
| Nothing pinned | **The folder** (`structure`): its files and folders in a calm grid, no wires. Pointing at a card draws that card's own. | `branch-renderer.ts` |
| A file, a row or an open name | **What is held** (`things`): it, what it touches beside it, and what its names are made of. | `thing-renderer.ts` |
| From one thing to another | **The path** (`path`): the steps in order, with their wires. | `branch-renderer.ts` |
| **Show connections**, with nothing pinned | **Everything** (`everything`): every connection of the opened folders. | `branch-renderer.ts` |

The [3D map](explorer-3d-local-map.md#2-layouts-structure-and-flow) keeps its Structure and Flow buttons.

### What is held

- **Beside it.** What a held file uses stands on its left and what uses it on its right. When more than five things would stand on one side, the smallest folders are gathered into their parents until five or fewer do. One or two files of a folder stand as files, and more stand as their folder. How a file's neighbours are gathered is settled when it is held, and nothing held after it changes that (`gather` in `things.ts`).
- **Only its own references.** `askedByPins` in `pin-state.ts` decides which references belong to a pin, for the map and for the command line's `inspect` alike: every reference of a whole file, or a row's own. A reference that its file cannot give to a named row may be any row's, so every pin of the file asks about it. It ends at the card's title. References that a display filter keeps off the map are counted at the foot of the held card.
- **One line between two things.** It stands for everything the two share, is as wide as the count, and leaves each card on the side that faces the other. A line goes round a card that stands in its way (`line-ways.ts`). Pointing at a name, or opening it, draws that name's own lines to the names they end at, and what they do not reach steps back.
- **Every name, in short columns.** A held card says all its public names, read down and then across, so that a file of sixty names is a block and never a pillar. Any other card says the names that are touched. The rest are cells, which say their name to the pointer and open like it.
- **A class once.** A method that its class lists as its part is inside the class, so the card names the class alone. Search, links and pins still find the method: they open the class to its line (`wayTo` in `sheets.ts`).
- **A folder's card** names the files in it that are touched: all of them up to nine, else the six touched most, with a cell for each of the others. Pressing its name shows everything in it, a long folder as a table of up to seven columns, wider than it is high as a window is. Pressing a file in it pins that file, and the folder stays and still names it, so the same press in the same place lets it go. While the pointer is on that line, the file's own card and its lines are lit.
- **A folder comes out by the same press.** The folder a card says beside its title, and a folder named in another's card, are pressable. The press brings that folder out whole beside what was pressed, tied to it by a grey ribbon as an open name is by a blue one (`foldersOut`). It stays while more is pinned, so a person can go from file to file in it. The same press, its own title or the cross at its corner puts it back, with every folder that came out of it.

### A name opens into what it is made of

The marks beside a name say how much it holds. Pressing the name brings that out as a sheet beside its card: a type's fields, a function's arguments and what it gives, a table's columns, a JSON file's keys. A part whose type the scan declares opens the same way, down to the last plain type. The sheets already open stay, tied to the line each came out of, so the way from a payment request to `BankAccount`, `Card` and `PayPal` can be read back.

- **Where the parts come from.** The scan keeps them for every symbol ([stored form](stored-form.md)), and `inspect --made-of` answers the same from the command line. The page guesses nothing: a type that leads nowhere in the scan is a last word.
- **Many of a thing** shows two more sheets behind the front one: a list, a set, a dictionary.
- **A type inside itself** leads back to where it is already open, and lights it, instead of opening a second time (`alreadyOpen`).
- **A function that takes nothing and gives one declared thing** opens straight into that.
- **A sheet is named by the way to it**, `file#Symbol/part/part`. A link carries it and `link --made-of` prints it. Pressing the name again closes it, and what was opened from it goes too.

### Where things stand, and what moves

`standThings` in `things.ts` places cards in the map's own units, with no page to read.

1. What is held keeps its place. A newcomer takes the nearest free place, and what is in the way and not held steps aside. No two cards ever overlap.
2. A file held from a folder's line may stand on any side of the folder, or of what is held already (`placesNear`). The picture tries each place that is clear and takes one that leaves the pressed line under the hand with the file in view; of these, the one that shows more of what the file brings, larger. What the file brings then moves up or down, and closer to it, as far as the window has room for it.
3. What comes out of a file's card stands below it: a name's sheet, or the card's folder. What comes out of one of those stands to its right, level with it at the top or at the foot, or below it: the first of these that needs no step back. A folder shown whole where it stood keeps its place, and what is under it steps aside; the folder beside a card's title opens there too, where it stands already among what the file touches. The ribbon that ties it to its line passes over no other held card while a clear place exists (`nearestFree`).
4. The pressed name, line or pin stays under the pointer, so that the same press can take it back. When what came out needs room, the picture rises into the empty room above it first, then the view steps back, and only after that does it slide, by the least that shows it: for a card, or a whole folder, larger than the room there is on any side of the hand. The picture never steps back past the size at which a name is 9 px high. Only a person does that. [How often it slides](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-23/Research/one-press/README.md#how-often-the-pressed-thing-left-the-hand-in-2d).
5. The same press again puts everything back exactly as it stood. A press on a card of a path leaves the path and keeps that card under the pointer.
6. A picture opened from a link, from search or by Back stands high on the page, since what opens grows down and to the right. Until someone moves or presses in it, a window that changes size frames it afresh. After that its camera is theirs, and only the shaded edges follow the window.

The tray counts pins, and counts folders only when nothing is pinned. The first pin sets back the folders opened before it until nothing is pinned. One opened beside something held stays (`drawnFrom` in `held-list.ts`).

### Far away

A title keeps a readable size on the screen as far as its own card has room for it. The names under it stay text while they can be told as text, and then go away whole. No bar ever stands in for a word.

**Why this form.** The owner asked for it on [December 22](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md): the expansion of a card's fields "had a means of occupying a periphery around their parent card as virtual cards nearby", and "it should theoretically be possible to just keep expanding open symbols". Emergence from pins was asked for on [December 18](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-18/2026-12-18.1.record.md#L1303). [The same views before and after](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/Screenshots/README.md).

### Exporting to PDF and printing

Choose **Export to PDF** beside Share on the [Explorer shell](explorer-shell.md) (or press `Ctrl+P` / `⌘+P` / use the browser's Print menu and choose *Save as PDF*). Use **Fit current scope** to include the whole board, or pan and zoom first for a cropped poster or excerpt. A card or closed folder touching the view prints in full. The popover offers Monochrome (default, office-safe) or Color ink, Landscape or Portrait orientation, and office or large-format poster presets (Auto, Letter, A4, Tabloid, A3, Arch D 24×36", A1, A0), showing live sheet count and effective print type size before invoking the browser's native print engine.

[print-sheets.ts](../../packages/explorer/src/client/views/localView/print-sheets.ts) reads the settled, rendered 2D drawing before print media takes effect. It projects card, row, folder and pin positions and the visible paths into a temporary SVG for each page. Every row present in the layout gets its name on paper, even one too small to read on the screen. Shared views can carry layout choices. Print settings and the palette stay private. Monochrome keeps Offers square and Uses round; Color keeps those shapes plus palette role accents. Mirror reverses the key along with the map. Closed folders show counts and dashed connections. The sheet omits controls, descriptions, decorative shading and the miniature cells inside closed folders, and leaves ruled `NOTES` space only on standard office sheets when generous blank room exists (never on poster formats).

[print-layout.ts](../../packages/explorer/src/client/views/localView/print-layout.ts) scales positions within legibility limits and keeps lettering and endpoint marks at print size. Large views continue on numbered sheets with cuts preferring gaps and repeated strips for matching lines or tall cards. A wire crossing an edge gets a reference and the next sheet number, such as `R137 → 2`. When many wires cross the top or bottom together, a shared direction such as `↓ Sheet 19` leaves room for their separate references in order. A second crossing of the same edge by `R137` is marked `R137.2`. Wires that run over an edge as one drawn line share one reference, and each has its own again where they part. A wire picked out of its bundle keeps its own. If the view needs more than 24 sheets or an edge cannot fit the references, the popover stops and suggests zooming in to print a smaller area. A local script can open a saved 2D view, wait for layout to settle and invoke Chromium's PDF command (`page.pdf({ preferCSSPageSize: true })`), receiving the exact same `@page local-map` sheets through `beforeprint`.

## 2. Layered Layout Pipeline

The folder, the path and Everything are laid out in columns by pure modules under `packages/explorer/src/client/views/localView/`, each tested with Vitest. What is held is placed by `things.ts` (section 1) and uses none of this but the wires' words.

1. **What is drawn (`branches.ts`).** The opened folders' files, a path's steps, and the neighbours the filters allow (`fileAllowedByFilters`).
2. **Columns (`branches.ts`, `cycle-order.ts`, `anchored-ranking.ts`).** What is used stands before what uses it. A reference that closes a cycle is taken out of the order and drawn as a returning connection, never backward across cards.
3. **Order (`branch-order.ts`, `branch-restarts.ts`, `branch-search.ts`, `branch-alignments.ts`, `branch-shape.ts`, `layout-worker*.ts`).** Folders, cards and rows are swept to cross fewer wires, and wires from one row share a lane past the columns they skip (`branch-routing.ts`). The first picture is drawn at once from one start. The other starts run in one inline worker, which a page of any kind carries inside itself, and an improvement of 10% or more is adopted once the pointer rests. A slow folder shows its chevron turning after 100 ms, and **Show connections** pulses while its order is still being searched.
4. **Heights (`branch-placement.ts`, `network-simplex.ts`).** A network simplex solver places every card and lane with no overlap, weighing wire length, evenness and level wires.
5. **Folder outlines (`directory-bands.ts`, `membrane-outline.ts`, `directory-handle.ts`, `directory-ancestry.ts`).** An opened folder is one continuous outline round its files, with a handle that names it and its parents, closes it, and offers the files it hides. Loose files of the scan root sit on the root's header.
6. **Wires (`branch-routing.ts`, `connections.ts`, `wire-gathering.ts`, `wire-reach.ts`, `wire-answers.ts`, `wire-words.ts`, `wire-ride.ts`).** Curves run through the gutters and never over a card or a foreign folder. Resting on a wire, pressing it or focusing it says which two rows it joins, and a press lists every reference the scan found, by pair of rows. The cards at its two ends stand at the foot of the answer, each on its own side: a press on one takes the camera there, along the wire as it is drawn, at the zoom the person chose. The answer folds away to its two ends, which stay under the same hand for the way back, and a press on the count of references between them gives it back. A named button at the map's edge, for a card out of view, takes the same way. The ride gathers speed, holds it and slows, takes 0.45 to 2.6 seconds by the length of the way, and ends where it stands at any press, wheel or key. Where a person prefers reduced motion it is a cut. **Open path** beside a reference shows that one alone. **One at a time** takes a bundle apart, wire by wire, and `Esc` puts it back. Reading a wire moves neither the camera nor the pins. See the [interaction rules](../design-system/interaction-and-accessibility.md#22-the-rules-of-the-grammar).
7. **Returning connections (`returning-connections.ts`, `wire-marks.ts`).** A reference that closes a cycle is a short amber lace at the edge of its card, on a path and in Everything, and shows its whole way round when pointed at. Among what is held it is the whole line, amber from card to card. The **3D** button lights amber when a picture has any, and says how many.

## 3. Cards, Tap Reading, Doorways, and Pure-GPU Monotonic Zoom

- **One card everywhere.** A card stands on `ground.page`, inside folder outlines whose sheen adds up to 3% at most, so that a card stays apart from the deepest folder in every palette. It says a file's name, its folder, its purpose and its public names. With a mouse a resting card is quiet: its pin and its more button come on hover or focus and move nothing. On touch they always show, and a finger that moves pans the map wherever it began, a name included.
- **Card marks.** An outer ring stands for a file that tests reach, and a 2 px edge for one that a document describes. Both stay faint until a card is looked at. A pinned file wears a crisp 2 px rule and a solid pin. A file we cannot read recedes with `Not supported yet`. When a reader tried and failed, the card keeps what was found and says `Parse error · line(s) …`, and the Detail Panel, Search and the hidden-file pickers say so too.
- **Descriptions.** The **Descriptions** button in the lower dock shows or hides every purpose at once (`state.showDescriptions`, `look.descriptions` in a link). A clamped purpose keeps a small arrow that opens it in the reader, and so does a press on it. Hover never expands text. Dragging over a card selects its text, and `Ctrl+C` with nothing selected copies the path or `path#Symbol`.
- **Doorways.** A symbol served to the outside ([Openings](openings.md)) or started by a command wears a lit threshold and a small badge, by the same rule as in 3D (`isSymbolOpeningDoorway`, `runtimeEntriesOf`, `hasExternalRuntimeDoorway` in `shared/graph.ts`). A file started as a whole wears the light on its top edge. A library's exports and contracts that nothing hosts stay unlit. The colours are `doorway.sun.*` by day and `doorway.moon.*` by night.
- **Zoom.** The camera is one transform on `#map-viewport`, so zooming lays nothing out again. An open folder's handle grows as the view steps back, up to three times, as far as its strip has room.

## 4. Large Folders and Closed Folders

- **A file that hundreds use** reads like any other. Its neighbours are gathered into five folders or fewer on each side ([section 1](#1-what-you-pin-is-what-you-see)), however many they are.
- **A closed folder** carries its wires on two pins at its sides (`directory-conduits.ts`), dashed, so that a folder's wires are told from a file's.

## 5. Mirroring, Transient Routes, and Camera Framing

- **Mirroring (`reading-direction.ts`, `mirror-turn.ts`, `mirror-motion.ts`).** **Mirror** puts what uses on the left and what is used on the right, turning the picture about the held card. Role colours stay and the key follows. The layout modules speak of start and end, never of left and right.
- **Which wires a path draws.** `subgraph-builder.ts` keeps the steps of the engine's answer in order, visits to another row of the same file included. A question about two files admits every reference between them, and one about a row admits that row's. The strip and the wires name only the rows the references support. A use with no name of its own ends at the consuming file's card.
- **A path's direction.** The strip runs from the start someone asked for to the destination. When the start uses the next file, the picture opens with what uses on the left (`state.pathReads`). Clearing the path restores the saved direction.
- **A path's steps.** `‹ 1 / N ›` frames each step at reading size, in 2D and in 3D, and an open reader follows. The card before stays in view when it fits, then the card after (`computePathFitTransform`). The current step carries `aria-current="step"`.
- **Safe area.** Every framing uses the space clear of the search bar, the controls, the history dock and the reader (`layout-measure.ts`, `corner-insets.ts`).
- **A person's camera is theirs.** A press, a drag, the wheel or a key ends any motion of ours, and nothing reframes a view someone has set, unless what they press asks for room.
- **What is cut off.** An edge past which newly opened cards run shows an arrow and a count that leads there (`cut-signs.ts`). A connected file out of view has a marker at the edge that names it and goes to it (`exit-portals.ts`).
- **Keyboard and gamepad.** With the map focused, the arrows or WASD pan, `+` and `−` zoom, `F` fits, and `[` and `]` step. With a card focused, left and right take one of its wires on that side, up and down go to the next one, and left or right again go along it to the card at its end; the camera rides only where that card is out of view. A gamepad's cross does the same, beginning at the file last asked about, and its sticks pan and zoom. A gamepad is listened to only while one is connected.
- **Nested repositories.** A folder that is a repository of its own has a second line inside its outline, and wires cross it freely. One that is not checked out is a dashed placeholder, never an empty card.

## 6. Performance Measurements and Known Open Debt

**Measured.** Nov 24: the first frame from 3D to 2D, 162.6 ms to 23.2 ms, and back, 170.6 ms to 42.2 ms. Nov 30: measuring the page once for each drawing took opening, pinning and closing on this repository from 3.9, 4.2 and 3.1 s to 1.9, 2.1 and 1.7 s. Dec 11: the worker and the reuse of unchanged cards ended the freezes on opening large folders.

**Open.**

- A cycle's amber lace is still read as one file pointing at itself.
- Going from 3D to 2D still places the subject twice, which costs 46 ms.
- Mirror hitches on a map of some 86 cards.
- On a phone there is no hover, so what a pointer shows by resting needs a press.

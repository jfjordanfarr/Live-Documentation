# Explorer 2D Local Map

_Current as of 2026-12-24. How the 2D Local Map chooses what to draw, how its lines join names, how folders go round what is held, how a name opens into what it is made of, where things stand, and how the picture moves. The [Explorer Shell](explorer-shell.md) covers the page around it and the [3D Local Map](explorer-3d-local-map.md) the room beside it. Standing visual rules live in [Visual Foundations](../design-system/visual-foundations.md) and [Interaction and Accessibility](../design-system/interaction-and-accessibility.md)._

## 1. What You Pin Is What You See

The 2D map has no layout to choose. It is arranged by what a person asks of it, one press at a time. `#map-container .local-layout[data-picture]` names the picture that stands.

| Asked | Picture | Drawn by |
| --- | --- | --- |
| Nothing pinned | **The folder** (`structure`): its files and folders in a calm grid, no wires. Pointing at a card draws that card's own, from file to file, a square at the end that offers and a circle at the end that uses. | `branch-renderer.ts` |
| A file, a row or an open name | **What is held** (`things`): it, what it touches beside it, and what its names are made of. | `thing-renderer.ts` |
| From one thing to another | **The path** (`path`): the steps in order, with their wires. | `branch-renderer.ts` |
| **Show connections**, with nothing pinned | **Everything** (`everything`): every connection of the opened folders. | `branch-renderer.ts` |

The [3D map](explorer-3d-local-map.md#2-layouts-structure-and-flow) keeps its Structure and Flow buttons.

### What is held

- **Every public name has a line of its own**, in one list, as the scan lists them: a class and then its methods, each route beside the method that serves it. A held card says them all, the ones nothing uses in a quieter colour; where it has more than twelve of those it counts them, and a press on `+138 symbols` lists them below, with no pins, since no line can end at them. Any other card says the names that are touched, in the order of what they join, and how many more it has: a press on `+33 symbols` holds that file and brings them out.
- **Two pins to a name, and nothing else is a dot.** A circle at the left of its line is where what it uses comes in. A square at the right is where what it offers goes out. A pin is filled while a line drawn now ends at it, and hollow otherwise (`fillPins` in `connections.ts`, for every 2D picture).
- **A line joins two names**, from the square of the one that offers to the circle of the one that uses. It never begins or ends anywhere else but at two places. **Internals**, the last line of a card, gathers what the file uses and the scan can give to none of its public names. The pins beside a file's title stand for the file as a whole, such as one that a document mentions. Lines of one name share a way past the cards between, clear of the buttons on a card's upper edge (`thing-wires.ts`, `line-ways.ts`). Pointing at a name lights its lines and the names at their far ends, and what they do not reach steps back.
- **A press on a name pins it.** A file held whole then keeps that name's lines alone. A press on another name adds it, and the same press again undoes what the first one did: the file is whole again, or no longer held (`pressRow` in `held-list.ts`).
- **Only its own references.** `askedByPins` in `pin-state.ts` decides which references belong to a pin, for the map and for the command line's `inspect` alike: every reference of a whole file, or a name's own. What Internals uses may be any name's, so it stays when a name is pinned, and its lines are drawn faint: the scan cannot say. References that a display filter keeps off the map are counted at the foot of the held card.
- **Beside it.** What a held file uses stands on its left and what uses it on its right, each as a file with its own names for as long as one side fits about one window. Where it does not, the folder with the most in it is gathered into one card first, and only then the smallest folders into their parents. How a file's neighbours are gathered depends on that file's own references, so holding another changes nothing of it (`gather` in `things.ts`).
- **One card width, and twice that for one case.** Every card is 288 units wide, and every height is a whole number of rows of 24, so that names and pins stand level from card to card. A held card whose list of more than 24 quiet names was asked for reaches over two columns, where the window has room for them. A title, a name or a route that is too long loses its middle, since names that begin alike differ at their end. The whole of it is in its tooltip and on paper.

### Folders round what is held

- **The folder that everything here has in common goes round all of it**, also where that is the scan itself, and inside it stands every other folder that something here lies in. Of folders round the same things the innermost is drawn, and its name says the way to it: `engine/src/live-docs` (`thing-folders.ts`).
- **A folder's name stands on the highest part of its outline**, or on the part its list is in. Pressing it brings out what else the folder holds, under the name; the same press takes it back. A name without a chevron has everything of its folder on the map already.
- **A folder's list** says by name only what does not stand here as a card or as an outline of its own. Where a held file is joined to many files of one folder, that folder says the files as lines, each with its two pins: all of them up to nine, else the six joined most, and one line that counts the others. Pressing that count brings the others in below it, and the same line takes them back.
- **A long list is a table.** It fills the columns its folder has already, and past 24 names takes more of its own: at most four, and never more than fit the window beside the card they join. A line finds its way between them.
- **Pressing a file in a list** pins it, and the line stays, so that the same press in the same place lets it go. The file's card comes out beside its line. While the pointer is on that line, the card and its lines are lit. A folder in a list opens in the same way.
- What was asked for stays while more is pinned, so that a person can go from file to file in a folder.
- **A line stays at home.** It keeps inside the innermost folder that holds both its ends, off that folder's name, and beside the cards at a distance that is that folder's own, so that it never lies on an outline (`roomBetween`). It goes round a folder that holds neither end. Where such a folder reaches across the whole way from one column to the next, a line crosses it there, in the empty room between, unless a way round is no more than 240 longer. Where the folder leaves no way at all, as for two cards of one column that fill it, the line passes in the narrow room between them.
- **A circle shows in the folder that holds it.** Of files that use one another, some lines have to lead back. They are amber, and they run along the foot of the innermost folder that holds both files, in a row kept free for them.

### A name opens into what it is made of

A small chevron comes with the pointer at the end of a name that holds something. Pressing it brings that out as a sheet beside its card: a type's fields, a function's arguments and what it gives, a table's columns, a JSON file's keys. A part whose type the scan declares opens the same way, down to the last plain type. The sheets already open stay, tied to the line each came out of, so the way from a payment request to `BankAccount`, `Card` and `PayPal` can be read back.

- **Where the parts come from.** The scan keeps them for every symbol ([stored form](stored-form.md)), and `inspect --made-of` answers the same from the command line. The page guesses nothing: a type that leads nowhere in the scan is a last word.
- **Many of a thing** shows two more sheets behind the front one: a list, a set, a dictionary.
- **A type inside itself** leads back to where it is already open, and lights it, instead of opening a second time (`alreadyOpen`).
- **A function that takes nothing and gives one declared thing** opens straight into that.
- **A sheet is named by the way to it**, `file#Symbol/part/part`. A link carries it and `link --made-of` prints it. Pressing the chevron again closes it, and what was opened from it goes too.

### Where things stand, and what moves

`held-layout.ts` stands the cards, with no page to read. It takes the steps of section 2 that the folder and the path take: columns, an order in them, heights solved exactly. Three things are laws: what is used stands left of what uses it, a folder goes round all of its own and nothing else, and no two folders cross. Everything else has a price in pixels of a line's climb, and the cheapest picture found is drawn. [Where each force comes from, what it has won and lost, and what it costs](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/Research/layout-forces/README.md).

| Force | Price |
| --- | --- |
| A line's way up or down | 1 for each pixel |
| Two lines that cross | 80 |
| A step in a folder's edge | 500, and 5 for each pixel of its depth |
| Two neighbours that could stand level and do not | 2 for each pixel |
| The picture's height | 5 for each pixel |
| A list away from its folder's name | 4 for each pixel |
| Two cards that change places | 300 when something new is pinned; 4,000 when only a list comes or goes |
| Something held that leaves the window | 4 for each pixel |

The first five are the sliders under Tuning → 2D Layout, at their defaults. **None of them is settled.** They are where the owner's choices up to December 24 have put them.

1. **Files that use one another in a circle** stand in the order in which the fewest lines run back.
2. **A new picture starts from the old one.** The order that stands is itself tried, and of heights that cost the same the one that moves least is taken. The card or the folder's name that was pressed keeps its place, and orders that suit the room above and below it are preferred.
3. **The very letter, pin or name that was pressed stays under the pointer,** so that the same press can take it back. When what came out needs room, the view steps back, never past the size at which a name is 9 px high; only a person does that. Of a file's card that has no room the beginning is enough: its title, its author's words and its first names.
4. **The view slides, by the least, in three cases only:** a pinned file's answer that fits the window is shown whole; a list or a sheet that came out would else be out of sight; or nothing that was held before would still be seen.
5. **The same press again** puts everything back exactly as it stood, and so does Back, unless the view was moved since. Folders come back with the view they were left with. A press on a card of a path leaves the path and keeps that card under the pointer. A folder's outline that stood in the picture before becomes the outline of this one.
6. A name's sheet comes out right under its card, or beside one that is higher than the window, level with the name.
7. A picture opened from a link or from search stands high on the page. Where it does not fit, it is entered at the newest pin, which the search field names. Until someone moves or presses in it, a window that changes size frames it afresh. After that its camera is theirs, and only the shaded edges follow the window. What passes under a pointer that lies still while the picture moves is not pointed at.

The tray counts pins, and counts folders only when nothing is pinned. The first pin sets back the folders opened before it until nothing is pinned. One opened beside something held stays (`drawnFrom` in `held-list.ts`).

### Far away

A title keeps a readable size on the screen as far as its own card has room for it. The names under it stay text while they can be told as text, and then go away whole. A list then says its folder's name and how many files it holds, as large as a title, and the name on an outline goes once it could not be read. No bar ever stands in for a word.

**Why names, pins and lines stand so.** This is the owner's form of the map since [March](../../AI-Agent-Workspace/Memory/narrative.md): every public name of a file, the Internals line, a wire from pin to pin. From the evening of December 22 to the 23rd one line stood for all that two files shared, it left from the edge of the card, and small dots stood for names not said. The owner, on [December 23](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-23/2026-12-23.1.md#owner--2026-12-23-1907-utc): "Back when all we showed was the public symbols on a file, it was much more simple to understand the relationships." "Where the lines go off to doesn't seem to start from any symbol pins at all; instead it's like nodes have taken on the pins aesthetic to mean something else". [The three forms of one picture](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-23/Research/pin-to-pin/README.md).

**Why folders go round it.** They went on December 22 with the old form of the map, and the owner missed them the day after. On [December 24](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/2026-12-24.1.md) they chose this form from three, "by quite a wide margin": it "attempted to do its best to square bounds of a directory, but was willing to make some nudges here and there to accommodate membranes-in-membranes", and "common directory membership was something that could be intuited at a glance". The one width is theirs too: "tight to just 1-2 quanta". [The three forms](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/Research/folder-outlines/README.md).

**Why a name opens.** The owner asked for it on [December 22](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md): the expansion of a card's fields "had a means of occupying a periphery around their parent card as virtual cards nearby", and "it should theoretically be possible to just keep expanding open symbols". Emergence from pins was asked for on [December 18](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-18/2026-12-18.1.record.md#L1303). [The same views before and after](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/Screenshots/README.md).

### Exporting to PDF and printing

Choose **Export to PDF** beside Share on the [Explorer shell](explorer-shell.md) (or press `Ctrl+P` / `⌘+P` / use the browser's Print menu and choose *Save as PDF*). Use **Fit current scope** to include the whole board, or pan and zoom first for a cropped poster or excerpt. A card or closed folder touching the view prints in full. The popover offers Monochrome (default, office-safe) or Color ink, Landscape or Portrait orientation, and office or large-format poster presets (Auto, Letter, A4, Tabloid, A3, Arch D 24×36", A1, A0), showing live sheet count and effective print type size before invoking the browser's native print engine.

[print-sheets.ts](../../packages/explorer/src/client/views/localView/print-sheets.ts) reads the settled, rendered 2D drawing before print media takes effect. It projects card, row, folder and pin positions and the visible paths into a temporary SVG for each page. Every row present in the layout gets its name on paper, even one too small to read on the screen. Shared views can carry layout choices. Print settings and the palette stay private. Monochrome keeps Offers square and Uses round; Color keeps those shapes plus palette role accents. Mirror reverses the key along with the map. Closed folders show counts and dashed connections. The sheet omits controls, descriptions, decorative shading and the miniature cells inside closed folders, and leaves ruled `NOTES` space only on standard office sheets when generous blank room exists, inside the folder that goes round everything (never on poster formats).

[print-layout.ts](../../packages/explorer/src/client/views/localView/print-layout.ts) scales positions within legibility limits and keeps lettering and endpoint marks at print size. Large views continue on numbered sheets with cuts preferring gaps and repeated strips for matching lines or tall cards. A wire crossing an edge gets a reference and the next sheet number, such as `R137 → 2`. When many wires cross the top or bottom together, a shared direction such as `↓ Sheet 19` leaves room for their separate references in order. A second crossing of the same edge by `R137` is marked `R137.2`. Wires that run over an edge as one drawn line share one reference, and each has its own again where they part. A wire picked out of its bundle keeps its own. Where an edge has no room for its references, the sheets are cut elsewhere, and then the map is drawn a little narrower. If neither helps, or the view needs more than 24 sheets, the popover stops and suggests zooming in to print a smaller area. A local script can open a saved 2D view, wait for layout to settle and invoke Chromium's PDF command (`page.pdf({ preferCSSPageSize: true })`), receiving the exact same `@page local-map` sheets through `beforeprint`.

## 2. Layered Layout Pipeline

The folder, the path and Everything are laid out in columns by pure modules under `packages/explorer/src/client/views/localView/`, each tested with Vitest. What is held goes through steps 2, 3, 4 and 6 as well, by way of `held-layout.ts` (section 1), with a card's one width and rows in place of measured ones; its order is searched further, by letting neighbours change places while that is cheaper.

1. **What is drawn (`branches.ts`).** The opened folders' files, a path's steps, and the neighbours the filters allow (`fileAllowedByFilters`).
2. **Columns (`branches.ts`, `cycle-order.ts`, `anchored-ranking.ts`).** What is used stands before what uses it. A reference that closes a cycle is taken out of the order and drawn as a returning connection, never backward across cards.
3. **Order (`branch-order.ts`, `branch-restarts.ts`, `branch-search.ts`, `branch-alignments.ts`, `branch-shape.ts`, `layout-worker*.ts`).** Folders, cards and rows are swept to cross fewer wires, and wires from one row share a lane past the columns they skip (`branch-routing.ts`). The first picture is drawn at once from one start. The other starts run in one inline worker, which a page of any kind carries inside itself, and an improvement of 10% or more is adopted once the pointer rests. A slow folder shows its chevron turning after 100 ms, and **Show connections** pulses while its order is still being searched.
4. **Heights (`branch-placement.ts`, `network-simplex.ts`).** A network simplex solver places every card and lane with no overlap, weighing wire length, evenness and level wires.
5. **Folder outlines (`directory-bands.ts`, `membrane-outline.ts`, `directory-handle.ts`, `directory-ancestry.ts`).** An opened folder is one continuous outline round its files, with a handle that names it and its parents, closes it, and offers the files it hides. Loose files of the scan root sit on the root's header.
6. **Wires (`branch-routing.ts`, `connections.ts`, `wire-gathering.ts`, `wire-reach.ts`, `wire-answers.ts`, `wire-words.ts`, `wire-ride.ts`).** Curves run through the gutters and never over a card or a foreign folder. Resting on a wire, pressing it or focusing it says which two rows it joins, and a press lists every reference the scan found, by pair of rows. The cards at its two ends stand at the foot of the answer, each on its own side: a press on one takes the camera there, along the wire as it is drawn, at the zoom the person chose. The answer folds away to its two ends, which stay under the same hand for the way back, and a press on the count of references between them gives it back. A named button at the map's edge, for a card out of view, takes the same way. The ride gathers speed, holds it and slows, takes 0.45 to 2.6 seconds by the length of the way, and ends where it stands at any press, wheel or key. Where a person prefers reduced motion it is a cut. **Open path** beside a reference shows that one alone. **One at a time** takes a bundle apart, wire by wire, and `Esc` puts it back. Reading a wire moves neither the camera nor the pins. See the [interaction rules](../design-system/interaction-and-accessibility.md#22-the-rules-of-the-grammar).
7. **Returning connections (`returning-connections.ts`, `wire-marks.ts`).** A reference that closes a cycle is a short amber lace at the edge of its card, on a path and in Everything, and shows its whole way round when pointed at. Among what is held it is the whole line, amber from pin to pin, along the foot of the folder that holds the circle. The **3D** button lights amber when a picture has any, and says how many.

## 3. Cards, Tap Reading, Doorways, and Pure-GPU Monotonic Zoom

- **One card everywhere.** A card stands on `ground.page`, inside folder outlines whose sheen adds up to 3% at most, so that a card stays apart from the deepest folder in every palette. It says a file's name, its folder, its purpose and its public names. In a folder, a card of more than four names counts them. With a mouse a resting card is quiet: its buttons come on hover or focus and move nothing. On touch they always show, and a finger that moves pans the map wherever it began, a name included.
- **Card marks.** An outer ring stands for a file that tests reach, and a 2 px edge for one that a document describes. Both stay faint until a card is looked at. A pinned file wears a crisp 2 px rule and a solid pin. A file we cannot read recedes with `Not supported yet`. When a reader tried and failed, the card keeps what was found and says `Parse error · line(s) …`, and the Detail Panel, Search and the hidden-file pickers say so too.
- **A name's badges** say how it stands to other names: `←` for the types it takes in, `→` for those it gives, `⊲` for what it extends, `◇` for what it implements. Each names them to the pointer and leads to them when pressed. They always show, since being something and calling something are not the same, and a wire tells only that two names meet.
- **Descriptions.** The **Descriptions** button in the lower dock shows or hides every purpose at once (`state.showDescriptions`, `look.descriptions` in a link). A clamped purpose keeps a small arrow that opens it in the reader, and so does a press on it. Hover never expands text. Dragging over a card selects its text, and `Ctrl+C` with nothing selected copies the path or `path#Symbol`.
- **Doorways.** A symbol served to the outside ([Openings](openings.md)) or started by a command wears a lit threshold and a small badge, by the same rule as in 3D (`isSymbolOpeningDoorway`, `runtimeEntriesOf`, `hasExternalRuntimeDoorway` in `shared/graph.ts`). A file started as a whole wears the light on its top edge. A library's exports and contracts that nothing hosts stay unlit. The colours are `doorway.sun.*` by day and `doorway.moon.*` by night.
- **Zoom.** The camera is one transform on `#map-viewport`, so zooming lays nothing out again. An open folder's handle grows as the view steps back, up to three times, as far as its strip has room.

## 4. Large Folders and Closed Folders

- **A file that hundreds use** reads like any other. Its neighbours are gathered until each side fits about one window ([section 1](#1-what-you-pin-is-what-you-see)), however many they are. Pin one of its names, and only the few files that use that name stand, each with the names that do.
- **A closed folder** carries its wires on two pins at its sides (`directory-conduits.ts`), dashed, so that a folder's wires are told from a file's.

## 5. Mirroring, Transient Routes, and Camera Framing

- **Mirroring (`reading-direction.ts`, `mirror-turn.ts`, `mirror-motion.ts`).** **Mirror** puts what uses on the left and what is used on the right, turning the picture about the held card. Role colours stay and the key follows. The layout modules speak of start and end, never of left and right.
- **Which wires a path draws.** `subgraph-builder.ts` keeps the steps of the engine's answer in order, visits to another row of the same file included. A question about two files admits every reference between them, and one about a row admits that row's. The strip and the wires name only the rows the references support. A use with no name of its own ends at the consuming file's Internals.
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

- **How files that use one another should look.** On a path, a cycle's amber lace is still read as one file pointing at itself. Among what is held, the whole line is amber and runs along the folder's foot, which the owner has not judged yet.
- **How a data model should open.** A sheet under the card stands far from the name it came out of once there are two or three. [Opening it in its place, inside the card](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/Research/names-in-place/README.md), is tried and waits for the owner's eye.
- **Four or five files held at once.** Square folders cost most there, and the picture gets wide.
- Mirror hitches on a map of some 86 cards.
- On a phone there is no hover, so what a pointer shows by resting needs a press.

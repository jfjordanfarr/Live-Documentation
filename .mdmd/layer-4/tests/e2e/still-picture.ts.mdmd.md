# `tests/e2e/still-picture.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/still-picture.ts`
- File Bytes: 77145
- Generated At: 2026-12-08T20:42:26.950Z

## Authored
### Purpose

The still-picture instrument: quantized measures of one Explorer view in one state, each taken against the graph the bundle carries rather than against what the view chose to draw, so that no view can score by drawing less. The six tests of the first deck (legible facts, occlusion, text faults, route invariance, hidden facts, the journey) and the nine of the expanded deck (crossings, shared channels, flow, folder adjacency and legibility, symbols shown, references hidden among the cards drawn, churn under one gesture, and the tour), and since 2026-10-05 a sixteenth, wires drawn through a directory that holds neither of their ends, and a seventeenth, the total drawn length of the wires, the owner's reward for the Local Map. The deck that defines the measures, and holds the predictions written before the code existed, is [the still-picture deck](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/Probes/still-picture-deck.md); the pure geometry under the expanded measures is `still-picture-geometry.ts`.

### Notes

- A fact is one reference in the Explorer's link payload, keyed by consumer, provider and the normalized symbols on each end; the facts in scope are those with both ends in a named set of files, the same denominator for every view.
- Wires are read from the DOM by the `data-source-id`, `data-target-id`, `data-source-symbol` and `data-target-symbol` attributes the Local Map stamps on every path and stub; `ViewReading.sourceIs` identifies the orientation of each recorded wire. A wire the page holds but does not show (the Local Map's back route before a hover) is not read, and a stub polygon is flagged `stub` so a rule about routes can leave it out while the deck's counts keep it (2026-10-05).
- Legible means inside the frame (`#main`), uncovered at the label's center by `elementFromPoint`, and at least `READING_PX` tall as rendered. The 9 px line is a parameter of the deck, the same for every view.
- Occlusion samples each wire every 8 px along its length and asks whether the topmost element there belongs to a card the wire does not end at. Pans are real mouse drags that end at rest, so a view with inertia does not keep sliding. A gesture never scrolls a clipped container; it pans until the target is in the frame, counting each pan.
- The page reading also returns each wire's whole path sampled every 8 px, which end of it sits at the provider (weighed against every card of the provider and of the consumer, since a view may draw one file as two cards), the union of its four endpoint texts, and each card with its folder, whether that folder is legible on the card or on the container drawn around it (`ViewReading.folderText`, `folderContainer`), and how many of its symbol rows are legible.
- The foreign-directory measure takes each wire's samples over its whole path, in or out of the frame, against the regions a view draws for a directory, the boxes around its cards (`ViewReading.folderBox`) or, where a view draws a directory as an outline, the fill of its shape (`ViewReading.folderShape`, read by `isPointInFill`; the Local Map's membranes since 2026-10-06), each carrying `data-directory`: a sample inside a region whose directory holds neither the consumer nor the provider, by path, is foreign; samples that fall in a lane the view reserved (`ViewReading.lane`) are counted apart, since a lane placed in a foreign directory is a layout fault the Local Map's rule forbids, while a curve across a directory that spans a gutter is a cost to read. A view without lanes reports none.
- The length measure sums every drawn wire's path length in screen pixels at the view's scale, stubs left out, and reports the mean; the owner named the total length of connectors across a frame as the Local Map's reward on 2026-10-05, so the deck reads it rather than assumes it. Since 2026-10-06 it also reports the horizontal and the vertical parts, each wire's summed over its samples, because the two halves answer to different levers: the ranking and the column widths set the horizontal, the order and the placement the vertical.
- Churn compares the cards' boxes before and after one gesture; the tour plans from the picture as it stands, then makes each pan by mouse and counts what actually became legible, so a plan the view does not honour shows as a difference. A drag starts from an empty spot the whole drag fits from, so one planned pan is one drag.
- Built on 2026-10-01 after the owner's go-ahead in [Turn 4](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/2026-10-01.1.record.md#turn-4); its first run found and the session fixed a clipped Membrane symbol name and an 862 px jump of the Local Map's subject on pinning a symbol. Expanded the same evening under [Turn 8](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/2026-10-01.1.record.md#turn-8).
- `localMapSettled` (2026-10-07) waits for the branch picture to rest, since a change of pins now moves it over the tuning's move length and the root says `data-moving` while it does; the specs that measure after a click wait on it.
- A press on the search bar or the path's report counts as a control outside the frame, as the toolbar did (2026-10-14).
- The Local Map's text audit reads the membrane labels' names and counts and the closed boxes' names and counts since 2026-10-08.
- The tour reads the picture without sampling along the wires (`readPicture`'s `along: false`, 2026-11-02): which wires are legible is decided by their endpoints' rows and names, never by the samples, and the samples were nearly all of a reading's time, 30 s a reading of the repository's retained five files (381 wires, 128,513 samples; `getPointAtLength` and `elementFromPoint` most of it). The still-picture spec's scoreboard came out identical in every row, and the spec took 306 s of tests on one worker instead of 520 ([the measurements](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/Probes/e2e-speed/README.md)).

`keepGrowingComposition` ([Turn 12](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-12--november-6)) keeps the growing card composition for a journey written on it, merging `cardText: "grow"` into whatever the page has saved before every load, so that a journey which persists a Tuning change and reloads keeps that change; an init script that replaced the saved tuning wholesale broke the Symbol Order journey.

On November 6, with the directory shells merged ([Turn 11](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11)), `localMapStill` joined beside `localMapSettled`: the branch move's end is not the camera's, whose fit eases on for about a third of a second (a card moved 43 px between two readings of the navigation reveal case), so a spec that reads the picture's geometry waits by frames until every card's box has stood 150 ms. The card ladder and card reading specs had each carried that wait privately.

Since 2026-11-06 ([Turns 17 to 19](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-17--november-6)) `localMapSettled` also waits while the map says `data-camera="moving"`. Measured on the breakpoint bundle: of 133 `localMapStill` waits in the ladder, card reading, navigation and keyboard specs, none saw a card move after the camera-aware settle, where the bundle without the camera's state had moved the navigation reveal's card for 14 frames and the keyboard case's for 6; the frames wait stays for what no flag reports, a resize's reflow, which moved the card reading's phone case for 26 frames.

Since 2026-11-18 a wire's reading also says what the wire is (a route, a stub, a bundle's shared run or a back reference's route) and its computed opacity and filter, so that the scenario suite's instrument (`scenarios/instrument.ts`) reads wires through this one reader rather than a second ([the root's rulings on the scenario builder's first handback](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#work-notes-the-scenario-builders-first-handback)).

Since 2026-11-22 a reading costs about a quarter of what it did, and reads the same to the last digit ([the probe](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/instrument-and-look-cost/README.md)). The lanes case's picture had grown to 516 wires and 247,314 samples and its reading to about a minute, past the case's limit. Seven tenths of that was the browser's walk to each sample's point (`getPointAtLength` walks a path from its start at every call, so a wire's walk costs its length squared), and a sixth was each sample asked against every directory, lane and card of the picture. Two changes, neither of which changes a number: each wire's samples are taken first and their questions asked only of the boxes that meet the samples' own box; and each sample's point is asked of a short path for its segment, in which everything before the segment is one straight line of the same length as the browser itself measures it, so that the walk reaches the segment as it would have and is still the browser's arithmetic. A wire whose short paths do not measure the wire's own length to the digit is walked whole as before. The reading as it stood is kept in [`still-picture-reference.ts`](still-picture-reference.ts.mdmd.md), and [a spec](still-picture-reference.spec.ts.mdmd.md) holds the two to each other.

Since the evening of 2026-11-22 the reading's hit test looks past the wires' own drawing (`drawnAt`). It had asked the page for its topmost element at each of a wire's samples, to count a sample covered where that element belonged to a card not one of the wire's ends. That day every wire gained a band, an undrawn stroke along its route that takes the pointer, and the topmost element along a wire became its own band (5,914 of 5,976 samples of one picture): the reading could not see a card across a wire, and "no wire crosses a card it does not end at" could not fail. A returning connection's lace, which takes the pointer itself, had hidden a card the same way. The reading now takes the topmost element that is not in the wires' drawing, a card's own parts excepted, so it names what it looks past by where it stands and depends neither on a caller's selector nor on how the page stacks wires over cards. No picture of the deck's or the lanes case's has a crossing by the old rule or the new ([what was measured](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/gate-six-cases/README.md)); two made faults in the reference's spec hold it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The still-picture instrument.

Quantized measures of one view in one state, each taken against the graph
rather than against what the view chose to draw, so that no view can score
by drawing less: the six tests of the deck, and the nine the owner's reading
of the first scoreboard added (crossings, shared channels, flow, folder
adjacency and legibility, symbols shown, hidden among drawn, churn, the
tour). The deck that defines them, with the predictions written before this
code existed, is `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/Probes/still-picture-deck.md`.
The pure geometry under the added measures is `still-picture-geometry.ts`.

A fact is one reference in the Explorer's graph payload. The scope is a set
of files; the facts in scope are the references with both ends in the set.
A wire is legible when both endpoint rows and both file names sit inside the
frame, uncovered, at a rendered font of at least {@link READING_PX}.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `READING_PX` {#symbol-reading_px}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L44)

##### `READING_PX` — Summary
The smallest rendered font that counts as readable, in CSS pixels. A parameter of the deck, the same for every view.

#### `Fact` {#symbol-fact}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L52)

##### `Fact` — Summary
One reference between two files, in the graph's orientation: the consumer uses the provider's symbol.

#### `factKey` {#symbol-factkey}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L62)

#### `loadGraph` {#symbol-loadgraph}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L70)
- Parameters: `page`: `Page`

##### `loadGraph` — Summary
The bundle a page serves, projected the way the client projects it.

#### `factsInScope` {#symbol-factsinscope}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L80)
- Returns: [`Fact`](#symbol-fact)[]
- Parameters: `graph`: [`ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload)

##### `factsInScope` — Summary
The references with both ends in the scope, merged by endpoints and symbols.

#### `consumersOf` {#symbol-consumersof}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L110)
- Parameters: `graph`: [`ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload)

##### `consumersOf` — Summary
The files that use `symbol` of `file`, the answer a journey must reach.

#### `displayNames` {#symbol-displaynames}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L122)
- Parameters: `graph`: [`ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload); `files`: `Iterable`

##### `displayNames` — Summary
For each file, its symbols' display names keyed by their normalized form, so a wire's symbol finds its row.

#### `symbolCounts` {#symbol-symbolcounts}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L139)
- Parameters: `graph`: [`ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload)

##### `symbolCounts` — Summary
How many public symbols each file has, the denominator of the symbols-shown measure.

#### `AT_READING_SIZE` {#symbol-at_reading_size}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L153)

##### `AT_READING_SIZE` — Summary
The Local Map tuning of a case whose subject is not the arrival: the subject framed at reading size and left there
(Tuning → 2D Layout → Arrival, Reading Size). Since 2026-11-22 the product's default arrival rests at reading size and
then eases back to the neighbours, so a picture read at rest would be the neighbours' frame, in another look on a
large neighbourhood. A case whose subject is the picture at reading size says so by spreading this into the tuning it
seeds. The suite's stored state does not carry it: every other case runs on the arrival that ships. The arrival
itself is read in `camera-intent.spec.ts`.

#### `arriveAtReadingSize` {#symbol-arriveatreadingsize}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L161)
- Parameters: `page`: `Page`

##### `arriveAtReadingSize` — Summary
Before the page starts, the suite's stored tuning with the arrival held at reading size ({@link AT_READING_SIZE}), for
one case among others that run on the arrival that ships: a case whose subject is not the arrival and which reads or
presses what only the picture at reading size holds. The caller says in a line what that is. `shippedSearch` leaves the
continuing search as the product ships it, for a spec that runs without the suite's stored state.

#### `localMapUrl` {#symbol-localmapurl}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L167)

#### `SHELF` {#symbol-shelf}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L177)

##### `SHELF` — Summary
The shelf sample (`tests/integration/programs/typescript/shelf`, 2026-12-04), the folded picture's ground: its
registry is joined to thirty-two files, more than Pin That Many Use draws as cards unasked, so that its picture
holds the fold's every part (the pin's folder's own files as cards, the folder above it with its seventeen commands
among its cells and counted on its handle, closed boxes beside the pin's path with their counts, one two folders
deep, one whose name breaks at its seams, one whose name is a single long word, and one at the scan root) on a
sample that does not grow as this repository does.

#### `SHELF_HUB` {#symbol-shelf_hub}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L179)

##### `SHELF_HUB` — Summary
The shelf sample's hub, the file that many use.

#### `localRetainUrl` {#symbol-localretainurl}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L182)
- Parameters: `layout`: [`LayoutSettings`](../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-layoutsettings)

##### `localRetainUrl` — Summary
The address of the Local Map with every file of the set retained whole, the first as the subject, at the view's own fit.

#### `EVERY_CARD` {#symbol-every_card}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L191)

##### `EVERY_CARD` — Summary
The 2D map's tuning for a picture with every connected file a card, as it drew every pin before Pin That Many Use
became its default (2026-12-04): the picture the layout lab models, which holds no folder closed by a pin's fold. A
case writes it into the stored tuning; the lab's own browser, which has none, into the address.

#### `askEveryCard` {#symbol-askeverycard}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L197)
- Parameters: `page`: `Page`

##### `askEveryCard` — Summary
Before the page starts, {@link EVERY_CARD} added to whatever tuning is stored then. Registered before a case's own
stored tuning, it is overwritten by it, which then carries {@link EVERY_CARD} itself.

#### `forceGraphUrl` {#symbol-forcegraphurl}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L206)

#### `localMapSettled` {#symbol-localmapsettled}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L217)
- Parameters: `page`: `Page`

##### `localMapSettled` — Summary
Waits until the Local Map's picture is at rest: a change of pins moves the branch picture from one arrangement to the
next over the tuning's move length, and the continuing search may move it again to a better arrangement
(2026-10-07); the root says `data-moving` while a move runs and `data-search-status` what the search is doing, and
the map says `data-camera="moving"` while a gesture, inertia or an animation moves the camera, such as the fit that
eases on after a branch move (2026-11-06). A map not yet drawn is not at rest: the container stands empty in the
page until the view renders into it, and the arrival's camera is flagged in the render's own task, so a wait that
took the empty container for rest let the perspective-copy case read the card mid-arrival (2026-11-07).

#### `localMapStill` {#symbol-localmapstill}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L235)
- Parameters: `page`: `Page`

##### `localMapStill` — Summary
Waits until the Local Map is still on screen: {@link localMapSettled}, then frames until every card's box has stood
unchanged for 150 ms with no look-change opacity/visibility transition still running, within five seconds. The
camera's own motion, such as the fit that eases on after a branch move and moved a card by some 40 px on the
navigation reveal case, and the look-change cross-fade (`local-look-fading`, 2026-11-24) are in `localMapSettled`'s
wait; the frames remain for what no flag reports, a resize's reflow or a slow-frame CSS transition tail.

#### `ViewReading` {#symbol-viewreading}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L265)

##### `ViewReading` — Summary
How a view's DOM is read: where its wires, cards, rows and names are, and which way its wires are stamped.

#### `LOCAL_MAP` {#symbol-local_map}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L296)
- Returns: [`ViewReading`](#symbol-viewreading)

#### `WireReading` {#symbol-wirereading}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L329)

##### `WireReading` — Summary
What the page reports about one wire.

#### `CardReading` {#symbol-cardreading}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L371)

##### `CardReading` — Summary
What the page reports about one card.

#### `PictureReading` {#symbol-picturereading}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L384)

##### `PictureReading` — Summary
What the page reports about the picture as a whole.

#### `readPicture` {#symbol-readpicture}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L412)
- Parameters: `page`: `Page`; `view`: [`ViewReading`](#symbol-viewreading)

##### `readPicture` — Summary
Reads the wires, cards and camera of a view as drawn now. Each wire is sampled along its whole length, every 8 px,
for the measures of where it runs (occlusion, foreign directories, lanes, length, flow); `along: false` leaves the
sampling out, so that the path measures read zero and the points none, for a reader that asks only which wires are
legible: that is decided by the endpoints' rows and names, never by the samples, and the sampling is nearly all of a
reading's time (a retained scope of hundreds of wires took 30 s a reading, measured 2026-11-02). Of that time the
page's hit test and the membranes' fill tests were the greater part (21 s of 52 on the branches case's 385 wires,
195,000 samples, on a slow day, 2026-11-07), so each is asked only where it can answer: the hit test where the sample
lies within a card other than the wire's ends, the fill test within the membrane's box; the rest of a reading is the
browser's own walk along each path to its sample points, kept as the oracle's arithmetic. By 2026-11-22 that walk
was itself seven tenths of a reading (56 s of 82 under the profiler on the lanes case's 516 wires, 247,000 samples):
the browser walks a path from its start at every call. It is still the browser's arithmetic, asked of a short path
for each segment (below), and every sample's questions are asked only of the boxes that meet the wire's own; the
reading is the same to the last digit, which `still-picture-reference.spec.ts` holds against the reading kept as it was.

#### `LegibilityScore` {#symbol-legibilityscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L730)

#### `scoreLegibility` {#symbol-scorelegibility}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L747)
- Returns: [`LegibilityScore`](#symbol-legibilityscore)
- Parameters: `picture`: [`PictureReading`](#symbol-picturereading)

##### `scoreLegibility` — Summary
Test 1 and test 5: the facts in scope against the wires drawn.

#### `OcclusionScore` {#symbol-occlusionscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L778)

#### `scoreOcclusion` {#symbol-scoreocclusion}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L786)
- Returns: [`OcclusionScore`](#symbol-occlusionscore)
- Parameters: `picture`: [`PictureReading`](#symbol-picturereading)

##### `scoreOcclusion` — Summary
Test 2: wires that cross a card they do not end at.

#### `ForeignScore` {#symbol-foreignscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L798)

#### `scoreForeign` {#symbol-scoreforeign}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L810)
- Returns: [`ForeignScore`](#symbol-foreignscore)
- Parameters: `picture`: [`PictureReading`](#symbol-picturereading)

##### `scoreForeign` — Summary
Test 16: wires drawn through a directory that holds neither of their ends, over the whole path, and the part of it that lies in lanes.

#### `LengthScore` {#symbol-lengthscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L822)

#### `scoreLength` {#symbol-scorelength}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L834)
- Returns: [`LengthScore`](#symbol-lengthscore)
- Parameters: `picture`: [`PictureReading`](#symbol-picturereading)

##### `scoreLength` — Summary
Test 17: the total drawn length of the wires, the owner's reward for the Local Map (2026-10-05): the shorter, the fewer turns and extensions.

#### `wireLegible` {#symbol-wirelegible}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L843)

##### `wireLegible` — Summary
The legibility of one wire by the deck's full definition.

#### `ExpandedScore` {#symbol-expandedscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L854)

#### `scoreExpanded` {#symbol-scoreexpanded}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L868)
- Returns: [`ExpandedScore`](#symbol-expandedscore)
- Parameters: `picture`: [`PictureReading`](#symbol-picturereading)

##### `scoreExpanded` — Summary
Tests 7 to 12 over one picture; `counts` is the graph's public symbol count per file.

#### `HiddenScore` {#symbol-hiddenscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L900)

#### `scoreHiddenAmongDrawn` {#symbol-scorehiddenamongdrawn}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L908)
- Returns: [`HiddenScore`](#symbol-hiddenscore)
- Parameters: `graph`: [`ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload); `picture`: [`PictureReading`](#symbol-picturereading)

##### `scoreHiddenAmongDrawn` — Summary
Test 13: test 5 with the scope widened to whatever the view drew.

#### `scoreHops` {#symbol-scorehops}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L915)
- Parameters: `graph`: [`ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload); `picture`: [`PictureReading`](#symbol-picturereading)

##### `scoreHops` — Summary
Which hops of a chain are legible: a hop is legible when any reference between its two files is.

#### `ChurnScore` {#symbol-churnscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L924)

#### `scoreChurn` {#symbol-scorechurn}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L936)
- Returns: [`ChurnScore`](#symbol-churnscore)

##### `scoreChurn` — Summary
Test 14: what one gesture did to every card.

#### `cardBoxes` {#symbol-cardboxes}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L959)
- Parameters: `page`: `Page`; `view`: [`ViewReading`](#symbol-viewreading)

##### `cardBoxes` — Summary
The screen box of the first card of each file.

#### `TextScore` {#symbol-textscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L972)

#### `scoreText` {#symbol-scoretext}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L996)
- Parameters: `page`: `Page`; `view`: [`ViewReading`](#symbol-viewreading)

##### `scoreText` — Summary
Test 3: the design audit over the view's text. Since 2026-11-22 the default arrival rests in the connections look,
so the picture measured is a far look, and a far look has a standard of its own for a row's name (`farLookNames` in
`design-audit.ts`): shortened by its own ellipsis under a title that says it whole is right there. Those names are
counted apart and named, so the report says how many names the resting picture shortens; every other cut is still a
cut-off, and at reading size every cut is.

What is set aside, and only this (the root's ruling of 2026-11-22). The audit's own-width check stands in for "this
text belongs inside this box"; for a far look's name the one standard asks the stricter and exact thing, that what
is drawn of the name stands inside its own button and is whole or shortened under its title. That button draws no
box, so its padding is the name's room and not air a text crowds: an own-width finding on a name the standard calls
right is not a cut-off, and neither is the hiding of a shortened name's end by its own text's clip, which is its
ellipsis. A clip by the button or an ancestor, and a sibling's text on the same line, are faults on those names as on
any text; a name the standard calls a fault is counted whatever found it.

#### `panIntoView` {#symbol-panintoview}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1071)
- Parameters: `page`: `Page`; `element`: `Locator`

##### `panIntoView` — Summary
Pans the Local Map, as a person would, until the element stands inside the frame and clear of the search bar over
its top: the map holds its camera after a pin rather than re-fitting, and never zooms below one while branches are
shown, so a picture that outgrew the frame is reached by dragging (2026-10-16).

#### `dragBy` {#symbol-dragby}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1085)
- Parameters: `page`: `Page`; `view`: [`ViewReading`](#symbol-viewreading)

##### `dragBy` — Summary
Pans the view by dragging an empty spot of it with the mouse, as a person would; the drag stays inside the frame.

#### `RouteScore` {#symbol-routescore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L1102)

#### `scoreRoutes` {#symbol-scoreroutes}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1112)
- Parameters: `page`: `Page`; `view`: [`ViewReading`](#symbol-viewreading)

##### `scoreRoutes` — Summary
Test 4: the shape of every wire across six pans by mouse, translation removed.

#### `TourScore` {#symbol-tourscore}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L1138)

#### `runTour` {#symbol-runtour}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1159)
- Parameters: `page`: `Page`; `view`: [`ViewReading`](#symbol-viewreading)

##### `runTour` — Summary
Test 15: plan the tour from the picture as it stands, then make the pans by mouse and count what became legible.
The camera is left where the tour ends. The tour asks only which wires are legible and where their endpoints and the
cards stand, so its readings leave out the sampling along the wires.

#### `Journey` {#symbol-journey}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L1195)

#### `ChainJourney` {#symbol-chainjourney}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L1212)

##### `ChainJourney` — Summary
The chain scope's journey: from A's single-file state to a picture in which the hops are legible.

#### `Box` {#symbol-box}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L1228)

#### `boxOf` {#symbol-boxof}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1236)
- Parameters: `page`: `Page`

##### `boxOf` — Summary
The screen box of the first element the selector names, or null.

#### `centerDistance` {#symbol-centerdistance}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L1245)

#### `Move` {#symbol-move}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L1249)

##### `Move` — Summary
What one move of a journey cost: the gestures it took, counting the pans that brought the target into the frame, and the short side of the target hit.

#### `gesture` {#symbol-gesture}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1258)
- Parameters: `page`: `Page`; `view`: [`ViewReading`](#symbol-viewreading)

##### `gesture` — Summary
Clicks the element as a person would: never by scrolling a clipped container, but by panning the view until the
target is inside the frame, each pan a gesture, then clicking its center. Reports the short side of the target's box.

#### `legibleNames` {#symbol-legiblenames}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1281)
- Parameters: `page`: `Page`; `view`: [`ViewReading`](#symbol-viewreading)

##### `legibleNames` — Summary
How many of the files' names are legible on their cards now: in frame, uncovered, at reading size.

#### `backEnabled` {#symbol-backenabled}
- Type: const
- Source: [source](../../../../tests/e2e/still-picture.ts#L1306)

#### `Scoreboard` {#symbol-scoreboard}
- Type: interface
- Source: [source](../../../../tests/e2e/still-picture.ts#L1310)

#### `scoreboardTable` {#symbol-scoreboardtable}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1344)

##### `scoreboardTable` — Summary
The scoreboard of one bundle as a markdown table, one row per view, one column per number the deck defines.

#### `expandedTable` {#symbol-expandedtable}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1388)

##### `expandedTable` — Summary
The expanded measures of one bundle as a second table, one row per view.

#### `chainTable` {#symbol-chaintable}
- Type: function
- Source: [source](../../../../tests/e2e/still-picture.ts#L1420)

##### `chainTable` — Summary
The chain journeys of one bundle as a table.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Locator`, `Page` (type-only)
- `lz-string` - `compressToEncodedURIComponent`
- [`layout-presets.LayoutSettings`](../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-layoutsettings) (type-only)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`symbolAnchors.normalizeSymbolIdentifier`](../../packages/explorer/src/client/views/symbolAnchors.ts.mdmd.md#symbol-normalizesymbolidentifier)
- [`graph.explorerGraphOf`](../../packages/explorer/src/shared/graph.ts.mdmd.md#symbol-explorergraphof)
- [`StaticExplorerData`](../../packages/explorer/src/shared/staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata) (type-only)
- [`types.ExplorerGraphPayload`](../../packages/explorer/src/shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`design-audit.Truncation`](./design-audit.ts.mdmd.md#symbol-truncation) (type-only)
- [`design-audit.TruncationCheck`](./design-audit.ts.mdmd.md#symbol-truncationcheck) (type-only)
- [`design-audit.describeFaults`](./design-audit.ts.mdmd.md#symbol-describefaults)
- [`design-audit.farLookNames`](./design-audit.ts.mdmd.md#symbol-farlooknames)
- [`design-audit.overlapsAmong`](./design-audit.ts.mdmd.md#symbol-overlapsamong)
- [`design-audit.textBoxes`](./design-audit.ts.mdmd.md#symbol-textboxes)
- [`design-audit.truncations`](./design-audit.ts.mdmd.md#symbol-truncations)
- [`still-picture-geometry.AdjacencyScore`](./still-picture-geometry.ts.mdmd.md#symbol-adjacencyscore) (type-only)
- [`still-picture-geometry.ChannelScore`](./still-picture-geometry.ts.mdmd.md#symbol-channelscore) (type-only)
- [`still-picture-geometry.CrossingScore`](./still-picture-geometry.ts.mdmd.md#symbol-crossingscore) (type-only)
- [`still-picture-geometry.Polyline`](./still-picture-geometry.ts.mdmd.md#symbol-polyline) (type-only)
- [`still-picture-geometry.TourFact`](./still-picture-geometry.ts.mdmd.md#symbol-tourfact) (type-only)
- [`still-picture-geometry.TourPan`](./still-picture-geometry.ts.mdmd.md#symbol-tourpan) (type-only)
- [`still-picture-geometry.crossings`](./still-picture-geometry.ts.mdmd.md#symbol-crossings)
- [`still-picture-geometry.flowOf`](./still-picture-geometry.ts.mdmd.md#symbol-flowof)
- [`still-picture-geometry.folderAdjacency`](./still-picture-geometry.ts.mdmd.md#symbol-folderadjacency)
- [`still-picture-geometry.planTour`](./still-picture-geometry.ts.mdmd.md#symbol-plantour)
- [`still-picture-geometry.sharedChannels`](./still-picture-geometry.ts.mdmd.md#symbol-sharedchannels)
<!-- LIVE-DOC:END Dependencies -->

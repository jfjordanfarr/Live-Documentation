# `packages/explorer/src/client/views/localView/branches.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/branches.ts`
- File Bytes: 82974
- Generated At: 2026-12-09T01:05:32.958Z

## Authored
### Purpose

Discloses Local Map neighborhoods, retained branches, directories and explicit paths, then ranks their files from providers to consumers.

### Notes

A direct file link discloses its neighborhood without writing implicit pins into the shared state, and keeps it disclosed while pins elsewhere grow the picture, for as long as the center holds no pin of its own (2026-10-15, [Turn 10](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-10); [the decision](../../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#clicks-pin-what-they-name-and-the-subject-stays-where-it-is-recorded-2026-10-15)): until then the controller had pinned the subject whole, silently, on the first pin elsewhere, so that "the thing you were looking at" did not vanish, and the tray showed a pin nobody made. Once the center holds a pin, its pins say what of it is disclosed. An explicit path ignores exploration pins and opened directories for its temporary picture, retains its endpoint symbols, and draws only forward references between adjacent hops. These scopes share the same ranking, ordering, membranes and placement after the [owner’s walkthrough](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-3).

Every edge between retained files remains present, including connections not directly requested by a pin. Relevant symbol sets separately identify which rows a compact neighbor must display; the same rows give each wire a height on its card for the ordering. Explicit pins survive category filters. The columns are the exact minimum of the references' column spans, each pair of files weighing the references between them, found by the network simplex of `network-simplex.ts` as Gansner et al. rank a graph; a file that costs the same in several columns takes the one with the fewest cards, the rightmost among equals, every connected group of files ends at the last column, and so does a file no reference reaches. Until 2026-10-06 a column was longest-chain depth, every file as near its consumers as its longest forward chain allowed, which stood a leaf that used only the root at the far right, four lanes from it; the owner accepted the change of meaning ([Turn 7](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-7)). The ranking has two dials for the layout lab, carried in `RankingOptions`: a `pull` toward the last column, a column past every file toward which each is drawn by the pull's weight, so that zero is the span-minimal ranking and a weight above every pair's is the longest-chain ranking of before; and a `tie` rule for a file that costs the same in several columns: the fewest other cards (the default), the rightmost or the leftmost. `buildBranches` takes its dials as one `BranchOptions` object: the symbol order, the ranking's, and the order's sweeps and start. Since the restarts of 2026-10-06 the build is two steps a caller may take apart: `exploreBranches` discloses and ranks (an `Exploration`: the subgraph, the ranking, the hidden connections, the relevant symbols, and the order step's input but its start), and `orderExploration` orders it from one start (the ranking's order, a seed's shuffle, or a previous picture's columns), so that the renderer and the lab run the order step several times over one exploration; `buildBranches` runs both once.

A cycle no longer shares a column. Its members stand provider-first in the order `RankingOptions.orders` gives the cycle, by its key (its files and the references among them), else in the greedy order; the ranking returns every cycle's offered orders and the one it stands in as `cycles` ([cycle-order.ts](cycle-order.ts.mdmd.md): the greedy order, the order that returns the fewest references, and the orders a single move reaches between them). The ranking does not choose among them: the continuing search tries the others on the page's own measurements ([cycle-trials.ts](cycle-trials.ts.mdmd.md)). `rankColumns` gives the columns for the orders standing. The references that read backward in the chosen order are returned as `back`, and everything else ranks forward. Until 2026-11-16 the order was Eades, Lin and Smyth's greedy one, which counts files rather than references, so two files using each other unequally could return the heavier direction: 31 of this repository's pictures read more backward than they had to, `branch-renderer.ts` 10 where 7 would do ([Turn 5 of the November 15 record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-5)). That day's first change returned the fewest references whatever it cost; the second priced the orders here, in columns, and could not see a column's height; the third priced them on a nominal placement before the first draw; the fourth, which stands, leaves the choice to the search ([the decisions log](../../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md)). The renderer draws a back reference as French Corset laces with its route on hover, under the owner's words of 2026-10-05 that ugly design may produce ugly visualization and the picture must say what it hides. The ranking then hands its columns, each card's rows, the symbol order and each file's own references to `branch-order.ts`, which orders them and reserves the lanes; the own references break ties among rows whose wires lead alike. The symbol order is the owner's three strategies of 2026-10-05: the layout's own, where rows stand by their wires and only Internals keeps the foot of the card; alphabetical, which `compareSymbolNames` defines for every card; and the order of appearance, the Live Doc's.

The earlier linear hop-layout module originated in the [December 18, 2025 extraction](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-18/2025-12-18.1.md). Its truncating path model and duplicate-card exploration renderer were retired in the [October 2, 2026 native-view pass](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-02/2026-10-02.1.record.md#turn-11); explicit FROM/TO paths retain their own renderer.
- `membraneDepth` (2026-10-07, [Turn 20](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-20)): how many levels of directory below the retained files' common directory are membranes (`commonDirectory`, `membraneDirectory`); files deeper belong to the membrane at that level, so the order step's bands, the placement's segments and the drawn outlines all follow the cut directories, and at zero no directory shapes the picture and the cards interleave freely. Null, the default, keeps every level. A lever of the layout lab for pricing the membrane rule, and a tuning value so that the page can be seeded with it and the lab's verify can confirm the lab; the page agreed to the pixel at depths 0, 1 and full on the five files.
- Directories open and close (2026-10-08, [Turn 6 of the October 7 session](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-07/2026-10-07.1.record.md#turn-6); [the decisions log](../../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#directories-open-and-close-inside-the-local-map-three-states-on-one-scale-recorded-2026-10-08)): `exploreBranches` takes the opened set in `BranchOptions.openDirectories`. The party files, retained as before, keep every reference between them; each file directly in an opened directory that is not retained joins as a member (`Exploration.members`), a compact card with no row and no wire, its references counted among the hidden connections, so a sibling is seen until a click retains it; each immediate subdirectory of an opened directory neither opened nor encasing joins as a closed box, a pseudo-node of the `directory` archetype whose id is its path (`closedDirectoryNode`, `isClosedDirectory`, `Exploration.closed`), with no rows and no references. `directoryIndex` reads every directory's own files and immediate subdirectories from the graph once a render. The party is ranked alone; `placeMembers` lays an opened directory's unwired items, boxes first then files, each by name, over a span of columns from an anchor (the first column of the party files under it, else its nearest ancestor's, else the first) as wide as the party span or the square root of their count, item i in column anchor plus i modulo the width, appending columns past the party's; so a directory entered alone is a grid about as wide as tall. `Exploration.directories` says of every directory the picture may draw whether it is open or encasing and what it hides, for the labels. The center may be null: a picture entered by directory has no file in focus.
- A symbol pin's partners in its own file (2026-11-03, [the owner's question](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-14), Turn 14 of the November 2 record): the rows a pin needs are the pinned rows, the far ends of the visible connections between files, and, one hop either way, the rows its own file's references join to a pinned symbol: what it uses there and what there uses it. A file's references to itself are not among the graph's links (`shared/graph.ts` leaves them out); `buildSelfLoopEdges` makes them from the symbols' type references, and `exploreBranches` remembers the other end of each one that touches a pinned symbol as it adds them to the picture. Until then a symbol pinned alone folded those rows away, or muted them on the subject's card, and their laces went with them, though hovering the row, which reads the subgraph's links, lit them. Only pinned rows disclose, so a partner, or a row that a link from another file lands on, discloses no partners of its own; a file pinned whole or in focus shows every row already, and a path adds no self-loops.

The directory flow trial (2026-11-12, Tuning's Opened Directory; a trial beside the grid, not a decision): with `directoryFlow`, a link whose two ends are file cards on screen and which no wire between symbols draws is gathered into its pair's line instead of counted as a hidden connection, the files a line joins are ranked with the retained files, and `flowColumns` of `directory-flow.ts` lays the columns in place of `placeMembers`. The option does nothing where no directory is open, so a pinned neighbourhood and a path are as they were. Its pictures and measurements are in [the trial's evidence](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/directory-flow-trial/README.md).

A closed box carries `contents` since the Closed Directory trial (2026-11-13): the files directly in it, and each immediate subdirectory's own files and subdirectories, from the same index as its counts, so that the skin with cells draws from the graph the page holds ([Turn 7 of the November 13 record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-13/2026-11-13.1.record.md#turn-7)).

Since 2026-11-15 ([November 15, Turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) a closed directory's `contents` carry the name and the kind of each file directly in it and, for each directory inside and each inside that, its name, its own files and the count of files under it, which the skin with cells draws (the files' names since 2026-11-16, [Turn 10](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-10): a cell says its file's name on hover).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Discloses the files, directories, and references visible in a 2D Local Map
scope (subject neighborhood, pins, opened directories, or explicit path) and
ranks them into left-to-right dependency columns.

Pure graph model: breaks cycles into candidate orders without collapsing
members into one column, folds oversized hub neighborhoods past `HUB_LIMIT`
into counted closed folders, and separates disclosure from start ordering.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `BranchGraph` {#symbol-branchgraph}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L35)

##### `BranchGraph` — Summary
A disclosed exploration, with every connection between its retained files.

#### `BranchRanking` {#symbol-branchranking}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L64)

##### `BranchRanking` — Summary
The ranking of retained files into columns, and the references the ranking reads backward.

#### `CycleOffer` {#symbol-cycleoffer}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L72)

##### `CycleOffer` — Summary
A cycle of files and the orders the ranking offers for it, each a list of its files, left to right.

#### `RankingOptions` {#symbol-rankingoptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L81)

##### `RankingOptions` — Summary
The ranking's dials.

#### `OrderOptions` {#symbol-orderoptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L109)

##### `OrderOptions` — Summary
Where the order step begins and how long it looks.

#### `BranchOptions` {#symbol-branchoptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L119)

##### `BranchOptions` — Summary
The dials of the layout's first two steps.

#### `HUB_LIMIT` {#symbol-hub_limit}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L172)

##### `HUB_LIMIT` — Summary
Performance-backed ceiling for unasked connected cards when pinning a hub (updated 2026-12-06 from the arbitrary
`16` cap of 2026-12-04): measured on `dbatools` (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/
pin-on-a-hub/README.md`) where 22–52 cards lay out in 0.9–1.4 s (and faster after inversion crossing counts and
simplex caching) while multi-second freezes begin past ~90–223 cards (3.8–6.6 s; 24.7 s at 706; 246.8 s on DNN
`Globals.cs`). At 48, ordinary 20–48 connection files render directly as cards without forcing users to dig through
closed folders, while true giant hubs still fold smoothly and instantaneously.

#### `EXPLICIT_UNFOLD_DIRECT_LIMIT` {#symbol-explicit_unfold_direct_limit}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L180)

##### `EXPLICIT_UNFOLD_DIRECT_LIMIT` — Summary
Direct-file ceiling for instant one-click folder unfolding: clicking a folded folder's connected control with at most
this many direct connected files unfolds them onto the map immediately, even past {@link HUB_LIMIT}; folders with
more direct connected files (e.g. a 120–706 file flat folder) open a connected-files picker with a clear "Show all N
connected cards" confirmation button so every visible control works and never freezes the browser unwarned.

#### `HubOptions` {#symbol-huboptions}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L183)

##### `HubOptions` — Summary
The hub trial's dials: the most joined files drawn as cards unasked, and the directories whose joined files the person asked for.

#### `JoinedCounts` {#symbol-joinedcounts}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L191)

##### `JoinedCounts` — Summary
How many files under a closed directory are joined to the pins: those that use a pinned file, and those a pinned file uses.

#### `ClosedDirectory` {#symbol-closeddirectory}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L199)

##### `ClosedDirectory` — Summary
A closed directory drawn as a box: a pseudo-node with no symbols, standing in for everything under it.

#### `DirectoryDisclosure` {#symbol-directorydisclosure}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L222)

##### `DirectoryDisclosure` — Summary
A drawn directory's state and what it does not draw: its own files, and its immediate subdirectories, not in the picture.

#### `HiddenContents` {#symbol-hiddencontents}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L241)

##### `HiddenContents` — Summary
What a drawn directory does not draw: each file's and each directory's path, and the cells and skins that stand for them, index for index.

#### `Exploration` {#symbol-exploration}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L259)

##### `Exploration` — Summary
A disclosed exploration before its order: the retained files and the references between them, ranked into columns,
with everything the order step takes but its start, so that the order step can be run from several starts.

#### `closedDirectoryNode` {#symbol-closeddirectorynode}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L315)
- Returns: [`ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload)
- Parameters: `closed`: [`ClosedDirectory`](#symbol-closeddirectory)

##### `closedDirectoryNode` — Summary
A closed directory as a node of the picture: its path for an id, no symbols, no references.

#### `isClosedDirectory` {#symbol-iscloseddirectory}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L321)

##### `isClosedDirectory` — Summary
Whether a node of the picture is a closed directory's box rather than a file's card.

#### `UNSUPPORTED_KIND` {#symbol-unsupported_kind}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L324)

##### `UNSUPPORTED_KIND` — Summary
The kind a file no reader read takes as a cell: no kind's colour, sunk (local.css).

#### `rootUnsupportedNode` {#symbol-rootunsupportednode}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L337)
- Returns: [`ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload)

##### `rootUnsupportedNode` — Summary
The scan root's line for its own files the picture does not draw: a node of the picture so that the layout stands it
at the picture's head, named, as a drawn directory's handle heads its own and carries its cells, drawn as cells with
their count and never as a box. It stood at the picture's foot until 2026-12-04, where a stranger could not tell whose
its files were ("Neither version tells me plainly which folder those files are in"); the head, tried beside it on
2026-12-03, is the one form since the owner's "Agreed that at the head of the local map is preferable". Its id is no
path a scan can hold: the character it begins with is an invisible separator, which no file name begins with.

#### `isRootUnsupported` {#symbol-isrootunsupported}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L344)

##### `isRootUnsupported` — Summary
Whether a node of the picture is the scan root's line for its undrawn files.

#### `HubInput` {#symbol-hubinput}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L347)

##### `HubInput` — Summary
What {@link foldHub} reads: the files retained so far, the pinned ones among them, the links, and the trial's dials.

#### `HubFold` {#symbol-hubfold}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L361)

##### `HubFold` — Summary
What a hub's fold leaves: the joined files drawn as no card; each closed directory that counts some, with its counts
by side; and each drawn directory whose own joined files the budget left among its cells, with theirs.

#### `foldHub` {#symbol-foldhub}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L386)
- Returns: [`HubFold`](#symbol-hubfold)
- Parameters: `input`: [`HubInput`](#symbol-hubinput)

##### `foldHub` — Summary
A pin on a file that many use, as a file explorer collapsed around the pin would show it (the hub trial, 2026-12-03;
the owner of the idea, Turn 14: "I like this ... 0 hops was indeed MASSIVELY helpful in 3D"). While the files joined
to the pinned ones number at most N, nothing changes. Past N:
- The pins' own directories and their ancestors stay drawn as today, encasing the pins. Each directory beside that
  path holding joined files stands closed, at the highest level that does not hold a pin, counting its joined files by
  side ({@link JoinedCounts}); a directory holding none stays among its parent's cells, counted as today.
- The joined files directly in the pins' directories and their ancestors are drawn as cards from one budget of N,
  spent nearest a pin first (the deepest directory first, then each ancestor outward), a directory all or none: all its
  joined files are cards, or none is, and they stand among its cells. No subset by name (root's ruling, 2026-12-03).
- A directory whose joined files the person asked for (`openConnected`, a closed directory's counts pressed) is
  disclosed by the same rule one level down, with a budget of N of its own: its own joined files as cards while at
  most N, else among its cells; its subdirectories holding joined files closed, with their counts.
- A directory opened whole draws its connected files as cards, wired to the pins, as before the fold, and its other
  files as its compact members (2026-12-04: they had become members too, unwired, with their connected rows drawn).
Pure: the caller removes `folded` from what it retains and draws `boxes` closed.

#### `directoryIndex` {#symbol-directoryindex}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L444)

##### `directoryIndex` — Summary
What every directory holds, from the graph's files: the files directly in it and its immediate subdirectories, each by path.

#### `placeMembers` {#symbol-placemembers}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L470)
- Parameters: `opened`: [`OpenDirectories`](./directory-state.ts.mdmd.md#symbol-opendirectories)

##### `placeMembers` — Summary
The columns with every opened directory's unwired items laid in: the closed boxes and the compact files of an
opened directory fill a span of columns from an anchor, the first column of the party files under it, else its
nearest ancestor's, else the first column; as wide as the party files' span or the square root of the items'
count, whichever is more, item i in column anchor plus i modulo the width; columns past the party's are appended.
So a directory entered with nothing pinned is a grid about as wide as tall, and a directory opened beside pinned
files fills the room its own files already take.

#### `edgeKey` {#symbol-edgekey}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L503)
- Parameters: `edge`: [`LocalEdge`](./types.ts.mdmd.md#symbol-localedge)

##### `edgeKey` — Summary
One reference's identity: its two files, its two symbols and its kind.

#### `buildBranches` {#symbol-buildbranches}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L519)
- Returns: [`BranchGraph`](#symbol-branchgraph)
- Parameters: `center`: [`ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload); `graph`: [`ExplorerGraphPayload`](../../../shared/types.ts.mdmd.md#symbol-explorergraphpayload); `pins`: [`PinSet`](../pin-state.ts.mdmd.md#symbol-pinset); `node`: [`ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload); `options`: [`BranchOptions`](#symbol-branchoptions)

##### `buildBranches` — Summary
Disclose the union of independent pins. Once both endpoints are present,
retain their relationship even when neither pin directly requested it.
Filters hide neighbors, but never the selected or explicitly pinned files.
The options set the layout's dials: the symbol order says how a card's rows
stand, by where their wires lead (the layout's choice), alphabetically, or as
the Live Doc lists them; the ranking's pull and tie rule and the order's
sweeps and start are the layout lab's levers. The exploration and its order
are two steps, `exploreBranches` and `orderExploration`, so that the order
step, the layout's one inexact step, can be run from several starts over
one exploration; this runs both once.

#### `exploreBranches` {#symbol-explorebranches}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L535)
- Returns: [`Exploration`](#symbol-exploration)
- Parameters: `center`: [`ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload); `graph`: [`ExplorerGraphPayload`](../../../shared/types.ts.mdmd.md#symbol-explorergraphpayload); `pins`: [`PinSet`](../pin-state.ts.mdmd.md#symbol-pinset); `node`: [`ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload)

##### `exploreBranches` — Summary
The exploration's first two steps: the retained files and references disclosed, the opened directories' contents
joined as compact files and closed boxes, and everything ranked into columns. The center, the file in focus, is
disclosed whole while it holds no pin of its own, so that pinning elsewhere expands the picture without losing
it (2026-10-15); a picture entered by directory has no center.

#### `arrangeExploration` {#symbol-arrangeexploration}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L932)
- Returns: [`Exploration`](#symbol-exploration)
- Parameters: `exploration`: [`Exploration`](#symbol-exploration); `shape`: [`FlowShape`](./directory-flow.ts.mdmd.md#symbol-flowshape)

##### `arrangeExploration` — Summary
The same exploration with its opened directories laid out in another flow shape; one not in flow order is returned as it is.

#### `orderExploration` {#symbol-orderexploration}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L944)
- Returns: [`BranchGraph`](#symbol-branchgraph)
- Parameters: `exploration`: [`Exploration`](#symbol-exploration); `options`: [`OrderOptions`](#symbol-orderoptions)

##### `orderExploration` — Summary
The exploration's third step: its columns ordered from the given start, with the lanes and each card's rows the order chose.

#### `commonDirectory` {#symbol-commondirectory}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L1091)

##### `commonDirectory` — Summary
The deepest directory every given directory is in or under; "" when they share none.

#### `membraneDirectory` {#symbol-membranedirectory}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L1108)
- Parameters: `kept`: `ReadonlySet`

##### `membraneDirectory` — Summary
The membrane a file's directory belongs to when only `depth` levels below the common directory are membranes: the
directory cut to that many levels below the root, the root itself at zero, the directory as it is when depth is null.

#### `compareSymbolNames` {#symbol-comparesymbolnames}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L1141)

##### `compareSymbolNames` — Summary
Alphabetical order of symbol names, case first set aside, then as the names compare.

#### `rankBranches` {#symbol-rankbranches}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branches.ts#L1199)
- Returns: [`BranchRanking`](#symbol-branchranking)
- Parameters: `nodes`: [`ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload)[]; `links`: [`LocalEdge`](./types.ts.mdmd.md#symbol-localedge)[]; `options`: [`RankingOptions`](#symbol-rankingoptions)

##### `rankBranches` — Summary
Rank providers before consumers so that the references cross the fewest
columns in all: every forward reference costs the columns it spans, and the
columns are the exact minimum of that sum, found by the same network simplex
that places the cards (Gansner, Koutsofios, North and Vo, section 2). A file
that could stand in several columns at the same cost takes the one with the
fewest cards, the rightmost among equals; a file nothing retained uses
stands in the last column, and so does every file no reference reaches. A
cycle is broken at the references that read backward in a provider-first
order of its members, so that every other reference flows left to right;
the broken ones are returned as `back`. Each cycle stands in the order
`options.orders` gives it, else the greedy order, and its candidate orders
are returned in `cycles`: whether another stands is for the continuing
search to judge on the page's own measurements (`cycle-trials`,
2026-11-16), not for the ranking.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.UNSUPPORTED_ARCHETYPE`](../../../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-unsupported_archetype)
- [`graph-helpers.filePathOf`](../../graph-helpers.ts.mdmd.md#symbol-filepathof)
- [`reading-state.ReadingChoice`](../../reading-state.ts.mdmd.md#symbol-readingchoice) (type-only)
- [`reading-state.readingFiles`](../../reading-state.ts.mdmd.md#symbol-readingfiles)
- [`types.SymbolOrder`](../../types.ts.mdmd.md#symbol-symbolorder) (type-only)
- [`forceGraphAppearance.fileShares`](../forceGraphAppearance.ts.mdmd.md#symbol-fileshares)
- [`forceGraphAppearance.marbleCounts`](../forceGraphAppearance.ts.mdmd.md#symbol-marblecounts-function)
- [`anchored-ranking.rankAnchoredColumns`](./anchored-ranking.ts.mdmd.md#symbol-rankanchoredcolumns)
- [`branch-order.BranchOrder`](./branch-order.ts.mdmd.md#symbol-branchorder) (type-only)
- [`branch-order.ForwardReference`](./branch-order.ts.mdmd.md#symbol-forwardreference) (type-only)
- [`branch-order.OrderInput`](./branch-order.ts.mdmd.md#symbol-orderinput) (type-only)
- [`branch-order.orderBranches`](./branch-order.ts.mdmd.md#symbol-orderbranches)
- [`closed-looks.ClosedContents`](./closed-looks.ts.mdmd.md#symbol-closedcontents) (type-only)
- [`closed-looks.ClosedFile`](./closed-looks.ts.mdmd.md#symbol-closedfile) (type-only)
- [`closed-looks.NestedContents`](./closed-looks.ts.mdmd.md#symbol-nestedcontents) (type-only)
- [`cycle-order.cycleCandidates`](./cycle-order.ts.mdmd.md#symbol-cyclecandidates)
- [`directory-bands.parentDirectory`](./directory-bands.ts.mdmd.md#symbol-parentdirectory)
- [`directory-conduits.DirectoryConduit`](./directory-conduits.ts.mdmd.md#symbol-directoryconduit) (type-only)
- [`directory-conduits.computeDirectoryConduits`](./directory-conduits.ts.mdmd.md#symbol-computedirectoryconduits)
- [`directory-conduits.conduitKey`](./directory-conduits.ts.mdmd.md#symbol-conduitkey)
- [`directory-conduits.visibleDirectoryConduits`](./directory-conduits.ts.mdmd.md#symbol-visibledirectoryconduits)
- [`directory-flow.FlowInput`](./directory-flow.ts.mdmd.md#symbol-flowinput) (type-only)
- [`directory-flow.FlowShape`](./directory-flow.ts.mdmd.md#symbol-flowshape) (type-only)
- [`directory-flow.UndrawnLink`](./directory-flow.ts.mdmd.md#symbol-undrawnlink) (type-only)
- [`directory-flow.flowColumns`](./directory-flow.ts.mdmd.md#symbol-flowcolumns)
- [`directory-flow.linksOf`](./directory-flow.ts.mdmd.md#symbol-linksof)
- [`directory-flow.pairLines`](./directory-flow.ts.mdmd.md#symbol-pairlines)
- [`directory-state.NO_OPEN_DIRECTORIES`](./directory-state.ts.mdmd.md#symbol-no_open_directories)
- [`directory-state.OpenDirectories`](./directory-state.ts.mdmd.md#symbol-opendirectories) (type-only)
- [`directory-state.directoryState`](./directory-state.ts.mdmd.md#symbol-directorystate-function)
- [`directory-state.under`](./directory-state.ts.mdmd.md#symbol-under)
- [`network-simplex.Constraint`](./network-simplex.ts.mdmd.md#symbol-constraint) (type-only)
- [`network-simplex.rankByNetworkSimplex`](./network-simplex.ts.mdmd.md#symbol-rankbynetworksimplex)
- [`state.PathResult`](./state.ts.mdmd.md#symbol-pathresult) (type-only)
- [`subgraph-builder.buildPathSubgraph`](./subgraph-builder.ts.mdmd.md#symbol-buildpathsubgraph)
- [`subgraph-builder.buildSelfLoopEdges`](./subgraph-builder.ts.mdmd.md#symbol-buildselfloopedges)
- [`types.LocalEdge`](./types.ts.mdmd.md#symbol-localedge) (type-only)
- [`types.LocalSubgraph`](./types.ts.mdmd.md#symbol-localsubgraph) (type-only)
- [`wire-gathering.NODE_HUB`](./wire-gathering.ts.mdmd.md#symbol-node_hub)
- [`pin-state.PinSet`](../pin-state.ts.mdmd.md#symbol-pinset) (type-only)
- [`pin-state.getVisibleConnections`](../pin-state.ts.mdmd.md#symbol-getvisibleconnections)
- [`pin-state.retainFile`](../pin-state.ts.mdmd.md#symbol-retainfile)
- [`symbolAnchors.normalizeSymbolIdentifier`](../symbolAnchors.ts.mdmd.md#symbol-normalizesymbolidentifier)
- [`types.ExplorerGraphPayload`](../../../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->

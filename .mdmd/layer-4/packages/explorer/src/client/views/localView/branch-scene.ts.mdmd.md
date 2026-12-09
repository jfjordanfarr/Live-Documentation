# `packages/explorer/src/client/views/localView/branch-scene.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/branch-scene.ts`
- File Bytes: 23106
- Generated At: 2026-12-09T01:05:32.947Z

## Authored
### Purpose

The Local Map's many-file scene as pure geometry: from the ranked and ordered exploration to every card's, lane's and membrane's place, with nothing of the page in it, so that the renderer and the layout lab draw one picture from one model.

### Notes

Two steps. `planBranches` turns the order's bands and lanes into a tree of boxes (the root drawn as nothing, each directory a membrane, a directory's loose files sharing their parent's element, each lane a box of slots) with the cards and slots each column stacks, in the order the renderer makes elements: parents before children, siblings in their rows, a column's top lane before its files and each file's following lane after it. `layoutScene` takes a measurer and the tuning: the measurer answers how wide each card wants to be under the card cap, and then, at the widths the columns give, how tall each card is, where its pins are and how tall each drawn directory's label is at its segment's width; the layout places the columns across (each as wide as its widest card with that card's insets, the columns a gap apart, every box's segments inside its column by the insets around it), builds a wire per reference through the slots its passages name, calls the exact placement of `branch-placement.ts` down, and returns every segment, top, slot line and the picture's size. The renderer of `branch-renderer.ts` is one measurer, the page itself; the layout lab's measurer is a capture of the page composed by a card model, so a sweep of the layout's levers runs in node at a solve a tenth of a second. Extracted on 2026-10-06 from the renderer, which had held this logic between its DOM calls, as the first milestone of the layout lab the owner asked for ([Turn 7](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-7) and [Turn 10](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-10), "if it splits now, hope and plan for reunification later"): the page's placement measures through the scene are the ones the old renderer gave, to the unit, on every deck scope. The tuning's values are the ones the picture was designed at (`DEFAULT_SCENE_TUNING`); the renderer takes them from the Local Map's tuning so that the lab's finalists can be rendered.
- `SceneTuning` carries `evenness` and `levelness` since 2026-10-07, passed to the placement, and a directory's box is marked `shaped` so that only a membrane's outline is priced; the picture's default evenness is 1 since that day, from the layout lab's sweep.

For [the weighted boundary competition](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-2--recovered-owner-scope-reply), `layoutScene` accepts optional contiguous boundary-alignment groups. It re-solves the full ownership tree and produces consistent segment extents, card tops, lane-relative slot lines and picture bounds; it does not patch only SVG paths. `rowItemsOf` identifies a drawn directory’s directly owned cards, including its same-directory loose-file bucket, for both placement and shared row-alignment scoring. Descendant directories and routing slots are excluded from that row term while retaining their original containment.

Since 2026-11-12 a pair line of the directory flow trial weighs as many links as it stands for, and the scene passes `fromTop` to the placement when its tuning carries it; neither is a dial, and the layout lab, whose scopes open no directory, passes neither.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Converts a ranked and ordered 2D branch graph into a complete coordinate
scene—box hierarchy, column widths, measured card heights, lane slot lines,
and exact vertical placement—without touching the DOM.

Accepts an abstract `SceneMeasurer` so the live browser renderer and the
headless layout lab run the exact same geometry pipeline and produce
identical layouts.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SceneTuning` {#symbol-scenetuning}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L21)

##### `SceneTuning` — Summary
The dials of the scene's geometry, each with the value the picture was designed at.

#### `DEFAULT_SCENE_TUNING` {#symbol-default_scene_tuning}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L43)
- Returns: [`SceneTuning`](#symbol-scenetuning)

##### `DEFAULT_SCENE_TUNING` — Summary
The values the picture was designed at.

#### `BAND_BORDER` {#symbol-band_border}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L46)

##### `BAND_BORDER` — Summary
The outline's stroke, outside the padding.

#### `SLOT_LINE` {#symbol-slot_line}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L49)

##### `SLOT_LINE` — Summary
Where a wire runs through a slot of a lane: the slot's middle pixel, from its top.

#### `SceneSegment` {#symbol-scenesegment}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L52)

##### `SceneSegment` — Summary
One column's part of a box: its edges there.

#### `SceneBoxKind` {#symbol-sceneboxkind}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L65)

##### `SceneBoxKind` — Summary
What a box is: the root is the picture itself, drawn as nothing; a directory
is a membrane with an outline and a label; a directory's loose files share
its parent's element; a lane is the room a column's threaded wires pass.

#### `SceneBox` {#symbol-scenebox}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L68)

##### `SceneBox` — Summary
A box of the picture, with its place once laid out.

#### `SceneItem` {#symbol-sceneitem}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L100)

##### `SceneItem` — Summary
A card: an item the placement stands in a column.

#### `ScenePlan` {#symbol-sceneplan}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L109)

##### `ScenePlan` — Summary
The tree of boxes and the stacks of each column, before any measuring.

#### `SceneMeasurer` {#symbol-scenemeasurer}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L129)

##### `SceneMeasurer` — Summary
What the layout asks of the page, or of a capture of it.

#### `SceneMeasurement` {#symbol-scenemeasurement}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L137)

##### `SceneMeasurement` — Summary
What the measurer found: each card's height, where each pin sits, and each drawn directory's label height.

#### `Scene` {#symbol-scene}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L145)
- Extends: [`ScenePlan`](#symbol-sceneplan)

##### `Scene` — Summary
The laid-out scene.

#### `planBranches` {#symbol-planbranches}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L165)
- Returns: [`ScenePlan`](#symbol-sceneplan)
- Parameters: `branches`: [`BranchGraph`](./branches.ts.mdmd.md#symbol-branchgraph)

##### `planBranches` — Summary
The tree of boxes the order's bands and lanes make, and the stacks of each
column: a band's children in their rows, with the lanes the directory holds
among them by row; then its own files, with the lanes that follow them.

#### `hostOf` {#symbol-hostof}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L233)

##### `hostOf` — Summary
The box whose element holds a box's elements: itself, unless it is a directory's loose files, which share their parent's.

#### `rowItemsOf` {#symbol-rowitemsof}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L236)
- Parameters: `box`: [`SceneBox`](#symbol-scenebox)

##### `rowItemsOf` — Summary
A drawn directory's own cards, including its invisible file buckets, but no nested directory's cards or lane slots.

#### `layoutScene` {#symbol-layoutscene}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L260)
- Returns: [`Scene`](#symbol-scene)
- Parameters: `plan`: [`ScenePlan`](#symbol-sceneplan); `branches`: [`BranchGraph`](./branches.ts.mdmd.md#symbol-branchgraph); `measurer`: [`SceneMeasurer`](#symbol-scenemeasurer); `tuning`: [`SceneTuning`](#symbol-scenetuning)

##### `layoutScene` — Summary
Lays the plan out. Across: each column as wide as its widest card with
that card's insets, the columns a gap apart, every box's segments inside
its column by the insets around it. Then the measurer gives every card's
height and pins at its column's width and every label's height at its
segment's width. Down: the exact placement of `branch-placement.ts`, with
a wire per reference through the slots its passages name. Optional boundary
alignments join selected runs for a competing picture; every card, lane and
containing box is re-solved under the original placement constraints.

#### `sceneDifferences` {#symbol-scenedifferences}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-scene.ts#L406)
- Parameters: `a`: [`Scene`](#symbol-scene); `b`: [`Scene`](#symbol-scene)

##### `sceneDifferences` — Summary
Where two layouts of one plan differ, as sentences, or nothing when they are the same picture to the digit: the columns'
widths and lefts, the picture's size, every card's height and top, every lane's slot lines, every wire with its pins and
weight, every box's segments and the room over its first member, and the placement's measure. The oracle of the first
draw's pricing reads it (2026-11-30): a start laid out from the page's kept answers must be the start the page itself
measures and lays out (`branch-renderer.ts`).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`branch-order.Lane`](./branch-order.ts.mdmd.md#symbol-lane) (type-only)
- [`branch-placement.BoundaryAlignment`](./branch-placement.ts.mdmd.md#symbol-boundaryalignment) (type-only)
- [`branch-placement.Placement`](./branch-placement.ts.mdmd.md#symbol-placement) (type-only)
- [`branch-placement.PlacementBand`](./branch-placement.ts.mdmd.md#symbol-placementband) (type-only)
- [`branch-placement.PlacementWire`](./branch-placement.ts.mdmd.md#symbol-placementwire) (type-only)
- [`branch-placement.StackEntry`](./branch-placement.ts.mdmd.md#symbol-stackentry) (type-only)
- [`branch-placement.placeBranches`](./branch-placement.ts.mdmd.md#symbol-placebranches)
- [`branch-routing.LANE_PADDING`](./branch-routing.ts.mdmd.md#symbol-lane_padding)
- [`branch-routing.LANE_PITCH`](./branch-routing.ts.mdmd.md#symbol-lane_pitch)
- [`branches.BranchGraph`](./branches.ts.mdmd.md#symbol-branchgraph) (type-only)
- [`branches.edgeKey`](./branches.ts.mdmd.md#symbol-edgekey)
- [`branches.isRootUnsupported`](./branches.ts.mdmd.md#symbol-isrootunsupported)
- [`directory-bands.DirectoryBand`](./directory-bands.ts.mdmd.md#symbol-directoryband) (type-only)
- [`directory-conduits.conduitKey`](./directory-conduits.ts.mdmd.md#symbol-conduitkey)
- [`directory-handle.stripColumns`](./directory-handle.ts.mdmd.md#symbol-stripcolumns)
- [`wire-gathering.NODE_HUB`](./wire-gathering.ts.mdmd.md#symbol-node_hub)
<!-- LIVE-DOC:END Dependencies -->

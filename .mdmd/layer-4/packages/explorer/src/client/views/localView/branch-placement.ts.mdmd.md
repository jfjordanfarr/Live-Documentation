# `packages/explorer/src/client/views/localView/branch-placement.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/branch-placement.ts`
- File Bytes: 20235
- Generated At: 2026-12-09T01:05:32.929Z

## Authored
### Purpose

Places the cards and lanes of a retained Local Map exploration on the vertical axis, in the order the sweep chose, so that the wires between pins are as short as the constraints allow: the coordinate-assignment step of layered drawing, solved exactly by `network-simplex.ts` on the auxiliary graph of Gansner, Koutsofios, North and Vo.

### Notes

- The objective is the owner's reward of 2026-10-05, the total length of the drawn connectors across a frame ([Turn 12](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-12)), as the weighted sum of the vertical distances between the two pins of every wire, since the columns fix the horizontal spans; a bundle's shared run weighs its member count. A wire becomes an auxiliary node both pins stand above by their offsets on their items, so the cheapest place for it is the lower pin and the cost is the distance to the other.
- The constraints: the order within each column with a gap between neighbours; every directory's membrane around its members and its subdirectories' membranes; and sibling membranes standing in their rows in every column they share, one segment wholly above the other, by the band gap. Beneath the wires every segment's height costs one unit against a wire's million, so membranes are tight around their members and no wire is ever traded for a membrane.
- A directory is a membrane: one segment per column it spans, each around that column's members and the segments its subdirectories have there, at its own height, the label's room above the leftmost segment only and the padding everywhere else. Segments in neighbouring columns overlap by at least the neck and stand at least that tall, so the membrane is one connected shape, joined through each gutter by the overlap, and never crosses a sibling's. Until 2026-10-06 a directory was one rectangle, and two siblings sharing any column stood one wholly above the other across every column; on this repository's five-file scope that rule alone cost 45% of the vertical length, and the segments recover 38% of it with the membranes still uncrossed ([Turn 5](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-5) and [Turn 6](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-6) of the October 6 session, where the owner chose the membrane: "the membrane is allowed to extrude itself in both spatial dimensions available"). An item outside its membrane's columns or a child reaching outside its parent is refused.
- A lane is a box of the bands whose items are its slots, one per bundle, and it stands in its column's stack by its edges. The slots keep the order the sweep chose, each at least its own height, the lane's pitch, below the one above, and a slot is placed by the wires through it as a card is, so the lane's edges follow its first and last slots at the lane's padding and a lane is as tall as its wires ask. Until 2026-10-06 a lane was one rigid item, a block of slots at pitch, so its heavy slots decided where its light ones went; on this repository's five-file scope document.ts's thirteen bundles dropped 173 px into the lane before boardGraph.ts and climbed 160 px out again ([Turn 14](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/Summarized/2026-10-05.1.SUMMARIZED.md#turn-14) of the October 5 session). A lane named in a column that is no box of the bands is refused, since its edges would float free of its slots.
- Pure, with no DOM. Heights, offsets and gaps are CSS pixels of the unscaled page, rounded to integers; `branch-renderer.ts` measures them and reads the tops back. Tested for the stacked start, the lowered card, the heavier bundle, the nested boxes and the stacked siblings, tight membranes with the label's room in the leftmost segment only, a lane standing in a stack at its gaps, a membrane following its members from column to column past a sibling, the neck keeping it one shape, the refused item and child, slots spread to the wires through them, slots pulled past each other that keep their order and pitch, the refused lane, never costing more than the stack, and determinism.
- Since 2026-10-07 two shapes may be priced beside the wires, each by a weight in units of a one-reference wire's pixel: `evenness` charges every pixel of step between a membrane's neighbouring segments, top and bottom, so that at a high weight the outline is the rectangle around its members, stretched rather than moving a card since a box's height is nearly free; `levelness` charges every pixel between the tops of the k-th cards of a membrane's neighbouring columns, which does move cards, the wires paying where the weight says so. Both are auxiliary nodes of the kind a wire is, and a band says with `shaped` whether its shape is priced: a directory's, never the picture's root nor a lane. The owner's ask on seeing the hosted picture ([Turn 4 of the October 7 session](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-07/2026-10-07.1.record.md#turn-4)): a reward for rectangularity and for cards standing level, "configurable and we can sweep through".

Boundary-alignment candidates use validated inclusive column intervals whose top or bottom variables share node IDs. Overlapping groups merge; independent adjacent runs remain separate. Existing containment, labels, sibling separation and neck constraints remain in force. The returned `optimal` flag describes this constrained linear solve, not a globally optimal count of outline steps. A separate row-item list lets a drawn directory price its directly owned loose-file bucket without changing containment. These distinctions follow [the October13 refinement](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-2--recovered-owner-scope-reply).

The November 1 root-framing repair applies neck overlap only to drawn membranes. After the linear solve, disconnected constraint components align at their own content origins. Translating a complete component preserves all inequalities and the objective, while an actual wire or membrane still couples its columns. This prevents an invisible root from producing an arbitrary staircase. See the [accepted review](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-01/2026-11-01.1.record.md#turn-2).

`fromTop` (2026-11-12) stands every column from the top instead of where the wires are shortest, for an opened directory in flow order: the root's answer when the trial's first pictures arrived on empty space, the thin first ranks standing at the middle of a tall picture where their lines were shortest. Every item is drawn to a ceiling by more than the shapes' prices can ask and the wires are left out of the solve; the membranes, lanes and necks hold as before, and the cost reported is still the wires' length. The two placements are pictured side by side in [the trial's evidence](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/directory-flow-trial/README.md).

Since 2026-11-15 ([November 15, Turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) a band may say how many of its leading columns keep the label's room above their first member (`stripColumns`), the strip its directory's handle may reach across; without it the leftmost alone does, as before. The scene sets it for a picture standing from the top (`stripColumns` of `directory-handle.ts`). A first form kept the room in every column of every membrane standing from the top; it left a parent's own first row 79 units lower than its strip asked on `packages/engine/src` with `live-docs` opened, because standing from the top levels the first item of every column of the picture at the lowest of their highest possible places, and the columns where the nested membrane rose to the top began under two strips. With the strip over the run alone that row stands 19 units low, the nested membrane's padding and a lane's.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Solves exact vertical coordinates for 2D Local Map cards, lanes, and
directory membranes via network simplex to minimize weighted vertical wire
length under column-order and containment constraints.

Pure DOM-free solver: models each directory as connected per-column segments
overlapping by a minimum neck, optionally prices membrane evenness and card
row levelness beside wire length, and supports top-aligned flow columns.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Pin` {#symbol-pin}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L14)

##### `Pin` — Summary
A place on an item where a wire ends: the item and the distance from its top.

#### `PlacementWire` {#symbol-placementwire}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L20)

##### `PlacementWire` — Summary
A wire between two pins, weighted by how many references it draws.

#### `PlacementBand` {#symbol-placementband}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L30)

##### `PlacementBand` — Summary
A directory's membrane: its members, its subdirectories, the room its label and padding take, and its place
among its siblings. It has one segment per column from `minColumn` to `maxColumn`.

#### `Segment` {#symbol-segment}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L55)

##### `Segment` — Summary
One column's part of a membrane: its edges there.

#### `PlacementLane` {#symbol-placementlane}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L62)

##### `PlacementLane` — Summary
A lane in a column's stack: a box of `bands`, whose items are the lane's slots and whose insets are its padding.

#### `StackEntry` {#symbol-stackentry}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L70)
- Returns: [`PlacementLane`](#symbol-placementlane)

##### `StackEntry` — Summary
One thing in a column's stack: a card by its item id, or a lane.

#### `BoundaryAlignment` {#symbol-boundaryalignment}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L73)

##### `BoundaryAlignment` — Summary
One membrane edge held level across an inclusive, contiguous interval of columns.

#### `PlacementInput` {#symbol-placementinput}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L81)

##### `PlacementInput` — Summary
What the placement takes.

#### `Placement` {#symbol-placement}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L112)

##### `Placement` — Summary
The placement: every item's top, every membrane's segments, and the objective.

#### `placementCost` {#symbol-placementcost}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L170)
- Parameters: `top`: `ReadonlyMap`

##### `placementCost` — Summary
The weighted sum of the wires' vertical distances at given tops; a wire whose pin is unplaced costs nothing.

#### `placeBranches` {#symbol-placebranches}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/branch-placement.ts#L181)
- Returns: [`Placement`](#symbol-placement)
- Parameters: `input`: [`PlacementInput`](#symbol-placementinput)

##### `placeBranches` — Summary
Places the items; see the module note.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`network-simplex.Constraint`](./network-simplex.ts.mdmd.md#symbol-constraint) (type-only)
- [`network-simplex.rankByNetworkSimplex`](./network-simplex.ts.mdmd.md#symbol-rankbynetworksimplex)
<!-- LIVE-DOC:END Dependencies -->

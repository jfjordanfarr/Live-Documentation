# `packages/explorer/src/client/views/localView/cycle-trials.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/cycle-trials.ts`
- File Bytes: 5984
- Generated At: 2026-12-08T20:42:24.198Z

## Authored
### Purpose
What the 2D Local Map's continuing search and the layout lab share to try a cycle's other orders: the two terms a ranking adds to a picture's price, in pixels of wire (the wires' horizontal length and the Return Cost of every returning link), the trials a picture's cycles offer, and the search over them as a pure walk.

### Notes
Written on 2026-11-16 ([Turn 5 of the November 15 record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-5)), the third answer of the day to which references a cycle returns. The first stood every cycle in its fewest-returns order; the second priced the candidates at the ranking, which could not see a column's height; the third priced them on a nominal placement before the first draw, which took seconds and judged by cards all one size. The root then decided that the candidates are trials of the continuing search, on the page's own measurements, and this module holds what that needs beside the search's own state (`branch-search.ts`).

`horizontalWire` measures each forward reference from its provider's column's right edge to its consumer's column's left edge, weighed as the placement weighs vertical wire; an order within the columns never changes it, so the search's other trials did not need it. `rankingTerms` adds the Return Cost of every returning link, a pair line counting the links it stands for. `cycleOrdersOf` lists the orders to try, every cycle's offered orders but the one it stands in when the search begins, each tried once; `nextCycleTrial` skips an order a trial has since adopted. `walkCycleTrials` is the search over them as the page runs it in idle moments, a trial adopted when its price with its churn is below the standing picture's; the lab's `evaluate` and the unit tests run it, the page runs the same steps with its DOM in `branch-renderer.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A cycle's orders as trials of the 2D Local Map's continuing search (2026-11-16). The ranking stands each cycle of a
picture in one order and offers the others (`rankBranches`' `cycles`): the greedy order, the order that returns the
fewest references, and the orders a single move reaches between them. The first draw prices nothing; after it, the
search tries each other order as one more kind of trial, laid out as it lays out any trial, on the page's own
measurements, and priced by the page's price with the two terms a ranking changes and an order within it does not:
the wires' horizontal length, and the Return Cost of every reference read backward. Both are in pixels of wire, the
unit of every other term. It is judged by the search's own rule: adopted when its price with its churn is below the
shown picture's, so that a move pays for itself.

This module holds what the page and the layout lab share: the two terms, the trials a picture offers, and the search
over them as a pure walk, which the lab runs with its card model where the page runs it in idle moments.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `horizontalWire` {#symbol-horizontalwire}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L25)

##### `horizontalWire` — Summary
The wires' horizontal length: for every reference the picture draws forward, the distance from its provider's column's
right edge to its consumer's column's left edge, weighed as the placement weighs its vertical length.

#### `returningLinks` {#symbol-returninglinks}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L38)

##### `returningLinks` — Summary
The references a picture reads backward, each pair line counting the links it stands for.

#### `rankingTerms` {#symbol-rankingterms}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L43)

##### `rankingTerms` — Summary
What a ranking adds to a picture's price, in pixels of wire: its wires' horizontal length and its returns at the Return Cost.

#### `CycleTrial` {#symbol-cycletrial}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L48)

##### `CycleTrial` — Summary
One trial: a cycle, by its key, standing in another of its offered orders.

#### `cycleOrdersOf` {#symbol-cycleordersof}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L57)
- Returns: [`CycleTrial`](#symbol-cycletrial)[]

##### `cycleOrdersOf` — Summary
The orders the picture's cycles offer beside the ones they stand in when the search begins, cycle by cycle and each
cycle's in its offered order, the greedy order first: each is tried once.

#### `nextCycleTrial` {#symbol-nextcycletrial}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L62)
- Parameters: `standing`: `ReadonlyMap`

##### `nextCycleTrial` — Summary
The next trial from `from` on, past any order a trial already adopted; null when none is left.

#### `standingOrders` {#symbol-standingorders}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L71)

##### `standingOrders` — Summary
The order each cycle stands in, by its key.

#### `WalkedPicture` {#symbol-walkedpicture}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L74)

##### `WalkedPicture` — Summary
A picture the walk holds: its cycles' orders, and its price without churn, the two terms included.

#### `walkCycleTrials` {#symbol-walkcycletrials}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/cycle-trials.ts#L85)
- Parameters: `first`: `P`; `orders`: `ReadonlyMap`; `standing`: `P`
- Constraints: [`WalkedPicture`](#symbol-walkedpicture)

##### `walkCycleTrials` — Summary
The search over a picture's cycle trials as a pure walk, the lab's and the tests' version of what the page does in its
idle moments: each trial in turn (`nextCycleTrial`), against the picture that then stands, is priced (`price`, with
its churn against the standing picture, and without) and adopted when its price with churn is strictly below the
standing picture's own, as the search judges any trial.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`branch-scene.Scene`](./branch-scene.ts.mdmd.md#symbol-scene) (type-only)
- [`branch-search.adoptsPrice`](./branch-search.ts.mdmd.md#symbol-adoptsprice)
- [`branches.BranchGraph`](./branches.ts.mdmd.md#symbol-branchgraph) (type-only)
- [`branches.CycleOffer`](./branches.ts.mdmd.md#symbol-cycleoffer) (type-only)
- [`branches.edgeKey`](./branches.ts.mdmd.md#symbol-edgekey)
- [`directory-flow.linksOf`](./directory-flow.ts.mdmd.md#symbol-linksof)
<!-- LIVE-DOC:END Dependencies -->

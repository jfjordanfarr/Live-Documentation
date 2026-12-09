# `packages/explorer/src/client/views/localView/returning-connections.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/returning-connections.ts`
- File Bytes: 10233
- Generated At: 2026-12-09T01:05:33.062Z

## Authored
### Purpose
The one count of the connections a 2D Local Map picture draws against its left-to-right order, a cycle's returning references, from which both the cards' feet ("N connections return in a cycle", per card) and the 3D button's number (per picture, each return once) come, so that the two cannot disagree; and the button's two strengths by that number.

### Notes
Written on 2026-11-15 ([Turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)). The owner opened branch-renderer.ts, saw many connections leave the right of a card and travel leftward, and the 3D button did not light: the cue of 2026-11-02 counted only a forward wire whose drawn route doubles back, and a cycle's returns, the ordinary case and the one the owner described when asking for the cue, never reached the count. `returningConnections` takes the picture's references, the ranking's test of a returning one and the picture's test of a drawn one, and returns them with their number and by file; a file's references to itself never count, and a pair line counts the links it stands for. The callers pass `drawsReference` of [connections.ts](connections.ts.mdmd.md), both rows disclosed, which holds at every look; the drawing adds that neither end is still fading. `backwardStrength` gives some below `MANY_BACKWARD` and many from it; the boundary is set from the measurement its comment records.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Counts 2D Local Map connections that run against left-to-right flow (drawn
cycle returns and folded hub cycles), maps that count to the 3D button's cue
strength, and routes hover arcs cleanly over intervening cards.

Shared by card cycle footers and the 3D perspective button so both surfaces
always report the same count, excluding self-loops and bidirectional
documentation citations.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ReturningConnections (interface)` {#symbol-returningconnections-interface}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L21)

##### `ReturningConnections (interface)` — Summary
The connections a 2D picture draws against its left-to-right order: the references between two different files that
the ranking reads backward, each a cycle's feedback, drawn as laces at its two pins with its whole route on hover. A
card's foot says how many touch the card ("6 connections return in a cycle"), and the 3D button lights for the
picture's number of them (2026-11-15). Both come from here, so that the cards and the button cannot disagree.

#### `returningConnections (function)` {#symbol-returningconnections-function}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L39)
- Returns: [`ReturningConnections`](#symbol-returningconnections-interface)
- Parameters: `edge`: [`LocalEdge`](./types.ts.mdmd.md#symbol-localedge)

##### `returningConnections (function)` — Summary
The returning references among `links`: each code dependency that runs between two different files, that `isBack`
says the ranking reads backward, and that `drawn` says the picture draws. A file's references to itself, its laces
within one card, join no two files and never count; mutual documentation citations (`related-doc` / `cited-by`) are
bidirectional cross-links rather than code dependency cycles and never trigger the 3D cycle cue.

#### `connectionCount` {#symbol-connectioncount}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L51)

##### `connectionCount` — Summary
How many connections the given references are, a pair line counted by the links it stands for.

#### `BackwardStrength (type)` {#symbol-backwardstrength-type}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L56)

##### `BackwardStrength (type)` — Summary
How strongly the 3D button calls: not at all, for some connections drawn against the order, or for many.

#### `BACKWARD_STRENGTHS` {#symbol-backward_strengths}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L59)

##### `BACKWARD_STRENGTHS` — Summary
The strengths, weakest first.

#### `MANY_BACKWARD` {#symbol-many_backward}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L68)

##### `MANY_BACKWARD` — Summary
The fewest connections drawn against the order for which the 3D button calls at its stronger strength. Set on
2026-11-15 from how often pictures light the cue: of 161 files each opened alone (every file of this repository's
Local Map folder, 59 spread over its packages, every file of the estate sample), 143 drew none, 14 drew one to four,
4 drew five to nine (branch-renderer.ts and forceGraphScope.ts 8, core.ts 7, controller.ts 6) and none drew ten or
more. Five sets the stronger call on the few pictures that strain most, the owner's branch-renderer.ts among them.

#### `backwardStrength (function)` {#symbol-backwardstrength-function}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L71)
- Returns: [`BackwardStrength`](#symbol-backwardstrength-type)

##### `backwardStrength (function)` — Summary
The 3D button's strength for a picture's number of connections drawn against its left-to-right order.

#### `FoldedCycleInput` {#symbol-foldedcycleinput}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L76)

##### `FoldedCycleInput` — Summary
What {@link foldedCycleConnections} reads to detect genuine cycles hidden inside folded hub folders.

#### `foldedCycleConnections` {#symbol-foldedcycleconnections}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L95)
- Parameters: `input`: [`FoldedCycleInput`](#symbol-foldedcycleinput)

##### `foldedCycleConnections` — Summary
Returning references hidden when hub folding folds a cyclic file's neighbors into closed folders or cells (2026-12-05).
Only a strongly connected component (cycle) inside the filtered 1-hop neighborhood that contains BOTH a folded-around
file AND at least one undrawn (folded) neighbor counts: pure leaf/type hubs (e.g. `types.ts`, whose consumers may have
cycles among themselves without involving the hub) return 0, and cycles whose members are already drawn as cards return 0.
Mutual documentation citations (`related-doc` / `cited-by`) are excluded so documented leaf hubs never raise false alarms.
Counts returning references with the provider-first weighted greedy order (`greedyOrder`).

#### `LaidBox` {#symbol-laidbox}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L148)

##### `LaidBox` — Summary
A box the map lays out, a card's or a closed directory's, in the wires' frame.

#### `RETURN_CLEARANCE` {#symbol-return_clearance}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L156)

##### `RETURN_CLEARANCE` — Summary
How far a returning connection's route keeps from the boxes it passes over, and how far it turns out from its pins.

#### `returnRoute` {#symbol-returnroute}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/returning-connections.ts#L167)

##### `returnRoute` — Summary
A returning connection's route while a hover keeps it (2026-11-19): from the offering file's pin, out to the right of
its card, up and back over every box between the two pins, and down into the using file's pin from the left, so that
it crosses no card and no name. Until then it was the one curve from pin to pin, which crossed both cards, and once the
hubs stood at the names it struck both names through; a line through a name reads as its deletion. Running backward
above the picture it reads as the cycle's way back and cannot be taken for a forward wire, which runs left to right
between columns. The run stands `RETURN_CLEARANCE` above the highest box that a run at its height would meet between
the turns; a box above that height meets no run and does not lift it.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`cycle-order.greedyOrder`](./cycle-order.ts.mdmd.md#symbol-greedyorder)
- [`cycle-order.priceOf`](./cycle-order.ts.mdmd.md#symbol-priceof)
- [`directory-flow.linksOf`](./directory-flow.ts.mdmd.md#symbol-linksof)
- [`types.LocalEdge`](./types.ts.mdmd.md#symbol-localedge) (type-only)
<!-- LIVE-DOC:END Dependencies -->

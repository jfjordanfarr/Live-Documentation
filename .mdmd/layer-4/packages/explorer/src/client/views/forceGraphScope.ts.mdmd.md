# `packages/explorer/src/client/views/forceGraphScope.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphScope.ts`
- Generated At: 2026-12-02T17:22:26.234Z

## Authored
### Purpose
Decides what the 3D Local Map shows: the hops of connections around what a person asked about, each shown sphere's hop and how many of its connections the picture leaves out, and where a picture starts when nothing is asked about, the same on the page and in the headless layout lab.

### Notes
Written on 2026-10-31 for discovery, the owner's direction that the 3D Local Map should hide by default and reveal by hops ([Turn 4 of the October 31 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-4): "In the 3D Local Map, the whole universe is shown -- always. What if _that's_ the mistake?"; [Turn 7](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-7): "hiding rather than showing nodes ... discovery should be the default mode of interaction"). `spatialScope` is a breadth-first walk from the attention set over the links that connect in the layout, up to the tuning's hops, counted once per pair however many links join it; a sphere reached by two routes has the nearer hop, and attention not in the picture is ignored as the reveal ignores it. The counts beyond are the frontier's "more here", which the view writes into a frontier sphere's name. `startOf` was the owner's "priority fallbacks" of [Turn 8](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-8): in Structure the scan root's hub; in Connections the files the repository declares as entry points (`Entry: declared`, the configuration's `entryPoints`), failing those the most connected file, ties by id, never a document or a hub. The entries a doc infers were not used because, measured that day, the programs' mains named the integration sample programs here and fixture scripts on T3 Code, and the software's centre in neither; the declared entries here are the Explorer's page and stylesheet, and on T3 nothing is declared; that fallback reached a third of the repository. Since 2026-11-02 ([Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-3) and [Turn 4](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-4) of the November 2 record) the Connections start is the archipelago: every group's seed, the most connected file of each disconnected component, ties by id, never a document or a hub, and nothing grown, `startHops` saying that a start shows no hops in Connections and the tuning's in Structure. The owner would have the tool require less authorial intent of its user, and a declared entry as a seed would be "a special node which _might_ expand but might actually not". On [November 2](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/Summarized/2026-11-01.1.SUMMARIZED.md#turn-6), the owner chose Structure as the fresh default when there is no declared entry. An explicit or remembered layout still wins, and Connections still has its deterministic fallback when deliberately selected.

`componentMembers` names each disconnected component by its seed, with its members sorted, and `componentLandmarks` gives the seeds with their sizes, both over the connected neighbours of the links that connect in the layout, every node visited once. Since 2026-11-02 the seeds are part of the picture ([Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-3)): while anything is asked about, `spatialScope` adds the seed of every group the hops do not reach one past the last hop, drawn dimmed as the frontier is, and reports in `groups` the groups shown only by their seed with their sizes in files, which the view writes into the seed's name. A group of nothing but hubs is never a group of the picture's, and a group that holds hubs is a containment tree, whose handle is its top hub, the root when it stands, so that a moment before a pinned file's birth shows the root dimmed rather than nothing; the history specs of that day found the tree seeded by its first file by id. Before that day the landmarks only prioritised names, which the view no longer does: names stand at rest beside what was asked about, the rest at the Name At lever. Temporary directory discovery resolves an exact hub or its sole collapsed descendant, then collects only that directory's file/document members within containment hops. This lets Connections carry the same discovered neighborhood without silently retaining an entire subtree.

Since 2026-11-05 the scope also names each group's files (`groupFiles`), what `groups` counts, so that a [wrapper](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences) is drawn around the same files the count names.

Since 2026-11-05 the scope also returns `hidden`, the files of each group shown in part, but not only by its seed, that the picture leaves out, which the directory shells hold, and `beside`, the neighbours it walked, so that the shells need not walk them again.

Since 2026-11-18 `withoutUnreachedSeeds` leaves the seeds of the groups the hops do not reach out of a scope, for the horizon of Beyond the Hops, a trial ([the design](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md), [Turn 10 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-10)); a group shown by its seed alone because it was reached or asked about stays.

Since 2026-12-02 `isConnectionsReferenceVisibleAtRest` keeps a lone file's wires at rest as a shell's are kept. A lone file, the only hidden file of its directory, stands where its shell would stand (2026-11-18), but the rule of 2026-11-25 that hides chords between files beyond what was asked about hid its wires: pinned `packages/explorer/src/shared/types.ts` at one hop, `tests/integration/live-docs/parity-ledger.json`, whose one reference runs to `pathfind.ts` one hop out, stood with no wire drawn ([the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/kind-switch-off/README.md)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `StartableNode` {#symbol-startablenode}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L29)
- Extends: [`SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode)

##### `StartableNode` — Summary
What the start reads of a node beyond its links: a hub's directory, a document's kind, a file's entry reasons.

#### `directoryHubOf` {#symbol-directoryhubof}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L38)

##### `directoryHubOf` — Summary
Resolve a directory in the pruned containment tree, including an ancestor collapsed into its only descendant hub.

#### `directoryMembersWithinHops` {#symbol-directorymemberswithinhops}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L50)
- Constraints: [`StartableNode`](#symbol-startablenode)

##### `directoryMembersWithinHops` — Summary
Files/documents inside a discovered directory's visible containment neighborhood, without opening its whole subtree.

#### `defaultSpatialLayout` {#symbol-defaultspatiallayout}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L59)
- Returns: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout)

##### `defaultSpatialLayout` — Summary
A fresh 3D visit starts from declared entries when present, otherwise from the directory structure.

#### `SpatialScope (interface)` {#symbol-spatialscope-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L64)

##### `SpatialScope (interface)` — Summary
The shown part of a picture: each shown sphere's hop from what was asked about, and the frontier's counts beyond.

#### `connectedNeighbours` {#symbol-connectedneighbours}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L93)
- Parameters: `link`: [`SpatialLink`](./forceGraphLayout.ts.mdmd.md#symbol-spatiallink)
- Constraints: [`SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode)

##### `connectedNeighbours` — Summary
Each node's connected neighbours over the links that connect in the layout, counted once however many links join a pair.

#### `spatialScope (function)` {#symbol-spatialscope-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L118)
- Returns: [`SpatialScope`](#symbol-spatialscope-interface)
- Parameters: `attention`: `ReadonlySet`; `link`: [`SpatialLink`](./forceGraphLayout.ts.mdmd.md#symbol-spatiallink)
- Constraints: [`SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode)

##### `spatialScope (function)` — Summary
The spheres shown around what was asked about: the attention set itself at hop 0, then every sphere a connecting link
reaches from what is shown, a hop at a time, up to `hops` hops. A sphere reached by two routes has the nearer hop.
Attention that is not among the nodes is ignored, as the reveal ignores it. With `hops` zero only the attention set is
shown. The counts beyond say, for each shown sphere, how many of its connected spheres the picture leaves out: the
frontier's "more here".

`question` says that the attention is what a person asked about (pins, a subject, a directory, a path) rather than a
layout's start. A start's seeds stand for their groups, each named by its size and wrapped whole; a file asked about
stands for itself, so that a group's seed pinned at zero hops is the file with its group left out, as any other file
is (a trial, 2026-11-27), never the bubble of its whole group. At one hop or more a seed asked about always shows its
neighbours, so the flag changes nothing there.

#### `withoutUnreachedSeeds` {#symbol-withoutunreachedseeds}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L164)
- Returns: [`SpatialScope`](#symbol-spatialscope-interface)
- Parameters: `scope`: [`SpatialScope`](#symbol-spatialscope-interface)

##### `withoutUnreachedSeeds` — Summary
A scope without the seeds of the groups its hops do not reach, which stand one past the hops (a trial, 2026-11-18, the
horizon of Beyond the Hops): with something asked about, what is not one step from the picture is not drawn, and a
group no hop reaches is no step from it. A group shown by its seed alone that the hops reached or that was asked about
stays. Everything else is as given.

#### `pinnedDirectories` {#symbol-pinneddirectories}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L176)
- Parameters: `directories`: `Iterable`

##### `pinnedDirectories` — Summary
The directories a picture at zero hops draws as bubbles of their own (2026-11-27): each directory asked about, opened
or explored, but the scan root, which asks for every file, and any directory inside another asked about, whose files
the outer bubble holds; so none while the scan root is opened (Whole). In path order.

#### `wiresFromAsked` {#symbol-wiresfromasked}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L186)
- Returns: `L`[]
- Parameters: `hops`: `ReadonlyMap`

##### `wiresFromAsked` — Summary
The wires a picture at zero hops draws (a trial, 2026-11-27): those with an end at what was asked about, hop 0 in
`hops`, and no other, so that each thing one step away hangs on one wire from the subject and the wires among the
neighbours, which answer no question asked, are left out. In the order given.

#### `isConnectionsReferenceVisibleAtRest` {#symbol-isconnectionsreferencevisibleatrest}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L197)

##### `isConnectionsReferenceVisibleAtRest` — Summary
Whether a file-to-file reference wire in 3D Connections stays visible at rest (2026-11-25, unified with hop 0 on
2026-12-01): unpinned peer-to-peer chords are hidden at rest to eliminate background cobwebs, while any wire touching
an asked subject/pin, a hop-0 standing member of an opened directory, a shell or a lone file standing in a shell's
place (2026-12-02), or the hovered sphere stays visible.

#### `mostConnectedFirst` {#symbol-mostconnectedfirst}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L224)
- Parameters: `beside`: `ReadonlyMap`

##### `mostConnectedFirst` — Summary
Most connected first, then by id, so that a choice is the same on every machine.

#### `componentMembers` {#symbol-componentmembers}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L242)
- Parameters: `beside`: `ReadonlyMap`

##### `componentMembers` — Summary
Each disconnected component by its seed, with its members: the seed is the most connected member that may seed, ties
by id, so that the choice is the same on every machine; a component with no such member is seeded by its most
connected member. The walk visits every node once, so a picture of thousands of lone files costs what it holds.

#### `componentLandmarks` {#symbol-componentlandmarks}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L261)
- Parameters: `beside`: `ReadonlyMap`

##### `componentLandmarks` — Summary
One real file and member count for each disconnected component, including isolates; ties are deterministic.

#### `startOf` {#symbol-startof}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L271)
- Parameters: `layout`: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout); `link`: [`SpatialLink`](./forceGraphLayout.ts.mdmd.md#symbol-spatiallink)
- Constraints: [`StartableNode`](#symbol-startablenode)

##### `startOf` — Summary
Where a picture starts when nothing is asked about: in the structure layout the scan root's hub, with the hops around
it; in the connections layout the archipelago, every group's seed and nothing grown, so the caller shows no hops
around this start (`startHops`). A document or a hub seeds a group only when it holds no file. An empty picture has
no start.

#### `startHops` {#symbol-starthops}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L287)
- Parameters: `layout`: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout)

##### `startHops` — Summary
How many hops a layout's start shows around itself, with nothing asked about: an archipelago's seeds alone, nothing
grown, and a tree's root with the hops drawn around it (`hopsDrawn`), so at least its children, one level, since the
structure layout draws no fewer (`leastHopsDrawn`). Until 2026-11-27 this function held that floor of one itself, for
the start alone; it is now the structure layout's for every picture, said once.

#### `leastHopsDrawn` {#symbol-leasthopsdrawn}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L300)
- Parameters: `groupWrappers`: [`GroupWrappers`](../types.ts.mdmd.md#symbol-groupwrappers); `layout`: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout)

##### `leastHopsDrawn` — Summary
The fewest hops a picture is drawn at, by the layout and the Group Wrappers chosen (2026-11-27): one with the wrappers
Off or in the structure layout, zero otherwise. Zero hops draws what is one step away as a bubble for each directory,
a click on which opens it. Off draws no bubble, so at zero nothing one step away would stand, nothing would say what
is held back, and a click could not grow the picture. In the structure layout a hop is a step of containment, and zero
around a file is the file and its folder's hub, which stand at hop 0 together, so no bubble stands at the frontier and
nothing a press opens; the layout a repository with no declared entry starts in would collapse to two spheres at one
click on a file. So in both the smallest picture is one hop, whose last hop is dimmed and grows or opens by a click.

#### `hopsDrawn` {#symbol-hopsdrawn}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L311)
- Parameters: `layout`: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout)

##### `hopsDrawn` — Summary
The hops a picture is drawn at: the Hops Shown chosen, raised to the fewest the layout and the wrappers allow
(`leastHopsDrawn`). The view and the headless layout lab draw at it, the start reads it (`startHops`), and the
toolbar's Hops and Tuning's Hops Shown read it, so that no control claims a picture the page does not draw. The choice
itself is not changed: it is what is saved and what a link carries, so that zero chosen with the wrappers Off or in
Structure is drawn at one hop and is zero again in Connections with a wrapper on. One to four hops are drawn as chosen.

#### `structureSeeds` {#symbol-structureseeds}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphScope.ts#L321)
- Parameters: `asked`: `ReadonlySet`
- Constraints: [`StartableNode`](#symbol-startablenode)

##### `structureSeeds` — Summary
Expand file attention seeds to their immediate containment parent hub in the Structure layout (2026-11-24):
a file is a leaf in the containment tree whose only 1-hop neighbour is its parent folder, so at 1 hop a lone file
otherwise shows two isolated dots. Including its parent hub at hop 0 lets 1 hop reach its sibling files, immediate
subfolders, and parent directory without inflating what the user explicitly asked about.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning) (type-only)
- [`types.GroupWrappers`](../types.ts.mdmd.md#symbol-groupwrappers) (type-only)
- [`types.SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`forceGraphLayout.SpatialLink`](./forceGraphLayout.ts.mdmd.md#symbol-spatiallink) (type-only)
- [`forceGraphLayout.SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode) (type-only)
- [`directory-state.under`](./localView/directory-state.ts.mdmd.md#symbol-under)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-explorer.mdmd.md`](../../../../../../layer-3/live-documentation-explorer.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

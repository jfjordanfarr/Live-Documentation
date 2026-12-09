# `packages/explorer/src/client/views/localView/connections.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/connections.ts`
- File Bytes: 90393
- Generated At: 2026-12-09T01:05:32.986Z

## Authored
### Purpose

SVG wire drawing for the Local Map: Bézier splines between the symbol pins of the cards, one directory-aware router for neighborhoods, retained branches and paths, with stable reference identities through motion.

### Notes

- Created 2025-12-04 during the localView modularisation; `drawConnections` maps the shared scene’s symbol keys to registered anchors.
- Every wire runs from a provider's blue pin to a consumer's green pin. A path’s disclosed subgraph includes only forward adjacent-hop references: the later file of an adjacent pair uses the earlier one, so the provider is the earlier column's blue pin and the consumer the later column's green pin. A reference that runs against the path is not drawn; the toolbar counts it. Until [Turn 10 of 2026-10-01](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/2026-10-01.1.record.md#turn-10) the path wires took the dependent's blue pin as their start, so they reached backwards across the columns or flowed from the wrong pins.
- A file's own references are drawn as the two laces of the "French Corset", from `computeSelfLoopStubs` in `connection-geometry.ts`: at each pin a lace that leaves it, sweeps past its card's edge, turns toward the other row and comes back to be cut flush by that edge, as a wire passing behind the card would be (since 2026-10-07, after the owner's marked-up picture, [Turn 14](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-14)); each pin's card edge comes from the anchor measurement's card rect through `cardEdgesOf`, and a back reference's two laces are each cut by their own card. The laces of one pin that turn the same way nest outward, counted across one drawing by `appendSelfLoopPath`'s `ranks`. The laces' shape comes from the Local Map's tuning (`laceShape`: the reach beyond the edge, the curl, the width and the taper), so the owner can tune it by eye from the tuning panel, which redraws the wires as a dial moves ([Turn 13](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-13)). The same night a hidden middle between the two laces, drawn through the card on hover, was tried and set aside by the owner's eye, and the next a return inset dial went when the cut left it nothing to show. The gradient every wire carries is built once, by `appendGradient`. Until 2026-10-06 the module carried its own copy of the geometry and drew straight stubs ([Turn 15](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-15)).
- The branch drawer, `drawBranchConnections`, draws every reference among the retained files: a reference between adjacent columns as the native curve; one that skips columns threaded by `threadedRoute` through the lanes the order reserved, read back from the renderer's spacers, each lane's top from the page and each slot's place from the spacer's `data-slots`, so it never reaches backward and never enters a card; and one that reads against the columns, a cycle's feedback, as Corset laces at its pins with a `back-route` path that CSS shows only while a symbol's hover highlights it. Until 2026-10-05 every skipped or cyclic reference took an orthogonal detour over the top of the whole picture in a lane of its own, which on this repository's five-file scope was 162 of 204 wires ([the October 5 session](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-4)).
- The wires of one offering pin that pass a column together share one slot of its lane, so their paths coincide there; beneath them the branch drawer draws the bundle's shared run once more, the curve into the lane and the run along it, as wide as the member count on a logarithmic scale and stamped `data-members`, so the picture says how many a bundle carries before they part. The run carries no reference: it has no endpoint attributes, the deck does not read it as a wire, and it never highlights (2026-10-05, after the owner's review of the first pass).
- Uses the `BezierTuning` parameters from `ExplorerState` for curve aesthetics, through the pure `curveTo` of `branch-routing.ts`.
- The branch drawer measures every pin before it writes any wire (2026-10-07), so that a drawing lays the page out once rather than once per wire: a move of the picture redraws the wires every frame.
- Since 2026-10-16 the overlay holds one SVG kept across drawings, with every wire's, lace's and bundle run's element by its key on the runtime's `WireLayer` and each wire's gradient with it: a drawing writes each element's geometry in place (a path's `d`, a polygon's `points`, the gradient's ends, the presence), makes an element only when its key is new, placed after the others or beneath them all for a bundle's run, and removes it with its gradient when its wire is gone. The fresh SVG and the reconciliation by key of 2026-10-07 went: a frame of a move spent 41 ms at 418 wires building and reconciling them against under 1.5 ms of the browser's own layout, and 11.5 after ([the probe](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/Probes/explorer-performance/README.md), [the decision](../../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#the-local-maps-work-stays-with-the-view-and-the-wires-keep-their-elements-recorded-2026-10-16)). The constraints of the owner's [connector-motion review](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-7--owner-review-of-alignment-and-motion) hold by construction: an element's hover class survives because the element does, the layer's opacity is never toggled, and a new wire inherits the entering presence of its endpoint cards. `clearConnections` empties the overlay and forgets the layer.
- A column's horizontal extent is read from the wrappers that say their column (`data-column`), a card's and a closed directory's box alike, rather than from the cards' pins (2026-10-08): a box has no pin, and a column of boxes alone is passed by lanes like any other.

Since the far bands' second milestone (2026-11-06, [Turn 3](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-3)) the overview band draws its own wires (`drawOverviewWires`): one gathered wire for each pair of files, each way, from the offering card's node-level hub to the using card's, threaded through the lanes one of its references was given, as wide as `wire-gathering.ts` says, carrying `data-references` and an accessible name; a pair that reads against the columns as the laces of a return at its hubs; and a pinned symbol's own wires after them, so above them, from its row's dots to the far files' hubs or to a dot where that symbol is pinned too. It gathers only the references the closer bands draw, whose ends are laid out. Every drawing marks the hubs a wire of the band shown ends on (`hub-ends-wire`), the only hubs the stylesheet draws. The threading of a wire through its lanes became one helper, used by both bands.

In the root's fourth review of the round (2026-11-07) a second reader found that a hub was marked before the check that its wire's other end had a box, so a hub could be drawn with no wire; both bands now measure a wire's two ends through one helper (`WireEnds`), which marks a hub only once both ends are measured and the wire is drawn. The overview band also counts its backward wires again, which the 3D button's word about wires running backward in 2D reads: a gathered wire whose route reads backward counts the references it carries, a pinned symbol's own wire being among them.

Since 2026-11-12 a pair line of the directory flow trial is drawn at every band as the overview band draws a gathered wire: hub to hub, as wide as the links it stands for, described by its two files, and under the same element key, so that zooming out to the overview keeps the element. It joins no bundle's shared run, as the overview's gathered wires do not; lines of one hub still share a lane's slot through a column they pass together. `NODE_HUB` moved to `wire-gathering.ts`, which has no DOM, so that `directory-flow.ts` could name the hubs.

Since 2026-11-13 ([Turn 8](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-13/2026-11-13.1.record.md#turn-8)), with files only at the overview look, a reference counts toward its pair's gathered line where its rows are disclosed, though no row is laid out, and no symbol's own wire is drawn.

In the trial's second round (2026-11-14) the pairs' lines also stand while `data-overview-lines` says the move back in from files only runs, and the overview's drawing measures every card's hubs before it writes a wire: a look change on the crowded client picture had spent most of its 1.9 s in style recalculations forced by hubs first measured after a wire was written.

Since 2026-11-15 ([Turn 1](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) `drawConnections` counts for the 3D button every connection the picture draws against its left-to-right order: the returning references, once each, through `returningConnections` of [returning-connections.ts](returning-connections.ts.mdmd.md), the function the cards' feet count with, and the forward wires whose drawn route doubles back, which both bands now return as `doubling` (the case of 2026-11-02). A returning reference counts where `drawsReference` finds both of its rows disclosed, as a row is at every look whether laid out or not, so the number is the same at reading, connections and overview and with files only; and where neither end is still fading in or out of a move (`presenceOf`, which the anchor measurer shares). Until then a returning reference returned from the branch drawer before the count, and a gathered return at the overview did too, so the cue counted the rare stray and never a cycle's returns: the owner opened branch-renderer.ts, saw eight returning routes travel leftward and the button stayed dark.

Files only means files and what the person pinned by name (2026-11-15, the root's decision on the owner's standing word of October 1, 2026, "I'm not open to having the user open the shape of their software and believe it's all fine and dandy when it's not"; [Turn 1 of that day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)): a pinned symbol's own wires are drawn with files only too, from its row's dots, above the pairs' lines, which still count them; none while the picture moves back in from files only, when the pairs' lines are still drawn.

Since 2026-11-19 ([Turn 23 of the November 18 record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-23)) what the 3D button's cue counts is drawn in the cue's own colour, the palette's `signal.cue`, so that the button and the map cannot disagree and the connections the cue counts can be found: a returning connection's laces are filled with it, its route is stroked with it while a hover shows it, and a forward wire whose route doubles back is marked `doubling` under the very test the count uses (fully present, `routeBacktracks`), which the stylesheet draws in it. The owner's proposal, after their picture of the estate's cycle: "We should probably use that alert color to call attention to the specific wires which are violating the left/right arrangement rule." Half of ten blind testers had read each of a return's two laces as a file linking to itself, and the owner could not tell whether the French Corset was what they were looking at. So a returning lace (`returning`, `attendReturning`) also takes the pointer, within a band of 8 px around it that is not drawn, and the keyboard's focus; pointing at it keeps its whole connection, both laces, its route and both cards, and fades the rest (`lightConnections` of [symbol-highlight.ts](symbol-highlight.ts.mdmd.md)); and it is named by its two ends in the scan's own names (`wireDescription` of [wire-gathering.ts](wire-gathering.ts.mdmd.md)), with the browser's own tooltip, an SVG `<title>`, saying the same words once the pointer rests. A file's own laces are not returns and keep their roles' colours. A card's foot on its returns keeps them the same way (`branch-renderer.ts`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Measures DOM anchor pins and renders all 2D Local Map SVG wires: threaded
symbol splines, bundle shared runs, self-loop and cycle laces, overview
gathered wires, closed-directory conduits, and Structure hover lines.

Executes all geometry reads inside a single transform reset before writing
SVG updates, reuses existing path elements by key across animation frames,
and reports the count of backward-running connections for the 3D cue.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ConnectionsContext` {#symbol-connectionscontext}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/connections.ts#L47)

##### `ConnectionsContext` — Summary
Ambient context required by {@link drawConnections} to measure DOM
anchors, read explorer state, and emit SVG paths.

#### `drawConnections` {#symbol-drawconnections}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/connections.ts#L143)
- Parameters: `context`: [`ConnectionsContext`](#symbol-connectionscontext)

##### `drawConnections` — Summary
Draw every Local Map scope with the shared directory-aware router. The
wires' elements are kept by key across drawings and their geometry written
in place, so that a move, which draws every frame, measures the page and
writes each wire's shape and nothing else; an element whose wire the picture
no longer has leaves with its gradient (2026-10-16; the drawing of
2026-10-07 built the SVG anew each frame and reconciled it by key, which
cost more than the measuring and the routing together).

All DOM reads (extents, reading axis, column bounds, lanes, anchors, and
closed-directory conduit boxes/labels) run inside ONE single
`withTransformReset` before any DOM/SVG writes (2026-12-01), eliminating
repeated transform-reset and write-before-read reflows on every move frame.

Returns, and writes on the overlay as `data-backward-connections`, how many connections the picture draws against
its left-to-right order: the returning references, as the cards' feet count them, each once, and the forward wires
whose route doubles back. The 3D button lights for that number (2026-11-15; until then only the doubling wires
counted, and the cycles' returns, the ordinary case, never lit it).

#### `refreshDirectoryConduits` {#symbol-refreshdirectoryconduits}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/connections.ts#L303)
- Parameters: `context`: [`ConnectionsContext`](#symbol-connectionscontext)

##### `refreshDirectoryConduits` — Summary
Updates only the closed-directory macro conduits and their flow pulses (e.g. when hovering or
focusing a closed directory box) without re-measuring or redrawing file-to-file wires.

#### `drawsReference` {#symbol-drawsreference}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/connections.ts#L398)
- Parameters: `_unnamed_`: [`ConnectionsContext`](#symbol-connectionscontext); `edge`: [`LocalEdge`](./types.ts.mdmd.md#symbol-localedge)

##### `drawsReference` — Summary
Whether the picture draws a reference: both of its rows disclosed, neither hidden by the picture's disclosure. A row
keeps its disclosure at every look, laid out or not, so the answer is the same at reading, connections and overview,
and with files only (2026-11-15). The card's foot asks it before the picture is placed, the drawing at every frame.

#### `clearConnections` {#symbol-clearconnections}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/connections.ts#L455)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime)

##### `clearConnections` — Summary
Takes every wire off the overlay and forgets the layer; the next drawing makes a new one.

#### `refreshStructureHoverWires` {#symbol-refreshstructurehoverwires}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/connections.ts#L1499)
- Parameters: `context`: [`ConnectionsContext`](#symbol-connectionscontext)

##### `refreshStructureHoverWires` — Summary
Fast refresh for on-demand 2D Structure hover wires (and any shown conduits touching the hovered card)
without re-measuring or redrawing the full branch scene.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`spatial-legend.syncLocalGatheredLegend`](../../panels/spatial-legend.ts.mdmd.md#symbol-synclocalgatheredlegend)
- [`types.BezierTuning`](../../types.ts.mdmd.md#symbol-beziertuning) (type-only)
- [`types.DirectionMarks`](../../types.ts.mdmd.md#symbol-directionmarks) (type-only)
- [`types.DirectoryLayout`](../../types.ts.mdmd.md#symbol-directorylayout) (type-only)
- [`types.ExplorerState`](../../types.ts.mdmd.md#symbol-explorerstate) (type-only)
- [`types.LocalMapTuning`](../../types.ts.mdmd.md#symbol-localmaptuning) (type-only)
- [`types.MapReads`](../../types.ts.mdmd.md#symbol-mapreads) (type-only)
- [`connection-geometry.DEFAULT_SELF_LOOP_PARAMS`](../connection-geometry.ts.mdmd.md#symbol-default_self_loop_params)
- [`connection-geometry.LaceEdges`](../connection-geometry.ts.mdmd.md#symbol-laceedges) (type-only)
- [`connection-geometry.SelfLoopParams`](../connection-geometry.ts.mdmd.md#symbol-selfloopparams) (type-only)
- [`connection-geometry.computeSelfLoopStubs`](../connection-geometry.ts.mdmd.md#symbol-computeselfloopstubs)
- [`branch-routing.Clearance`](./branch-routing.ts.mdmd.md#symbol-clearance) (type-only)
- [`branch-routing.LANE_MARGIN`](./branch-routing.ts.mdmd.md#symbol-lane_margin)
- [`branch-routing.Passage`](./branch-routing.ts.mdmd.md#symbol-passage) (type-only)
- [`branch-routing.RoutePiece`](./branch-routing.ts.mdmd.md#symbol-routepiece) (type-only)
- [`branch-routing.curveTo`](./branch-routing.ts.mdmd.md#symbol-curveto)
- [`branch-routing.routeBacktracks`](./branch-routing.ts.mdmd.md#symbol-routebacktracks)
- [`branch-routing.threadedRoute`](./branch-routing.ts.mdmd.md#symbol-threadedroute)
- [`branches.BranchGraph`](./branches.ts.mdmd.md#symbol-branchgraph) (type-only)
- [`branches.edgeKey`](./branches.ts.mdmd.md#symbol-edgekey)
- [`branches.isClosedDirectory`](./branches.ts.mdmd.md#symbol-iscloseddirectory)
- [`directory-conduits.ConduitEndpointKind`](./directory-conduits.ts.mdmd.md#symbol-conduitendpointkind) (type-only)
- [`directory-conduits.ConduitRect`](./directory-conduits.ts.mdmd.md#symbol-conduitrect) (type-only)
- [`directory-conduits.DirectoryConduit`](./directory-conduits.ts.mdmd.md#symbol-directoryconduit) (type-only)
- [`directory-conduits.computeDirectoryConduits`](./directory-conduits.ts.mdmd.md#symbol-computedirectoryconduits)
- [`directory-conduits.conduitDescription`](./directory-conduits.ts.mdmd.md#symbol-conduitdescription)
- [`directory-conduits.conduitKey`](./directory-conduits.ts.mdmd.md#symbol-conduitkey)
- [`directory-conduits.conduitRoute`](./directory-conduits.ts.mdmd.md#symbol-conduitroute)
- [`directory-conduits.conduitStrokeWidth`](./directory-conduits.ts.mdmd.md#symbol-conduitstrokewidth)
- [`directory-conduits.visibleDirectoryConduits`](./directory-conduits.ts.mdmd.md#symbol-visibledirectoryconduits)
- [`directory-flow.isPairLine`](./directory-flow.ts.mdmd.md#symbol-ispairline)
- [`directory-flow.linksOf`](./directory-flow.ts.mdmd.md#symbol-linksof)
- [`layout-measure.measureElementBounds`](./layout-measure.ts.mdmd.md#symbol-measureelementbounds)
- [`layout-measure.measureElementsBounds`](./layout-measure.ts.mdmd.md#symbol-measureelementsbounds)
- [`layout-measure.withTransformReset`](./layout-measure.ts.mdmd.md#symbol-withtransformreset)
- [`overview-files.OVERVIEW_FILES_ATTRIBUTE`](./overview-files.ts.mdmd.md#symbol-overview_files_attribute)
- [`overview-files.OVERVIEW_LINES_ATTRIBUTE`](./overview-files.ts.mdmd.md#symbol-overview_lines_attribute)
- [`reading-direction.LayoutSpan`](./reading-direction.ts.mdmd.md#symbol-layoutspan) (type-only)
- [`reading-direction.effectiveReads`](./reading-direction.ts.mdmd.md#symbol-effectivereads)
- [`reading-direction.isMirrored`](./reading-direction.ts.mdmd.md#symbol-ismirrored)
- [`reading-direction.shownSpan`](./reading-direction.ts.mdmd.md#symbol-shownspan)
- [`reading-direction.spanInLayout`](./reading-direction.ts.mdmd.md#symbol-spaninlayout)
- [`returning-connections.LaidBox`](./returning-connections.ts.mdmd.md#symbol-laidbox) (type-only)
- [`returning-connections.ReturningConnections`](./returning-connections.ts.mdmd.md#symbol-returningconnections-interface) (type-only)
- [`returning-connections.foldedCycleConnections`](./returning-connections.ts.mdmd.md#symbol-foldedcycleconnections)
- [`returning-connections.returnRoute`](./returning-connections.ts.mdmd.md#symbol-returnroute)
- [`returning-connections.returningConnections`](./returning-connections.ts.mdmd.md#symbol-returningconnections-function)
- [`runtime.LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime) (type-only)
- [`runtime.WireLayer`](./runtime.ts.mdmd.md#symbol-wirelayer) (type-only)
- [`state.PathResult`](./state.ts.mdmd.md#symbol-pathresult) (type-only)
- [`symbol-highlight.attendConnections`](./symbol-highlight.ts.mdmd.md#symbol-attendconnections)
- [`symbol-highlight.registerWireRoute`](./symbol-highlight.ts.mdmd.md#symbol-registerwireroute)
- [`symbol-highlight.releaseConnections`](./symbol-highlight.ts.mdmd.md#symbol-releaseconnections)
- [`symbol-highlight.syncWireFlowPulses`](./symbol-highlight.ts.mdmd.md#symbol-syncwireflowpulses)
- [`types.ColumnRole`](./types.ts.mdmd.md#symbol-columnrole) (type-only)
- [`types.LayoutExtents`](./types.ts.mdmd.md#symbol-layoutextents) (type-only)
- [`types.LocalEdge`](./types.ts.mdmd.md#symbol-localedge) (type-only)
- [`wire-answers.WireAnswer`](./wire-answers.ts.mdmd.md#symbol-wireanswer) (type-only)
- [`wire-answers.setAnswer`](./wire-answers.ts.mdmd.md#symbol-setanswer)
- [`wire-gathering.NODE_HUB`](./wire-gathering.ts.mdmd.md#symbol-node_hub)
- [`wire-gathering.gatherWires`](./wire-gathering.ts.mdmd.md#symbol-gatherwires)
- [`wire-gathering.gatheredCount`](./wire-gathering.ts.mdmd.md#symbol-gatheredcount)
- [`wire-gathering.gatheredDescription`](./wire-gathering.ts.mdmd.md#symbol-gathereddescription)
- [`wire-gathering.gatheredWidth`](./wire-gathering.ts.mdmd.md#symbol-gatheredwidth)
- [`wire-gathering.ownWires`](./wire-gathering.ts.mdmd.md#symbol-ownwires)
- [`wire-gathering.wireDescription`](./wire-gathering.ts.mdmd.md#symbol-wiredescription)
- [`wire-marks.markStrokes`](./wire-marks.ts.mdmd.md#symbol-markstrokes)
- [`wire-words.runWords`](./wire-words.ts.mdmd.md#symbol-runwords)
- [`wire-words.wireWords`](./wire-words.ts.mdmd.md#symbol-wirewords-function)
- [`symbolAnchors.normalizeSymbolIdentifier`](../symbolAnchors.ts.mdmd.md#symbol-normalizesymbolidentifier)
- [`types.ExplorerGraphPayload`](../../../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->

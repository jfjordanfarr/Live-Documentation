# `packages/explorer/src/client/types.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/types.ts`
- Generated At: 2026-12-05T22:18:45.861Z

## Authored
### Purpose

Shared vocabulary for Explorer state and controls: navigation, the Local Map's representation and layout, map subject, independently inspected evidence, retained exploration, filters, tuning and test coverage.

### Notes

- Navigation has three views (`map`, `sources`, `world`); the Local Map representation is a separate 2d/3d value, shared across navigation and persistence.
- `selectedNode` is the map subject; `inspection` is the explicitly open reader target or null. A target can be a file with an optional symbol, a directory, or a bundled document with an optional fragment. Pins, path destination and history commit remain distinct state. The separation supports the owner's [inspect-first choice](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/Summarized/2026-10-19.1.SUMMARIZED.md#turn-24) and its [resumed implementation](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-2): reading evidence must not silently change retention or the subject used by a perspective switch.

- Created 2025-11-21 during the explorer client/server split.
- `BezierTuning` parameters govern connection line rendering in the 2D Local Map.
- `SymbolOrder` (2026-10-05) names how a card's symbol rows stand: `layout`, where their wires lead, which only the many-file layout can choose; `alphabetical`; or `appearance`, the Live Doc's order. It lives in `LocalMapTuning.symbolOrder` with `layout` as the default, the owner's choice of navigability of the whole over a fixed order of the few ([Turn 11](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-05/2026-10-05.1.record.md#turn-11)).
- `LocalMapTuning` gained the layout lab's levers on 2026-10-06, each at the value the picture was designed at: `rankingPull` (0), `rankingTie` ("fewest"), `orderSweeps` (4), `orderSeed` (null, the ranking's order), `itemGap` (24), `bandGap` (28), `membraneNeck` (60), `membranePadding` (12) and `cardMaxWidth` (null, as wide as the content asks). The page reads them so that the lab's finalists can be rendered and measured by the deck with the tuning seeded; the tuning panel does not yet show them. Later the same day the order step's restarts added `orderStarts` (4, the seeded starts tried beside the ranking's order and the previous picture's; `orderSeed` set tries that one start alone), and the prices a start's picture is judged by beyond its vertical wire length, in pixels of wire: `crossingCost` (80, per crossing of the order's own count), `heightCost` (5, per pixel of the picture's height) and `churnCost` (100, per pair of cards swapped against the previous picture); the first two were set where the lab's tabulation found the page's choice agreeing with the full weighted score on every deck scope, the third provisionally, until a tabulation has a previous picture ([Turn 12](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-12)). The laces' shape joined the same night as four dials beside `selfLoopTaper`: `laceReach` (18), `laceCurl` (12), `laceWidth` (2.5) and `laceInset` (0, how far past the card's edge a lace ends), so the owner can tune the self-references' look by eye in the tuning panel ([Turn 13](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-13)).
- `ClickBehaviorTuning` and `VisualTuning` interfaces were removed in [Dev Day 83](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/03/2026-03-27/2026-03-27.1.md). Today's `TuningConfig` groups Bézier, Local Map, force-graph and history controls separately.
- `moveMs` and `holdStill` (2026-10-07): how long the branch picture takes to move from one arrangement to the next, zero jumping, and which card a move holds still on screen, the last clicked or the last clicked or hovered.
- `searchStarts` and `searchPatience` (2026-10-07): how many further seeded starts the continuing search may try after the first paint, zero turning it off, and how many in a row may go unadopted before it settles.
- Later on 2026-10-07 ([Turn 18](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-18)): `orderStarts` fell from 4 to 2, since the search follows the first picture and the four scopes' tables showed seeds 2 to 4 bettering nothing before paint; `searchPatience` counts the starts since the best price found improved, churn aside, not since the last adoption; `churnCost` has a slider.
- `searchLeastGain` (2026-11-30): the least share of the shown picture's price, in per cent, a trial of the continuing search must gain to be adopted, built that evening as a trial at 0 beside `orderStarts` made a lever (Starts Before The Picture). By the owner's decision the same night ("Yes, make 8 and 0.1 the defaults", [Turn 4 of that day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-4)) `orderStarts` is 8 and `searchLeastGain` 0.1, so that on this repository's map the large rearrangement is found before the first picture and none follows it ([the decision](../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#the-2d-map-finds-its-large-rearrangement-before-the-picture-and-leaves-the-small-ones-undone-recorded-2026-11-30)).
- `membraneDepth` (2026-10-07, later in the day): how many levels of directory below the retained files' common directory are membranes, null for every level; the layout lab's lever for pricing the membrane rule, read by the page so the lab can verify it there.
- `membraneEvenness` (1 by default) and `rowLevelness` (0) since 2026-10-07: what the placement charges for a step in a membrane's outline between neighbouring columns and for a difference between the tops of a membrane's k-th cards in neighbouring columns, in units of a one-reference wire's pixel; the owner's ask for a force against membrane unevenness, as levers of the layout lab.
- `ExplorerState.openDirectories` (2026-10-08): the directories opened in the Local Map, retained with the pins across perspectives and carried by the share link.
- `PathDestination` and `ExplorerState.destination` (2026-10-14, [Turn 6](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-6)): the end of a path asked through the search bar, a file with perhaps one symbol or a directory; the start is the newest pin.
- `SpatialLayout` and `ExplorerState.spatialLayout` (2026-10-14): how the 3D Local Map places its files, by their analyzed references (`connections`) or by their declared directories (`structure`), remembered like the perspective and carried by the share link; the two directory filters of that morning are gone.
- `ForceGraphTuning.gravity` and `chargeRange` (2026-10-17): the pull of every sphere toward the picture's centre in proportion to its distance, and how far a sphere's repulsion reaches, zero for unbounded; the restoring force the simulation lacked, the owner's "weak gravity" in place of held hubs ([Turns 3 and 5 of the October 17 session](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-3)).
- `ForceGraphTuning.approximation` (2026-10-28): how far the 3D picture's repulsion may be approximated, the opening ratio of Barnes and Hut's octree sum in [`forceGraphPhysics.ts`](views/forceGraphPhysics.ts.mdmd.md), zero for the exact sum over every pair. The exact sum took 2.2 seconds an evaluation at the T3 bundle's 21,720 spheres on 2026-10-27; the owner decided on 2026-10-28 that an approximation may be the default with the exact sum kept as the oracle, and named the lever for what it adds, so that zero means none of it.
- `ForceGraphTuning.updateEnergy` (2026-10-18): how much a change to what is shown stirs the 3D picture, the lever of ticket C2 of [the change-over-time plan](../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions), a number from zero to one because a reheat in D3 is one number, the alpha the simulation starts from: one is the full reheat the library makes of every change, a fraction a reheat to that alpha that cools to the same stillness sooner, zero placement alone with no tick. The owner asked for a few settings to choose among by eye rather than a choice made for them (2026-10-17, "let the user decide to taste after presenting a few options"), so the three the plan named are three values of the one lever and the slider holds everything between.

The history's levers (2026-10-18, ticket C4 of [the change-over-time plan](../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions) and the view's half of its C14): `HistoryTuning` with the scrubber's axis (by step or by date), its granularity (automatic, every step, days, weeks, months, salient only) and the play rate in steps a second, under `TuningConfig.history`; and in the state the commit the 3D Local Map shows (`historyCommit`, null for today) and whether the step panel names authors (`showAuthors`), both carried by the address.
- `linkStrength` (2026-10-18) is the springs' strength as a multiple of D3's own rule, one over the smaller of a wire's two ends' link counts, so that one is the picture as it was and zero lets the wires go slack: the owner's ask after their first look at the gravity, "Can you just give me those sliders in the tuning panel and I can just tweak it until it's good to my eye?" ([Turn 7 of the October 17 session](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-7)).

- Since 2026-10-21 `updateEnergy` is the constant strength a change's motion eases at, a share of the forces, until the spheres are still: a lower one moves the picture more gently and for longer to much the same rest, and zero still places alone. `tether` joined it that day: how strongly each sphere is held to where it stood when the picture last began to move, the force that brings a large picture to rest and keeps a person's bearings through a change, the owner's to tune by eye ([Turn 5](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-5)).
- `showCitingDocs` and `ForceGraphTuning.citedByPull` (2026-10-22, [the decision](../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#related-documents-run-both-ways-a-docs-cited-by-section-is-generated-from-the-documents-own-links-recorded-2026-10-22)): the filter for the documents that cite a file, apart from the documents it cites, and the share of a reference's spring such a citation pulls with, zero to draw it without pull.
- Since 2026-11-05 `ForceGraphTuning.groupWrappers` (`GroupWrappers`, `GROUP_WRAPPERS`) is the [Group Wrappers experiment](../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)'s choice: off, the default, skin, cloud, or cloud with a rim on hover.

- `LocalMapTuning.cardText` ([2026-11-05](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-4)): how a card shows its authored text, `grow`, a description opening on a tap with the card growing around its held name, or `slot`, the same fixed slot for every symbol, `slotLines` text lines (two by default, [Turn 6](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-6)) cut with an ellipsis and the full text in the reader; the comparison the owner asked to see before choosing, read by the reading surface through the controller.

- `textResistance` (0.8) and `controlResistance` (1) ([Turn 9](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-9)): with fixed slots, how much names, and the node's buttons and anchor dots, resist the zoom, 0 following the map and 1 holding screen size; the same lever the 3D view has for spheres and wires.

`nameGrowth` joined `LocalMapTuning` on [Turn 11](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11): how much larger than its held size a name may grow on screen into the room its description leaves below reading scale.

Since 2026-11-05 `ForceGraphTuning` carries `shellDepth`, the directory shells' depth under the scan root (1 to 6, default 2), and the Group Wrappers comments name the shells.

`directoryLayout` (2026-11-12) is the switch of the directory flow trial: the grid of 2026-10-07, the default, or an opened directory in flow order with a line for each pair of files. It is a trial for comparison, not a decision; [its evidence](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/directory-flow-trial/README.md) has the pictures.

`closedDirectory` and `CLOSED_DIRECTORY_LOOKS` hold the Closed Directory trial's choice (2026-11-13), the box first as the default ([Turn 7 of the November 13 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-13/2026-11-13.1.record.md#turn-7)).

Since 2026-11-15 ([November 15, Turn 1](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) Closed Directory defaults to the skin with cells and has no folded look, and two choices beside it, the skin's shape (`ClosedDirectoryShape`: tab, round, square) and its cells' colour (`ClosedCellColour`: kind, grey), are in the 2D map's tuning.

Files only is the default of Zoomed Out Fully since 2026-11-15, by the owner's eye and a comparison with the cards' rows drawn as bars ([Turn 1 of that day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)): `OVERVIEW_FILES` lists it first, and the first is what a link that says nothing means.

`DescriptionsZoomedOut` has four values since 2026-11-15 ([Turn 1 of the November 15 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)): "hidden", the default, first in `DESCRIPTIONS_ZOOMED_OUT`; "first-line", the trial of November 13 ([its pictures](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-13/Screenshots/descriptions-zoomed-out/README.md)); and "line-end" and "line-middle", where every described row keeps its description's first line three presses out and its name holds to one line, cut at its end or in its middle. They are alternatives for the owner to choose among ([the pictures](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/Screenshots/descriptions-kept/README.md)); Hidden stays the default until then.

`BeyondHops` and `BEYOND_HOPS` (2026-11-18) name the trial's two choices of what stands past the hops, Everything first as the default, and `ForceGraphTuning.beyondHops` holds the choice ([Turn 10 of the November 18 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-10)).

Since 2026-11-18 ([Turn 13 of the November 17 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#turn-13)) `MARBLE_CHOICES` begins with on and `HIDDEN_FILES_LOOKS` with Cells under name ("under", "cells", "count"), each list's first value being its default, as the other trial choices' lists are; the owner made marbles the default and asked that the defaults reflect the cells' pictures, and the root chose which cell value.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ViewName` {#symbol-viewname}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L9)

##### `ViewName` — Summary
The three navigable Explorer views. Local Map has two representations.

#### `LocalMapPerspective` {#symbol-localmapperspective}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L12)

##### `LocalMapPerspective` — Summary
The remembered representation of the Local Map.

#### `SpatialLayout` {#symbol-spatiallayout}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L22)

##### `SpatialLayout` — Summary
How the 3D Local Map places its files: by their declared directories ("structure"), the emergent tree of what the file
system says, or by their analyzed references ("flow"), the emergent network of what the code does (the owner's
distinction, 2026-10-14). The 2D map's {@link DirectoryLayout} is the same pair of arrangements, under the same names
and icons since 2026-12-04 (the owner: "call them "Structure" and "Flow", with "Structure" as the default"); until
that day this one was "connections" and "structure", and an address or saved place that says "connections" reads as
"flow" (`readSpatialLayout`).

#### `ExplorerFilters` {#symbol-explorerfilters}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L25)

##### `ExplorerFilters` — Summary
Toggle flags for the Explorer filter panel.

#### `isCodeArchetype` {#symbol-iscodearchetype}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L63)

##### `isCodeArchetype` — Summary
Whether an archetype belongs to Display's Show Code switch: working code (`implementation`, `component`,
`interaction`, `data-model`, `workflow`, `integration`, `stub`, etc.) — every source file that is not a test,
an asset, unsupported, a related document, or a synthetic map node.

#### `fileAllowedByFilters` {#symbol-fileallowedbyfilters}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L75)

##### `fileAllowedByFilters` — Summary
Whether Display's file filters allow a source file of `archetype` into the map graph.

Shared by 2D and 3D so both maps classify every file identically. When `excludeUnsupported` is false (2D while any
other file kind is active), unsupported files remain eligible so `branches.ts` can fold them into directory cells
and the scan root's unsupported line; when true (3D, or 2D when every file kind is unticked), unticking Show
Unsupported Files excludes them completely.

#### `BezierTuning` {#symbol-beziertuning}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L92)

##### `BezierTuning` — Summary
Cubic-Bézier connection path tuning parameters.
Exposed in the Explorer tuning panel (2025-12-05, commit `9047949`).

#### `LocalMapTuning` {#symbol-localmaptuning}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L104)

##### `LocalMapTuning` — Summary
Tuning knobs specific to the two-dimensional Local Map.
Includes self-loop rendering and hover/pin collapse behaviour
added 2025-12-07 (commit `a99ac04`) and 2025-12-17 (commit `f373c45`).

#### `SymbolOrder` {#symbol-symbolorder}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L402)

##### `SymbolOrder` — Summary
How a card's symbol rows stand: where their wires lead, which the many-file
layout chooses and the single-file view cannot; alphabetically; or as the
Live Doc lists them, the order of appearance in the file.

#### `TuningConfig` {#symbol-tuningconfig}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L405)

##### `TuningConfig` — Summary
Aggregate tuning configuration threading through into every Explorer view.

#### `AppearanceTuning` {#symbol-appearancetuning}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L417)

##### `AppearanceTuning` — Summary
How the page is drawn, the viewer's own (2026-11-16): the palette, by name, and since 2026-11-17 whether files are
drawn as marbles. Saved, as every setting is, only when it differs from the default; not carried in a shared link.

#### `WhileMoving` {#symbol-whilemoving}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L436)

##### `WhileMoving` — Summary
How the 3D map draws while it moves: always at full size (today's), or at half or two thirds each way when slow.

#### `WHILE_MOVING` {#symbol-while_moving}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L439)

##### `WHILE_MOVING` — Summary
Every While Moving choice, in the order Tuning offers them, the default first.

#### `FrameChoice` {#symbol-framechoice}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L447)

##### `FrameChoice` — Summary
What frames the map (a trial, 2026-11-19, the owner's "That would be great!" to a page without its sidebar, judged in
the app): the sidebar, today's page, or Bare, where the views are a breadcrumb in the top bar, the legend and the
display filters one key opened from the bottom strip, and Tuning a sheet opened from the strip's tuning button. The
viewer's own, saved in the browser and never carried by a link.

#### `FRAME_CHOICES` {#symbol-frame_choices}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L450)

##### `FRAME_CHOICES` — Summary
Every frame, in the order the control offers them; the first, the sidebar, is the default.

#### `MarbleChoice` {#symbol-marblechoice}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L460)

##### `MarbleChoice` — Summary
Whether a file is drawn as a marble (a trial, 2026-11-17, the owner's "Do it do it do it do it!!!!" of the November 16
record, Turn 9): its kind's colour as glass with veins of the offering colour and the using colour, as many as the files
that use it and that it uses, in the 3D map's spheres and the 2D map's closed directories' cells; or not. On was the
default on 2026-11-18 and 19 (the owner's "I think they are a worthy new default", the November 17 record, Turn 13);
Off is again since 2026-11-19, the owner's "for immediate understandability of the system, Marbes Off is superior":
one colour meaning across the 3D spheres and the 2D cells, and less fine detail in a view they found "Still quite noisy".

#### `MARBLE_CHOICES` {#symbol-marble_choices}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L463)

##### `MARBLE_CHOICES` — Summary
Every marble choice, in the order the control offers them; the first, off, is the default.

#### `HistoryGranularity` {#symbol-historygranularity}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L470)

##### `HistoryGranularity` — Summary
Which ticks the history's scrubber draws and the step key moves between: every step; one per day, week or month
(UTC), the period's last step; the salient steps alone; or an automatic choice by the number of steps, so that a
five-commit repository shows five ticks and a long history shows months (the view's half of the plan's C14, 2026-10-18).

#### `HISTORY_GRANULARITIES` {#symbol-history_granularities}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L473)

##### `HISTORY_GRANULARITIES` — Summary
Every granularity, in the order the control offers them.

#### `HistoryAxis` {#symbol-historyaxis}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L476)

##### `HistoryAxis` — Summary
How the scrubber lays its steps out: evenly by step, or by date, where a quiet stretch reads as a gap (scenario 14).

#### `ChangeEmphasis` {#symbol-changeemphasis}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L483)

##### `ChangeEmphasis` — Summary
How the files a step of the history changed are told apart in the 3D picture while the history is shown (the owner's
ask of 2026-10-31): the changed spheres glow, the unchanged ones dim, both, or neither. While the history plays, the
emphasis holds for the whole displayed commit, in playback and at rest; the next commit replaces the changed set.

#### `CHANGE_EMPHASES` {#symbol-change_emphases}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L486)

##### `CHANGE_EMPHASES` — Summary
Every emphasis, in the order the control offers them.

#### `HistoryTuning` {#symbol-historytuning}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L489)

##### `HistoryTuning` — Summary
The levers of the history's scrubber, the view's half of the granularity seam (2026-10-18), and the picture's emphasis on a step's changes (2026-10-31).

#### `GroupWrappers` {#symbol-groupwrappers}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L503)

##### `GroupWrappers` — Summary
How the 3D Local Map wraps the files it does not show (an experiment, 2026-11-05): not at all, the default; or, in a
translucent skin, a cloud, or a cloud that gains a smooth rim on hover or keyboard focus, a disconnected group it shows
only by its seed and, inside a group it shows in part, the hidden files of each directory as a shell.

#### `GROUP_WRAPPERS` {#symbol-group_wrappers}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L506)

##### `GROUP_WRAPPERS` — Summary
Every wrapper choice, in the order the control offers them.

#### `BeyondHops` {#symbol-beyondhops}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L515)

##### `BeyondHops` — Summary
What the 3D Local Map draws of the files beyond the hops shown, with Group Wrappers on in the Flow layout while
something is asked about (a trial of 2026-11-18, default Next step since 2026-11-24): "next-step", the horizon, only
the files one step past what stands in the picture, in shells or alone, and nothing farther until a step brings it to
the edge (`forceGraphShells.ts`); or "everything", every other file of a group shown in part held in a shell and every
unreached group's seed standing past the hops.

#### `BEYOND_HOPS` {#symbol-beyond_hops}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L518)

##### `BEYOND_HOPS` — Summary
Every choice of what stands beyond the hops, the default first, in the order the control offers them.

#### `ScanGrowth` {#symbol-scangrowth}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L527)

##### `ScanGrowth` — Summary
Whether the 3D Local Map, opened with nothing asked about, plays a scan (a trial for the owner's eye, 2026-11-22: "let
users do some exploring in 2D/3D local map _while the scan is happening_"): off, the picture as it is and the
default; or the finished graph's files arriving one by one after a scan's waits, in path order, as a scan finishes
them, or in the order the history says they were first committed (`views/scanGrowth.ts`). Nothing is scanned: the
bundle's finished graph is fed in a scan's rhythm, so that the look can be judged before the engine is changed.

#### `SCAN_GROWTHS` {#symbol-scan_growths}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L530)

##### `SCAN_GROWTHS` — Summary
Every choice of the scan trial, the default first, in the order the control offers them.

#### `ScanPace` {#symbol-scanpace}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L533)

##### `ScanPace` — Summary
The rhythm the scan trial plays at: the one measured on this repository, or four times slower, as on a weak machine.

#### `SCAN_PACES` {#symbol-scan_paces}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L536)

##### `SCAN_PACES` — Summary
Every pace of the scan trial, the default first, in the order the control offers them.

#### `ZoomLooks` {#symbol-zoomlooks}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L539)

##### `ZoomLooks` — Summary
How a slot card changes as the 2D map zooms out: the card ladder's steps, or the three looks of the 2026-11-10 trial.

#### `ZOOM_LOOKS` {#symbol-zoom_looks}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L545)

##### `ZOOM_LOOKS` — Summary
Every Zoom Looks choice, in the order the control offers them, the default first: the three looks since 2026-11-13,
when the owner asked that what they judge be what the build shows without a switch; the ladder's steps one choice away.

#### `DirectoryLayout` {#symbol-directorylayout}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L552)

##### `DirectoryLayout` — Summary
How an opened directory stands in the 2D map: by its folder, a grid with no line at rest ("structure"), or in the flow
order and pair lines first tried on 2026-11-12 ("flow"); the same two arrangements as the 3D map's
{@link SpatialLayout}. A saved "grid" was the default and is read as the default.

#### `DIRECTORY_LAYOUTS` {#symbol-directory_layouts}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L558)

##### `DIRECTORY_LAYOUTS` — Summary
Every Opened Directory choice, in the order the control offers them, the default first: Structure since 2026-11-25,
keeping opened directories calm with no resting pair lines; Flow one choice away.

#### `FlowAncestors` {#symbol-flowancestors}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L561)

##### `FlowAncestors` — Summary
Whether Flow propagates to ancestor folders ("whole-tree") or keeps each folder's own span local ("local").

#### `FLOW_ANCESTORS` {#symbol-flow_ancestors}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L564)

##### `FLOW_ANCESTORS` — Summary
Every Flow Ancestors choice, in the order the control offers them; the first, local (Connected Folders Only), is the default since 2026-11-25.

#### `StructureLines` {#symbol-structurelines}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L567)

##### `StructureLines` — Summary
When 3D Structure draws file-to-file reference lines across the directory tree (a trial of 2026-11-24; Hover + Path default since 2026-11-25).

#### `STRUCTURE_LINES` {#symbol-structure_lines}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L570)

##### `STRUCTURE_LINES` — Summary
Every Structure Lines choice, in the order the control offers them; the first, hover-file (Hover + Path), is the default since 2026-11-25.

#### `StructureMembers` {#symbol-structuremembers}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L578)

##### `StructureMembers` — Summary
Where an open hub's members stand about it in 3D Structure (a trial of 2026-12-02): all around it in a ball, as
before; in a hand, the half of space facing away from the hub's own parent, nearest first and farther as the count
grows (a cone tree); or packed close on a shallow dish facing away from the parent, its members' spokes drawn only
on hover. The owner: "spread them like hands, trying to use only like 180 degrees of the space".

#### `STRUCTURE_MEMBERS` {#symbol-structure_members}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L581)

##### `STRUCTURE_MEMBERS` — Summary
Every Structure Members choice, in the order the control offers them; the first, around, is the default.

#### `ClosedDirectoryLook` {#symbol-closeddirectorylook}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L584)

##### `ClosedDirectoryLook` — Summary
How a closed directory's box is drawn in the 2D map: a skin with cells, the plain box, or a stack.

#### `CLOSED_DIRECTORY_LOOKS` {#symbol-closed_directory_looks}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L587)

##### `CLOSED_DIRECTORY_LOOKS` — Summary
Every Closed Directory choice, in the order the control offers them; the first, the skin with cells, is the default.

#### `ClosedDirectoryShape` {#symbol-closeddirectoryshape}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L590)

##### `ClosedDirectoryShape` — Summary
The shape of a closed directory's skin with cells: a folder's silhouette, the capsule, or a card's corners.

#### `CLOSED_DIRECTORY_SHAPES` {#symbol-closed_directory_shapes}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L593)

##### `CLOSED_DIRECTORY_SHAPES` — Summary
Every shape, in the order the control offers them; the first is the default until the owner chooses.

#### `ClosedCellColour` {#symbol-closedcellcolour}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L596)

##### `ClosedCellColour` — Summary
What colours a skin's cells: each file's kind, as in the 3D map, or one grey.

#### `CLOSED_CELL_COLOURS` {#symbol-closed_cell_colours}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L599)

##### `CLOSED_CELL_COLOURS` — Summary
Every cell colouring, in the order the control offers them; the first is the default.

#### `HiddenFilesLook` {#symbol-hiddenfileslook}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L605)

##### `HiddenFilesLook` — Summary
What a drawn directory's handle says of what it does not draw: the count's words; a cell for each beside its name; or, at the
reading look, a cell for each under its name, in the strip's free height, and beside it from the connections look out.

#### `HIDDEN_FILES_LOOKS` {#symbol-hidden_files_looks}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L612)

##### `HIDDEN_FILES_LOOKS` — Summary
Every Hidden Files choice, in the order the control offers them; the first, Cells under name, is the default since
2026-11-18, when the owner asked that the defaults reflect the cells' pictures (the November 17 record, Turn 13) and
root chose which of the two cell values. The count was the default before.

#### `ArrivalFraming` {#symbol-arrivalframing}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L620)

##### `ArrivalFraming` — Summary
How the 2D camera meets a fresh subject: at reading size, at reading size and then on the neighbours, or on the
neighbours. The pull-back to the neighbours has two more forms beside it, trials of 2026-11-21 for the owner's eye on
its motion: "then-neighbours-after" holds the cards' look through the ease and changes it once at rest at the end;
"then-neighbours-before" changes it at rest before the ease begins (camera-intent.ts, `arrivalLookChange`).

#### `ArrivalWait` {#symbol-arrivalwait}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L628)

##### `ArrivalWait` — Summary
Whether an arrival's pull-back waits for the person: "attended", after the rest at reading size (Tuning's Arrival
Rest) it goes as soon as neither the pointer nor the keyboard's focus is on the subject's card, and stays while either
is; "never", it goes when the rest has passed; "pointed", the trial of 2026-11-21, the rest starts again at every frame
the pointer stands on the card (camera-intent.ts, `arrivalReleased`).

#### `ARRIVAL_WAITS` {#symbol-arrival_waits}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L635)

##### `ARRIVAL_WAITS` — Summary
Every Arrival Waits choice, in the order the control offers them; the first is the default: "attended" since
2026-11-22, the owner's "ensure a minimum of N seconds of reading view size time, then permit immediate zoom-out when
pointer exits node". Never was the default before.

#### `ARRIVALS` {#symbol-arrivals}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L642)

##### `ARRIVALS` — Summary
Every Arrival choice, in the order the control offers them; the first is the default: the pull-back with its look
changed at rest after it since 2026-11-22, the owner's choice by eye among the three forms ("\"Reading, Then
Neighbours, Look After\""). Reading size was the default before.

#### `CameraFraming` {#symbol-cameraframing}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L649)

##### `CameraFraming` — Summary
Who frames the 2D camera: the person by hand, or the camera following the pins until the person takes it; "follows-files",
a matched alternative for the owner's eye (root's ruling, 2026-11-19), follows as far out as the overview look when every
target is a whole-file pin.

#### `FRAMINGS` {#symbol-framings}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L652)

##### `FRAMINGS` — Summary
Every Framing choice, in the order the control offers them; the first, by hand, is the default until the owner has seen the other.

#### `StepFraming` {#symbol-stepframing}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L658)

##### `StepFraming` — Summary
What the 2D camera frames after a step: the newcomer with what its lines reach (default since 2026-11-24), the
newcomer whole, or the newcomer's start by the least pan.

#### `STEPS` {#symbol-steps}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L661)

##### `STEPS` — Summary
Every Step choice, in the order the control offers them; the first, with its lines, is the default since 2026-11-24.

#### `CutCounted` {#symbol-cutcounted}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L664)

##### `CutCounted` — Summary
Whether the cut is said at the edges after a step: on (default since 2026-11-24), or off.

#### `CUT_COUNTED` {#symbol-cut_counted}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L667)

##### `CUT_COUNTED` — Summary
Every Cut Counted choice, in the order the control offers them; the first, on, is the default since 2026-11-24.

#### `MoveClock` {#symbol-moveclock}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L670)

##### `MoveClock` — Summary
Whose clock a 2D move keeps where the machine cannot draw every frame: its own length, or the frames drawn (a trial, 2026-11-30).

#### `MOVE_CLOCKS` {#symbol-move_clocks}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L673)

##### `MOVE_CLOCKS` — Summary
Every Move Clock choice, in the order the control offers them; the first, on time, is the default and the move as it was.

#### `WireAnswersChoice` {#symbol-wireanswerschoice}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L676)

##### `WireAnswersChoice` — Summary
Whether a 2D wire answers a rested pointer, a press and the keyboard's focus: on or off.

#### `WIRE_ANSWERS` {#symbol-wire_answers}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L682)

##### `WIRE_ANSWERS` — Summary
Every Wire Answers choice, in the order the control offers them; the first is the default: on since 2026-11-22, by the
owner's eye ("Yeah the Wire Answers \"On\" is really awesome"). Off was the default while it was a trial of 2026-11-21.

#### `DirectionMarks` {#symbol-directionmarks}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L685)

##### `DirectionMarks` — Summary
The way a 2D wire's marks point: none drawn, along the owner's rule, or against it (a trial, 2026-11-21).

#### `DIRECTION_MARKS` {#symbol-direction_marks}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L688)

##### `DIRECTION_MARKS` — Summary
Every Direction Marks choice, in the order the control offers them; the first, none, is the default.

#### `WayDown` {#symbol-waydown}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L691)

##### `WayDown` — Summary
What a way down from the World Map brings: the thing's folder alone, or the question asked on the board (a trial, 2026-11-22).

#### `WAY_DOWNS` {#symbol-way_downs}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L694)

##### `WAY_DOWNS` — Summary
Every Way Down choice, in the order the control offers them; the first, the folder alone, is the default until the owner has seen the other.

#### `MirrorTurn` {#symbol-mirrorturn}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L702)

##### `MirrorTurn` — Summary
How the 2D picture moves between as laid out and mirrored (a trial, 2026-11-22, mirror-turn.ts): the turn, its plane
turned half way round about the card that holds still, the owner's idea; the slide, every card straight across to its
mirrored place; or the cut, a fade of everything but the held card with no travel, which is also what reduced motion
always gets.

#### `MIRROR_TURNS` {#symbol-mirror_turns}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L711)

##### `MIRROR_TURNS` — Summary
Every Mirror Turn choice, in the order the control offers them; the first, the turn, is the default: the owner played
with it on 2026-11-22 and chose it by eye ("The mirror icon and interaction is _AWESOME!!!!!_ It is SO FUN and SO
USEFUL!!"). For some hours that day the default was the cut, by a rule that stood in for their eye before they had
looked: on a heavy picture (86 cards) the turn is about a dozen frames, and on a graphics card it stalled for up to
three quarters of a second, which the design system's motion rule records.

#### `UnconnectedRows` {#symbol-unconnectedrows}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L714)

##### `UnconnectedRows` — Summary
What a card that draws every row does with its unconnected symbols' rows: folds them into its count, fades them, or shows them (default Folded since 2026-11-24).

#### `UNCONNECTED_ROWS` {#symbol-unconnected_rows}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L717)

##### `UNCONNECTED_ROWS` — Summary
Every Unconnected choice, in the order the control offers them; the first, folded, is the default (owner, 2026-11-23).

#### `BackingMarks` {#symbol-backingmarks}
- Type: type (type-only)
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L723)

#### `BACKING_MARKS` {#symbol-backing_marks}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L729)

##### `BACKING_MARKS` — Summary
Every Backing Marks choice, in the order the control offers them; the first, Edge and Ring, is the default (the owner,
2026-11-27: "Let's go with C but I admit I'd like to see what 'B' looks like"), and Rings is the trial beside it.

#### `MapReads` {#symbol-mapreads}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L735)

##### `MapReads` — Summary
Which way a 2D picture reads (2026-11-22): what offers first from the left, the rule since December 2025, or what
uses first, the same picture mirrored. The colours never change with it.

#### `MAP_READS` {#symbol-map_reads}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L738)

##### `MAP_READS` — Summary
Both ways a 2D picture reads; the first is the default.

#### `OverviewFiles` {#symbol-overviewfiles}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L744)

##### `OverviewFiles` — Summary
What the 2D map's overview look draws: files only, as in Flow, or cards at their size. Files only was a trial of
2026-11-13 and is the default since 2026-11-15, by the owner's eye and a comparison with the cards' rows drawn as bars.

#### `OVERVIEW_FILES` {#symbol-overview_files}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L747)

##### `OVERVIEW_FILES` — Summary
Every Zoomed Out Fully choice, in the order the control offers them, the default first.

#### `HubPins` {#symbol-hubpins}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L754)

##### `HubPins` — Summary
What a pin on a file that many use draws (the hub trial, 2026-12-03): every file joined to it a card, as before, or,
past a measured number of them, the pin's own path in the tree with every directory beside it that holds joined files
standing closed and counted (`foldHub` in branches.ts).

#### `HUB_PINS` {#symbol-hub_pins}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L760)

##### `HUB_PINS` — Summary
Every Pin That Many Use choice, in the order the control offers them, the default first: folders since 2026-12-04,
the lever kept so that the owner has every card back until they have used folders as the default.

#### `DescriptionsZoomedOut` {#symbol-descriptionszoomedout}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L769)

##### `DescriptionsZoomedOut` — Summary
What a described row keeps of its description in the connections look: nothing; its first line where its name leaves
room, taking one line (the 2026-11-13 trial); or its first line on every described row, the name held to one line
and cut with an ellipsis at its end, or in its middle at a seam, where it does not fit (2026-11-15, after the owner's
"the only reason it doesn't look quite as good ... is because the symbol name itself is willing to wrap onto a new
line").

#### `DESCRIPTIONS_ZOOMED_OUT` {#symbol-descriptions_zoomed_out}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L772)

##### `DESCRIPTIONS_ZOOMED_OUT` — Summary
Every Descriptions Zoomed Out choice, in the order the control offers them; the first, first line where the name leaves room, is the default since 2026-11-24.

#### `ForceGraphTuning` {#symbol-forcegraphtuning}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L775)

##### `ForceGraphTuning` — Summary
The 3D Local Map's packing and stable visual encodings, shared with the headless layout lab.

#### `PathDestination` {#symbol-pathdestination}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L898)

##### `PathDestination` — Summary
The end of a path a person asked for: a file, perhaps one symbol of it, or a directory. The path starts at the newest pin (2026-10-14).

#### `InspectionTarget` {#symbol-inspectiontarget}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L903)

##### `InspectionTarget` — Summary
The evidence explicitly open in the reader, independent of the Local Map subject and its pins.

#### `DiscoveryTarget` {#symbol-discoverytarget}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L910)

##### `DiscoveryTarget` — Summary
The latest discovery remains in the map after its evidence closes; a new discovery replaces it and Pin keeps it.

#### `ExplorerState` {#symbol-explorerstate}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L916)

##### `ExplorerState` — Summary
Root state object for the Explorer client, managed by
`persistence/local-storage.ts` and consumed by every view.

#### `TestCoverageMap` {#symbol-testcoveragemap}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L953)

##### `TestCoverageMap` — Summary
Map from implementation file path → covering test node(s).

#### `DocBackingEntry` {#symbol-docbackingentry}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L956)

##### `DocBackingEntry` — Summary
A hand-authored document linked to or citing a source file, for the 2D documented card's mark (2026-11-25; its edge since 2026-11-27).

#### `DocCoverageMap` {#symbol-doccoveragemap}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/types.ts#L962)

##### `DocCoverageMap` — Summary
Map from source file path → related/citing document entries.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.UNSUPPORTED_ARCHETYPE`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-unsupported_archetype)
- [`palette.BackingMarks`](./palette.ts.mdmd.md#symbol-backingmarks) (type-only)
- [`palette.PaletteName`](./palette.ts.mdmd.md#symbol-palettename) (type-only)
- [`reading-state.ReadingChoice`](./reading-state.ts.mdmd.md#symbol-readingchoice) (type-only)
- [`pin-state.PinSet`](./views/pin-state.ts.mdmd.md#symbol-pinset) (type-only)
- [`types.ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../../layer-3/architectural-decisions.mdmd.md)
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../../../layer-3/change-over-time.mdmd.md)
- [`.mdmd/layer-3/live-documentation-explorer.mdmd.md`](../../../../../layer-3/live-documentation-explorer.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

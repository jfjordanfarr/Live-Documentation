# `packages/explorer/src/client/panels/tuning.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/panels/tuning.ts`
- Generated At: 2026-12-04T15:48:47.799Z

## Authored
### Purpose

Connects the Local Map’s shared packing presets and advanced geometry controls to state, persistence, sharing and the appropriate renderer.

### Notes

- Extracted from client/index.ts during Dev Day 50 (12/19). The `initTuningPanel()` function binds DOM controls to state mutations, and `syncTuningControlsFromState()` ensures UI reflects persisted preferences.
- Click Behavior and Visual checkbox sections removed in [Dev Day 83](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/03/2026-03-27/2026-03-27.1.md) as dead code after the Membrane Map replaced those interactions.
- CSS variable `--local-column-gap` is set on `document.documentElement` (not `.local-layout`) so it cascades to the Local Map container.
- The Symbol Order select (2026-10-05) holds the owner's three strategies for a card's rows, layout, alphabetical and order of appearance; it changes the layout rather than only the wires, so the Local Map re-renders on change and the choice persists with the rest of the tuning.
- The laces' dials (2026-10-06: Lace Reach, Lace Curl, Lace Width, beside the taper; a Lace Inset dial of the same day was retired on 2026-10-07, when the laces became cut by the card's edge) change a drawing, not the layout, so each redraws the Local Map's wires as it moves through `wireSlider`; the owner asked for the self-references' shape to be tuned by eye in the panel until it is distinct from a connector wire and reads as a wire pulled taut ([Turn 13](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-13)).
- The Move slider and the Hold Still select (2026-10-07) set `moveMs` and `holdStill` and persist them; neither redraws anything, since both take effect at the next change of picture. As with every slider, syncing the panel from state writes the slider's value back, so a stored `moveMs` beyond the slider's 1,200 ms comes back as 1,200.
- The Order Starts, Search Starts and Search Patience sliders (2026-10-07) each re-render the view, since they change which picture is drawn and searched.
- The Churn Cost slider (2026-10-07, later in the day) sets `churnCost` and re-renders the view like the search's other dials, so the owner can price a swapped pair at nothing and watch; Order Starts' default fell to 2 the same day.
- Two sliders since 2026-10-07, Membrane Evenness and Row Levelness, wired like Churn Cost: the picture re-renders as they move.
- Gravity and Repulsion Reach (2026-10-17) join the 3D packing sliders, persisted and shared like them; a change reconfigures the forces and reheats the picture as the other 3D sliders do ([the October 17 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-5)).
- Approximation (2026-10-28) joins the 3D sliders as `tuning-force-approximation`, persisted and shared like them: how far the repulsion may be approximated, zero the exact sum. Like the other force sliders it is in the settings that rebuild the field, so a change unfolds the picture at full strength.
- Update Energy (2026-10-18, ticket C2 of [the change-over-time plan](../../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions)) is wired like the other 3D sliders and re-renders the view as they do, but it changes no force: the 3D view leaves it out of the settings that reheat the picture, so moving it stirs nothing, and the value takes effect at the next change of what is shown.
- Every control's help (2026-10-30) comes from the table in [tuning-levers.ts](tuning-levers.ts.mdmd.md): `describeTuningControls` writes each sentence into the control's and its label's `title` and into a visually hidden element after the label that the control names by `aria-describedby`. The element stands outside the label so that the sentence does not join the control's accessible name, which the browser computes from the label's text.

The shared Compact/Relaxed selector applies both representations’ packing values. Manual packing changes read as Custom; coupling and size controls survive preset selection. The active perspective’s advanced group opens on a perspective change while either group remains available manually. The returned sync callback keeps controls accurate after navigation. Layout settings can be exported as JSON; the application persists and shares changes and takes over any unfinished camera fit before re-layout. This supports [the shared-preset design](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-6--shared-presets-and-advanced-tuning-approved-for-implementation).

The History group (2026-10-18, ticket C4 of [the change-over-time plan](../../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions) and its C14): the axis and the ticks as selects and the play rate as a slider, under the 3D controls, since the history is the 3D Local Map's; a change of the axis or the ticks redraws the scrubber through the view's render, and the picture itself does not change.
- Spring Strength (`tuning-force-link-strength`, 2026-10-18) is wired like the other 3D sliders and reheats the picture as a change of the forces, since it is one: the owner's ask to tune the pull between connected neighbours by eye ([Turn 7](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-7)).

- Tether (`tuning-force-tether`, 2026-10-21) is wired like the other 3D sliders and, being a force, builds the field again and unfolds the picture; the owner asked to tune it by eye ([Turn 5](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-5)). Since that day a change of the forces unfolds the picture at full strength where it reheated it, and Update Energy is a constant strength.

Wire Thickness and the independent Node/Wire Zoom Resistance sliders are persisted and shared 3D appearance controls. Width scales every connector while keeping reference-count weighting and the citation/containment distinctions. Resistance spans perspective at zero, constant screen size at one and softened perspective between. The renderer excludes these controls from force settings, so adjustment redraws without disturbing the standing picture. The owner requested the thickness dial after the [October 24 visual comparison](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-24/2026-10-24.1.record.md#turn-7), then [continuous resistance](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-24/2026-10-24.1.record.md#turn-11) after judging the invariant endpoints.

- Card Text (`tuning-card-text`, [2026-11-05](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-4)) is a select like Hold Still; because the composition changes every card's drawing and box, a change re-renders the 2D view as the search sliders do; Slot Lines (`tuning-slot-lines`, [Turn 6](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-6)) is such a slider.

- Text Resistance and Control Resistance ([Turn 9](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-9)) are sliders like Slot Lines; a change re-renders the 2D view, which re-applies the ladder's scales.

Since 2026-11-05 the Group Wrappers select in the 3D Layout's Discovery group sets `forceGraph.groupWrappers` and draws the 3D view again at once ([the experiment](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)).

Name Growth ([Turn 11](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11)) is a slider like Text Resistance; a change re-renders the 2D view, which re-applies the ladder's scales.

Since 2026-11-05 the panel wires the Shell Depth slider to `forceGraph.shellDepth`.

Opened Directory joined the 2D layout group on 2026-11-12, the switch of the directory flow trial; changing it re-renders the 2D map, since it changes which cards are ranked and which lines are drawn.

Since 2026-11-15 ([November 15, Turn 1](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) Skin's Shape and Cells' Colour stand under Closed Directory and are shown only while the skin with cells is chosen.

Descriptions Zoomed Out joined the 2D layout group on 2026-11-15 ([Turn 1 of the November 15 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)); changing it re-renders the 2D map, since the card reading decides at render which rows keep a line and which names are cut.

Since 2026-11-18 the 3D layout's Discovery group holds Beyond the Hops, Everything or Next step, a trial of what stands past the hops with the wrappers on ([Turn 10 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-10)).

Since 2026-11-29 the panel's change callback is told when a change is Reset to defaults or its taking back (`TuningReset`), since a reset is the reader's act on every setting, which the page's bookkeeping of their own settings cannot find by comparing the screen before and after: a setting a link holds at its default does not move when reset ([Turn 5 of the November 29 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#turn-5), `persistence/own-settings.ts`).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TuningChangeCallback` {#symbol-tuningchangecallback}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/panels/tuning.ts#L17)
- Parameters: `reset`: [`TuningReset`](./tuning-reset.ts.mdmd.md#symbol-tuningreset)

##### `TuningChangeCallback` — Summary
Callback for when tuning values change; told the press when the change is Reset to defaults or its taking back.

#### `RenderCallback` {#symbol-rendercallback}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/panels/tuning.ts#L20)

##### `RenderCallback` — Summary
Callback for when the current view needs to re-render

#### `TuningPanelConfig` {#symbol-tuningpanelconfig}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/tuning.ts#L23)

##### `TuningPanelConfig` — Summary
Tuning panel configuration

#### `initTuningPanel` {#symbol-inittuningpanel}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/tuning.ts#L37)
- Parameters: `config`: [`TuningPanelConfig`](#symbol-tuningpanelconfig)

##### `initTuningPanel` — Summary
Initialize the tuning panel with all slider and checkbox controls.

#### `withholdThreeDLayout` {#symbol-withholdthreedlayout}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/tuning.ts#L746)

##### `withholdThreeDLayout` — Summary
Where the browser cannot draw 3D (2026-11-21), the 3D layout's group is not offered, as the 3D control is not: its
levers would change a picture this browser never shows. The group stays where it stands, closed, its heading a focus
stop marked `aria-disabled` whose tooltip and description say why, and a press on it opens nothing. Its stored values
are left as they are, for the browser that draws 3D. The History group, also kept for 3D before 2026-11-19, drives the
scrubber both maps share and stays offered. The group is found by the lever it holds, the 3D map's Hops Shown. Called
once, when the browser is known to refuse WebGL, which may be after the page's first picture (`index.ts`).

#### `withholdFirstCommitOrder` {#symbol-withholdfirstcommitorder}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/tuning.ts#L762)

##### `withholdFirstCommitOrder` — Summary
Where the bundle carries no history (2026-11-22), the scan trial's first-commit order is not offered, since only a
history says when each file was first committed: the choice stays in its list, disabled, and the lever's tooltip and
description say why, as the 3D control does where the browser refuses WebGL. A stored choice of it is left as it is.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dom.applyBackingMarks`](../dom.ts.mdmd.md#symbol-applybackingmarks)
- [`dom.applyMarbles`](../dom.ts.mdmd.md#symbol-applymarbles)
- [`dom.applyPalette`](../dom.ts.mdmd.md#symbol-applypalette)
- [`layout-presets.layoutSettingsOf`](../layout-presets.ts.mdmd.md#symbol-layoutsettingsof)
- [`palette.DEFAULT_PALETTE`](../palette.ts.mdmd.md#symbol-default_palette)
- [`palette.isPaletteName`](../palette.ts.mdmd.md#symbol-ispalettename)
- [`tuning-levers.TUNING_HELP`](./tuning-levers.ts.mdmd.md#symbol-tuning_help)
- [`tuning-levers.tuningHelpId`](./tuning-levers.ts.mdmd.md#symbol-tuninghelpid)
- [`tuning-levers.whyFewestHops`](./tuning-levers.ts.mdmd.md#symbol-whyfewesthops)
- [`tuning-reset.TuningReset`](./tuning-reset.ts.mdmd.md#symbol-tuningreset) (type-only)
- [`tuning-reset.initTuningReset`](./tuning-reset.ts.mdmd.md#symbol-inittuningreset)
- [`types.ARRIVALS`](../types.ts.mdmd.md#symbol-arrivals)
- [`types.ARRIVAL_WAITS`](../types.ts.mdmd.md#symbol-arrival_waits)
- [`types.BACKING_MARKS`](../types.ts.mdmd.md#symbol-backing_marks)
- [`types.BEYOND_HOPS`](../types.ts.mdmd.md#symbol-beyond_hops)
- [`types.CHANGE_EMPHASES`](../types.ts.mdmd.md#symbol-change_emphases)
- [`types.CLOSED_CELL_COLOURS`](../types.ts.mdmd.md#symbol-closed_cell_colours)
- [`types.CLOSED_DIRECTORY_LOOKS`](../types.ts.mdmd.md#symbol-closed_directory_looks)
- [`types.CLOSED_DIRECTORY_SHAPES`](../types.ts.mdmd.md#symbol-closed_directory_shapes)
- [`types.CUT_COUNTED`](../types.ts.mdmd.md#symbol-cut_counted)
- [`types.DESCRIPTIONS_ZOOMED_OUT`](../types.ts.mdmd.md#symbol-descriptions_zoomed_out)
- [`types.DIRECTION_MARKS`](../types.ts.mdmd.md#symbol-direction_marks)
- [`types.DIRECTORY_LAYOUTS`](../types.ts.mdmd.md#symbol-directory_layouts)
- [`types.ExplorerState`](../types.ts.mdmd.md#symbol-explorerstate) (type-only)
- [`types.FLOW_ANCESTORS`](../types.ts.mdmd.md#symbol-flow_ancestors)
- [`types.FRAME_CHOICES`](../types.ts.mdmd.md#symbol-frame_choices)
- [`types.FRAMINGS`](../types.ts.mdmd.md#symbol-framings)
- [`types.FrameChoice`](../types.ts.mdmd.md#symbol-framechoice) (type-only)
- [`types.GROUP_WRAPPERS`](../types.ts.mdmd.md#symbol-group_wrappers)
- [`types.HIDDEN_FILES_LOOKS`](../types.ts.mdmd.md#symbol-hidden_files_looks)
- [`types.HUB_PINS`](../types.ts.mdmd.md#symbol-hub_pins)
- [`types.MARBLE_CHOICES`](../types.ts.mdmd.md#symbol-marble_choices)
- [`types.MIRROR_TURNS`](../types.ts.mdmd.md#symbol-mirror_turns)
- [`types.MOVE_CLOCKS`](../types.ts.mdmd.md#symbol-move_clocks)
- [`types.OVERVIEW_FILES`](../types.ts.mdmd.md#symbol-overview_files)
- [`types.SCAN_GROWTHS`](../types.ts.mdmd.md#symbol-scan_growths)
- [`types.SCAN_PACES`](../types.ts.mdmd.md#symbol-scan_paces)
- [`types.STEPS`](../types.ts.mdmd.md#symbol-steps)
- [`types.STRUCTURE_LINES`](../types.ts.mdmd.md#symbol-structure_lines)
- [`types.STRUCTURE_MEMBERS`](../types.ts.mdmd.md#symbol-structure_members)
- [`types.UNCONNECTED_ROWS`](../types.ts.mdmd.md#symbol-unconnected_rows)
- [`types.WAY_DOWNS`](../types.ts.mdmd.md#symbol-way_downs)
- [`types.WHILE_MOVING`](../types.ts.mdmd.md#symbol-while_moving)
- [`types.WIRE_ANSWERS`](../types.ts.mdmd.md#symbol-wire_answers)
- [`forceGraphScope.hopsDrawn`](../views/forceGraphScope.ts.mdmd.md#symbol-hopsdrawn)
- [`forceGraphScope.leastHopsDrawn`](../views/forceGraphScope.ts.mdmd.md#symbol-leasthopsdrawn)
- [`template.export-layout-settings`](../../shared/template.html.mdmd.md#symbol-export-layout-settings)
- [`template.tuning-arrival`](../../shared/template.html.mdmd.md#symbol-tuning-arrival)
- [`template.tuning-arrival-rest`](../../shared/template.html.mdmd.md#symbol-tuning-arrival-rest)
- [`template.tuning-arrival-rest-value`](../../shared/template.html.mdmd.md#symbol-tuning-arrival-rest-value)
- [`template.tuning-arrival-waits`](../../shared/template.html.mdmd.md#symbol-tuning-arrival-waits)
- [`template.tuning-backing-marks`](../../shared/template.html.mdmd.md#symbol-tuning-backing-marks)
- [`template.tuning-card-text`](../../shared/template.html.mdmd.md#symbol-tuning-card-text)
- [`template.tuning-churn-cost`](../../shared/template.html.mdmd.md#symbol-tuning-churn-cost)
- [`template.tuning-closed-cells`](../../shared/template.html.mdmd.md#symbol-tuning-closed-cells)
- [`template.tuning-closed-directory`](../../shared/template.html.mdmd.md#symbol-tuning-closed-directory)
- [`template.tuning-closed-shape`](../../shared/template.html.mdmd.md#symbol-tuning-closed-shape)
- [`template.tuning-column-gap`](../../shared/template.html.mdmd.md#symbol-tuning-column-gap)
- [`template.tuning-control-resistance`](../../shared/template.html.mdmd.md#symbol-tuning-control-resistance)
- [`template.tuning-cut-counted`](../../shared/template.html.mdmd.md#symbol-tuning-cut-counted)
- [`template.tuning-descriptions-zoomed-out`](../../shared/template.html.mdmd.md#symbol-tuning-descriptions-zoomed-out)
- [`template.tuning-direction-marks`](../../shared/template.html.mdmd.md#symbol-tuning-direction-marks)
- [`template.tuning-directory-layout`](../../shared/template.html.mdmd.md#symbol-tuning-directory-layout)
- [`template.tuning-flow-ancestors`](../../shared/template.html.mdmd.md#symbol-tuning-flow-ancestors)
- [`template.tuning-force-beyond-hops`](../../shared/template.html.mdmd.md#symbol-tuning-force-beyond-hops)
- [`template.tuning-force-group-wrappers`](../../shared/template.html.mdmd.md#symbol-tuning-force-group-wrappers)
- [`template.tuning-force-hops`](../../shared/template.html.mdmd.md#symbol-tuning-force-hops)
- [`template.tuning-force-scan-growth`](../../shared/template.html.mdmd.md#symbol-tuning-force-scan-growth)
- [`template.tuning-force-scan-pace`](../../shared/template.html.mdmd.md#symbol-tuning-force-scan-pace)
- [`template.tuning-force-structure-lines`](../../shared/template.html.mdmd.md#symbol-tuning-force-structure-lines)
- [`template.tuning-force-structure-members`](../../shared/template.html.mdmd.md#symbol-tuning-force-structure-members)
- [`template.tuning-frame`](../../shared/template.html.mdmd.md#symbol-tuning-frame)
- [`template.tuning-framing`](../../shared/template.html.mdmd.md#symbol-tuning-framing)
- [`template.tuning-hidden-files`](../../shared/template.html.mdmd.md#symbol-tuning-hidden-files)
- [`template.tuning-history-axis`](../../shared/template.html.mdmd.md#symbol-tuning-history-axis)
- [`template.tuning-history-change-emphasis`](../../shared/template.html.mdmd.md#symbol-tuning-history-change-emphasis)
- [`template.tuning-history-granularity`](../../shared/template.html.mdmd.md#symbol-tuning-history-granularity)
- [`template.tuning-history-play-rate`](../../shared/template.html.mdmd.md#symbol-tuning-history-play-rate)
- [`template.tuning-history-play-rate-value`](../../shared/template.html.mdmd.md#symbol-tuning-history-play-rate-value)
- [`template.tuning-hold-still`](../../shared/template.html.mdmd.md#symbol-tuning-hold-still)
- [`template.tuning-hover-dim-connections`](../../shared/template.html.mdmd.md#symbol-tuning-hover-dim-connections)
- [`template.tuning-hover-dim-symbols`](../../shared/template.html.mdmd.md#symbol-tuning-hover-dim-symbols)
- [`template.tuning-hub-pins`](../../shared/template.html.mdmd.md#symbol-tuning-hub-pins)
- [`template.tuning-lace-curl`](../../shared/template.html.mdmd.md#symbol-tuning-lace-curl)
- [`template.tuning-lace-reach`](../../shared/template.html.mdmd.md#symbol-tuning-lace-reach)
- [`template.tuning-lace-width`](../../shared/template.html.mdmd.md#symbol-tuning-lace-width)
- [`template.tuning-marbles`](../../shared/template.html.mdmd.md#symbol-tuning-marbles)
- [`template.tuning-membrane-evenness`](../../shared/template.html.mdmd.md#symbol-tuning-membrane-evenness)
- [`template.tuning-membrane-simplicity`](../../shared/template.html.mdmd.md#symbol-tuning-membrane-simplicity)
- [`template.tuning-mirror-turn`](../../shared/template.html.mdmd.md#symbol-tuning-mirror-turn)
- [`template.tuning-move-clock`](../../shared/template.html.mdmd.md#symbol-tuning-move-clock)
- [`template.tuning-move-ms`](../../shared/template.html.mdmd.md#symbol-tuning-move-ms)
- [`template.tuning-move-ms-value`](../../shared/template.html.mdmd.md#symbol-tuning-move-ms-value)
- [`template.tuning-name-growth`](../../shared/template.html.mdmd.md#symbol-tuning-name-growth)
- [`template.tuning-order-starts`](../../shared/template.html.mdmd.md#symbol-tuning-order-starts)
- [`template.tuning-overview-files`](../../shared/template.html.mdmd.md#symbol-tuning-overview-files)
- [`template.tuning-palette`](../../shared/template.html.mdmd.md#symbol-tuning-palette)
- [`template.tuning-return-cost`](../../shared/template.html.mdmd.md#symbol-tuning-return-cost)
- [`template.tuning-row-levelness`](../../shared/template.html.mdmd.md#symbol-tuning-row-levelness)
- [`template.tuning-search-least-gain`](../../shared/template.html.mdmd.md#symbol-tuning-search-least-gain)
- [`template.tuning-search-patience`](../../shared/template.html.mdmd.md#symbol-tuning-search-patience)
- [`template.tuning-search-starts`](../../shared/template.html.mdmd.md#symbol-tuning-search-starts)
- [`template.tuning-self-loop-taper`](../../shared/template.html.mdmd.md#symbol-tuning-self-loop-taper)
- [`template.tuning-slot-lines`](../../shared/template.html.mdmd.md#symbol-tuning-slot-lines)
- [`template.tuning-step`](../../shared/template.html.mdmd.md#symbol-tuning-step)
- [`template.tuning-stub-factor`](../../shared/template.html.mdmd.md#symbol-tuning-stub-factor)
- [`template.tuning-stub-max-offset`](../../shared/template.html.mdmd.md#symbol-tuning-stub-max-offset)
- [`template.tuning-stub-min`](../../shared/template.html.mdmd.md#symbol-tuning-stub-min)
- [`template.tuning-symbol-order`](../../shared/template.html.mdmd.md#symbol-tuning-symbol-order)
- [`template.tuning-text-resistance`](../../shared/template.html.mdmd.md#symbol-tuning-text-resistance)
- [`template.tuning-unconnected`](../../shared/template.html.mdmd.md#symbol-tuning-unconnected)
- [`template.tuning-vertical-offset`](../../shared/template.html.mdmd.md#symbol-tuning-vertical-offset)
- [`template.tuning-way-down`](../../shared/template.html.mdmd.md#symbol-tuning-way-down)
- [`template.tuning-while-moving`](../../shared/template.html.mdmd.md#symbol-tuning-while-moving)
- [`template.tuning-wire-answers`](../../shared/template.html.mdmd.md#symbol-tuning-wire-answers)
- [`template.tuning-zoom-looks`](../../shared/template.html.mdmd.md#symbol-tuning-zoom-looks)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../../../../layer-3/change-over-time.mdmd.md)
- [`.mdmd/layer-3/live-documentation-explorer.mdmd.md`](../../../../../../layer-3/live-documentation-explorer.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

# `packages/explorer/src/shared/template.html`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/shared/template.html`
- Generated At: 2026-12-05T22:18:48.044Z

## Authored
### Purpose

The single-page HTML shell for the Live Docs Explorer static site. Defines the full DOM skeleton — sidebar, the search bar, Knowledge Sources, World Map, and the Local Map’s 2D/3D containers with the path's report, detail panel, and all interactive controls. Every `id` attribute in this file constitutes the Explorer's public DOM API; client TypeScript modules bind to these ids via `getElementById()` at startup.

### Notes

- The Changed Files choice marks Dim as selected before the tuning is applied, since Dim is the default from November 15, 2026 ([Turn 4 of that day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-4)).
- Created [2025-11-22](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-24.SUMMARIZED.md) as part of the initial Explorer server scaffolding (`f1e2dec0`).
- Relocated from `server/template.html` to `shared/template.html` on [2026-03-09](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/03/2026-03-09/2026-03-09.1.md) during the server retirement that consolidated all Explorer build-time utilities into the `shared/` module.
- Its first element after the charset is the page's Content-Security-Policy (2026-10-21, [Turn 12 of the October 20 session](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-12)): the page loads only its own script, styles, images and fonts and asks only its own site for data, so no doc, address or later code can make it reach another. Styles may also be inline, because three of the 3D view's libraries inject their own stylesheets; a style can neither run script nor, under the rest of the policy, fetch. The policy is a `<meta>` because a static bundle has no server to send it as a header, and so it cannot carry `frame-ancestors`. The controls carry no `onclick`: `index.ts` wires them with listeners. [The no-network spec](../../../../tests/e2e/no-network.spec.ts.mdmd.md) holds it.
- Its `id` attributes are extracted as public symbols by the HTML adapter ([html.ts](../../../engine/src/live-docs/adapters/html.ts.mdmd.md)), enabling Live Documentation to track which client modules depend on which DOM elements.
- The Local Map legend has separate 2D and spatial keys. The first retains offer/use meanings; the spatial key is populated from the filtered graph's actual file kinds and wire encodings during the [October 24 Connections review](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-24/2026-10-24.1.record.md#turn-12). Neither key is shown in another view. Since 2026-11-16 ([Turn 10 of the November 15 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-10)) a row of the 2D key is a sample and at most two words, its sentence in its `title` and `aria-description`: the roles' one row (*Offers*, a wire between an offering and a using dot, *Uses*) where there were four, *Test-backed*, *References* at the overview look, and `local-legend-kinds`, one line, which [spatial-legend.ts](../client/panels/spatial-legend.ts.mdmd.md) fills while a closed directory's coloured cells are on screen. Deleting that line leaves the 2D key without a kinds row, which is the owner's open choice.
- The search bar (2026-10-14, [Turn 6](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-6)): `search-subject` with its results, and `search-destination-field` with the map marker, `search-destination`, its clear button and its results, at the top of `main`, which is a column with the views in `views` under the bar; the Ctrl+P dialog (`omnisearch`) and the sidebar's Search button, and the FROM/TO toolbar (`pathfind-toolbar` and its fields, dropdowns and buttons), are gone. The path's report (`path-report`) sits between the search bar and `views`, shared by the two Local Map surfaces under the [October 23 remediation](../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#remediation-work). It contains the live status `pathfind-status` and the ordered file list `pathfind-path`; the application hides the report outside Local Map while retaining the question.
- The pathfinder's status (`pathfind-status`) is a line of its own under the input row since [Turn 10 of 2026-10-01](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/2026-10-01.1.record.md#turn-10), because it can hold a sentence and a link (the reverse question offered when a path runs against the map's direction).
- The Tuning section's Local Map subsection gained the laces' sliders on 2026-10-06 (`tuning-lace-reach`, `tuning-lace-curl`, `tuning-lace-width`), beside the taper now labelled Lace Taper, each with a title saying what it moves ([Turn 13](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-13)); a `tuning-lace-inset` slider of the same day was removed on 2026-10-07, when the laces became cut by the card's edge, and the reach's title now says it is measured from that edge.
- Click Behavior and Visual tuning subsections removed in [Dev Day 83](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/03/2026-03-27/2026-03-27.1.md) as dead code — their checkbox controls were eliminated along with the corresponding `ClickBehaviorTuning`/`VisualTuning` type interfaces.
- The Local Map subsection gained the Move slider (`tuning-move-ms`, 0 to 1,200 ms by 50) and the Hold Still select (`tuning-hold-still`: the last clicked card, or the last clicked or hovered) on 2026-10-07, for the animated re-layout.
- The Local Map subsection gained the Order Starts slider (`tuning-order-starts`, 0 to 16) and the continuing search's Search Starts (`tuning-search-starts`, 0 to 128, zero off) and Search Patience (`tuning-search-patience`, 1 to 32) on 2026-10-07.
- The Local Map subsection gained the Churn Cost slider (`tuning-churn-cost`, 0 to 400 by 10) later on 2026-10-07, and the Order Starts slider's default fell to 2.
- The Membrane Evenness and Row Levelness sliders (2026-10-07) stand after Column Gap in the Local Map group, 0 to 5 by a quarter, evenness at 1 by default.
- The 3D Layout group gained Approximation (`tuning-force-approximation`, 0 to 1.5 by 0.05, zero the exact sum over every pair) after Repulsion Reach on 2026-10-28, the opening ratio of the octree sum that keeps a large picture quick, with a title saying that larger is faster and less exact.
- The 3D Layout group gained Gravity (`tuning-force-gravity`, 0 to 0.3 by 0.005) and Repulsion Reach (`tuning-force-charge-range`, 0 to 1,000 by 10, zero unbounded) on 2026-10-17, so that the owner can "toy around with how to keep things from wiggling around too much too quickly" by hand ([the October 17 session](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-3)).
- The same group gained Update Energy (`tuning-force-update-energy`, 0 to 1 by 0.01, 0.1 by default) on 2026-10-18 for ticket C2 of [the change-over-time plan](../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions): how much a change to what is shown stirs the picture, the full reheat at 1, placement alone at 0, with a title that says so; the three settings the plan named are three places on one slider, as the owner asked for options to taste rather than a choice made for them.

Tuning's History group (2026-10-18, the plan's C4 and C14): the scrubber's axis, its ticks and the play rate, shown with the 3D groups.
- The 3D group gained Spring Strength (`tuning-force-link-strength`, 0 to 2 by 0.05, 1 by default) on 2026-10-18, with a title that says what one and zero mean, so that the owner can tune the pull between connected neighbours by eye beside Gravity and Repulsion Reach ([Turn 7](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-7)).
- The Gravity and Spring Strength sliders start at 0.01 and 0.25 since the evening of 2026-10-18, the owner's settings by eye ([Turn 9](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-9)).

- Since 2026-10-21 Update Energy defaults to 1, a constant strength rather than a reheat's alpha, and its title says a fraction moves the picture more gently and for longer; Tether (`tuning-force-tether`, 0 to 0.1 by 0.001, 0.01 by default) stands beside it, titled for what it holds ([Turn 5](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-5)).

- Since 2026-10-30 ([Turn 3 of the October 30 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)) each search field is followed by a hidden span where, while a moment of the history is shown, the bar says that its thing does not stand there.
- Since 2026-11-05 the 3D Layout's Discovery group holds the Group Wrappers select beside Hops Shown, initially Off by default ([the experiment](../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)).

- Since [2026-11-05](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-4) Card Text stands under 2D Layout after Hold Still: a description opens on a tap and the card grows, or every symbol has the same fixed slot cut with an ellipsis; the two compositions the owner asked to compare on the same bundle before choosing. Slot Lines, 1 to 4 and 2 by default, follows it ([Turn 6](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-6)).

- Text Resistance (0 to 1, initially 0.8) and Control Resistance (0 to 1, 1) follow Slot Lines under 2D Layout ([Turn 9](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-9)), the card ladder's two levers; Text Resistance also starts at 1 since [Turn 11](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11). The introduction's inventory stood at 52.

Name Growth (`tuning-name-growth`, 1 to 3 by tenths, 1.5) joined the 2D Layout group on [Turn 11](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11) beside Text Resistance, whose default became 1; Card Text's first and selected option is now the fixed-slot composition.

Since 2026-11-05 Discovery holds a Shell Depth slider (1 to 6, default 2) after Group Wrappers.

Since November 8, 2026, the literal initial controls agree with `getDefaultTuning`: Group Wrappers selects Skin and Hops Shown starts at 1, with its readout at 1. This makes the owner's [November 7 choice, Turn 2](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/Summarized/2026-11-07.1.SUMMARIZED.md#turn-2) visible before the client synchronizes saved/shared settings; explicit restoration still takes precedence.
- Since 2026-11-12 the page loads `static/index.js` as a classic deferred script (`<script defer>`) instead of a module, so that a page opened as a file still runs it and can say that it must be served; a module script is refused to such a page. The policy is unchanged.
- Since 2026-11-12 `#views` begins with `#explorer-loading`, the wordless loading sign (`role="status"`, named "Loading", an inline drawing of three dots), which the client removes before the first view draws or a refusal shows ([the round's evidence](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/world-map-repairs/README.md)).

- Since 2026-11-15 ([Turn 1 of the November 15 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) the 2D layout group has `#tuning-descriptions-zoomed-out`, a select of four values: Hidden, the first line where the name leaves room, and the first line always with the name cut at its end or in its middle.

Since 2026-11-18 the 3D layout's Discovery group holds Beyond the Hops, Everything or Next step, a trial of what stands past the hops with the wrappers on ([Turn 10 of the November 18 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-10)).

Since 2026-11-18 ([Turn 13 of the November 17 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#turn-13)) Marbles lists On first and selected, and Hidden Files lists Cells under name first and selected, then Cells beside name and Count, the new defaults in the order of their lists in `types.ts`.

Since 2026-11-19 ([Turn 14 of the November 18 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14); [the pictures and measures](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Screenshots/shell-accessibility/README.md)) the page has its landmarks: `#main` is a `<main>`, the three views' buttons stand in `<nav aria-label="Views">`, and a skip link, "Skip to the map", is the first stop of the keyboard, shown only while focused (WCAG 2.2 SC 1.3.1 and 2.4.1). `#page-status` is the page's one polite status region ([announce.ts](../client/announce.ts.mdmd.md)). The zoom buttons carry tooltips, the loading line ends in `…`, and the policy's comment gives today's reason for inline styles: the Explorer's own style attributes, since the 3D libraries that injected stylesheets left on 2026-10-29.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `context-bar` {#symbol-context-bar}
- Type: variable

#### `context-name` {#symbol-context-name}
- Type: variable

#### `controls` {#symbol-controls}
- Type: variable

#### `detail-body` {#symbol-detail-body}
- Type: variable

#### `detail-close` {#symbol-detail-close}
- Type: variable

#### `detail-panel` {#symbol-detail-panel}
- Type: variable

#### `detail-title` {#symbol-detail-title}
- Type: variable

#### `download-doc-btn` {#symbol-download-doc-btn}
- Type: variable

#### `explorer-loading` {#symbol-explorer-loading}
- Type: variable

#### `export-layout-settings` {#symbol-export-layout-settings}
- Type: variable

#### `filter-toggle-assets` {#symbol-filter-toggle-assets}
- Type: variable

#### `filter-toggle-citing-docs` {#symbol-filter-toggle-citing-docs}
- Type: variable

#### `filter-toggle-code` {#symbol-filter-toggle-code}
- Type: variable

#### `filter-toggle-related-docs` {#symbol-filter-toggle-related-docs}
- Type: variable

#### `filter-toggle-tests` {#symbol-filter-toggle-tests}
- Type: variable

#### `filter-toggle-unsupported` {#symbol-filter-toggle-unsupported}
- Type: variable

#### `filter-toggle-unsupported-label` {#symbol-filter-toggle-unsupported-label}
- Type: variable

#### `graph-svg` {#symbol-graph-svg}
- Type: variable

#### `history-back` {#symbol-history-back}
- Type: variable

#### `history-forward` {#symbol-history-forward}
- Type: variable

#### `local-legend` {#symbol-local-legend}
- Type: variable

#### `local-legend-kinds` {#symbol-local-legend-kinds}
- Type: variable

#### `main` {#symbol-main}
- Type: variable

#### `map-connections` {#symbol-map-connections}
- Type: variable

#### `map-container` {#symbol-map-container}
- Type: variable

#### `map-legend` {#symbol-map-legend}
- Type: variable

#### `map-legend-title` {#symbol-map-legend-title}
- Type: variable

#### `map-viewport` {#symbol-map-viewport}
- Type: variable

#### `page-status` {#symbol-page-status}
- Type: variable

#### `path-report` {#symbol-path-report}
- Type: variable

#### `pathfind-path` {#symbol-pathfind-path}
- Type: variable

#### `pathfind-status` {#symbol-pathfind-status}
- Type: variable

#### `reader-back` {#symbol-reader-back}
- Type: variable

#### `reader-forward` {#symbol-reader-forward}
- Type: variable

#### `search-bar` {#symbol-search-bar}
- Type: variable

#### `search-destination` {#symbol-search-destination}
- Type: variable

#### `search-destination-absence` {#symbol-search-destination-absence}
- Type: variable

#### `search-destination-clear` {#symbol-search-destination-clear}
- Type: variable

#### `search-destination-field` {#symbol-search-destination-field}
- Type: variable

#### `search-destination-results` {#symbol-search-destination-results}
- Type: variable

#### `search-subject` {#symbol-search-subject}
- Type: variable

#### `search-subject-absence` {#symbol-search-subject-absence}
- Type: variable

#### `search-subject-field` {#symbol-search-subject-field}
- Type: variable

#### `search-subject-results` {#symbol-search-subject-results}
- Type: variable

#### `sidebar` {#symbol-sidebar}
- Type: variable

#### `sidebar-toggle` {#symbol-sidebar-toggle}
- Type: variable

#### `sources-container` {#symbol-sources-container}
- Type: variable

#### `spatial-legend` {#symbol-spatial-legend}
- Type: variable

#### `stats-line` {#symbol-stats-line}
- Type: variable

#### `tuning-arrival` {#symbol-tuning-arrival}
- Type: variable

#### `tuning-arrival-rest` {#symbol-tuning-arrival-rest}
- Type: variable

#### `tuning-arrival-rest-value` {#symbol-tuning-arrival-rest-value}
- Type: variable

#### `tuning-arrival-waits` {#symbol-tuning-arrival-waits}
- Type: variable

#### `tuning-backing-marks` {#symbol-tuning-backing-marks}
- Type: variable

#### `tuning-band-gap` {#symbol-tuning-band-gap}
- Type: variable

#### `tuning-band-gap-value` {#symbol-tuning-band-gap-value}
- Type: variable

#### `tuning-card-text` {#symbol-tuning-card-text}
- Type: variable

#### `tuning-changed` {#symbol-tuning-changed}
- Type: variable

#### `tuning-changed-count` {#symbol-tuning-changed-count}
- Type: variable

#### `tuning-changed-words` {#symbol-tuning-changed-words}
- Type: variable

#### `tuning-churn-cost` {#symbol-tuning-churn-cost}
- Type: variable

#### `tuning-churn-cost-value` {#symbol-tuning-churn-cost-value}
- Type: variable

#### `tuning-closed-cells` {#symbol-tuning-closed-cells}
- Type: variable

#### `tuning-closed-directory` {#symbol-tuning-closed-directory}
- Type: variable

#### `tuning-closed-shape` {#symbol-tuning-closed-shape}
- Type: variable

#### `tuning-column-gap` {#symbol-tuning-column-gap}
- Type: variable

#### `tuning-column-gap-value` {#symbol-tuning-column-gap-value}
- Type: variable

#### `tuning-control-resistance` {#symbol-tuning-control-resistance}
- Type: variable

#### `tuning-control-resistance-value` {#symbol-tuning-control-resistance-value}
- Type: variable

#### `tuning-cut-counted` {#symbol-tuning-cut-counted}
- Type: variable

#### `tuning-descriptions-zoomed-out` {#symbol-tuning-descriptions-zoomed-out}
- Type: variable

#### `tuning-direction-marks` {#symbol-tuning-direction-marks}
- Type: variable

#### `tuning-directory-layout` {#symbol-tuning-directory-layout}
- Type: variable

#### `tuning-flow-ancestors` {#symbol-tuning-flow-ancestors}
- Type: variable

#### `tuning-force-approximation` {#symbol-tuning-force-approximation}
- Type: variable

#### `tuning-force-approximation-value` {#symbol-tuning-force-approximation-value}
- Type: variable

#### `tuning-force-beyond-hops` {#symbol-tuning-force-beyond-hops}
- Type: variable

#### `tuning-force-charge` {#symbol-tuning-force-charge}
- Type: variable

#### `tuning-force-charge-range` {#symbol-tuning-force-charge-range}
- Type: variable

#### `tuning-force-charge-range-value` {#symbol-tuning-force-charge-range-value}
- Type: variable

#### `tuning-force-charge-value` {#symbol-tuning-force-charge-value}
- Type: variable

#### `tuning-force-cited-by-pull` {#symbol-tuning-force-cited-by-pull}
- Type: variable

#### `tuning-force-cited-by-pull-value` {#symbol-tuning-force-cited-by-pull-value}
- Type: variable

#### `tuning-force-collision-gap` {#symbol-tuning-force-collision-gap}
- Type: variable

#### `tuning-force-collision-gap-value` {#symbol-tuning-force-collision-gap-value}
- Type: variable

#### `tuning-force-component-separation` {#symbol-tuning-force-component-separation}
- Type: variable

#### `tuning-force-component-separation-value` {#symbol-tuning-force-component-separation-value}
- Type: variable

#### `tuning-force-coupling` {#symbol-tuning-force-coupling}
- Type: variable

#### `tuning-force-coupling-value` {#symbol-tuning-force-coupling-value}
- Type: variable

#### `tuning-force-gravity` {#symbol-tuning-force-gravity}
- Type: variable

#### `tuning-force-gravity-value` {#symbol-tuning-force-gravity-value}
- Type: variable

#### `tuning-force-group-wrappers` {#symbol-tuning-force-group-wrappers}
- Type: variable

#### `tuning-force-hops` {#symbol-tuning-force-hops}
- Type: variable

#### `tuning-force-hops-value` {#symbol-tuning-force-hops-value}
- Type: variable

#### `tuning-force-link-gap` {#symbol-tuning-force-link-gap}
- Type: variable

#### `tuning-force-link-gap-value` {#symbol-tuning-force-link-gap-value}
- Type: variable

#### `tuning-force-link-strength` {#symbol-tuning-force-link-strength}
- Type: variable

#### `tuning-force-link-strength-value` {#symbol-tuning-force-link-strength-value}
- Type: variable

#### `tuning-force-link-width` {#symbol-tuning-force-link-width}
- Type: variable

#### `tuning-force-link-width-value` {#symbol-tuning-force-link-width-value}
- Type: variable

#### `tuning-force-name-at` {#symbol-tuning-force-name-at}
- Type: variable

#### `tuning-force-name-at-value` {#symbol-tuning-force-name-at-value}
- Type: variable

#### `tuning-force-node-size` {#symbol-tuning-force-node-size}
- Type: variable

#### `tuning-force-node-size-value` {#symbol-tuning-force-node-size-value}
- Type: variable

#### `tuning-force-node-zoom-resistance` {#symbol-tuning-force-node-zoom-resistance}
- Type: variable

#### `tuning-force-node-zoom-resistance-value` {#symbol-tuning-force-node-zoom-resistance-value}
- Type: variable

#### `tuning-force-reveal-frames` {#symbol-tuning-force-reveal-frames}
- Type: variable

#### `tuning-force-reveal-frames-value` {#symbol-tuning-force-reveal-frames-value}
- Type: variable

#### `tuning-force-scan-growth` {#symbol-tuning-force-scan-growth}
- Type: variable

#### `tuning-force-scan-pace` {#symbol-tuning-force-scan-pace}
- Type: variable

#### `tuning-force-settle-hold` {#symbol-tuning-force-settle-hold}
- Type: variable

#### `tuning-force-settle-hold-value` {#symbol-tuning-force-settle-hold-value}
- Type: variable

#### `tuning-force-shell-depth` {#symbol-tuning-force-shell-depth}
- Type: variable

#### `tuning-force-shell-depth-value` {#symbol-tuning-force-shell-depth-value}
- Type: variable

#### `tuning-force-structure-lines` {#symbol-tuning-force-structure-lines}
- Type: variable

#### `tuning-force-structure-members` {#symbol-tuning-force-structure-members}
- Type: variable

#### `tuning-force-symbol-scale` {#symbol-tuning-force-symbol-scale}
- Type: variable

#### `tuning-force-symbol-scale-value` {#symbol-tuning-force-symbol-scale-value}
- Type: variable

#### `tuning-force-tether` {#symbol-tuning-force-tether}
- Type: variable

#### `tuning-force-tether-value` {#symbol-tuning-force-tether-value}
- Type: variable

#### `tuning-force-update-energy` {#symbol-tuning-force-update-energy}
- Type: variable

#### `tuning-force-update-energy-value` {#symbol-tuning-force-update-energy-value}
- Type: variable

#### `tuning-force-wire-zoom-resistance` {#symbol-tuning-force-wire-zoom-resistance}
- Type: variable

#### `tuning-force-wire-zoom-resistance-value` {#symbol-tuning-force-wire-zoom-resistance-value}
- Type: variable

#### `tuning-frame` {#symbol-tuning-frame}
- Type: variable

#### `tuning-framing` {#symbol-tuning-framing}
- Type: variable

#### `tuning-height-cost` {#symbol-tuning-height-cost}
- Type: variable

#### `tuning-height-cost-value` {#symbol-tuning-height-cost-value}
- Type: variable

#### `tuning-hidden-files` {#symbol-tuning-hidden-files}
- Type: variable

#### `tuning-history-axis` {#symbol-tuning-history-axis}
- Type: variable

#### `tuning-history-change-emphasis` {#symbol-tuning-history-change-emphasis}
- Type: variable

#### `tuning-history-granularity` {#symbol-tuning-history-granularity}
- Type: variable

#### `tuning-history-play-rate` {#symbol-tuning-history-play-rate}
- Type: variable

#### `tuning-history-play-rate-value` {#symbol-tuning-history-play-rate-value}
- Type: variable

#### `tuning-hold-still` {#symbol-tuning-hold-still}
- Type: variable

#### `tuning-hover-dim-connections` {#symbol-tuning-hover-dim-connections}
- Type: variable

#### `tuning-hover-dim-connections-value` {#symbol-tuning-hover-dim-connections-value}
- Type: variable

#### `tuning-hover-dim-symbols` {#symbol-tuning-hover-dim-symbols}
- Type: variable

#### `tuning-hover-dim-symbols-value` {#symbol-tuning-hover-dim-symbols-value}
- Type: variable

#### `tuning-hub-pins` {#symbol-tuning-hub-pins}
- Type: variable

#### `tuning-item-gap` {#symbol-tuning-item-gap}
- Type: variable

#### `tuning-item-gap-value` {#symbol-tuning-item-gap-value}
- Type: variable

#### `tuning-lace-curl` {#symbol-tuning-lace-curl}
- Type: variable

#### `tuning-lace-curl-value` {#symbol-tuning-lace-curl-value}
- Type: variable

#### `tuning-lace-reach` {#symbol-tuning-lace-reach}
- Type: variable

#### `tuning-lace-reach-value` {#symbol-tuning-lace-reach-value}
- Type: variable

#### `tuning-lace-width` {#symbol-tuning-lace-width}
- Type: variable

#### `tuning-lace-width-value` {#symbol-tuning-lace-width-value}
- Type: variable

#### `tuning-marbles` {#symbol-tuning-marbles}
- Type: variable

#### `tuning-membrane-evenness` {#symbol-tuning-membrane-evenness}
- Type: variable

#### `tuning-membrane-evenness-value` {#symbol-tuning-membrane-evenness-value}
- Type: variable

#### `tuning-membrane-simplicity` {#symbol-tuning-membrane-simplicity}
- Type: variable

#### `tuning-membrane-simplicity-value` {#symbol-tuning-membrane-simplicity-value}
- Type: variable

#### `tuning-mirror-turn` {#symbol-tuning-mirror-turn}
- Type: variable

#### `tuning-move-clock` {#symbol-tuning-move-clock}
- Type: variable

#### `tuning-move-ms` {#symbol-tuning-move-ms}
- Type: variable

#### `tuning-move-ms-value` {#symbol-tuning-move-ms-value}
- Type: variable

#### `tuning-name-growth` {#symbol-tuning-name-growth}
- Type: variable

#### `tuning-name-growth-value` {#symbol-tuning-name-growth-value}
- Type: variable

#### `tuning-order-starts` {#symbol-tuning-order-starts}
- Type: variable

#### `tuning-order-starts-value` {#symbol-tuning-order-starts-value}
- Type: variable

#### `tuning-overview-files` {#symbol-tuning-overview-files}
- Type: variable

#### `tuning-palette` {#symbol-tuning-palette}
- Type: variable

#### `tuning-reset` {#symbol-tuning-reset}
- Type: variable

#### `tuning-return-cost` {#symbol-tuning-return-cost}
- Type: variable

#### `tuning-return-cost-value` {#symbol-tuning-return-cost-value}
- Type: variable

#### `tuning-row-levelness` {#symbol-tuning-row-levelness}
- Type: variable

#### `tuning-row-levelness-value` {#symbol-tuning-row-levelness-value}
- Type: variable

#### `tuning-search-least-gain` {#symbol-tuning-search-least-gain}
- Type: variable

#### `tuning-search-least-gain-value` {#symbol-tuning-search-least-gain-value}
- Type: variable

#### `tuning-search-patience` {#symbol-tuning-search-patience}
- Type: variable

#### `tuning-search-patience-value` {#symbol-tuning-search-patience-value}
- Type: variable

#### `tuning-search-starts` {#symbol-tuning-search-starts}
- Type: variable

#### `tuning-search-starts-value` {#symbol-tuning-search-starts-value}
- Type: variable

#### `tuning-self-loop-taper` {#symbol-tuning-self-loop-taper}
- Type: variable

#### `tuning-self-loop-taper-value` {#symbol-tuning-self-loop-taper-value}
- Type: variable

#### `tuning-slot-lines` {#symbol-tuning-slot-lines}
- Type: variable

#### `tuning-slot-lines-value` {#symbol-tuning-slot-lines-value}
- Type: variable

#### `tuning-step` {#symbol-tuning-step}
- Type: variable

#### `tuning-stub-factor` {#symbol-tuning-stub-factor}
- Type: variable

#### `tuning-stub-factor-value` {#symbol-tuning-stub-factor-value}
- Type: variable

#### `tuning-stub-max-offset` {#symbol-tuning-stub-max-offset}
- Type: variable

#### `tuning-stub-max-offset-value` {#symbol-tuning-stub-max-offset-value}
- Type: variable

#### `tuning-stub-min` {#symbol-tuning-stub-min}
- Type: variable

#### `tuning-stub-min-value` {#symbol-tuning-stub-min-value}
- Type: variable

#### `tuning-symbol-order` {#symbol-tuning-symbol-order}
- Type: variable

#### `tuning-text-resistance` {#symbol-tuning-text-resistance}
- Type: variable

#### `tuning-text-resistance-value` {#symbol-tuning-text-resistance-value}
- Type: variable

#### `tuning-unconnected` {#symbol-tuning-unconnected}
- Type: variable

#### `tuning-vertical-offset` {#symbol-tuning-vertical-offset}
- Type: variable

#### `tuning-vertical-offset-value` {#symbol-tuning-vertical-offset-value}
- Type: variable

#### `tuning-way-down` {#symbol-tuning-way-down}
- Type: variable

#### `tuning-while-moving` {#symbol-tuning-while-moving}
- Type: variable

#### `tuning-width-cost` {#symbol-tuning-width-cost}
- Type: variable

#### `tuning-width-cost-value` {#symbol-tuning-width-cost-value}
- Type: variable

#### `tuning-wire-answers` {#symbol-tuning-wire-answers}
- Type: variable

#### `tuning-zoom-looks` {#symbol-tuning-zoom-looks}
- Type: variable

#### `view-graph` {#symbol-view-graph}
- Type: variable

#### `view-map` {#symbol-view-map}
- Type: variable

#### `view-sources` {#symbol-view-sources}
- Type: variable

#### `view-world` {#symbol-view-world}
- Type: variable

#### `views` {#symbol-views}
- Type: variable

#### `world-root` {#symbol-world-root}
- Type: variable
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `./static/index.js`
- `./static/styles.css`
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../../layer-3/architectural-decisions.mdmd.md)
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../../../layer-3/change-over-time.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

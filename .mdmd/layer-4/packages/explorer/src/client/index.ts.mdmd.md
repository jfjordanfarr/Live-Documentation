# `packages/explorer/src/client/index.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/index.ts`
- Entry: declared
- File Bytes: 150525
- Generated At: 2026-12-09T01:05:32.664Z

## Authored
### Purpose
Bootstrap entry point for the Explorer client: loads the bundle, projects its graph index into the payload the views render, initialises the views, the search bar and the detail panel, owns shared exploration transitions, and wires the global navigation handlers.

### Notes
- The [November 5 reading repair](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-9) identifies which file or symbol a pin transition newly retains and passes that target through the 2D capture boundary. The view can reveal that target at the working zoom without opening unrelated retained cards. Releasing an existing pin is not a reading request, and explicit folded reading choices still override pin defaults.
- A shared path, the pins and the destination of the address, is resolved before the first render. Perspective switches use the compact 2D/3D buttons; scrolling stays within the active view. The [owner’s walkthrough](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-3) removed the automatic wheel boundary and unsolicited density message.
- Created 2025-11-21 when the monolithic `visualize-explorer.ts` was modularised.
- Since 2026-12-04 the module's two statements that run at load (the global error handler, and booting the Explorer where the page is not the scanning page) run only where there is a document: the scanning page makes its scan's worker from its own script, which holds this module too (`scan-worker.ts`; [the day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).
- Since 2026-09-28 the bundle is loaded from `explorer-data.json` beside the page, or from the path named by `?data=`; the fetches from the retired server and their lazy loader are gone. Since 2026-10-21 `?data=` and the history file the bundle names must lie on the page's own site (`onOwnSite`), and the page says so in words when they do not; the page's Content-Security-Policy refuses the same ([Turn 12 of the October 20 session](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-12)).
- Wires the template's controls (the view buttons, the zoom controls, the sidebar toggle and Download Markdown) with listeners. Until 2026-10-21 the template called functions this module put on `window` from `onclick` attributes, which the page's Content-Security-Policy now refuses to run.
- The initial node (from the address, the stored place or the heuristic) is selected before the first drawing (`markSelected`, the selection's bookkeeping without a drawing, which `selectNode` also uses), so the page draws the focused picture once. Until 2026-10-06 it drew a default picture and then, a hundred milliseconds later, the focused one, and every load paid the Local Map's layout twice; found when the layout lab's verify pass read the page's second drawing ([Turn 12](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-12)).
- The opened directories (2026-10-08, [the decisions log](../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#directories-open-and-close-inside-the-local-map-three-states-on-one-scale-recorded-2026-10-08)): read with the pins from the address at start and after Back, through `scrubSnapshot` with the `?dir=` door folded in, written with the pins by `persistExploration`; an address that opens a directory and names no file puts nothing in focus, so the directory draws alone rather than around a heuristic entry file.
- The 3D layout (2026-10-14): two icon buttons after 3D in the bottom-centre control, Connections and Structure, shown only in 3D; `changeSpatialLayout` writes the address, so the change is a history step like a perspective change, and re-renders the spatial view, which re-settles from where it stands. The Show Directories and Directory Connections checkboxes of that morning went with it ([the owner's choice](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-4)).
- The search bar (2026-10-14, [Turns 5 and 6](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-5); [the decision](../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#one-search-at-the-top-and-a-path-starts-at-the-newest-pin-recorded-2026-10-14)): one search at the top in place of the Ctrl+P dialog and the FROM/TO toolbar, whose wiring, strip and status renderers, console logging and `openOmnisearch` global went with them. `pinHit` pins what a search found and makes it the newest pin, `askPath` and `runPath` draw the path from the newest pin to the destination (a directory at either end standing for every file inside it), `swapPath` answers the reverse question by pinning the destination, and `leavePath` forgets the destination when the picture is clicked out of a path. A new subject chosen in the bar while a destination stands asks the path again from it. The reach from the newest pin (`reachOf`) is computed once per newest pin in `syncPerspectiveControls` and handed to the bar, so that the destination field offers only what connects ([Turn 7](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-7)).
- Path results use the same computation and report in either representation, as the [October 23 remediation requires](../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#remediation-work). A newly asked destination opens Local Map for success, reverse-only and disconnected outcomes. Restoring an address preserves its navigation view, pins and question; the report is visible only in Local Map. Opposing references are described as omitted from the 2D drawing, since the spatial view draws file-pair connections rather than the symbol-level route. Hop inspection preserves the question and map subject.
- The footer counted "references outside the scan" from 2026-10-14: imports of packages and builtins and files the scan does not hold, which it had called "missing dependencies"; the owner: "Oh man that is nagging isn't it?" Since 2026-10-30 ([Turn 3](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)) `syncStatsLine` writes it through `statsLineOf` as files, documented references (the number Knowledge Sources prints, which reads it from the same stats) and dependencies outside the scan, and writes it again on every `onMoment`, so that while the 3D picture shows a moment of the history the line counts that moment's files and references, and today's again when the history closes.
- The Knowledge Sources panel (2026-10-08) is rendered from the bundle's graph itself rather than the projected payload. A file named on it opens independent evidence through `focusSidebar`, preserving the map subject and the panel's open groups and scroll.
- Since 2026-10-15 ([the decision](../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)) the first subject is decided by `landingOf` over the bundle's graph and sample roots, the file-name guess remaining only when the docs declare no entry; and the Knowledge Sources panel's start (`state.reachFrom`, a file or a directory) is exploration state that rides the share link and redraws the panel from `sourcesFacts` walked from the files it names.
- `renderCurrentView` takes why it is called (2026-10-16, [the decision](../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#the-local-maps-work-stays-with-the-view-and-the-wires-keep-their-elements-recorded-2026-10-16)): a change of state tells the Local Map to render, which it does at once when it is the view shown and otherwise owes until it is; a view shown (`switchView`, and `changePerspective` with the subject unchanged) calls the map's `show`, so that a return to an unchanged picture draws nothing and resumes the search. `changePerspective` counts a changed subject as a change.
- Shared pin, directory and subject decisions are applied here for direct controls, search results and history-panel pins. The pure pin and directory rules decide what is retained; the 2D view preserves the acted-on row or directory's screen position and keyboard focus around the state change. A pin or opening exits path mode before its render, without restoring the previous exploration camera; persistence forgets the destination if a path was active. The subject's release policy remains independent of inspected evidence. These are the owner's click and orientation rules from [October 14–15](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-8), applied once across both representations.
- Inspection, retention and Centre are separate application operations, from the owner's [October 19 decision](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-19/2026-10-19.1.record.md#turn-24) and [October 20 continuation](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-2). Reader links and explicit Inspect open evidence without retaining the file; direct 3D file/name clicks now toggle the file’s own pin/discovery contribution under the November 2 revision. The canonical snapshot includes the independently inspected target; evidence-only Back/Forward updates the reader without rebuilding the map or moving its camera. A restored history commit is assigned before any path callback can persist it. Reader closure returns focus to its opener, else to the opener's rebuilt successor by accessible name, else to the map itself, never to the search field, whose focus raises a phone's keyboard. Escape closes the reader unless an open popover stands above it or another control has used the key first. A pressed Pin pressed again (`unpinNode`) releases only that file's pins and keeps the subject, so a Pin undoes itself; the card's X and the tray release under the subject policy. These three corrections followed an independent review on [2026-10-20](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#landing-checkpoint-claude-code); a full-screen reader makes the background inert, while a desktop overlay preserves the canvas size. More and hold menus call these same application operations and notify their opener when closed.

The history control (2026-10-18, ticket C4 of [the change-over-time plan](../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions)): the History button beside Connections and Structure, offered only in 3D and only when the bundle carries a history, "for now, as those went beside 3D", until the consolidation pass the owner expects; `history-control.ts` wired to the 3D view's `setMoment` and `settle`, to the address through `persistExploration` (the commit and the authors toggle), to the tray through `absence`, and to the application's shared retain action for a file the step panel pins. An address that names a commit fetches the history file before the page starts, so that the first picture is the moment's; leaving 3D for 2D or for another view, and Back or Forward to an address without a commit, return the picture to today and close the control.

Since 2026-10-20 ([Turn 9](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-9)) the application keeps the moment the 3D picture shows, so that the reader can say it reads today's version over a past commit, and wires the bundle's documents to the 3D view and the step panel.

The October 23 identity/framing pass adds **Fit current scope** to the shared bottom controls, visible only in 3D and disabled during a perspective transition. It invokes the spatial view’s explicit camera recovery without changing selection, pins or the path question; file inspection requests recovery when its relevant neighborhood would be covered, and directory discovery fits its unfolding scope beside the reader.

Since 2026-10-30 ([Turn 3 of the October 30 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)) a path, the destination's reach and the references against a path are asked over the ground the picture shows (`history/moment-paths.ts`): today's, or the moment's while the 3D picture shows one, from the moment the history control hands `onMoment`. The path is asked again, and the tray and the search bar told again, at every move of the history and when it closes, before the view draws the moment; the report begins with the commit's date and short hash, an end that does not stand at the moment is reported in the tray's words instead of a path, the search chips and the reader's note say the same absence, and a hop of the strip opens the file as it stands today, a file deleted since doing nothing, as a sphere of the past does.

The [November 2 exploration pass](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/Summarized/2026-11-01.1.SUMMARIZED.md#turn-8) makes the root overview reversible through existing Open/Close state and puts the existing Hops shown setting beside the 3D layout buttons. Pin-only perspective changes hold the newest pin visually without selecting it. A fresh visit without declared entries chooses Structure, explicit and remembered choices still win, and page exit flushes pending persistence so immediate navigation does not lose that choice.

Since [November 5](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-1) `changeReading` carries the control the person used (the name or the book) into the view's capture, so that the render returns focus to it; names read their descriptions and the evidence reader opens from More.

Since the far bands' second milestone (2026-11-06) the Local Map's `onZoomLimits` disables the Zoom Out button at the farthest zoom and Zoom In at the closest, which a reader of the page is told.

The [November 8 reading feedback](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-08/2026-11-08.1.record.md#turn-3-additional-reading-feedback-during-the-review), addressed November 9 UTC, restores books to fixed-slot cards while their names continue to open the evidence reader. `changeReading` first asks the Local Map to refresh an unchanged fixed-slot scene in place. Text-only choices preserve the existing cards, keyboard focus and continuing layout search; a change in retained files, visible rows or card controls falls back to the normal render and anchor-restoration transaction. Either path persists the same canonical reading choices for sharing.
Since 2026-11-12 what stops the page that a reader can act on is an `ExplorerRefusal` from [errors.ts](errors.ts.mdmd.md), said in one sentence where the map would be: a page opened as a file, refused before it asks for anything, data or a history named off the page's own site, data or a history missing or not of a form this Explorer reads.
Since 2026-11-12 `bootstrapExplorer` removes the loading sign, `#explorer-loading`, before the first view draws, and before a refusal is shown when loading fails ([the round's evidence](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/world-map-repairs/README.md)).

Since 2026-11-15 ([Turn 1](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) the 3D button's cue has two strengths from `backwardStrength` of [returning-connections.ts](views/localView/returning-connections.ts.mdmd.md), some and many, written as `data-backward` beside the `has-backward-wires` class, and a pulse, the `backward-rising` class, begun again only when the strength rises above the one shown and taken off at its end. The count now includes a cycle's returning connections, the ordinary case, beside the rare wire that doubles back. The button's name stays its label, 3D, as the toolbar's text buttons are named; the tooltip, which carries the count, is its accessible description. It never switches by itself.

Since 2026-11-16 ([Turn 10 of the November 15 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-10)) `startExplorer` starts `watchLocalKinds` of [spatial-legend.ts](panels/spatial-legend.ts.mdmd.md) before the first view draws, which keeps the 2D legend's kinds row to the colours the closed directories' cells are drawn in.

Since 2026-11-19 ([Turn 14 of the November 18 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14)) the page's skip link, "Skip to the map", moves focus to `#views`, which takes a `tabindex` only for that moment, so that a click on the map never focuses its frame; the address keeps no fragment. The same day the sidebar's toggle stopped saying `aria-expanded` beside its changing name, by the rule Play follows: its glyph shows what a press does, so its name says it, and a screen reader had heard "Open navigation, collapsed".

Since 2026-11-27 ([Turn 10 of that day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-10)) a press on a pinned 3D sphere, and its Unpin, take back that pin alone through `unpinNode`, the 2D Pin's own path, so that the subject, a discovery and the reader stay; before, they went through the card's close, which dropped a subject that had been selected before it was pinned, and press and press on a file a link selected without pinning left the Connections start. A press on a file discovered and not pinned lets the discovery go and nothing else (`releaseSpatialDiscovery`), as a directory's does.

Since 2026-11-29 ([Turn 5 of that day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#turn-5)) what an address brings is shown and never saved. The page keeps the reader's own Display switches and Tuning apart from `state.filters` and `state.tuning` (`createOwnSettings`, `persistence/own-settings.ts`): the first address and every entry Back or Forward restores are told to it as shown, `schedulePersistUi`, which every control calls after its change, tells it of an act before it asks for the save, and the save writes the reader's own. Until then the save wrote everything on screen, so one touch after opening a link made the link's settings the reader's and lost those it had overridden. Reset to defaults and its taking back reach it through the Tuning panel's `onTuningChange`, told which press it was.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Entry point and state coordinator for the Explorer client: loads or hydrates
a bundle, mounts the Local Map, World Map, and Knowledge Sources views, and
routes shared selection, pinning, pathfinding, history, and persistence.

Enforces same-origin bundle and history loading, keeps reader inspection
separate from map pins, and skips side effects when bundled into the scanning
web worker where `document` does not exist.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `MountExplorerOptions` {#symbol-mountexploreroptions}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/index.ts#L83)

##### `MountExplorerOptions` — Summary
Options for mounting an already-loaded Explorer bundle (for example from the single-file scanning page).

#### `mountExplorerBundle` {#symbol-mountexplorerbundle}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/index.ts#L99)
- Parameters: `bundle`: [`StaticExplorerData`](../shared/staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata); `options`: [`MountExplorerOptions`](#symbol-mountexploreroptions)

##### `mountExplorerBundle` — Summary
Mounts the Explorer over an already-loaded bundle without fetching from the network.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`format.HistorySequence`](../../../engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence) (type-only)
- [`announce`](./announce.ts.mdmd.md#symbol-announce)
- [`index.inferDefaultEntryNodeId`](./bootstrap/index.ts.mdmd.md#symbol-inferdefaultentrynodeid)
- [`landing.landingOf`](./bootstrap/landing.ts.mdmd.md#symbol-landingof)
- [`clipboard.showCopied`](./copy/clipboard.ts.mdmd.md#symbol-showcopied)
- [`clipboard.writeClipboard`](./copy/clipboard.ts.mdmd.md#symbol-writeclipboard)
- [`keyboard.installCopyByKeyboard`](./copy/keyboard.ts.mdmd.md#symbol-installcopybykeyboard)
- [`subject.CopySubject`](./copy/subject.ts.mdmd.md#symbol-copysubject) (type-only)
- [`subject.copyCommands`](./copy/subject.ts.mdmd.md#symbol-copycommands)
- [`detailPanel.DetailPanelAction`](./detailPanel.ts.mdmd.md#symbol-detailpanelaction) (type-only)
- [`detailPanel.createDetailPanel`](./detailPanel.ts.mdmd.md#symbol-createdetailpanel)
- [`dom.applyMarbles`](./dom.ts.mdmd.md#symbol-applymarbles)
- [`dom.applyPalette`](./dom.ts.mdmd.md#symbol-applypalette)
- [`dom.giveFocus`](./dom.ts.mdmd.md#symbol-givefocus)
- [`dom.requireElement`](./dom.ts.mdmd.md#symbol-requireelement)
- [`dom.setActiveView`](./dom.ts.mdmd.md#symbol-setactiveview)
- [`dom.settleViews`](./dom.ts.mdmd.md#symbol-settleviews)
- [`dom.syncDetailDrawerState`](./dom.ts.mdmd.md#symbol-syncdetaildrawerstate)
- [`download.DownloadBundleType`](./download.ts.mdmd.md#symbol-downloadbundletype) (type-only)
- [`download.DownloadFormat`](./download.ts.mdmd.md#symbol-downloadformat) (type-only)
- [`download.downloadDocs`](./download.ts.mdmd.md#symbol-downloaddocs)
- [`download.downloadFactsJson`](./download.ts.mdmd.md#symbol-downloadfactsjson)
- [`errors.ExplorerRefusal`](./errors.ts.mdmd.md#symbol-explorerrefusal)
- [`errors.OPENED_AS_FILE`](./errors.ts.mdmd.md#symbol-opened_as_file)
- [`errors.attachGlobalErrorHandler`](./errors.ts.mdmd.md#symbol-attachglobalerrorhandler)
- [`errors.reportFatalExplorerError`](./errors.ts.mdmd.md#symbol-reportfatalexplorererror)
- [`graph-helpers.buildDocCoverageMap`](./graph-helpers.ts.mdmd.md#symbol-builddoccoveragemap-function-overload-1)
- [`graph-helpers.buildTestCoverageMap`](./graph-helpers.ts.mdmd.md#symbol-buildtestcoveragemap)
- [`graph-helpers.getInputById`](./graph-helpers.ts.mdmd.md#symbol-getinputbyid)
- [`graph-helpers.projectRelatedDocuments`](./graph-helpers.ts.mdmd.md#symbol-projectrelateddocuments)
- [`graph-helpers.relatedDocNodeId`](./graph-helpers.ts.mdmd.md#symbol-relateddocnodeid)
- [`graph-helpers.resolveLinkEndpoint`](./graph-helpers.ts.mdmd.md#symbol-resolvelinkendpoint)
- [`graph-helpers.withRelatedDocuments`](./graph-helpers.ts.mdmd.md#symbol-withrelateddocuments)
- [`file-identity.historicalDirectories`](./history/file-identity.ts.mdmd.md#symbol-historicaldirectories)
- [`file-identity.historicalNode`](./history/file-identity.ts.mdmd.md#symbol-historicalnode)
- [`history-control.createHistoryControl`](./history/history-control.ts.mdmd.md#symbol-createhistorycontrol)
- [`history-control.isHistorySequence`](./history/history-control.ts.mdmd.md#symbol-ishistorysequence)
- [`moment-paths.PathGround`](./history/moment-paths.ts.mdmd.md#symbol-pathground) (type-only)
- [`moment-paths.endFiles`](./history/moment-paths.ts.mdmd.md#symbol-endfiles)
- [`moment-paths.momentGround`](./history/moment-paths.ts.mdmd.md#symbol-momentground)
- [`moment-paths.todayGround`](./history/moment-paths.ts.mdmd.md#symbol-todayground)
- [`moment.HistoryMoment`](./history/moment.ts.mdmd.md#symbol-historymoment) (type-only)
- [`layout-presets.applyLayoutSettings`](./layout-presets.ts.mdmd.md#symbol-applylayoutsettings)
- [`layout-presets.layoutSettingsOf`](./layout-presets.ts.mdmd.md#symbol-layoutsettingsof)
- [`frame-crumbs.CrumbSubject`](./panels/frame-crumbs.ts.mdmd.md#symbol-crumbsubject) (type-only)
- [`frame.FRAME_KEY_ICON`](./panels/frame.ts.mdmd.md#symbol-frame_key_icon)
- [`Frame`](./panels/frame.ts.mdmd.md#symbol-frame) (type-only)
- [`frame.createFrame`](./panels/frame.ts.mdmd.md#symbol-createframe)
- [`icon-button.FLOW_ICON`](./panels/icon-button.ts.mdmd.md#symbol-flow_icon)
- [`icon-button.STRUCTURE_ICON`](./panels/icon-button.ts.mdmd.md#symbol-structure_icon)
- [`icon-button.iconButton`](./panels/icon-button.ts.mdmd.md#symbol-iconbutton)
- [`item-menu.ItemCommand`](./panels/item-menu.ts.mdmd.md#symbol-itemcommand) (type-only)
- [`item-menu.createItemMenu`](./panels/item-menu.ts.mdmd.md#symbol-createitemmenu)
- [`pin-tray.createPinTray`](./panels/pin-tray.ts.mdmd.md#symbol-createpintray)
- [`sources-facts.SHOW_UNSUPPORTED_FILES`](./panels/sources-facts.ts.mdmd.md#symbol-show_unsupported_files)
- [`sources-facts.sourcesFacts`](./panels/sources-facts.ts.mdmd.md#symbol-sourcesfacts-function)
- [`sources-view.mountHostedBlankCopyBar`](./panels/sources-view.ts.mdmd.md#symbol-mounthostedblankcopybar)
- [`sources-view.renderSourcesView`](./panels/sources-view.ts.mdmd.md#symbol-rendersourcesview)
- [`sources-view.resolveBlankScannerHref`](./panels/sources-view.ts.mdmd.md#symbol-resolveblankscannerhref)
- [`spatial-legend.watchLocalKinds`](./panels/spatial-legend.ts.mdmd.md#symbol-watchlocalkinds)
- [`stats-line.statsLineOf`](./panels/stats-line.ts.mdmd.md#symbol-statslineof)
- [`tuning.initTuningPanel`](./panels/tuning.ts.mdmd.md#symbol-inittuningpanel)
- [`tuning.withholdFirstCommitOrder`](./panels/tuning.ts.mdmd.md#symbol-withholdfirstcommitorder)
- [`tuning.withholdThreeDLayout`](./panels/tuning.ts.mdmd.md#symbol-withholdthreedlayout)
- [`pathfind.Adjacency`](./pathfind.ts.mdmd.md#symbol-adjacency) (type-only)
- [`pathfind.PathHop`](./pathfind.ts.mdmd.md#symbol-pathhop) (type-only)
- [`pathfind.Reach`](./pathfind.ts.mdmd.md#symbol-reach) (type-only)
- [`pathfind.adjacencyOf`](./pathfind.ts.mdmd.md#symbol-adjacencyof)
- [`pathfind.findPath`](./pathfind.ts.mdmd.md#symbol-findpath)
- [`pathfind.reachOf`](./pathfind.ts.mdmd.md#symbol-reachof)
- [`pathfind.referencesAgainstPath`](./pathfind.ts.mdmd.md#symbol-referencesagainstpath)
- [`compressed-url-state.UrlStateSnapshot`](./persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](./persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`compressed-url-state.readUrlState`](./persistence/compressed-url-state.ts.mdmd.md#symbol-readurlstate)
- [`compressed-url-state.resolveSharedLocalLayout`](./persistence/compressed-url-state.ts.mdmd.md#symbol-resolvesharedlocallayout)
- [`compressed-url-state.scrubSnapshot`](./persistence/compressed-url-state.ts.mdmd.md#symbol-scrubsnapshot)
- [`compressed-url-state.writeUrlState`](./persistence/compressed-url-state.ts.mdmd.md#symbol-writeurlstate)
- [`history.canGoBack`](./persistence/history.ts.mdmd.md#symbol-cangoback)
- [`history.canGoForward`](./persistence/history.ts.mdmd.md#symbol-cangoforward)
- [`history.onHistoryChange`](./persistence/history.ts.mdmd.md#symbol-onhistorychange)
- [`history.startHistory`](./persistence/history.ts.mdmd.md#symbol-starthistory)
- [`history.stepWithinPlace`](./persistence/history.ts.mdmd.md#symbol-stepwithinplace)
- [`index.applyPersistedUi`](./persistence/index.ts.mdmd.md#symbol-applypersistedui)
- [`index.createPersistNavScheduler`](./persistence/index.ts.mdmd.md#symbol-createpersistnavscheduler)
- [`index.createPersistUiScheduler`](./persistence/index.ts.mdmd.md#symbol-createpersistuischeduler)
- [`index.getDefaultFilters`](./persistence/index.ts.mdmd.md#symbol-getdefaultfilters)
- [`index.getDefaultTuning`](./persistence/index.ts.mdmd.md#symbol-getdefaulttuning)
- [`index.parseInitialState`](./persistence/index.ts.mdmd.md#symbol-parseinitialstate)
- [`index.readPersistedNav`](./persistence/index.ts.mdmd.md#symbol-readpersistednav)
- [`index.readPersistedUi`](./persistence/index.ts.mdmd.md#symbol-readpersistedui)
- [`own-settings.createOwnSettings`](./persistence/own-settings.ts.mdmd.md#symbol-createownsettings)
- [`place.placeOf`](./persistence/place.ts.mdmd.md#symbol-placeof)
- [`reading-state.chooseReading`](./reading-state.ts.mdmd.md#symbol-choosereading)
- [`reading-state.releaseReading`](./reading-state.ts.mdmd.md#symbol-releasereading)
- [`graph-search.SearchHit`](./search/graph-search.ts.mdmd.md#symbol-searchhit) (type-only)
- [`graph-search.searchIndexOf`](./search/graph-search.ts.mdmd.md#symbol-searchindexof)
- [`search-bar.SearchWords`](./search/search-bar.ts.mdmd.md#symbol-searchwords) (type-only)
- [`search-bar.createSearchBar`](./search/search-bar.ts.mdmd.md#symbol-createsearchbar)
- [`stored-scan.EmbeddedScanMeta`](./stored-scan.ts.mdmd.md#symbol-embeddedscanmeta) (type-only)
- [`stored-scan.hydrateStoredScan`](./stored-scan.ts.mdmd.md#symbol-hydratestoredscan)
- [`stored-scan.readEmbeddedScan`](./stored-scan.ts.mdmd.md#symbol-readembeddedscan)
- [`types.DirectoryLayout`](./types.ts.mdmd.md#symbol-directorylayout) (type-only)
- [`types.DiscoveryTarget`](./types.ts.mdmd.md#symbol-discoverytarget) (type-only)
- [`types.ExplorerState`](./types.ts.mdmd.md#symbol-explorerstate) (type-only)
- [`types.InspectionTarget`](./types.ts.mdmd.md#symbol-inspectiontarget) (type-only)
- [`types.LocalMapPerspective`](./types.ts.mdmd.md#symbol-localmapperspective) (type-only)
- [`types.PathDestination`](./types.ts.mdmd.md#symbol-pathdestination) (type-only)
- [`types.SpatialLayout`](./types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`types.ViewName`](./types.ts.mdmd.md#symbol-viewname) (type-only)
- [`forceGraphLighting.ChamberShape`](./views/forceGraphLighting.ts.mdmd.md#symbol-chambershape) (type-only)
- [`forceGraphView.WorldDoorExitTarget`](./views/forceGraphView.ts.mdmd.md#symbol-worlddoorexittarget) (type-only)
- [`forceGraphView.createForceGraphView`](./views/forceGraphView.ts.mdmd.md#symbol-createforcegraphview)
- [`directory-state.OpenDirectories`](./views/localView/directory-state.ts.mdmd.md#symbol-opendirectories) (type-only)
- [`directory-state.closeDirectory`](./views/localView/directory-state.ts.mdmd.md#symbol-closedirectory)
- [`directory-state.openDirectory`](./views/localView/directory-state.ts.mdmd.md#symbol-opendirectory)
- [`directory-state.under`](./views/localView/directory-state.ts.mdmd.md#symbol-under)
- [`index.createLocalView`](./views/localView/index.ts.mdmd.md#symbol-createlocalview)
- [`reading-direction.effectiveReads`](./views/localView/reading-direction.ts.mdmd.md#symbol-effectivereads)
- [`reading-direction.isMirrored`](./views/localView/reading-direction.ts.mdmd.md#symbol-ismirrored)
- [`returning-connections.BACKWARD_STRENGTHS`](./views/localView/returning-connections.ts.mdmd.md#symbol-backward_strengths)
- [`returning-connections.BackwardStrength`](./views/localView/returning-connections.ts.mdmd.md#symbol-backwardstrength-type) (type-only)
- [`returning-connections.backwardStrength`](./views/localView/returning-connections.ts.mdmd.md#symbol-backwardstrength-function)
- [`types.ReadingControl`](./views/localView/types.ts.mdmd.md#symbol-readingcontrol) (type-only)
- [`perspectiveTransition.animatePerspective`](./views/perspectiveTransition.ts.mdmd.md#symbol-animateperspective)
- [`perspectiveTransition.captureLocalScene`](./views/perspectiveTransition.ts.mdmd.md#symbol-capturelocalscene)
- [`perspectiveTransition.holdPerspective`](./views/perspectiveTransition.ts.mdmd.md#symbol-holdperspective)
- [`pin-state.EMPTY_PIN_SET`](./views/pin-state.ts.mdmd.md#symbol-empty_pin_set)
- [`pin-state.INTERNAL_SYMBOL`](./views/pin-state.ts.mdmd.md#symbol-internal_symbol)
- [`pin-state.PinSet`](./views/pin-state.ts.mdmd.md#symbol-pinset) (type-only)
- [`pin-state.isSymbolPinned`](./views/pin-state.ts.mdmd.md#symbol-issymbolpinned)
- [`pin-state.pressSymbol`](./views/pin-state.ts.mdmd.md#symbol-presssymbol)
- [`pin-state.removePinsForNode`](./views/pin-state.ts.mdmd.md#symbol-removepinsfornode)
- [`pin-state.retainFile`](./views/pin-state.ts.mdmd.md#symbol-retainfile)
- [`retained-state.OthersReleased`](./views/retained-state.ts.mdmd.md#symbol-othersreleased) (type-only)
- [`retained-state.OthersStrength`](./views/retained-state.ts.mdmd.md#symbol-othersstrength) (type-only)
- [`retained-state.RetainedItem`](./views/retained-state.ts.mdmd.md#symbol-retaineditem) (type-only)
- [`retained-state.RetainedState`](./views/retained-state.ts.mdmd.md#symbol-retainedstate) (type-only)
- [`retained-state.clearRetainedDirectory`](./views/retained-state.ts.mdmd.md#symbol-clearretaineddirectory)
- [`retained-state.describeRetained`](./views/retained-state.ts.mdmd.md#symbol-describeretained)
- [`retained-state.newestRetained`](./views/retained-state.ts.mdmd.md#symbol-newestretained)
- [`retained-state.othersReleasedWords`](./views/retained-state.ts.mdmd.md#symbol-othersreleasedwords)
- [`retained-state.reconcileRetained`](./views/retained-state.ts.mdmd.md#symbol-reconcileretained)
- [`retained-state.releaseOthers`](./views/retained-state.ts.mdmd.md#symbol-releaseothers)
- [`retained-state.releaseRetained`](./views/retained-state.ts.mdmd.md#symbol-releaseretained)
- [`retained-state.retainedKey`](./views/retained-state.ts.mdmd.md#symbol-retainedkey)
- [`retained-state.subjectAfterRelease`](./views/retained-state.ts.mdmd.md#symbol-subjectafterrelease)
- [`scanGrowth.birthSteps`](./views/scanGrowth.ts.mdmd.md#symbol-birthsteps)
- [`scanGrowthPlay.createScanGrowthPlay`](./views/scanGrowthPlay.ts.mdmd.md#symbol-createscangrowthplay)
- [`webgl-support.LOST_GRACE_MS`](./views/webgl-support.ts.mdmd.md#symbol-lost_grace_ms)
- [`webgl-support.WEBGL_LOST`](./views/webgl-support.ts.mdmd.md#symbol-webgl_lost)
- [`webgl-support.WEBGL_REFUSED`](./views/webgl-support.ts.mdmd.md#symbol-webgl_refused)
- [`webgl-support.perspectiveRemembered`](./views/webgl-support.ts.mdmd.md#symbol-perspectiveremembered)
- [`webgl-support.perspectiveShown`](./views/webgl-support.ts.mdmd.md#symbol-perspectiveshown)
- [`webgl-support.webglKnown`](./views/webgl-support.ts.mdmd.md#symbol-webglknown)
- [`webgl-support.webglOffered`](./views/webgl-support.ts.mdmd.md#symbol-webgloffered)
- [`webgl-support.whenIdle`](./views/webgl-support.ts.mdmd.md#symbol-whenidle)
- [`controller.readStoredWorldTheme`](./views/worldMap/controller.ts.mdmd.md#symbol-readstoredworldtheme)
- [`controller.syncWorldSky`](./views/worldMap/controller.ts.mdmd.md#symbol-syncworldsky)
- [`index.OpenedDoor`](./views/worldMap/index.ts.mdmd.md#symbol-openeddoor) (type-only)
- [`index.OpenedThing`](./views/worldMap/index.ts.mdmd.md#symbol-openedthing) (type-only)
- [`index.WorldLayout`](./views/worldMap/index.ts.mdmd.md#symbol-worldlayout) (type-only)
- [`index.createWorldMapView`](./views/worldMap/index.ts.mdmd.md#symbol-createworldmapview)
- [`index.heldFiles`](./views/worldMap/index.ts.mdmd.md#symbol-heldfiles)
- [`index.resolveWorldThingEntry`](./views/worldMap/index.ts.mdmd.md#symbol-resolveworldthingentry)
- [`graph.explorerGraphOf`](../shared/graph.ts.mdmd.md#symbol-explorergraphof)
- [`StaticExplorerData`](../shared/staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata) (type-only)
- [`template.context-name`](../shared/template.html.mdmd.md#symbol-context-name)
- [`template.explorer-loading`](../shared/template.html.mdmd.md#symbol-explorer-loading)
- [`template.filter-toggle-unsupported-label`](../shared/template.html.mdmd.md#symbol-filter-toggle-unsupported-label)
- [`template.history-back`](../shared/template.html.mdmd.md#symbol-history-back)
- [`template.history-forward`](../shared/template.html.mdmd.md#symbol-history-forward)
- [`template.map-connections`](../shared/template.html.mdmd.md#symbol-map-connections)
- [`template.sidebar`](../shared/template.html.mdmd.md#symbol-sidebar)
- [`types.ExplorerGraphPayload`](../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->

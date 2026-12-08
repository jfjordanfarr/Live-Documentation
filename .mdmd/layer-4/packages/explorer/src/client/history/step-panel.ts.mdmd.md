# `packages/explorer/src/client/history/step-panel.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/history/step-panel.ts`
- File Bytes: 15697
- Generated At: 2026-12-08T20:42:22.734Z

## Authored
### Purpose
The step panel beside the 3D picture and the dialog that shows the whole step. The panel is compact: the commit's subject in at most two lines, the hash, date, by the toggle the author, and the step, then one line counting what the step changed. Its "…" button opens a modal dialog with the whole subject and every group the step changed, each group folded with its count and open when short, each file a button that retains it at the moment it exists, with "gone since" naming a later removal, each document a button that reads today's version.

### Notes
- Built 2026-10-18 for ticket C4 of [the change-over-time plan](../../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions), from `step-summary.ts`. At the base it says the shape is the beginning of what is known, and why, when the history is cut there; while the thumb drags only the header is drawn. A file's row carries its archetype and symbol count at the step, since the docs of that day are not in the bundle; the hash is text a person can copy, with the full id on hover, and links no forge (the plan's fog). Groups of up to eight rows open; longer ones fold behind their count, whole, since a cut list hides what a person came to see. The panel stands on the left of the picture, the right being the detail panel's and the tray's; where it lives after the consolidation pass the owner expects is open.
- Since 2026-10-20 ([Turn 9](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-9)) the panel lists the documents linked and unlinked; a document is a button that reads today's version of it where the bundle carries it, and says "not in this bundle" where it does not.

- Since 2026-10-30 ([Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)) the panel has its own button, "Hide step details", at its top right, outside the words each step redraws; the scrubber's toggle brings it back. It is as tall as what the step says (`history.css`).

The [November 1 repairs](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-01/2026-11-01.1.record.md#turn-2) made every historical file actionable, including Deleted, whose action opens the preceding moment. The `at` field travels with each row; a disclosure chevron makes folded groups recognizable.

- Since 2026-11-11 ([Turn 6 of the November 10 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-10/2026-11-10.1.record.md#turn-6)) the panel is compact and the whole step is in a dialog. The owner: "that rather large and annoying text blob that blocks nearly half the usable screen real estate by default during the history mode ... I think the big commit texts should be relegated to "..." as we've done with descriptions, with a click engaging some kind of modal to render the full text." At this repository's step 695 the old panel was 390 by 801 px over a picture of 1,179 by 910 and ran under the control strip. The panel now holds the subject in a two-line slot cut with an ellipsis (the whole subject is its `title`, and the dialog's heading), the meta line, and one line of counts from `countWords` (files once each, wires, document links, whole-directory renames, the nonzero ones only), or the base's note, or the sentence for a commit the docs saw nothing of; while the thumb drags, the subject and the meta alone. The history file carries a commit's subject, id, date and author and no message body, so "the full text" is the whole subject and everything the step changed. The quick actions on a commit's changed files the owner mused about in the same message are an idea put back to the owner, not built.
- The "…" button ("Show the whole step", `aria-haspopup="dialog"`) and the hide button stand in the header outside the words each step redraws, so they keep their place as steps go by. The dialog is a native `<dialog>` opened with `showModal()`, labelled by its heading, its listeners attached in code since the page's policy forbids inline handlers. The page behind is inert. Escape, its close button and a press and release on the backdrop close it, and the focus returns to the "…" button. Choosing a file or a document closes it first, so that the pinned file or the reader is seen. While it is open no key reaches the page's own listeners: they are stopped on the document's capture, wherever the focus is, so Escape closes the dialog alone. Before this, the reader's Escape listener on the document could close the reader and cancel the dialog's own closing whenever the focus had left the dialog's buttons; a review of the diff found it, and a browser case holds it. The dialog itself is focusable, so a click on its words or a redraw under the focus leaves the focus in it. Opening it pauses a playing history and closing it does not play on: the root's choice, since reading a step means stopping on it. If the step shown changes while it is open (by Back or Forward), it shows the step shown. Hiding the panel closes it. The dialog's body is drawn only while it is open, so playback draws the compact panel alone.
- Since [the November 29 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md) the dialog's `close` event gives the focus to the "…" button only when the focus is nowhere a person put it: on the page itself or still in the dialog. The browser gives the focus back as the dialog closes, but it announces the close in a task of its own, some milliseconds later and more under load. Until then the listener gave the focus to "…" every time, so a focus moved on in that gap, by Tab, a click or a test focusing the track, was taken back, and the next key was lost. That is how the browser case "the keys walk the steps" failed 4 of 20 runs alone: its End went to "…" where the track was meant. A browser case now moves the focus in the microtask after the close, the order that load produces only by chance, and holds that it stays.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The step panel beside the 3D picture, and the dialog that shows the whole
step (the plan's C4; compact since 2026-11-11). The panel is small by
default: the commit's subject in at most two lines, cut with an ellipsis and
whole in its title; the hash, the date, by the toggle the author, and the
step; then one line counting what the step changed (`countWords`), or at the
base that the shape is the beginning of what is known, and why, when the
history is cut there, or that the commit changed nothing the docs could see.
While the thumb drags, only the subject and that line of meta are drawn.

Its "Show the whole step" button, always in the same place in its header,
opens a modal dialog with the whole subject, the meta, the base's note and
every group the step changed: the files created, deleted, renamed and
resized, the directories renamed whole, the wires that came, went and changed
their count, the documents linked and unlinked, and the files whose content
changed alone, each group folded with its count and open when it is short. A
document is a button that reads today's version of it where the bundle
carries it, and says so where it does not. A file is a button that pins it at
the moment it exists, and says "gone since" where it is not in today's docs,
with its archetype and its symbol count at the step. Choosing either closes
the dialog so that the result is seen. Escape, the close button and a click
on the backdrop close it, and the focus returns to the button that opened it,
unless the person has already moved it on by the time the close is announced.

The panel's own button hides it, and the scrubber's toggle brings it back, so
that the picture can be seen whole while the scrubber stays (2026-10-30).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `StepPanelView` {#symbol-steppanelview}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/history/step-panel.ts#L38)

##### `StepPanelView` — Summary
The header, and the whole when the thumb rests.

#### `StepPanelOptions` {#symbol-steppaneloptions}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/history/step-panel.ts#L52)

##### `StepPanelOptions` — Summary
What the panel is made with.

#### `StepPanel` {#symbol-steppanel}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/history/step-panel.ts#L67)

##### `StepPanel` — Summary
The panel as the control drives it.

#### `createStepPanel` {#symbol-createsteppanel}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/history/step-panel.ts#L154)
- Returns: [`StepPanel`](#symbol-steppanel)
- Parameters: `options`: [`StepPanelOptions`](#symbol-steppaneloptions)

##### `createStepPanel` — Summary
Make the panel and its dialog under their parent, hidden until synced.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`format.CommitInfo`](../../../../engine/src/live-docs/history/format.ts.mdmd.md#symbol-commitinfo) (type-only)
- [`graph-helpers.escapeHtml`](../graph-helpers.ts.mdmd.md#symbol-escapehtml)
- [`step-summary.StepSummary`](./step-summary.ts.mdmd.md#symbol-stepsummary-interface) (type-only)
- [`step-summary.SummaryDocLink`](./step-summary.ts.mdmd.md#symbol-summarydoclink) (type-only)
- [`step-summary.SummaryEdge`](./step-summary.ts.mdmd.md#symbol-summaryedge) (type-only)
- [`step-summary.SummaryFile`](./step-summary.ts.mdmd.md#symbol-summaryfile) (type-only)
- [`step-summary.changeCount`](./step-summary.ts.mdmd.md#symbol-changecount)
- [`step-summary.countWords`](./step-summary.ts.mdmd.md#symbol-countwords)
- [`step-summary.stepCounts`](./step-summary.ts.mdmd.md#symbol-stepcounts-function)
- [`icon-button.CLOSE_ICON`](../panels/icon-button.ts.mdmd.md#symbol-close_icon)
- [`icon-button.MORE_ICON`](../panels/icon-button.ts.mdmd.md#symbol-more_icon)
- [`icon-button.iconButton`](../panels/icon-button.ts.mdmd.md#symbol-iconbutton)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../../../layer-3/architectural-decisions.mdmd.md)
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../../../../layer-3/change-over-time.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

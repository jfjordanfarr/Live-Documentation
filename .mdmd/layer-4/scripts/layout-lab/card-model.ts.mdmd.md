# `scripts/layout-lab/card-model.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/layout-lab/card-model.ts`
- File Bytes: 22858
- Generated At: 2026-12-08T20:42:25.188Z

## Authored
### Purpose

The card model: a card's height and the place of each of its pins at any width, composed by arithmetic from a capture of the page.

### Notes

A card is border, padding, the title in its width less its right padding and its margin, the path, the symbols block whose margin swallows the meta line's, each row as tall as its dot or as its wrapper, the wrapper's frame and the tallest of its label's lines, its badges and its controls, the label narrowed by the frame, badges and controls beside it (the controls and frame since [2026-10-20](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#the-layout-lab-caught-the-label-buttons)), the rows a gap apart, the test chips wrapped as a flex row wraps, the directory line with the larger of its margin and the tests' bottom margin, and the notes. The Internals row's dot and placeholder carry a top margin, so that row is taller by it and its dot sits below the row's middle by it, which the first draft missed by exactly four pixels on every card. A pin is at the middle of its row, the hub at the middle of the card, and a wire finds its pin as the page's registry resolves it: the symbol's row by its name or its normalized name, else the direction's default, else the card's middle; a row the page collapses resolves to no pin at all, since the page finds the anchor but cannot measure it and so places and draws no wire. Texts are laid out by Pretext's `layout` from the capture's preparation with `TEXT_TOLERANCE`, one of Chromium's layout units: the browser keeps a text that overflows its box by a sixty-fourth of a pixel on one line and wraps one that overflows by five; a text the page never showed is set from the font's glyph widths. Held to the page by the capture's drift check on every deck scope.

Endpoint identity follows card construction, not the proposed vertical row order. Row centres are measured by captured-row identity; `registerPins` then registers those identities in construction order with separate exact and `normalized:` namespaces, as the browser does. Later duplicate registrations win even when their row is hidden, in which case the endpoint is absent rather than falling back to an earlier visible duplicate. File and asset hubs retain their card-centre fallback. These distinctions support the [October 13 shared competition](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-2--recovered-owner-scope-reply); the independent card model itself came from the [October 6 lab](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/Summarized/2026-10-06.1.SUMMARIZED.md#turn-10).

Directory labels compose their prepared text caption with the captured ancestry-control column: reserve the control width before wrapping and take the taller of the text or control before adding label padding. Optional measurements keep older captures valid. The page and model use the same separation of text and controls, introduced during [the October 14 pin-management work](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-11--pin-management-approved-ancestor-disclosure-and-directory-hubs).

November 4 extends the composition to the portrait card: per-card constants, Purpose and per-symbol reading blocks, conditional full-description actions, hidden duplicate directory text and the relationship footer. Reading hubs sit beside the header; compact hubs retain the midpoint rule above. The model accounts for collapsed adjacent margins and quantized grid alignment, then independently predicts a narrower card from the same prepared text. See the [integration record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-2).

The [November 4 learning-journey pass](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-8) composes the relationship controls above prose when the capture identifies that placement, retaining older bottom-count captures. Narrow phone predictions include wrapped controls and actual name break opportunities. Cycle notes use the current return-connection wording once, so a captured note is not counted again after regenerating it from the graph.

Since [Turn 12](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-12--november-6) `cardMetrics` gives a slot card its fixed allotments: the Purpose's slot height in place of its laid-out prose, each public row its explicit height with the dot at the middle of the first track (the name's line, at the top of the row) rather than of the allotment, the row's slot ignored since the allotment holds it; the Internals row and every row of the other compositions take their content as before.

Since 2026-11-08 a card's title is sized by `titleTextHeight`, by the header's layout of the header round: the node's controls follow the file's name in the header, and the name's button ends with a room for them (`.local-file-name-room` in `local.css`), whose box `titleRoomBox` mirrors from the stylesheet's rule: as wide as the controls side by side with their 2 px gaps, counted one to five by the header's own children, times the hold (`--actions-hold`, 1.2 on a slot card), and 4 px of air; as tall as one control (`--action-size`) times the hold. `titleHeight` sets that room, the last inline box, on the name's last line where the line leaves it its width, that line then as tall as the taller of the two, and otherwise on a line of its own after the name. Pretext's own layout of the name had held the title to its lines alone, so that the gate over the merged round found the model short of the page by the room ("PaymentsController.cs" 15 against 24, a reading card's "document.ts" 28.59 against 60.59), and the lab, the headless command and the drift check disagreeing with the page. A capture from before the round has no room, and its titles are their lines, as before.

Since 2026-11-13 ([the milestone after Turn 3](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-13/2026-11-13.1.record.md#turn-3)) a fixed-slot row whose description is not shown is short: the capture records it (`short`) and the slot's short height, and the card model gives such a row that height.

Since 2026-11-15 ([November 15, Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) a drawn directory's label is one line in a strip of fixed height, the page's own constant `HANDLE_STRIP`, which the measurer gives every label directly: `labelHeight`, which laid a label's wrapped text out beside its controls' column, is deleted, and the capture no longer records a label's text, its controls or its padding (a one-line label's text, laid out as wrapping text, had the capture warn of a disagreement that concerned nothing the model reads).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The card model: a card's height and the place of each of its pins at any
width, composed by arithmetic from a capture of the page. The texts are
laid out again by Pretext from the segments and widths the page measured;
the blocks between them are the stylesheet's constants, read from the page
with the capture. The model is held to the page by the drift check of the
capture and by the lab's baseline, which must give the page's own numbers.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CardFootNote` {#symbol-cardfootnote}
- Type: type
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L22)

##### `CardFootNote` — Summary
Structural role of a note under a card, matching `card-reading.ts` (`footWrites`) and `measureDisclosureGroups`.

#### `CardView` {#symbol-cardview}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L29)

##### `CardView` — Summary
What a card shows under a configuration: its rows in order, and the lines under it.

#### `CardMetrics (interface)` {#symbol-cardmetrics-interface}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L43)

##### `CardMetrics (interface)` — Summary
The card's height, and every anchor's distance from its top, before rounding; `rowKeys` names the anchors that
are a row's dots, and `hiddenKeys` the anchors of collapsed rows, which the page has but cannot measure.

#### `TEXT_TOLERANCE` {#symbol-text_tolerance}
- Type: const
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L58)

##### `TEXT_TOLERANCE` — Summary
How far a text may overflow its box and still stay on one line, in CSS pixels: one of Chromium's layout units.
The estate's "Portal/Controllers/PaymentsController.cs" is 201.015625 px wide in a 201 px box and stands on one
line; the repository's "…/branch-renderer.ts" is 319.078 px wide in a 319 px box and wraps. Pretext's arithmetic
breaks at the box's edge, so the lab lends it the unit.

#### `textHeight` {#symbol-textheight}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L61)
- Parameters: `capture`: [`Capture`](./capture.ts.mdmd.md#symbol-capture); `text`: [`PreparedText`](./capture.ts.mdmd.md#symbol-preparedtext)

##### `textHeight` — Summary
The height of a prepared text set in a width, by Pretext's arithmetic, with the browser's tolerance.

#### `TitleRoom` {#symbol-titleroom}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L71)

##### `TitleRoom` — Summary
The room a card's header keeps for the node's controls after the file's name (the header round of 2026-11-08), as the
page measures it at capture: how many controls the header holds, a control's size, and how large they are held at the
reading band's last step. Absent in a capture of a page from before it.

#### `titleRoomBox` {#symbol-titleroombox}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L84)
- Parameters: `room`: [`TitleRoom`](#symbol-titleroom)

##### `titleRoomBox` — Summary
The room's box, by local.css's rule for `.local-file-name-room`: as wide as the controls side by side with their 2 px
gaps, held, and 4 px of air; as tall as one control held. The stylesheet counts the controls by the header's own
children, one to five.

#### `titleHeight` {#symbol-titleheight}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L94)
- Parameters: `room`: [`TitleRoom`](#symbol-titleroom)

##### `titleHeight` — Summary
A title's height from its text's lines, by the header's layout: the room is the name's button's last inline box,
bottom-aligned, so it shares the name's last line where the line leaves it its width, making that line as tall as the
taller of the two, and otherwise wraps to a line of its own after the name. Without a room, the lines alone.

#### `titleTextHeight` {#symbol-titletextheight}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L104)
- Parameters: `capture`: [`Capture`](./capture.ts.mdmd.md#symbol-capture); `text`: [`PreparedText`](./capture.ts.mdmd.md#symbol-preparedtext); `room`: [`TitleRoom`](#symbol-titleroom)

##### `titleTextHeight` — Summary
A card's title's height at a width: its text laid out by Pretext, with the room for the controls after it.

#### `synthesizedHeight` {#symbol-synthesizedheight}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L113)
- Parameters: `capture`: [`Capture`](./capture.ts.mdmd.md#symbol-capture)

##### `synthesizedHeight` — Summary
The height of a text the page never showed, set in a font from its glyphs' widths: as many lines as its words need.

#### `chipsHeight` {#symbol-chipsheight}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L128)

##### `chipsHeight` — Summary
How many lines a row of chips wraps to, and the height they take: each line as tall as its tallest chip, the lines a gap apart.

#### `cardMetrics (function)` {#symbol-cardmetrics-function}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L148)
- Returns: [`CardMetrics`](#symbol-cardmetrics-interface)
- Parameters: `capture`: [`Capture`](./capture.ts.mdmd.md#symbol-capture); `card`: [`CardCapture`](./capture.ts.mdmd.md#symbol-cardcapture); `view`: [`CardView`](#symbol-cardview)

##### `cardMetrics (function)` — Summary
The card at a width: border, padding, the title with its right padding and
margin, the path, the symbols block (its margin swallowing the meta line's),
each row as tall as its dot, its label's lines, its badges or its controls
(the label narrowed by the badges and controls beside it), the rows a gap
apart, the test chips wrapped, the directory line, and the notes. A pin is
at the middle of its row, the Internals row's a margin lower; the hubs where
the capture read them.

#### `hubCentre` {#symbol-hubcentre}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L349)
- Parameters: `capture`: [`Capture`](./capture.ts.mdmd.md#symbol-capture); `card`: [`CardCapture`](./capture.ts.mdmd.md#symbol-cardcapture)

##### `hubCentre` — Summary
A card's node-level hubs' centre from its top, at a content width, as the branch renderer's `standHubs` stands them:
below the card's padding edge, at the middle of the header's first line by `hubLine`, from the header's height, the
name's line and the controls' room, which wrap with the width (2026-11-19). A name that fits one line beside the room
shares a line with it; a narrower card's name breaks, and its first line is a line of the name. A growing card's hubs
keep their place whatever the width (reading.css), and a card the renderer does not stand keeps the stylesheet's
fallback: both as the capture read them.

#### `registerPins` {#symbol-registerpins}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L358)
- Returns: [`CardMetrics`](#symbol-cardmetrics-interface)
- Parameters: `centres`: `ReadonlyMap`

##### `registerPins` — Summary
Registers row endpoints in construction order, retaining exact and normalized names separately as the browser does.

#### `resolvePin` {#symbol-resolvepin}
- Type: function
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L388)
- Parameters: `metrics`: [`CardMetrics`](#symbol-cardmetrics-interface)

##### `resolvePin` — Summary
The anchor a wire finds for a symbol, as the page's registry resolves it:
the symbol's own row, by its name or its normalized name; else the card's
default for that direction (the hub, or the Internals row's dot); else the
card's middle. A row the page collapses resolves to no offset at all.

#### `pinOffset` {#symbol-pinoffset}
- Type: const
- Source: [source](../../../../scripts/layout-lab/card-model.ts#L406)

##### `pinOffset` — Summary
A pin's offset, or null where the page would place no wire.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@chenglou/pretext` - `layout`, `walkLineRanges`
- [`held-lines.CONTROLS_GAP`](../../packages/explorer/src/client/views/localView/held-lines.ts.mdmd.md#symbol-controls_gap)
- [`held-lines.TitleRooms`](../../packages/explorer/src/client/views/localView/held-lines.ts.mdmd.md#symbol-titlerooms) (type-only)
- [`held-lines.chooseNameHeader`](../../packages/explorer/src/client/views/localView/held-lines.ts.mdmd.md#symbol-choosenameheader)
- [`held-lines.heldTitle`](../../packages/explorer/src/client/views/localView/held-lines.ts.mdmd.md#symbol-heldtitle)
- [`ladder-rooms.FILE_KEPT_AIR`](../../packages/explorer/src/client/views/localView/ladder-rooms.ts.mdmd.md#symbol-file_kept_air)
- [`ladder-rooms.FootCount`](../../packages/explorer/src/client/views/localView/ladder-rooms.ts.mdmd.md#symbol-footcount) (type-only)
- [`ladder-rooms.NAME_LINE`](../../packages/explorer/src/client/views/localView/ladder-rooms.ts.mdmd.md#symbol-name_line)
- [`ladder-rooms.fileLineRoom`](../../packages/explorer/src/client/views/localView/ladder-rooms.ts.mdmd.md#symbol-filelineroom)
- [`ladder-rooms.footHold`](../../packages/explorer/src/client/views/localView/ladder-rooms.ts.mdmd.md#symbol-foothold-function)
- [`ladder-rooms.footStackHold`](../../packages/explorer/src/client/views/localView/ladder-rooms.ts.mdmd.md#symbol-footstackhold-function)
- [`ladder-rooms.headHeight`](../../packages/explorer/src/client/views/localView/ladder-rooms.ts.mdmd.md#symbol-headheight)
- [`ladder-steps.LOOK_SCALES`](../../packages/explorer/src/client/views/localView/ladder-steps.ts.mdmd.md#symbol-look_scales)
- [`wire-gathering.hubLine`](../../packages/explorer/src/client/views/localView/wire-gathering.ts.mdmd.md#symbol-hubline)
- [`symbolAnchors.buildNormalizedAnchorKey`](../../packages/explorer/src/client/views/symbolAnchors.ts.mdmd.md#symbol-buildnormalizedanchorkey)
- [`Capture`](./capture.ts.mdmd.md#symbol-capture) (type-only)
- [`capture.CardCapture`](./capture.ts.mdmd.md#symbol-cardcapture) (type-only)
- [`capture.ChipCapture`](./capture.ts.mdmd.md#symbol-chipcapture) (type-only)
- [`capture.PreparedText`](./capture.ts.mdmd.md#symbol-preparedtext) (type-only)
- [`capture.RowCapture`](./capture.ts.mdmd.md#symbol-rowcapture) (type-only)
- [`reading-model.readingHeight`](./reading-model.ts.mdmd.md#symbol-readingheight)
<!-- LIVE-DOC:END Dependencies -->

# `scripts/layout-lab/capture.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/layout-lab/capture.ts`
- File Bytes: 55904
- Generated At: 2026-12-08T20:42:25.169Z

## Authored
### Purpose

The layout lab's capture of a Local Map scope: everything the card model needs to size every card at any width, read once from the built page in a browser, with the page's own numbers as the truth the model is held to.

### Notes

Opens the scope with every file retained whole (its own browser over the built bundle through `scopes.ts`, or a page the Playwright runner already shows) and reads it in one evaluation: every card's natural width, border and padding; every text block prepared by Pretext inside the page, where the canvas knows the fonts, and serialized whole so Pretext can lay it out again in node; every row's badge width; every test chip; each pin's horizontal place from a dot the page shows (a card whose rows are all collapsed has none, and then the grid's geometry says where one would be); the stylesheet's constants from computed styles and from probe elements, since a card's first dot may be collapsed to nothing; the height of one line of each font from a probe that stays until the membrane labels are read too; and the truth: each card's height and each pin's offset as the renderer rounds them, each label's height, the placement measure and the picture's size. Pretext's layout of each shown text at its element's width is checked against the element's own height as the capture runs, with the browser's one layout unit of tolerance, and disagreements are reported. The page runs code compiled by tsx, whose esbuild keeps function names by wrapping them in `__name(...)`, a helper the page lacks; `admitCompiledFunctions` defines it there first. A capture weighs hundreds of kilobytes and is rebuilt in seconds, so captures are not committed. Built 2026-10-06 for the lab the owner asked for ([Turn 7](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-7)), after the owner connected Pretext to the problem ([Turn 9](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-9)).
- Pretext enters the page as a module the lab serves from the page's own site, `/__pretext/lab-entry.js` beside Pretext's own files, since the page's Content-Security-Policy of 2026-10-21 runs no script written into it; until then the lab wrote that module inline. Pretext's files are found where Node resolves the package (2026-11-16, [Turn 5 of the November 15 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-5)), so that a builder's worktree, whose `node_modules` is the main checkout's, can capture; until then the path was the repository's own `node_modules`, which a worktree lacks.
- A capture is of the first paint: the page is seeded with the continuing search off (`searchStarts: 0`) before it loads (2026-10-07).
- A wrapper without a card is passed by (2026-10-08): a closed directory's box takes a wrapper of the cards' kind; the scopes open no directory and the card model does not hold one. A label is keyed by the directory it says it is for (`data-directory`), since its text now carries the count of what an encasing membrane hides; the text, name and count in one flow, is what the model lays out. Since 2026-10-20 a label's Open or Close and its More stand beside that text in a controls column, measured as the ancestry control is; before, an open membrane's X stood in the text and was not modelled.

The capture also records the actual test and asset filter controls. The retained URL defaults to showing assets; assuming the storage defaults instead would remove files from the lab's exploration. Older retained-scope captures without this field use the compressed URL defaults. This distinction was established while checking the warehouse scene for the [weighted competition work of October 13](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-2--recovered-owner-scope-reply).

The membrane ancestry control occupies a separate flex column beside the text caption. Captures therefore retain its actual reserved width and effective height, and prepare the caption itself as text. The headless label model composes the two instead of pretending an SVG button is a text glyph. Older captures without control measurements retain their original text-only geometry. This extension accompanies [the October 14 ancestor disclosure](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-11--pin-management-approved-ancestor-disclosure-and-directory-hubs).

Each row also records its controls, every child of the label's wrapper but the label and its badges (the Pin and More of [October 20](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#the-layout-lab-caught-the-label-buttons)), as their widths with the gap before each and the tallest of them, and the wrapper's frame from its computed style: margins, padding and border on each axis, nothing for a public row and the Internals row's dashed border. A row collapsed at capture has no boxes, so it takes the controls of a row the page showed; its frame needs no box. Both are optional, so older captures read as before. Without them the model ran 1 to 22 px short of every card on the day the controls arrived.

The natural widths are read as the page reads them since 2026-10-31, at the 1/64 px unit and up to the next pixel, after the first full gate over the seams found the page's rounded `offsetWidth` undercutting a path by a few hundredths of a pixel and wrapping it where the lab, holding Pretext to `TEXT_TOLERANCE`, kept the line ([the work notes of October 31](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-2)). The capture originally discarded explicit seams. The November 4 phone comparison found that flat text lost a real break opportunity: the current capture carries each wbr as a zero-width break in prepared text while retaining the plain name for consumers (dated correction from [Turn 8](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-8)).

November 4 captures each card’s actual typography, padding axes, reading blocks and overflow actions. Mixed-font runs are prepared with Pretext’s rich-inline API, preserving the text for standalone reflow. Font calibration uses a short line in a visible label’s real formatting context, restoring its original nodes/listeners immediately; this avoids accumulating fractional flex line-box differences. DOM geometry is quantized back to Chromium’s 1/64 px layout units after removing the camera transform. See the [integration record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-2).

The current capture uses PERSISTED_UI_VERSION rather than a stale literal, so its requested first-paint/search settings are applied. Fenced code is prepared with pre-wrap, retaining indentation and blank lines. A short line is calibrated inside the actual pre/code strut as well as flex labels: the formatting context can differ from a plain div probe by a layout unit per line. See the [integration record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-2).

The same learning-journey pass captures relationship controls above Purpose, including their intrinsic button sizes for independent flex wrapping. Short test labels are measured at intrinsic height rather than a neighboring chip’s stretched flex height. Rich prose preserves its computed word-wrapping behavior; the product explicitly wraps long prose tokens. Coarse-pointer browser checks compare the original phone capture with a separately rendered narrower cap. Older captures without placement metadata retain bottom-count behavior.

The [November 5 reading repair](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-9) exposed a capture-performance failure in the 93-card repository chain: repeated append/read/remove probes caused over a thousand stylesheet recalculations, and the test exceeded its deadline despite matching geometry. That round appended, read and removed independent constant probes together for each card, and removed the unused node-meta probe. Complete before/after captures agree after excluding only their capture timestamp; this changes the measurement work, not the fixture, model, deadline or tolerances.

The [November 9 audit](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-08/2026-11-08.1.record.md#turn-2) found that the remaining per-card probe cycles still invalidated scene styles between cards. The current capture appends the seven probes for every card before reading any, copies each card's own measured scalar values, then removes every probe in `finally` before normal card and text measurements. Parents, classes, captured fields and measurement rules remain unchanged; values are neither shared between cards nor cached across captures. Complete same-page captures are compared before and after, with the original implementation restored as a control and only `capturedAt` excluded. This is an instrument optimization; the page, card model, fixtures, deadlines and geometry tolerances are unchanged.

Since [Turn 12](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-12--november-6) a card capture carries `slot` for the fixed-slot composition, now the Card Text default: every public row's explicit height, measured from the first such row or taken from Slot Lines, and the Purpose's slot height, so that the model needs no text to give a slot card's height.

Since the far bands' round (2026-11-07, the root's fourth review) the pins it reads leave out the overview band's own hub (`overview-hub`), the node-level hub at a card's using side where that band's gathered wires arrive: the page registers it under `inbound:#hub`, never as the card's `inbound:*`, which stays Internals' dot. Read as a hub, it had stood in for that pin, and the lab and the headless command reported every card's `inbound:*` drifted, by the distance between Internals' dot and the card's middle, though the page's placement had not moved.

Since 2026-11-08 the capture records each card's `titleRoom` (the controls its header holds, a control's size and their hold, as the page computes them for the room after the name) and checks a title's height in node, by the card model's own `titleHeight`, rather than by Pretext's height of the name alone in the page: the page returns the title's line widths and its own height, and the warning is written by the same rule the card model sizes the card with.

Since 2026-11-13 ([the milestone after Turn 3](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-13/2026-11-13.1.record.md#turn-3)) a fixed-slot row whose description is not shown is short: the capture records it (`short`) and the slot's short height, and the card model gives such a row that height.

Since 2026-11-15 ([November 15, Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)) the capture reads only a drawn directory's label height from the page, for the drift check: the label is a strip of constant height, so its text, its controls' column and its padding, which the model laid out before, are no longer recorded. A capture made before that day still carries them and still loads.

Since 2026-11-22 the capture makes each kind of change to the page once for the whole picture. Two readings need the page changed first: a "more" or "read the whole file" control is read while shown, and a chip's own box while aligned to its line's start. Each was changed, read and put back where the walk met it, card by card, and every such write made the next read recompute the map: on the repository's pictures of 114 and 132 cards the capture took 21 and 22 s where the page had been drawn in 5. Now the controls the walk will meet are found first, in its own order, shown together, read and hidden again, and the chips likewise; the capture takes 6 to 7 s there and reads what it read, compared whole on the four deck scopes on one page back to back, the fonts merely listed in another order ([what was measured](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/gate-six-cases/README.md)). The natural widths and the probes had been read together since they were written, for the same reason.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The layout lab's capture of a Local Map scope: everything the card model
needs to size every card at any width, read once from the built page in a
browser. Text is prepared with Pretext inside the page, where the canvas
knows the fonts, and serialized; the card model lays it out again in node.
The capture also records what the page itself showed, the truth the lab's
model is held to.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CaptureUnconnected` {#symbol-captureunconnected}
- Type: type
- Source: [source](../../../../scripts/layout-lab/capture.ts#L27)

##### `CaptureUnconnected` — Summary
Unconnected-row choice recorded in historical captures before Folded became the sole behaviour.

#### `PreparedText` {#symbol-preparedtext}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/capture.ts#L30)

##### `PreparedText` — Summary
A text as Pretext prepared it in the page: its segments and their measured widths, laid out again by arithmetic.

#### `FontMetrics` {#symbol-fontmetrics}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/capture.ts#L39)

##### `FontMetrics` — Summary
A font as the page renders it: the canvas font string, the letter spacing, and the height of one line.

#### `RowCapture` {#symbol-rowcapture}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/capture.ts#L48)

##### `RowCapture` — Summary
One symbol row of a card: its name, its label's prepared text and the width of its type badges.

#### `ChipCapture` {#symbol-chipcapture}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/capture.ts#L77)

##### `ChipCapture` — Summary
A test chip's, or the test label's, box as the page drew it.

#### `SlotRoomsCapture` {#symbol-slotroomscapture}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/capture.ts#L86)

##### `SlotRoomsCapture` — Summary
Inputs a fixed-slot card's room model (`card-reading.ts` + `measureDisclosureGroups`) needs to recompute
`--head-gap` and `--foot-gap` at any proposed width when cards narrow or wrap. Absent in older captures.

#### `CardCapture` {#symbol-cardcapture}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/capture.ts#L113)

##### `CardCapture` — Summary
One card, as the page built it.

#### `CardConstants` {#symbol-cardconstants}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/capture.ts#L167)

##### `CardConstants` — Summary
The page's constants the card model composes with, read from computed styles.

#### `Capture` {#symbol-capture}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/capture.ts#L198)

##### `Capture` — Summary
A scope's capture: the fonts, the constants, every card, every label, the page's truth and the warnings.

#### `captureScope` {#symbol-capturescope}
- Type: function
- Source: [source](../../../../scripts/layout-lab/capture.ts#L231)
- Parameters: `run`: [`ScopeRun`](./scopes.ts.mdmd.md#symbol-scoperun); `preset`: [`LayoutPreset`](../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-layoutpreset)

##### `captureScope` — Summary
Opens the scope in a browser of the lab's own over the built bundle and reads the capture.

#### `captureFromPage` {#symbol-capturefrompage}
- Type: function
- Source: [source](../../../../scripts/layout-lab/capture.ts#L254)
- Parameters: `page`: `Page`; `run`: [`ScopeRun`](./scopes.ts.mdmd.md#symbol-scoperun)

##### `captureFromPage` — Summary
Reads the capture from a page already showing the scope's retained Local
Map, under any origin: Pretext is served to the page from the lab's own
node_modules and loaded as a module, then the page is read in one go. The
module that loads it is served too, from the page's own site, because the
page's Content-Security-Policy runs no script written into it.

#### `writeCapture` {#symbol-writecapture}
- Type: function
- Source: [source](../../../../scripts/layout-lab/capture.ts#L871)
- Parameters: `capture`: [`Capture`](#symbol-capture)

##### `writeCapture` — Summary
Writes a capture as compact JSON.

#### `readCaptureFile` {#symbol-readcapturefile}
- Type: function
- Source: [source](../../../../scripts/layout-lab/capture.ts#L877)

##### `readCaptureFile` — Summary
Reads a capture written by `writeCapture`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@chenglou/pretext` - `PreparedTextWithSegments` (type-only)
- `@chenglou/pretext/rich-inline` - `PreparedRichInline`, `RichInlineItem` (type-only)
- `@playwright/test` - `Page`, `chromium`
- `node:fs/promises`
- `node:path` - `path`
- [`layout-presets.LAYOUT_PRESETS`](../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-layout_presets)
- [`layout-presets.LayoutPreset`](../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-layoutpreset) (type-only)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`types.ExplorerFilters`](../../packages/explorer/src/client/types.ts.mdmd.md#symbol-explorerfilters) (type-only)
- [`card-model.TEXT_TOLERANCE`](./card-model.ts.mdmd.md#symbol-text_tolerance)
- [`card-model.TitleRoom`](./card-model.ts.mdmd.md#symbol-titleroom) (type-only)
- [`card-model.titleHeight`](./card-model.ts.mdmd.md#symbol-titleheight)
- [`reading-model.ReadingFlow`](./reading-model.ts.mdmd.md#symbol-readingflow) (type-only)
- [`scopes.ORIGIN`](./scopes.ts.mdmd.md#symbol-origin)
- [`scopes.ScopeRun`](./scopes.ts.mdmd.md#symbol-scoperun) (type-only)
- [`scopes.admitCompiledFunctions`](./scopes.ts.mdmd.md#symbol-admitcompiledfunctions)
- [`scopes.serveBundle`](./scopes.ts.mdmd.md#symbol-servebundle)
- [`still-picture.EVERY_CARD`](../../tests/e2e/still-picture.ts.mdmd.md#symbol-every_card)
- [`still-picture.localRetainUrl`](../../tests/e2e/still-picture.ts.mdmd.md#symbol-localretainurl)
<!-- LIVE-DOC:END Dependencies -->

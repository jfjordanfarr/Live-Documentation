# `packages/explorer/src/client/errors.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/errors.ts`
- File Bytes: 4796
- Generated At: 2026-12-09T01:05:32.623Z

## Authored
### Purpose
What the Explorer says when it cannot start, or stops: the status line in the sidebar's footer reads `Error: <message>`. A refusal the reader can act on, an `ExplorerRefusal`, is also its one sentence where the map would be, at reading size and alone; a fault the reader cannot act on opens the detail panel with its stack.

### Notes
- Created 2025-11-21 to surface JavaScript errors during development.
- `attachGlobalErrorHandler` listens for the window's `error` event and reports the first fault; promise rejections are not listened for, since the bootstrap in `index.ts` catches its own and reports them here.
- `ExplorerRefusal` and `OPENED_AS_FILE` (2026-11-12): a page opened as a file sat at "Loading..." forever, the second finding of [the first-visit evaluation](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md). The client now loads as a classic script, which a browser still runs for a page opened as a file, and `index.ts` refuses before asking for any data, with one sentence saying the Explorer must be served.
- The sentence was first said only in the status line, 11 px grey at the sidebar's foot, where the first visitor had not noticed "Loading..."; the same day a refusal became a paragraph in `#views`, `#explorer-refusal`, styled by `.explorer-refusal` in [shell.css](styles/shell.css.mdmd.md) at the reader's size and colour. The status line keeps its `Error:` copy, the form [the no-network spec](../../../../tests/e2e/no-network.spec.ts.mdmd.md) pins; a second refusal replaces the first, so the main area never says two. The page's other refusals a reader can act on, data or a history off the page's own site, missing, or not of a form this Explorer reads, take the same form; a later failure to load the history is said by the history control.
- A fault the reader cannot act on is reachable and announced since 2026-11-19, a finding of the design system's audit ([Turn 14 of the November 18 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14); [the pictures and measures](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Screenshots/shell-accessibility/README.md)). It had opened the detail panel by its class alone, leaving it `inert` and `aria-hidden` under the placeholder's heading "Select a Node", where no keyboard or screen reader could reach it. The panel is now made reachable as the reader's own reveal makes it, the heading says "The Explorer stopped", and the message is a `role="alert"` paragraph above the stack. The stack's inline `style` became `.fatal-stack` in [shell.css](styles/shell.css.mdmd.md). [The shell's accessibility spec](../../../../tests/e2e/shell-accessibility.spec.ts.mdmd.md) holds it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Formats fatal startup and runtime failures for the Explorer shell, splitting
actionable refusals from unexpected code faults.

An `ExplorerRefusal` (such as opening the page over `file:` or pointing at
off-origin data) prints a single plain sentence where the map would sit;
unhandled faults open the detail panel with an accessible alert and stack.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ExplorerRefusal` {#symbol-explorerrefusal}
- Type: class
- Source: [source](../../../../../../packages/explorer/src/client/errors.ts#L28)

##### `ExplorerRefusal` — Summary
What stops the Explorer that the reader can act on, said in one plain sentence: shown where the map would be, never with a stack.

#### `OPENED_AS_FILE` {#symbol-opened_as_file}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/errors.ts#L31)

##### `OPENED_AS_FILE` — Summary
The refusal of a page opened as a file, whose browser lets it read nothing beside it (2026-11-12).

#### `reportFatalExplorerError` {#symbol-reportfatalexplorererror}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/errors.ts#L68)

##### `reportFatalExplorerError` — Summary
Says what stopped the Explorer in the status line, as `Error: <message>`. A refusal is also its one sentence where
the map would be, at reading size and alone; a fault the reader cannot act on opens the detail panel under the
heading "The Explorer stopped", its message announced as an alert and its encoded stack below. The panel is made
reachable as the reader's own `reveal` makes it: until 2026-11-19 it was shown still `inert` and `aria-hidden`,
under "Select a Node", where neither a keyboard nor a screen reader could reach it.

#### `attachGlobalErrorHandler` {#symbol-attachglobalerrorhandler}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/errors.ts#L117)

##### `attachGlobalErrorHandler` — Summary
Installs a `window.error` listener that delegates to {@link reportFatalExplorerError}.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`template.detail-body`](../shared/template.html.mdmd.md#symbol-detail-body)
- [`template.detail-panel`](../shared/template.html.mdmd.md#symbol-detail-panel)
- [`template.detail-title`](../shared/template.html.mdmd.md#symbol-detail-title)
- [`template.main`](../shared/template.html.mdmd.md#symbol-main)
- [`template.stats-line`](../shared/template.html.mdmd.md#symbol-stats-line)
- [`template.views`](../shared/template.html.mdmd.md#symbol-views)
<!-- LIVE-DOC:END Dependencies -->

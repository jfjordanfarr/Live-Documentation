# `packages/explorer/src/client/copy/clipboard.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/copy/clipboard.ts`
- File Bytes: 4566
- Generated At: 2026-12-08T20:42:22.604Z

## Authored
### Purpose
The page's one way to write text to the clipboard from a press of its own, `writeClipboard` (the Clipboard API, and where that is missing or refused, the editing command `copy` answered by the page), and `showCopied`, the brief "Copied" with the text that stands above the thing for 1.5 s and is said in the page's status region.

### Notes
- Written on 2026-12-02. Knowledge Sources' copy buttons ([sources-view.ts](../panels/sources-view.ts.mdmd.md)) and the scanning page's Copy list ([scanner-ui.ts](../scanner-ui.ts.mdmd.md)) each carried their own Clipboard API call; both use `writeClipboard` now, with their own words for a refusal.
- The command's way answers `beforecopy` too, since with nothing selected Chromium refuses the command unless the page says it will copy.
- The sign takes no pointer and no focus, is hidden from assistive technology (the status region says the same words), fades over 0.2 s and goes at once under reduced motion; its look is `.copied-sign` in `styles/shell.css`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Putting text on the clipboard from a press of the page's own (a menu's Copy, a panel's copy button), and the brief
"Copied" that says it was done, at the thing. The page's one helper for both, so that each place that copies does not
carry its own (2026-12-02; the Knowledge Sources panel and the scanner page had each written theirs).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `writeClipboard` {#symbol-writeclipboard}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/clipboard.ts#L14)

##### `writeClipboard` — Summary
Write `text` to the clipboard; true when it was written. The asynchronous Clipboard API first; where it is missing or
refused, the editing command `copy`, which the page answers itself with the text. A page opened from disk or from a
plain address may have one and not the other; both need the press that asked, so call this from the press.

#### `COPIED_MS` {#symbol-copied_ms}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/copy/clipboard.ts#L52)

##### `COPIED_MS` — Summary
How long "Copied" stands, before it goes.

#### `showCopied` {#symbol-showcopied}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/copy/clipboard.ts#L61)
- Parameters: `near`: `DOMRectReadOnly`

##### `showCopied` — Summary
Say "Copied" and what was copied, at `near` (the thing's box on the screen), for about a second and a half, and in
the page's status region for a screen reader. It never takes the focus and never stands in the pointer's way. `copied`
false says "Not copied" instead, for a clipboard that refused.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`announce`](../announce.ts.mdmd.md#symbol-announce)
<!-- LIVE-DOC:END Dependencies -->

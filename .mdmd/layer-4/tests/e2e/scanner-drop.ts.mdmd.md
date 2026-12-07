# `tests/e2e/scanner-drop.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-drop.ts`
- File Bytes: 2987
- Generated At: 2026-12-07T05:04:57.515Z

## Authored
### Purpose
The one way the scanning page's browser cases open the page from disk and drop a folder on it. `openSlowed` gives the page a remembered leave-out list and makes every folder listing asked of the dropped folder's handles wait before it answers, counting them in `window.__listings`, so that a case can act on the leave-out screen while its walk still goes. `dropFolder` drops a folder on disk by the browser's own drag (`Input.dispatchDragEvent`), so the page is handed a real directory handle and walks it lazily, as it does for a person's drag or Pick Folder. `SCANNER_HTML` is the built page, or a kept copy that `LIVE_DOCS_SCANNER_HTML` names, to see a case fail on the page as it was before a mend.

### Notes
Written on 2026-12-04 when a third case needed the same setup ([the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)). Until then `scanner-leave-out-early.spec.ts` and `scanner-scan-while-listing.spec.ts` each carried their own copy of the slowed listing and the drag, written on 2026-12-03.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SCANNER_HTML` {#symbol-scanner_html}
- Type: const
- Source: [source](../../../../tests/e2e/scanner-drop.ts#L9)

##### `SCANNER_HTML` — Summary
The scanning page as built by `npm run live-docs:scanner` (and so by `npm run e2e:bundles`), or a copy of the page
kept elsewhere that `LIVE_DOCS_SCANNER_HTML` names: a page as it was before a mend, to see a case fail on it.

#### `slowedListings` {#symbol-slowedlistings}
- Type: function
- Source: [source](../../../../tests/e2e/scanner-drop.ts#L17)

##### `slowedListings` — Summary
Plain JavaScript run before the page's own script: a remembered leave-out list, names matched without case, and
every folder listing asked of the dropped folder's handles made to wait `waitMs` before it answers, counted in
`window.__listings`. The wait stands in for a slow disk and a slow machine, so that a case can act on the leave-out
screen while its walk still goes.

#### `openSlowed` {#symbol-openslowed}
- Type: function
- Source: [source](../../../../tests/e2e/scanner-drop.ts#L44)
- Parameters: `page`: `Page`

##### `openSlowed` — Summary
Opens the scanning page from disk with {@link slowedListings} installed, and waits for its drop zone.

#### `dropFolder` {#symbol-dropfolder}
- Type: function
- Source: [source](../../../../tests/e2e/scanner-drop.ts#L55)
- Parameters: `page`: `Page`

##### `dropFolder` — Summary
Drops a folder on disk on the page by the browser's own drag (the DevTools protocol's `Input.dispatchDragEvent`), so
that the page's drop is handed a real `FileSystemDirectoryHandle` and walks it lazily, as Pick Folder does and as a
person's drag does.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
<!-- LIVE-DOC:END Dependencies -->

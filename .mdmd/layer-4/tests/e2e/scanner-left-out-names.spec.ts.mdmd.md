# `tests/e2e/scanner-left-out-names.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-left-out-names.spec.ts`
- File Bytes: 10258
- Generated At: 2026-12-07T05:04:57.532Z

## Authored
### Purpose
Holds the scanning page to the owner's decision that a file a person left out of a scan is never named, only counted. The case:

- drops the planted-names fixture (`tests/integration/live-docs/left-out-fixture.ts`) on the page and scans it with the fixture's leave-out list;
- searches every view's text, the saved copy, the saved scan and the saved copy opened again for every planted name;
- searches the saved bytes for the list's own lines;
- checks that the reader and Knowledge Sources count the connections to files left out and what the scan left out.

### Notes
Written on 2026-12-03, before its mend, as the page's twin of the engine's case `left-out-names.test.ts`, on the same fixture. Before the mend it failed: the saved copy carried the list's text (and so `zzleftout` and `zzcasefold`) in its scan-meta block, and Knowledge Sources said nothing of what the scan left out. The owner's words (Turn 9 of 2026-12-03): "if it was deliberately excluded, we shouldn't even include its name. We could include the _number_ of excluded files". `LEFT_OUT_STILLS=<folder>` keeps stills of the reader and Knowledge Sources.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `textOf`
- `@playwright/test` - `CDPSession`, `Page`, `expect`, `test`
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
- [`left-out-fixture.DECLARED_NAMES`](../integration/live-docs/left-out-fixture.ts.mdmd.md#symbol-declared_names)
- [`left-out-fixture.LEAVE_OUT_LIST`](../integration/live-docs/left-out-fixture.ts.mdmd.md#symbol-leave_out_list)
- [`left-out-fixture.PLANTED_PATH_NAMES`](../integration/live-docs/left-out-fixture.ts.mdmd.md#symbol-planted_path_names)
- [`left-out-fixture.STILL_NAMED`](../integration/live-docs/left-out-fixture.ts.mdmd.md#symbol-still_named)
- [`left-out-fixture.writeLeftOutFixture`](../integration/live-docs/left-out-fixture.ts.mdmd.md#symbol-writeleftoutfixture)
<!-- LIVE-DOC:END Dependencies -->

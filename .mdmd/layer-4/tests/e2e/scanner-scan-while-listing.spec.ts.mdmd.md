# `tests/e2e/scanner-scan-while-listing.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-scan-while-listing.spec.ts`
- File Bytes: 5167
- Generated At: 2026-12-07T05:04:57.573Z

## Authored
### Purpose
Holds that Scan pressed while the dropped folder is still being listed waits for the listing's end, and then scans from that walk. The case:

- gives the page a remembered leave-out list with lines and slows every folder's listing;
- presses Scan as soon as the leave-out screen shows, and checks that the button stands pressed and the line says "Listing Files...";
- compares the saved scan's record of what was left out, and Knowledge Sources' rows for it, with the same list scanned after the listing ended.

### Notes
Written on 2026-12-03. Walking the page that day, the road builder found that Scan pressed during the listing scanned at once with what it had. A remembered list's lines then left files out, and the scan's record said nothing was. Root ruled the same day, as the builder proposed: the press is kept, and the scan starts at the walk's end. Before the mend the case could not be run, because the browser suite refused bundles older than the sources; the fault it holds is the one recorded in the sixth milestone of `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `textOf`
- `@playwright/test` - `Page`, `expect`, `test`
- `node:fs` - `fs`
- [`scanner-drop.SCANNER_HTML`](./scanner-drop.ts.mdmd.md#symbol-scanner_html)
- [`scanner-drop.dropFolder`](./scanner-drop.ts.mdmd.md#symbol-dropfolder)
- [`scanner-drop.openSlowed`](./scanner-drop.ts.mdmd.md#symbol-openslowed)
- [`scanner-sample.makeScaleShapedSample`](./scanner-sample.ts.mdmd.md#symbol-makescaleshapedsample)
<!-- LIVE-DOC:END Dependencies -->

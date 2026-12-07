# `tests/e2e/scanner-answers.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-answers.spec.ts`
- File Bytes: 5562
- Generated At: 2026-12-07T05:04:57.505Z

## Authored
### Purpose
Holds that the scanning page answers all through a scan, whatever one file costs to read. A made folder of C# and PowerShell with one bundled script of about three megabytes beside them (one line, as a minifier leaves it) is dropped on the page and scanned with the processor slowed four times. From Scan pressed until the stored form is read back ("Opening Map..."), no long task of the page's thread may last longer than a second, and a question asked of the page every 250 ms must be answered within a second.

### Notes
Written on 2026-12-04 ([the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)) for the scan's longest silence: 5.5 s inside "Connecting Files..." at the owner's scale, slowed, one bundled script read in one piece on the page's thread. The scan now runs in a worker (`scan-worker.ts`). Tagged `@alone`: its slowed scan of a large file fills much of its time. "Opening Map..." is left out of the bound: the stored form read back and the Explorer drawn still run on the page's thread, in two steps. The measurements before and after are in the scanning-page journey probe's section of 2026-12-04.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- `node:fs` - `fs`
- `node:path` - `path`
- [`scanner-drop.SCANNER_HTML`](./scanner-drop.ts.mdmd.md#symbol-scanner_html)
- [`scanner-drop.dropFolder`](./scanner-drop.ts.mdmd.md#symbol-dropfolder)
- [`scanner-drop.openSlowed`](./scanner-drop.ts.mdmd.md#symbol-openslowed)
- [`scanner-sample.makeScannerSample`](./scanner-sample.ts.mdmd.md#symbol-makescannersample)
<!-- LIVE-DOC:END Dependencies -->

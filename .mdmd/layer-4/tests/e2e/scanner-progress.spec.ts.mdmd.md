# `tests/e2e/scanner-progress.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-progress.spec.ts`
- File Bytes: 11577
- Generated At: 2026-12-07T05:04:57.552Z

## Authored
### Purpose
Holds the scanning page to what a person sees while it works on a weak machine, the processor slowed four times. No count the progress line shows goes backwards or starts again under the same words. What it shows changes at least every few seconds. The main thread's longest task stays under a bound. "Listing Files..." is shown while a chosen folder is listed, and something is shown after "Saving... (100%)" until the first picture. Each case reads one scan of a made .NET and PowerShell folder (`scanner-sample.ts`).

### Notes
Written on 2026-12-03 as the oracle of the mend that followed the scanning page's walk on DNN Platform, dbatools and tSQLt (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`). That walk found the progress line standing still for two minutes while the C# and PowerShell readers built their tables, its count starting again from the beginning under the same words, and tasks of up to 16 s. Every case failed on the code before the mend. The bounds are the motion cases' rule: at least twice the most measured, with the measurement beside them in the file.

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
- `node:url` - `pathToFileURL`
- [`scanner-sample.makeScannerSample`](./scanner-sample.ts.mdmd.md#symbol-makescannersample)
<!-- LIVE-DOC:END Dependencies -->

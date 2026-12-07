# `tests/e2e/scanner-same-bytes.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-same-bytes.spec.ts`
- File Bytes: 3753
- Generated At: 2026-12-07T05:04:57.563Z

## Authored
### Purpose
Holds that the scanning page gives the same stored form, byte for byte, when one folder (the estate sample) is scanned twice in it.

### Notes
Written on 2026-12-03 before its mend, and seen failing: each file carried the clock of its reading as its `generatedAt`, so two scans differed (5,605 and 5,604 bytes). The scanning page journey's record (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`) found tSQLt, dbatools and DNN differing in every pair, and only there.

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
- [`fixture.copyFixture`](../../scripts/oracle/fixture.ts.mdmd.md#symbol-copyfixture)
<!-- LIVE-DOC:END Dependencies -->

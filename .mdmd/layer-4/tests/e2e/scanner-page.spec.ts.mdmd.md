# `tests/e2e/scanner-page.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-page.spec.ts`
- File Bytes: 16191
- Generated At: 2026-12-07T05:04:57.546Z

## Authored
### Purpose
Playwright `file://` end-to-end regressions for `dist/scanner/live-documentation-scanner.html`, verifying strict no-network CSP, live one-list leave-out editing, plain-English scan progress, in-browser 2D and 3D Explorer hydration, Filled and Blank HTML self-save round-trips with identical CSP hashes, and honest refusal of tampered `.fpk` files.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`) after visual verification of the six `wave3-scanning-page/` stills.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- `node:fs` - `fs`
- `node:http` - `http`
- `node:os` - `os`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
- [`fixture.copyFixture`](../../scripts/oracle/fixture.ts.mdmd.md#symbol-copyfixture)
- [`scanner-drop.dropFolder`](./scanner-drop.ts.mdmd.md#symbol-dropfolder)
<!-- LIVE-DOC:END Dependencies -->

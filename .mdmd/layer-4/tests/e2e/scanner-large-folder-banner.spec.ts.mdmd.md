# `tests/e2e/scanner-large-folder-banner.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-large-folder-banner.spec.ts`
- Generated At: 2026-12-05T03:56:45.102Z

## Authored
### Purpose
Playwright `file://` end-to-end tests for the Option B large-folder warning banner on the scanning page's leave-out screen.

### Notes
Added 2026-12-05 to verify zero false banner on `estate`, live `"Keep one copy"` application and Undo on a multi-branch export, large single-copy banner without a copy button, and the non-Chromium fallback when `performance.memory` is absent.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `expect`, `test`
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
- [`scanner-drop.SCANNER_HTML`](./scanner-drop.ts.mdmd.md#symbol-scanner_html)
<!-- LIVE-DOC:END Dependencies -->

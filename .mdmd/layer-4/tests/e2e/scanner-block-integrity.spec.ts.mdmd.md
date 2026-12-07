# `tests/e2e/scanner-block-integrity.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-block-integrity.spec.ts`
- File Bytes: 7020
- Generated At: 2026-12-07T05:04:57.511Z

## Authored
### Purpose
Playwright `file://` end-to-end tests proving the scanning page refuses tampered or deleted worker and WebAssembly grammar blocks and safely round-trips metadata containing `<!--`.

### Notes
Added 2026-12-05 directly from independent-review reproducers so tampered grammar blocks never silently drop files into an empty or partial Explorer, and folder names containing `<!--` survive Filled HTML self-saving under identical CSP.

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
- [`worker-block.BLOCK_REFUSED`](../../packages/explorer/src/client/worker-block.ts.mdmd.md#symbol-block_refused)
- [`scanner-drop.SCANNER_HTML`](./scanner-drop.ts.mdmd.md#symbol-scanner_html)
<!-- LIVE-DOC:END Dependencies -->

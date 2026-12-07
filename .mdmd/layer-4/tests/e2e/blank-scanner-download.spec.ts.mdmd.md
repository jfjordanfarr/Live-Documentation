# `tests/e2e/blank-scanner-download.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/blank-scanner-download.spec.ts`
- File Bytes: 13128
- Generated At: 2026-12-07T05:04:56.562Z

## Authored
### Purpose
End-to-end Playwright regressions proving that hosted static Explorer builds expose blank-copy downloads and scanner links in both Knowledge Sources and the sidebar, produce a strict-CSP single-file HTML copy that opens cleanly from disk over `file://`, reject hostile URLs, avoid duplicating `#scanner-explorer-bar` inside the scanning page, and meet design-audit and contrast standards across Graphite vivid and Paper.

### Notes
Added on 2026-12-05 for the owner's standing requirement that every copy of Live Documentation can produce a fresh blank copy ready to take its first scan.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Download`, `Page`, `expect`, `test`
- `node:crypto` - `createHash`
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`storedForm.Scan`](../../packages/stored-form/src/storedForm.ts.mdmd.md#symbol-scan) (type-only)
- [`storedForm.writeScan`](../../packages/stored-form/src/storedForm.ts.mdmd.md#symbol-writescan)
- [`contrast.AA_SMALL_TEXT`](./contrast.ts.mdmd.md#symbol-aa_small_text)
- [`contrast.backdrop`](./contrast.ts.mdmd.md#symbol-backdrop)
- [`contrast.contrastRatio`](./contrast.ts.mdmd.md#symbol-contrastratio)
- [`contrast.parseColour`](./contrast.ts.mdmd.md#symbol-parsecolour)
- [`design-audit.describeFaults`](./design-audit.ts.mdmd.md#symbol-describefaults)
- [`design-audit.overlapsAmong`](./design-audit.ts.mdmd.md#symbol-overlapsamong)
- [`design-audit.textBoxes`](./design-audit.ts.mdmd.md#symbol-textboxes)
- [`design-audit.truncations`](./design-audit.ts.mdmd.md#symbol-truncations)
<!-- LIVE-DOC:END Dependencies -->

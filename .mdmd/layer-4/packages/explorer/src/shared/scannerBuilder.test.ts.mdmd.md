# `packages/explorer/src/shared/scannerBuilder.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/shared/scannerBuilder.test.ts`
- File Bytes: 8290
- Generated At: 2026-12-07T05:04:55.202Z

## Authored
### Purpose
Unit tests for `scannerBuilder.ts`, proving zero Node builtins in the esbuild metafile, exact SHA-256 CSP script hash matching, all nine inlined grammar payloads, and byte-identical script hashes between blank and pre-filled HTML outputs.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `Scan`, `writeScan`
- `node:crypto` - `createHash`
- `node:fs/promises`
- `node:module` - `isBuiltin`
- `node:os`
- `node:path`
- `node:zlib` - `gunzipSync`
- [`scannerBuilder.BuildScannerHtmlResult`](./scannerBuilder.ts.mdmd.md#symbol-buildscannerhtmlresult) (type-only)
- [`scannerBuilder.SCANNER_GRAMMARS`](./scannerBuilder.ts.mdmd.md#symbol-scanner_grammars)
- [`scannerBuilder.buildScannerHtml`](./scannerBuilder.ts.mdmd.md#symbol-buildscannerhtml)
- [`scannerBuilder.hasHtmlScriptEscapeHazard`](./scannerBuilder.ts.mdmd.md#symbol-hashtmlscriptescapehazard)
- [`scannerBuilder.scannerCspForHash`](./scannerBuilder.ts.mdmd.md#symbol-scannercspforhash)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

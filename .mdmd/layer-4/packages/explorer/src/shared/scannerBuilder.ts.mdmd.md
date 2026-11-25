# `packages/explorer/src/shared/scannerBuilder.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/shared/scannerBuilder.ts`
- Generated At: 2026-11-25T06:34:15.161Z

## Authored
### Purpose
Builds the single self-contained scanning HTML page (`live-documentation-scanner.html`), bundling `scanner-entry.ts` with zero Node builtins, extracting Explorer body markup from `template.html`, inlining CSS stylesheets and all nine gzipped tree-sitter `.wasm` grammars, computing the strict no-network SHA-256 CSP header (`connect-src 'none'`, `'wasm-unsafe-eval'`, `worker-src blob:`), and optionally pre-embedding a `.fpk` stored-form scan.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`). Used by `scripts/live-docs/build-scanner.ts` and `scripts/live-docs/visualize-static.ts --single-file`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScannerEmbeddedMeta` {#symbol-scannerembeddedmeta}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L31)

##### `ScannerEmbeddedMeta` — Summary
Metadata embedded alongside a stored-form scan inside `#live-docs-scan-meta`.

#### `BuildScannerHtmlOptions` {#symbol-buildscannerhtmloptions}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L47)

##### `BuildScannerHtmlOptions` — Summary
Options controlling {@link buildScannerHtml}.

#### `BuildScannerHtmlResult` {#symbol-buildscannerhtmlresult}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L59)

##### `BuildScannerHtmlResult` — Summary
Result returned by {@link buildScannerHtml}.

#### `SCANNER_GRAMMARS` {#symbol-scanner_grammars}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L76)

##### `SCANNER_GRAMMARS` — Summary
The 9 `.wasm` files inlined as gzipped base64 `<script data-grammar="...">` payloads: the tree-sitter runtime,
PowerShell, and the 7 bundled language grammars (`c-sharp`, `cpp`, `go`, `java`, `python`, `ruby`, `rust`).

#### `scannerCspForHash` {#symbol-scannercspforhash}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L96)

##### `scannerCspForHash` — Summary
Formats the strict `file://`-verified Content-Security-Policy header for a given script SHA-256 hash.

#### `buildScannerHtml` {#symbol-buildscannerhtml}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L215)
- Parameters: `options`: [`BuildScannerHtmlOptions`](#symbol-buildscannerhtmloptions)

##### `buildScannerHtml` — Summary
Builds the single self-contained HTML scanning page and writes it to `options.outputFile`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `esbuild` - `Metafile`, `Plugin`, `build`
- `node:crypto` - `createHash`
- `node:fs/promises`
- `node:module` - `isBuiltin`
- `node:path`
- `node:zlib` - `gzipSync`
- [`palette.DEFAULT_PALETTE`](../client/palette.ts.mdmd.md#symbol-default_palette)
- [`palette.PALETTES`](../client/palette.ts.mdmd.md#symbol-palettes)
- [`palette.paletteStylesheet`](../client/palette.ts.mdmd.md#symbol-palettestylesheet)
<!-- LIVE-DOC:END Dependencies -->

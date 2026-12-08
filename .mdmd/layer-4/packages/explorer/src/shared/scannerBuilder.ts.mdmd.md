# `packages/explorer/src/shared/scannerBuilder.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/shared/scannerBuilder.ts`
- File Bytes: 17758
- Generated At: 2026-12-08T20:42:24.742Z

## Authored
### Purpose
Builds the single self-contained scanning HTML page (`live-documentation-scanner.html`), bundling `scanner-entry.ts` with zero Node builtins, extracting Explorer body markup from `template.html`, inlining CSS stylesheets and all nine gzipped tree-sitter `.wasm` grammars, computing the strict no-network SHA-256 CSP header (`connect-src 'none'`, `'wasm-unsafe-eval'`, `worker-src blob:`), and optionally pre-embedding a `.fpk` stored-form scan.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`). Used by `scripts/live-docs/build-scanner.ts` and `scripts/live-docs/visualize-static.ts --single-file`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Builds the single self-contained HTML scanning page (blank or pre-filled with a stored-form scan).

Combines:
- Explorer's `template.html` body markup (single source of truth; zero duplicated markup),
- Explorer's palette stylesheet + `styles.css` (with `@import`s inlined in exact cascade order) + `styles/scanner.css`,
- All 9 tree-sitter WebAssembly payloads (runtime + PowerShell + 7 bundled language grammars) gzipped and base64-encoded
  inside non-executable `<script type="application/octet-stream" data-grammar="...">` blocks, each verified before
  compilation against its SHA-256 baked into the page's own script (`worker-block.ts`),
- Non-executable `#live-docs-stored-scan` and `#live-docs-scan-meta` data blocks (empty for a blank scanner, populated
  when `embedScan` is supplied), and
- The scan's worker script, an IIFE bundle of `client/scan-worker-entry.ts` (the engine and TypeScript), gzipped and
  base64-encoded in a non-executable `<script id="live-docs-scan-worker" type="application/octet-stream">` block that
  the page makes into its scan's worker when a scan begins, after checking it against the SHA-256 its own script
  carries (`worker-block.ts`), and
- One IIFE browser bundle of `client/scanner-entry.ts` built by esbuild with ZERO Node builtins under `packages/`,
  pinned by its exact SHA-256 hash in the page's strict `Content-Security-Policy` meta tag (`connect-src 'none'`),
  with the hashes of the worker script and every grammar block written into it.

Because the executable `<script>` never varies with embedded scan data, blank and pre-filled HTML files (and every
later self-saved copy generated in the browser) keep the exact same SHA-256 CSP hash. Until 2026-12-04 the worker
was made from the page's own script, which so held the engine; the page's thread compiled and started it before its
first screen (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScannerEmbeddedMeta` {#symbol-scannerembeddedmeta}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L49)

##### `ScannerEmbeddedMeta` — Summary
Metadata embedded alongside a stored-form scan inside `#live-docs-scan-meta`.

#### `BuildScannerHtmlOptions` {#symbol-buildscannerhtmloptions}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L63)

##### `BuildScannerHtmlOptions` — Summary
Options controlling {@link buildScannerHtml}.

#### `BuildScannerHtmlResult` {#symbol-buildscannerhtmlresult}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L75)

##### `BuildScannerHtmlResult` — Summary
Result returned by {@link buildScannerHtml}.

#### `SCANNER_GRAMMARS` {#symbol-scanner_grammars}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L110)

##### `SCANNER_GRAMMARS` — Summary
The 9 `.wasm` files inlined as gzipped base64 `<script data-grammar="...">` payloads, as absolute paths: the
tree-sitter runtime and the 8 language grammars the readers name (`readTree("<grammar>", …)`), each the engine's
own build under `packages/engine/grammars/<grammar>/` where there is one (PowerShell's since 2026-10-16, C#'s since
2026-12-04), as the command line's host prefers it (`nodeGrammars.ts`), and otherwise `@vscode/tree-sitter-wasm`'s.
The packages' files are found by Node's resolution; until 2026-11-30 they were read from a `node_modules` under the
checkout, which a git worktree does not have, so the scanning page could not be built there
(`tests/page-scan/build-page.mjs` was mended the same way that afternoon).

#### `scannerCspForHash` {#symbol-scannercspforhash}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L126)

##### `scannerCspForHash` — Summary
Formats the strict `file://`-verified Content-Security-Policy header for a given script SHA-256 hash.

#### `hasHtmlScriptEscapeHazard` {#symbol-hashtmlscriptescapehazard}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L150)

##### `hasHtmlScriptEscapeHazard` — Summary
Simulates the HTML5 script-data tokenizer over an inline `<script>` body and reports whether it would prematurely
terminate on `</script` or end in `script data double escaped state` (where the real closing `</script>` tag would
be swallowed as script text).

#### `buildScannerHtml` {#symbol-buildscannerhtml}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/scannerBuilder.ts#L309)
- Parameters: `options`: [`BuildScannerHtmlOptions`](#symbol-buildscannerhtmloptions)

##### `buildScannerHtml` — Summary
Builds the single self-contained HTML scanning page and writes it to `options.outputFile`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `esbuild` - `Metafile`, `Plugin`, `build`
- `node:crypto` - `createHash`
- `node:fs` - `existsSync`
- `node:fs/promises`
- `node:module` - `createRequire`, `isBuiltin`
- `node:path`
- `node:zlib` - `gzipSync`
- [`palette.DEFAULT_PALETTE`](../client/palette.ts.mdmd.md#symbol-default_palette)
- [`palette.PALETTES`](../client/palette.ts.mdmd.md#symbol-palettes)
- [`palette.paletteStylesheet`](../client/palette.ts.mdmd.md#symbol-palettestylesheet)
<!-- LIVE-DOC:END Dependencies -->

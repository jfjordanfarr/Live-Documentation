# `packages/explorer/src/client/stored-scan.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/stored-scan.ts`
- File Bytes: 11722
- Generated At: 2026-12-08T20:42:23.161Z

## Authored
### Purpose
Client-side decoding, verification, and self-save serialization for embedded `@live-documentation/stored-form` scans inside a single-file HTML Explorer. Converts base64 scan bytes cleanly without blowing the call stack, verifies them via `readScan` + `graphOf`, and serializes Filled or Blank HTML copies from the pristine startup DOM root while keeping the executable `<script>` and its SHA-256 CSP hash intact.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`). Shared between `index.ts` (for `file://` hydration) and `scanner-ui.ts` / `scanner-entry.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Stored-form hydration and self-contained HTML serialization for the Explorer and single-file scanning page.

Pure browser-safe module: decodes base64 safely in chunks (never spreading large byte arrays onto the call stack),
verifies embedded or opened `.fpk` scans via `@live-documentation/stored-form`'s `readScan` and derives their
`LiveDocGraph` as `graphOf` does, in slices that give the page its turns, and clones the startup pristine DOM root
to save filled or blank self-contained HTML copies whose executable `<script>` keeps the exact same SHA-256 CSP hash
across generations.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `EmbeddedScanMeta` {#symbol-embeddedscanmeta}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L47)

##### `EmbeddedScanMeta` — Summary
Metadata stored alongside an embedded stored-form scan in `#live-docs-scan-meta`.

#### `STORED_SCAN_ELEMENT_ID` {#symbol-stored_scan_element_id}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L61)

##### `STORED_SCAN_ELEMENT_ID` — Summary
DOM id of the non-executable data block holding base64-encoded stored-form bytes.

#### `SCAN_META_ELEMENT_ID` {#symbol-scan_meta_element_id}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L64)

##### `SCAN_META_ELEMENT_ID` — Summary
DOM id of the non-executable JSON block holding {@link EmbeddedScanMeta}.

#### `bytesToBase64` {#symbol-bytestobase64}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L78)

##### `bytesToBase64` — Summary
Encodes raw bytes to standard base64 in fixed-size chunks without spreading onto the call stack.

#### `base64ToBytes` {#symbol-base64tobytes}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L95)

##### `base64ToBytes` — Summary
Decodes standard base64 (ignoring ASCII whitespace) into a `Uint8Array` without using call-stack spreads.

#### `hydrateStoredScan` {#symbol-hydratestoredscan}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L111)

##### `hydrateStoredScan` — Summary
Verifies raw stored-form (`.fpk`) bytes with {@link readScan} and projects them to {@link StaticExplorerData}, the
graph `graphOf` derives, made through {@link graphViewOf}. Between slices the page is given a turn, and `step` is told
the work done of the whole, to draw it. Throws {@link ExplorerRefusal} when the bytes are refused.

#### `readEmbeddedScan` {#symbol-readembeddedscan}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L190)

##### `readEmbeddedScan` — Summary
Reads an embedded stored-form scan and its metadata from `#live-docs-stored-scan` and `#live-docs-scan-meta`, or
returns `null` when no embedded scan bytes are present.

#### `serializeSelfContainedHtml` {#symbol-serializeselfcontainedhtml}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L220)

##### `serializeSelfContainedHtml` — Summary
Produces a complete self-contained HTML document from the startup pristine root clone: populates `#live-docs-stored-scan`
and `#live-docs-scan-meta` when saving a filled copy, or clears both when saving a blank scanner copy. Because the
executable `<script>` text is never touched, every saved copy keeps the exact same SHA-256 CSP hash.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `CHUNK`, `GraphFile`, `Scan`, `graphViewOf`, `readScan`
- [`graph.LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`errors.ExplorerRefusal`](./errors.ts.mdmd.md#symbol-explorerrefusal)
- [`graph.STEPS_A_FILE`](../shared/graph.ts.mdmd.md#symbol-steps_a_file)
- [`graph.explorerGraphInTurns`](../shared/graph.ts.mdmd.md#symbol-explorergraphinturns)
- [`StaticExplorerData`](../shared/staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata) (type-only)
<!-- LIVE-DOC:END Dependencies -->

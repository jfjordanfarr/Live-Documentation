# `packages/explorer/src/client/stored-scan.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/stored-scan.ts`
- Generated At: 2026-12-04T17:50:22.593Z

## Authored
### Purpose
Client-side decoding, verification, and self-save serialization for embedded `@live-documentation/stored-form` scans inside a single-file HTML Explorer. Converts base64 scan bytes cleanly without blowing the call stack, verifies them via `readScan` + `graphOf`, and serializes Filled or Blank HTML copies from the pristine startup DOM root while keeping the executable `<script>` and its SHA-256 CSP hash intact.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`). Shared between `index.ts` (for `file://` hydration) and `scanner-ui.ts` / `scanner-entry.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `EmbeddedScanMeta` {#symbol-embeddedscanmeta}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L30)

##### `EmbeddedScanMeta` — Summary
Metadata stored alongside an embedded stored-form scan in `#live-docs-scan-meta`.

#### `STORED_SCAN_ELEMENT_ID` {#symbol-stored_scan_element_id}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L44)

##### `STORED_SCAN_ELEMENT_ID` — Summary
DOM id of the non-executable data block holding base64-encoded stored-form bytes.

#### `SCAN_META_ELEMENT_ID` {#symbol-scan_meta_element_id}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L47)

##### `SCAN_META_ELEMENT_ID` — Summary
DOM id of the non-executable JSON block holding {@link EmbeddedScanMeta}.

#### `bytesToBase64` {#symbol-bytestobase64}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L61)

##### `bytesToBase64` — Summary
Encodes raw bytes to standard base64 in fixed-size chunks without spreading onto the call stack.

#### `base64ToBytes` {#symbol-base64tobytes}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L78)

##### `base64ToBytes` — Summary
Decodes standard base64 (ignoring ASCII whitespace) into a `Uint8Array` without using call-stack spreads.

#### `hydrateStoredScan` {#symbol-hydratestoredscan}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L95)

##### `hydrateStoredScan` — Summary
Verifies raw stored-form (`.fpk`) bytes with {@link readScan} and projects them to {@link StaticExplorerData}, the
graph `graphOf` derives, made through {@link graphViewOf}. `step` is called between slices with the work done of
the whole, and is the page's turn; without one each slice waits for a timer. Throws {@link ExplorerRefusal} when the
bytes are refused.

#### `readEmbeddedScan` {#symbol-readembeddedscan}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L170)

##### `readEmbeddedScan` — Summary
Reads an embedded stored-form scan and its metadata from `#live-docs-stored-scan` and `#live-docs-scan-meta`, or
returns `null` when no embedded scan bytes are present.

#### `serializeSelfContainedHtml` {#symbol-serializeselfcontainedhtml}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/stored-scan.ts#L199)

##### `serializeSelfContainedHtml` — Summary
Produces a complete self-contained HTML document from the startup pristine root clone: populates `#live-docs-stored-scan`
and `#live-docs-scan-meta` when saving a filled copy, or clears both when saving a blank scanner copy. Because the
executable `<script>` text is never touched, every saved copy keeps the exact same SHA-256 CSP hash.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `GraphFile`, `Scan`, `graphViewOf`, `readScan`
- [`graph.LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`errors.ExplorerRefusal`](./errors.ts.mdmd.md#symbol-explorerrefusal)
- [`graph.STEPS_A_FILE`](../shared/graph.ts.mdmd.md#symbol-steps_a_file)
- [`graph.explorerGraphInTurns`](../shared/graph.ts.mdmd.md#symbol-explorergraphinturns)
- [`StaticExplorerData`](../shared/staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata) (type-only)
<!-- LIVE-DOC:END Dependencies -->

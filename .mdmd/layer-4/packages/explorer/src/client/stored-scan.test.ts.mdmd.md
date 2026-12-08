# `packages/explorer/src/client/stored-scan.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/stored-scan.test.ts`
- File Bytes: 18883
- Generated At: 2026-12-08T16:03:31.859Z

## Authored
### Purpose
Unit tests for `stored-scan.ts` covering call-stack-safe base64 round-trips (>200 KB), valid `.fpk` hydration into `StaticExplorerData`, honest `ExplorerRefusal` on tampered binaries, and Filled/Blank HTML self-save preserving the exact executable `<script>` SHA-256 hash.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `CHUNK`, `Scan`, `graphOf`, `readScan`, `writeScan`
- `node:crypto` - `createHash`
- [`graph.LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`errors.ExplorerRefusal`](./errors.ts.mdmd.md#symbol-explorerrefusal)
- [`stored-scan.EmbeddedScanMeta`](./stored-scan.ts.mdmd.md#symbol-embeddedscanmeta) (type-only)
- [`stored-scan.SCAN_META_ELEMENT_ID`](./stored-scan.ts.mdmd.md#symbol-scan_meta_element_id)
- [`stored-scan.STORED_SCAN_ELEMENT_ID`](./stored-scan.ts.mdmd.md#symbol-stored_scan_element_id)
- [`stored-scan.base64ToBytes`](./stored-scan.ts.mdmd.md#symbol-base64tobytes)
- [`stored-scan.bytesToBase64`](./stored-scan.ts.mdmd.md#symbol-bytestobase64)
- [`stored-scan.hydrateStoredScan`](./stored-scan.ts.mdmd.md#symbol-hydratestoredscan)
- [`stored-scan.readEmbeddedScan`](./stored-scan.ts.mdmd.md#symbol-readembeddedscan)
- [`stored-scan.serializeSelfContainedHtml`](./stored-scan.ts.mdmd.md#symbol-serializeselfcontainedhtml)
- [`graph.STEPS_A_FILE`](../shared/graph.ts.mdmd.md#symbol-steps_a_file)
- [`graph.explorerGraphOf`](../shared/graph.ts.mdmd.md#symbol-explorergraphof)
- `vitest` - `describe`, `expect`, `it`, `vi`
<!-- LIVE-DOC:END Dependencies -->

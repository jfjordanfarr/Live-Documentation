# `packages/engine/src/tooling/extractionCache.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/tooling/extractionCache.test.ts`
- File Bytes: 15328
- Generated At: 2026-12-09T00:01:19.917Z

## Authored
### Purpose
Unit tests verifying the pure-TypeScript SHA-256 implementation and every invariant of `RunExtractionCache`: fast stat hits, 2-second racy-mtime verification, content-hash hits, tool-key/version invalidation, `deep` process-mark replay, failure non-caching, codec recovery, pruning, and prototype-named paths.

### Notes
Added on 2026-12-08 with `extractionCache.ts`. Uses an in-memory `FileHost` harness to assert exact `host.read` and `host.stat` call counts.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:crypto`
- [`processMark.markProcess`](../live-docs/processMark.ts.mdmd.md#symbol-markprocess)
- [`processMark.processMarkCount`](../live-docs/processMark.ts.mdmd.md#symbol-processmarkcount)
- [`extractionCache.EXTRACTION_CACHE_FORMAT_VERSION`](./extractionCache.ts.mdmd.md#symbol-extraction_cache_format_version)
- [`extractionCache.FactCodec`](./extractionCache.ts.mdmd.md#symbol-factcodec) (type-only)
- [`extractionCache.RACY_MTIME_WINDOW_MS`](./extractionCache.ts.mdmd.md#symbol-racy_mtime_window_ms)
- [`extractionCache.RunExtractionCache`](./extractionCache.ts.mdmd.md#symbol-runextractioncache)
- [`extractionCache.SerializedExtractionCache`](./extractionCache.ts.mdmd.md#symbol-serializedextractioncache) (type-only)
- [`extractionCache.sha256Hex`](./extractionCache.ts.mdmd.md#symbol-sha256hex)
- [`workspaceFiles.FileHost`](./workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.workspaceReads`](./workspaceFiles.ts.mdmd.md#symbol-workspacereads-function)
- `vitest` - `describe`, `expect`, `it`, `vi`
<!-- LIVE-DOC:END Dependencies -->

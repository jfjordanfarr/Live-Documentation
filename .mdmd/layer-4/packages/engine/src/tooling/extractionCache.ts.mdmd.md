# `packages/engine/src/tooling/extractionCache.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/tooling/extractionCache.ts`
- File Bytes: 21715
- Generated At: 2026-12-09T00:22:36.986Z

## Authored
### Purpose
Implements the browser-safe Path 1 per-file extraction cache coordinator (`RunExtractionCache`) and pure-TypeScript SHA-256 fallback used across every language reader without requiring Git or Node.js modules.

### Notes
Added on 2026-12-08 (following the owner's Path 1 confirmation in Turn 7 of 2026-12-08 and 2026-10-19 Turns 4–8). Validates files at most once per run via `(rawSize, mtimeMs)` with a 2-second racy-mtime guard and SHA-256 content-hash fallback, replays `markProcess("deep")` on cache hits, and keeps cross-file resolution outside the cache.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Persistent per-file extracted-fact cache for Live Documentation (Path 1).

Caches pure per-file extracted syntax facts and source reading metadata keyed by tool identity, workspace-relative
path, `(rawSize, mtimeMs)`, and SHA-256 content hash, while cross-file resolution always runs fresh across the whole
current workspace on every scan. Works without Git (CI, TFS, local Git, browser hosts) and imports nothing from
Node.js so the browser scanning page bundles it with zero Node stand-ins.

Fast `stat` hits skip reading file bytes only when `(size, mtimeMs)` match and `mtimeMs < loadedSavedAtMs - 2000`
(the 2-second racy-clean guard, matching Git's racy-git rule). Within that window, or whenever `mtimeMs` differs or
`host.stat` is absent, bytes are read through the run's shared `WorkspaceReads` and verified by SHA-256 content hash;
matching hashes still hit the parse cache and refresh `(rawSize, mtimeMs)`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `EXTRACTION_CACHE_FORMAT_VERSION` {#symbol-extraction_cache_format_version}
- Type: const
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L22)

##### `EXTRACTION_CACHE_FORMAT_VERSION` — Summary
Current schema version for serialized per-file extraction caches.

#### `RACY_MTIME_WINDOW_MS` {#symbol-racy_mtime_window_ms}
- Type: const
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L29)

##### `RACY_MTIME_WINDOW_MS` — Summary
Guard window (ms) for fast `stat` validation: a cached `mtimeMs` is trusted without reading bytes only when it is
strictly older than `loadedSavedAtMs - RACY_MTIME_WINDOW_MS`, catching rapid same-size edits made within coarse
filesystem timestamp resolution (Git's racy-git rule).

#### `CachedFileMeta` {#symbol-cachedfilemeta}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L32)

##### `CachedFileMeta` — Summary
Cached source reading metadata and optional file-level description for one file.

#### `CachedFactEntry` {#symbol-cachedfactentry}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L42)

##### `CachedFactEntry` — Summary
One extractor's cached per-file facts, together with whether parsing triggered `markProcess("deep")`.

#### `CachedFileEntry` {#symbol-cachedfileentry}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L48)

##### `CachedFileEntry` — Summary
Cached validation fingerprint, metadata, and extracted facts for one workspace-relative file.

#### `SerializedExtractionCache` {#symbol-serializedextractioncache}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L57)

##### `SerializedExtractionCache` — Summary
On-disk / host-persisted JSON shape for the per-file extraction cache.

#### `ExtractionCacheStore` {#symbol-extractioncachestore}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L65)

##### `ExtractionCacheStore` — Summary
Host persistence port for loading and saving the per-file extraction cache.

#### `ExtractionCacheStats` {#symbol-extractioncachestats}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L77)

##### `ExtractionCacheStats` — Summary
Cache validation and extraction hit/miss counters for one scan run.

#### `FactCodec` {#symbol-factcodec}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L85)

##### `FactCodec` — Summary
Lossless JSON pack/unpack codec for per-file facts holding non-JSON types such as `Map`, `Set`, or `WeakMap` side tables.

#### `sha256Hex` {#symbol-sha256hex}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L106)

##### `sha256Hex` — Summary
Computes a lowercase 64-character SHA-256 hex digest over raw bytes without Node.js dependencies.

#### `RunExtractionCacheOptions` {#symbol-runextractioncacheoptions}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L191)

##### `RunExtractionCacheOptions` — Summary
Options for constructing a {@link RunExtractionCache} for one scan run.

#### `RunExtractionCache` {#symbol-runextractioncache}
- Type: class
- Source: [source](../../../../../../packages/engine/src/tooling/extractionCache.ts#L260)

##### `RunExtractionCache` — Summary
Per-run coordinator over a loaded {@link SerializedExtractionCache}.

Validates each workspace-relative path at most once per run, memoizes unpacked extractor values in memory for the run,
replays `markProcess("deep")` on cache hits, never caches failed extractions, and serializes cleanly without
prototype-key collisions.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`processMark.markProcess`](../live-docs/processMark.ts.mdmd.md#symbol-markprocess)
- [`processMark.processMarkCount`](../live-docs/processMark.ts.mdmd.md#symbol-processmarkcount)
- [`sourceText.SourceTextReading`](./sourceText.ts.mdmd.md#symbol-sourcetextreading) (type-only)
- [`workspaceFiles.FileHost`](./workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.SourceReadingMeta`](./workspaceFiles.ts.mdmd.md#symbol-sourcereadingmeta) (type-only)
- [`workspaceFiles.WorkspaceReads`](./workspaceFiles.ts.mdmd.md#symbol-workspacereads-interface) (type-only)
<!-- LIVE-DOC:END Dependencies -->

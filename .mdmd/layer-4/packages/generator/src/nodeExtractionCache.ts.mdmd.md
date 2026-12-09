# `packages/generator/src/nodeExtractionCache.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/generator/src/nodeExtractionCache.ts`
- File Bytes: 7979
- Generated At: 2026-12-09T00:10:13.165Z

## Authored
### Purpose
Provides Node.js disk persistence (atomic temp-file rename, corrupt-file recovery, self-ignoring `cache/.gitignore`) and Git-free tool-identity fingerprinting for the Path 1 per-file extraction cache.

### Notes
Added on 2026-12-08 inside `packages/generator` so `packages/engine` and `generatorCore.ts` stay free of `node:*` imports for the browser scanning page. Hashes cache schema version, Node Unicode runtime, package manifests/sources/dist outputs, and tree-sitter `.wasm` grammars without invoking Git.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Node.js disk persistence and Git-free tool-identity fingerprinting for the Path 1 per-file extraction cache.

Lives exclusively in `packages/generator` (never imported by `packages/engine` or `generatorCore.ts`) so the
browser scanning page bundles zero `node:*` modules.

The tool key hashes the cache schema version, the Node Unicode runtime version, the compiled/source code of
`@live-documentation/engine`, `@live-documentation/generator`, and `@live-documentation/stored-form`, and all
compiled tree-sitter `.wasm` grammars. It never invokes Git, so cache invalidation works identically in CI,
TFS, extracted tarballs, and local Git repositories.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `computeExtractionToolKey` {#symbol-computeextractiontoolkey}
- Type: function
- Source: [source](../../../../../packages/generator/src/nodeExtractionCache.ts#L112)

##### `computeExtractionToolKey` — Summary
Computes a deterministic, Git-free fingerprint of the active Live Documentation extraction code, grammars,
cache format version, and Node Unicode runtime. Cached once per process.

#### `nodeSha256Hex` {#symbol-nodesha256hex}
- Type: function
- Source: [source](../../../../../packages/generator/src/nodeExtractionCache.ts#L145)

##### `nodeSha256Hex` — Summary
Node.js SHA-256 hex digest over raw bytes using `node:crypto`.

#### `NodeExtractionCacheStoreOptions` {#symbol-nodeextractioncachestoreoptions}
- Type: interface
- Source: [source](../../../../../packages/generator/src/nodeExtractionCache.ts#L150)

##### `NodeExtractionCacheStoreOptions` — Summary
Options for {@link createNodeExtractionCacheStore}.

#### `createNodeExtractionCacheStore` {#symbol-createnodeextractioncachestore}
- Type: function
- Source: [source](../../../../../packages/generator/src/nodeExtractionCache.ts#L160)
- Returns: [`ExtractionCacheStore`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-extractioncachestore)
- Parameters: `options`: [`NodeExtractionCacheStoreOptions`](#symbol-nodeextractioncachestoreoptions)

##### `createNodeExtractionCacheStore` — Summary
Creates a disk-backed {@link ExtractionCacheStore} reading and atomically writing a JSON cache file.
Recovers silently from absent, unreadable, or corrupt cache files on `load()`, and writes a self-ignoring
`.gitignore` when creating a `cache/` directory.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:crypto`
- `node:fs`
- `node:fs/promises`
- `node:path` - `path`
- [`extractionCache.EXTRACTION_CACHE_FORMAT_VERSION`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-extraction_cache_format_version)
- [`extractionCache.ExtractionCacheStore`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-extractioncachestore) (type-only)
- [`extractionCache.SerializedExtractionCache`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-serializedextractioncache) (type-only)
- [`sourceText.throwIfMachineFailure`](../../engine/src/tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
<!-- LIVE-DOC:END Dependencies -->

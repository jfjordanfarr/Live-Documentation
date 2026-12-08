# `scripts/live-docs/storedFormCli.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/storedFormCli.ts`
- File Bytes: 4641
- Generated At: 2026-12-08T20:42:25.457Z

## Authored
### Purpose
Shared CLI helper for reading and hash-verifying a `.fpk` stored-form scan file, deriving its `LiveDocGraph`, and resolving workspace configuration without requiring checked-in Markdown Live Docs on disk.

### Notes
Added on `day/2026-12-08` (Slice A2) so `visualize-static.ts`, `inspect.ts`, `link.ts`, and `export-markdown.ts` share a single `.fpk` loading, error-formatting, and configuration-fallback path instead of duplicating `fs.readFile` + `readScan` + `graphOf`. When run outside a configured workspace without `--workspace` or `--config`, falls back to `invocationFolder()` and the scan's embedded `root`, `baseLayer`, and `extension`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Shared CLI helpers for reading a stored-form (`.fpk`) scan file, deriving its
{@link LiveDocGraph}, and resolving workspace configuration without requiring
checked-in Markdown Live Docs on disk.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LoadedStoredFormFile` {#symbol-loadedstoredformfile}
- Type: interface
- Source: [source](../../../../scripts/live-docs/storedFormCli.ts#L23)

##### `LoadedStoredFormFile` — Summary
Verified `.fpk` scan bytes and decoded scan returned by {@link readStoredFormFile}.

#### `LoadedStoredFormGraph` {#symbol-loadedstoredformgraph}
- Type: interface
- Source: [source](../../../../scripts/live-docs/storedFormCli.ts#L33)
- Extends: [`LoadedStoredFormFile`](#symbol-loadedstoredformfile)

##### `LoadedStoredFormGraph` — Summary
Verified `.fpk` scan plus its derived {@link LiveDocGraph}, returned by {@link readStoredFormGraph}.

#### `StoredFormConfigResult` {#symbol-storedformconfigresult}
- Type: interface
- Source: [source](../../../../scripts/live-docs/storedFormCli.ts#L39)

##### `StoredFormConfigResult` — Summary
Workspace root and normalized configuration derived for a stored-form graph.

#### `readStoredFormFile` {#symbol-readstoredformfile}
- Type: function
- Source: [source](../../../../scripts/live-docs/storedFormCli.ts#L52)

##### `readStoredFormFile` — Summary
Reads and verifies a stored-form (`.fpk`) scan file from disk.

Resolves `fromStoredForm` relative to {@link invocationFolder}, reads its bytes,
and validates every section hash and fact through {@link readScan}.

#### `readStoredFormGraph` {#symbol-readstoredformgraph}
- Type: function
- Source: [source](../../../../scripts/live-docs/storedFormCli.ts#L74)

##### `readStoredFormGraph` — Summary
Reads a stored-form (`.fpk`) scan file and derives its {@link LiveDocGraph}.

#### `configForStoredForm` {#symbol-configforstoredform}
- Type: function
- Source: [source](../../../../scripts/live-docs/storedFormCli.ts#L88)

##### `configForStoredForm` — Summary
Resolves workspace root and {@link LiveDocumentationConfig} for commands reading
directly from a stored-form scan.

Does not fail when run outside a configured workspace: when neither `--workspace`
nor `--config` is passed, uses {@link invocationFolder} and the scan's own
`root`, `baseLayer`, and `extension`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `Scan`, `graphOf`, `readScan`
- `node:fs/promises`
- [`liveDocumentationConfig.DEFAULT_LIVE_DOCUMENTATION_CONFIG`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-default_live_documentation_config)
- [`LiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig) (type-only)
- [`liveDocumentationConfig.LiveDocumentationConfigInput`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfiginput) (type-only)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`liveDocumentationConfig.parseLiveDocumentationConfigBytes`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-parselivedocumentationconfigbytes)
- [`graph.LiveDocGraph`](../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`cli.invocationFolder`](./cli.ts.mdmd.md#symbol-invocationfolder)
- [`cli.readConfiguration`](./cli.ts.mdmd.md#symbol-readconfiguration)
- [`cli.typedPath`](./cli.ts.mdmd.md#symbol-typedpath)
- [`cli.workspaceFolder`](./cli.ts.mdmd.md#symbol-workspacefolder)
<!-- LIVE-DOC:END Dependencies -->

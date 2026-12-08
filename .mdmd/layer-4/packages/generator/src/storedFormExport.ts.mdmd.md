# `packages/generator/src/storedFormExport.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/generator/src/storedFormExport.ts`
- File Bytes: 17273
- Generated At: 2026-12-08T20:42:24.927Z

## Authored
### Purpose
Pure, Node-free on-demand Markdown Live Doc exporter turning decoded `@live-documentation/stored-form` `StoredFile` records back into canonical Live Doc Markdown, together with Section 4.1 location validation and Section 9 cross-platform disk-export path-safety guards.

### Notes
Added on `day/2026-12-08` as part of graduating `.fpk` to the base substrate with Markdown exported on demand (Slice A2). Kept free of Node imports so both `scripts/live-docs/export-markdown.ts` and the browser scanning page can export Markdown directly without Node stand-ins. Every rendered document is verified through `parseLiveDoc`, and `checkExportPaths` refuses traversal, colons, trailing dots/spaces, Windows reserved device names, and case or Unicode NFC/NFD collisions before any byte is written to disk.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pure on-demand Markdown Live Doc export from compact binary stored-form scans
(`@live-documentation/stored-form`).

Imports zero Node modules so both the CLI (`scripts/live-docs/export-markdown.ts`) and the
single-file browser scanning page can export canonical Live Doc Markdown directly from a
decoded {@link StoredFile} without Node stand-ins. Also enforces all Section 9 filesystem
path-safety guarantees from `.mdmd/layer-3/stored-form.mdmd.md` before any bytes are written
to disk.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ExportPathEntry` {#symbol-exportpathentry}
- Type: interface
- Source: [source](../../../../../packages/generator/src/storedFormExport.ts#L41)

##### `ExportPathEntry` — Summary
Mapping from a scanned source path to its validated exported document path.

#### `ExportPathIssue` {#symbol-exportpathissue}
- Type: interface
- Source: [source](../../../../../packages/generator/src/storedFormExport.ts#L49)

##### `ExportPathIssue` — Summary
One path-safety violation discovered before writing exported Live Docs to disk.

#### `ExportPathCheckResult` {#symbol-exportpathcheckresult}
- Type: type
- Source: [source](../../../../../packages/generator/src/storedFormExport.ts#L59)

##### `ExportPathCheckResult` — Summary
Outcome of checking a batch of export paths against Section 9 disk-safety guarantees.

#### `storedFileToLiveDoc` {#symbol-storedfiletolivedoc}
- Type: function
- Source: [source](../../../../../packages/generator/src/storedFormExport.ts#L227)
- Returns: [`LiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedoc)
- Parameters: `file`: `StoredFile`; `location`: `Location`

##### `storedFileToLiveDoc` — Summary
Converts a decoded {@link StoredFile} back into a structured {@link LiveDoc} under `location`.

Maps every metadata, entry, symbol, opening, contract, type reference, dependency,
unread-lines, left-unlinked, `Cited By`, and re-export field 1:1. Relative Markdown links
for dependencies and type references are derived deterministically via {@link docLinkOf}.

#### `renderStoredFileMarkdown` {#symbol-renderstoredfilemarkdown}
- Type: function
- Source: [source](../../../../../packages/generator/src/storedFormExport.ts#L265)
- Parameters: `file`: `StoredFile`; `location`: `Location`

##### `renderStoredFileMarkdown` — Summary
Renders a {@link StoredFile} into canonical Live Doc Markdown and verifies round-trip
readability through {@link parseLiveDoc}.

##### `renderStoredFileMarkdown` — Exceptions
- _Unknown_: Error if the rendered Markdown fails the Live Doc grammar's own reader.

#### `validateExportLocation` {#symbol-validateexportlocation}
- Type: function
- Source: [source](../../../../../packages/generator/src/storedFormExport.ts#L283)
- Parameters: `location`: `Location`

##### `validateExportLocation` — Summary
Validates an export {@link Location} against Section 4.1 constraints (non-empty location,
valid folder/extension characters, and zero collisions between exported document paths and
scanned file paths).

Returns a human-readable refusal message when invalid, or `undefined` when valid.

#### `checkExportPaths` {#symbol-checkexportpaths}
- Type: function
- Source: [source](../../../../../packages/generator/src/storedFormExport.ts#L332)
- Returns: [`ExportPathCheckResult`](#symbol-exportpathcheckresult)
- Parameters: `location`: `Location`

##### `checkExportPaths` — Summary
Verifies every derived document path for `codePaths` under `location` against Section 9
filesystem safety guarantees before any file is written to disk.

Refuses:
1. Empty, absolute, backslash, `.`/`..`, empty-segment, NUL, C0, DEL, or bidi-control paths.
2. Any segment containing `:` (NTFS alternate data streams / drive letters).
3. Any segment ending with a trailing space or trailing dot (silently stripped on Windows).
4. Any segment matching a Windows reserved device name (`CON`, `PRN`, `AUX`, `NUL`,
   `COM1`..`COM9`, `LPT1`..`LPT9`, bare or before the first dot).
5. Case-insensitive collisions (`.toLowerCase()`, Windows/macOS).
6. Unicode canonical normalization collisions (`.normalize("NFC")` / `.normalize("NFD")`
   and combined normalization + case folding, macOS APFS/HFS+).
7. File-vs-directory prefix collisions (e.g. `a` and `a/b` when extension is empty).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `Location`, `StoredDependency`, `StoredEntry`, `StoredFile`, `StoredReExport`, `StoredReference`, `StoredSymbol`, `StoredType`, `docLinkOf`, `docPathOf`
- [`document.CitedBy`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-citedby) (type-only)
- [`document.Dependency`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-dependency) (type-only)
- [`document.Entry`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-entry) (type-only)
- [`document.LiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedoc) (type-only)
- [`document.ReExport`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-reexport) (type-only)
- [`document.ReferenceLine`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-referenceline) (type-only)
- [`document.SymbolBlock`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-symbolblock) (type-only)
- [`document.TypeRef`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-typeref) (type-only)
- [`document.parseLiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`document.renderLiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-renderlivedoc)
<!-- LIVE-DOC:END Dependencies -->

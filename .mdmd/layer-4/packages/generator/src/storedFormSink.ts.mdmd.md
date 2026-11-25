# `packages/generator/src/storedFormSink.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/generator/src/storedFormSink.ts`
- Generated At: 2026-11-25T06:09:17.365Z

## Authored
### Purpose
Structured-fact sink (Engine Step 6 Part 2) converting generated `LiveDoc` objects directly into `@live-documentation/stored-form` binary scans in canonical UTF-8 `comparePaths` order without writing intermediate markdown files or pulling in Node builtins.

### Notes
Added on `day/2026-11-25` (Turn 4, Track 3; see `2026-11-25.1.record.md`). Used by both the browser scanning page (`skipMarkdownOutput: true`) and CLI `--stored-form`. Sanitizes relative links to match the hardened stored-form specification (refusing empty links, URI schemes, backslashes, NUL, and bidi controls).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `sanitizeStoredLink` {#symbol-sanitizestoredlink}
- Type: function
- Source: [source](../../../../../packages/generator/src/storedFormSink.ts#L71)

##### `sanitizeStoredLink` — Summary
Validates a relative link for storage in `@live-documentation/stored-form`.

Returns `link` when it is a non-empty well-formed relative link containing no backslash, NUL, bidirectional control,
leading slash, or URI scheme / Windows drive prefix; otherwise returns `undefined` so callers omit it cleanly.

#### `liveDocToStoredFile` {#symbol-livedoctostoredfile}
- Type: function
- Source: [source](../../../../../packages/generator/src/storedFormSink.ts#L152)
- Returns: `StoredFile`
- Parameters: `doc`: [`LiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedoc); `_location`: [`DocLocation`](../../engine/src/live-docs/graph.ts.mdmd.md#symbol-doclocation)

##### `liveDocToStoredFile` — Summary
Converts a structured {@link LiveDoc} into a {@link StoredFile} record accepted by `@live-documentation/stored-form`.

Maps every metadata, entry, symbol, type reference, `Links` documentation reference, dependency, `Cited By`, and
re-export field 1:1 while sanitizing links against absolute paths, backslashes, and URI schemes so the stored-form
writer never receives an invalid link. What each relative link names is derived deterministically by `linkNames`
in `@live-documentation/stored-form` from `head.location` and `codePath`.

#### `StoredFormFinishOptions` {#symbol-storedformfinishoptions}
- Type: interface
- Source: [source](../../../../../packages/generator/src/storedFormSink.ts#L224)

##### `StoredFormFinishOptions` — Summary
Options accepted by {@link StoredFormCollector.finish}.

#### `StoredFormCollectorResult` {#symbol-storedformcollectorresult}
- Type: interface
- Source: [source](../../../../../packages/generator/src/storedFormSink.ts#L232)

##### `StoredFormCollectorResult` — Summary
Output returned by {@link StoredFormCollector.finish}.

#### `StoredFormCollector` {#symbol-storedformcollector}
- Type: interface
- Source: [source](../../../../../packages/generator/src/storedFormSink.ts#L242)

##### `StoredFormCollector` — Summary
Collects generated {@link LiveDoc} or {@link StoredFile} records in any order and writes them in strict UTF-8
{@link comparePaths} order through `@live-documentation/stored-form`'s streaming writer.

#### `createStoredFormCollector` {#symbol-createstoredformcollector}
- Type: function
- Source: [source](../../../../../packages/generator/src/storedFormSink.ts#L264)
- Returns: [`StoredFormCollector`](#symbol-storedformcollector)
- Parameters: `head`: `ScanHead`

##### `createStoredFormCollector` — Summary
Creates a {@link StoredFormCollector} for the given {@link ScanHead}.

Sorting by `comparePaths` before calling `writer.add` guarantees canonical UTF-8 path order even when the caller
processed files in UTF-16 `inWorkspaceOrder` (which differs for code points above `U+FFFF` vs `U+E000..U+FFFF`).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `ScanHead`, `StoredDependency`, `StoredDocumentation`, `StoredEntry`, `StoredFile`, `StoredReExport`, `StoredReference`, `StoredSymbol`, `StoredType`, `comparePaths`, `createWriter`
- [`document.LINKS_SECTION`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-links_section)
- [`document.LiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedoc) (type-only)
- [`document.ReferenceLine`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-referenceline) (type-only)
- [`document.SymbolBlock`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-symbolblock) (type-only)
- [`document.TypeRef`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-typeref) (type-only)
- [`document.readDocumentationReference`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-readdocumentationreference)
- [`graph.DocLocation`](../../engine/src/live-docs/graph.ts.mdmd.md#symbol-doclocation) (type-only)
<!-- LIVE-DOC:END Dependencies -->

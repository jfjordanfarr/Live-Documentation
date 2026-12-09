# `packages/engine/src/live-docs/tsFileFacts.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/tsFileFacts.ts`
- File Bytes: 5135
- Generated At: 2026-12-09T00:01:19.896Z

## Authored
### Purpose
Extracts pure per-file TypeScript and JavaScript syntax facts in a single `ts.createSourceFile()` pass so workspace index building, source analysis, and barrel re-export traversal share one parse cold and zero parses warm.

### Notes
Added on 2026-12-08 alongside the Path 1 per-file extraction cache. Backed by both `fileIndex.extractionCache` and a per-run `WeakMap<WorkspaceFileIndex, ...>` while delegating all cross-file module, DOM, route, and re-export resolution to fresh workspace lookups on every scan.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pure per-file TypeScript/JavaScript fact extraction, shared by index building,
source analysis, and star-barrel re-export resolution.

Parses each `.ts`/`.tsx`/`.mts`/`.cts`/`.js`/`.jsx`/`.mjs`/`.cjs` file in ONE
`ts.createSourceFile()` pass, returning JSON-serializable {@link TsFileFacts}
backed by the run's persistent {@link RunExtractionCache} (when present) and a
per-run `WeakMap<WorkspaceFileIndex, ...>` so even cold uncached runs parse
every script file at most once per scan. Cross-file module, DOM, route, and
barrel re-export resolution always runs fresh against the current workspace.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `resolveTsDependencies` {#symbol-resolvetsdependencies}
- Type: unknown
- Source: [source](../../../../../../packages/engine/src/live-docs/tsFileFacts.ts#L35)

#### `resolveDomDependenciesFromSelectors` {#symbol-resolvedomdependenciesfromselectors}
- Type: unknown
- Source: [source](../../../../../../packages/engine/src/live-docs/tsFileFacts.ts#L35)

#### `resolveRouteDependenciesFromCalls` {#symbol-resolveroutedependenciesfromcalls}
- Type: unknown
- Source: [source](../../../../../../packages/engine/src/live-docs/tsFileFacts.ts#L35)

#### `TsFileFacts` {#symbol-tsfilefacts}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/tsFileFacts.ts#L38)

##### `TsFileFacts` — Summary
Pure JSON-serializable syntax facts extracted from a single TypeScript or JavaScript file.

#### `extractTsFileFacts` {#symbol-extracttsfilefacts}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/tsFileFacts.ts#L51)
- Returns: [`TsFileFacts`](#symbol-tsfilefacts)

##### `extractTsFileFacts` — Summary
Extracts all pure per-file facts from one TypeScript/JavaScript source text in a single parser pass.

#### `getTsFileFacts` {#symbol-gettsfilefacts}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/tsFileFacts.ts#L97)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./adapters/index.ts.mdmd.md#symbol-workspacefileindex)

##### `getTsFileFacts` — Summary
Returns {@link TsFileFacts} for `absolutePath`, consulting the run's in-memory memo and persistent
{@link RunExtractionCache} before reading and parsing the file.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.WorkspaceFileIndex`](./adapters/index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`coreTypes.PublicSymbolEntry`](./coreTypes.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`dependencies.RawTsDependency`](./dependencies.ts.mdmd.md#symbol-rawtsdependency) (type-only)
- [`dependencies.collectRawDependencies`](./dependencies.ts.mdmd.md#symbol-collectrawdependencies)
- [`dependencies.resolveTsDependencies`](./dependencies.ts.mdmd.md#symbol-resolvetsdependencies)
- [`dependencies.shouldInferDomDependencies`](./dependencies.ts.mdmd.md#symbol-shouldinferdomdependencies)
- [`fileDescription.extractTsFileDescription`](./fileDescription.ts.mdmd.md#symbol-extracttsfiledescription)
- [`dom.collectDomSelectors`](./heuristics/dom.ts.mdmd.md#symbol-collectdomselectors)
- [`dom.resolveDomDependenciesFromSelectors`](./heuristics/dom.ts.mdmd.md#symbol-resolvedomdependenciesfromselectors)
- [`routes.RouteCall`](./heuristics/routes.ts.mdmd.md#symbol-routecall) (type-only)
- [`routes.collectRouteCalls`](./heuristics/routes.ts.mdmd.md#symbol-collectroutecalls)
- [`routes.resolveRouteDependenciesFromCalls`](./heuristics/routes.ts.mdmd.md#symbol-resolveroutedependenciesfromcalls)
- [`symbolExtraction.collectExportedSymbols`](./symbolExtraction.ts.mdmd.md#symbol-collectexportedsymbols)
- [`symbolExtraction.inferScriptKind`](./symbolExtraction.ts.mdmd.md#symbol-inferscriptkind)
- [`typeScriptDepth.typeScriptBeyondDepth`](./typeScriptDepth.ts.mdmd.md#symbol-typescriptbeyonddepth)
- [`enginePath.path`](../tooling/enginePath.ts.mdmd.md)
- [`pathUtils.normalizeWorkspacePath`](../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.readSourceText`](../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->

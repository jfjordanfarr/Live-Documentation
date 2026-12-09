# `packages/engine/src/live-docs/dependencies.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/dependencies.ts`
- File Bytes: 24498
- Generated At: 2026-12-09T00:46:56.460Z

## Authored
### Purpose
Dependency collection and resolution for Live Documentation. Extracts import/export dependencies from TypeScript source files and resolves module specifiers to workspace-relative paths using Node-style extension fallbacks.

### Notes
- Extracted 2025-12-06 from the monolithic `core.ts` during the "break up core.ts" refactoring
- `collectDependencies()` walks AST statements for imports and re-exports, returning sorted `DependencyEntry[]`
- `resolveDependency()` handles relative specifiers with extension probing (`.ts`, `.tsx`, `.mts`, etc.)
- `mergeDependencyEntries()` combines symbol lists when multiple imports reference the same module
- `augmentWithReExportedSymbols()` handles bare star exports (`export * from`) by parsing target modules. `collectDependencies()` marks that exact syntax so a namespace export (`export * as Name from`) retains its file dependency without flattening the provider's members; merging dependencies preserves the distinction when both forms name one module.
- 561 lines — largest extraction from core.ts, reflecting the complexity of module resolution
- A dynamic `import("literal")`, wherever it stands in the file, is an import of the whole module since 2026-10-15 ([Turn 4](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-4)), as the compiler oracle records it; one whose argument is computed names nothing the docs can carry. The dead code sweep of 2026-10-08 had found `staticBuilder.ts`'s lazy import of `buildAssets.ts` missing from the docs.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Extracts static imports, re-exports, and string-literal dynamic `import()`
calls from TypeScript/JavaScript ASTs, resolves specifiers to workspace files,
and expands bare `export *` chains into re-exported symbol anchors.

Resolves relative paths and workspace aliases against the scan's file listing
(leaving excluded files unlinked as written) and keeps bare `export * from`
distinct from `export * as Name from` so namespace exports never flatten
their provider's members.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `RawTsDependency` {#symbol-rawtsdependency}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/dependencies.ts#L35)

##### `RawTsDependency` — Summary
Pure per-file TypeScript/JavaScript import or export dependency before workspace specifier resolution.

#### `collectRawDependencies` {#symbol-collectrawdependencies}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/dependencies.ts#L50)
- Returns: [`RawTsDependency`](#symbol-rawtsdependency)[]
- Parameters: `sourceFile`: `ts.SourceFile`

##### `collectRawDependencies` — Summary
Extracts raw import, re-export, and string-literal dynamic `import(...)` declarations from one parsed
TypeScript/JavaScript source file without consulting any other workspace file.

#### `resolveTsDependencies` {#symbol-resolvetsdependencies}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/dependencies.ts#L125)
- Parameters: `files`: [`ListedFiles`](../tooling/workspaceProbes.ts.mdmd.md#symbol-listedfiles)

##### `resolveTsDependencies` — Summary
Resolves raw per-file TypeScript/JavaScript dependencies against the current workspace listing.

#### `collectDependencies` {#symbol-collectdependencies}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/dependencies.ts#L168)

##### `collectDependencies` — Summary
Enumerates import and export dependencies declared within a TypeScript source file.

##### `collectDependencies` — Remarks
Relative specifiers are resolved against the workspace using Node-style extension
fallbacks so the resulting Live Docs can point to concrete files when possible.
A dynamic `import("...")` with a string literal, anywhere in the file, is an
import of the whole module, as the compiler records it; one whose argument
is computed names nothing the docs can carry.

##### `collectDependencies` — Parameters
- `params.absolutePath`: Absolute path to the origin file, used for resolution.
- `params.sourceFile`: Parsed source file that acts as the dependency origin.
- `params.workspaceRoot`: Workspace root for normalising resolved paths.

##### `collectDependencies` — Returns
A sorted list of dependency entries describing specifiers and imported symbols.

##### `collectDependencies` — Links
- `resolveDependency` — *

#### `mergeDependencyEntries` {#symbol-mergedependencyentries}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/dependencies.ts#L248)
- Returns: [`DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry)[]
- Parameters: `base`: [`DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry)[]; `extras`: [`DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry)[]

##### `mergeDependencyEntries` — Summary
Merges additional dependency entries into a base list, combining symbols.

##### `mergeDependencyEntries` — Parameters
- `base`: The original dependency list
- `extras`: Additional dependencies to merge

##### `mergeDependencyEntries` — Returns
A merged, sorted dependency list

#### `resolveDependency` {#symbol-resolvedependency}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/dependencies.ts#L346)
- Parameters: `files`: [`ListedFiles`](../tooling/workspaceProbes.ts.mdmd.md#symbol-listedfiles)

##### `resolveDependency` — Summary
Resolves a relative module specifier to a workspace-relative file path.

##### `resolveDependency` — Parameters
- `fromFile`: Absolute path to the file containing the specifier.
- `specifier`: Module specifier as written in the source file (for example, "./utils").
- `workspaceRoot`: Workspace root used to convert to a relative path.

##### `resolveDependency` — Returns
The normalised relative path when resolution succeeds, otherwise `undefined`.

##### `resolveDependency` — Links
- `collectDependencies` — *

#### `shouldInferDomDependencies` {#symbol-shouldinferdomdependencies}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/dependencies.ts#L487)

##### `shouldInferDomDependencies` — Summary
Checks if DOM dependency inference should run for a file type.

#### `augmentWithReExportedSymbols` {#symbol-augmentwithreexportedsymbols}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/dependencies.ts#L511)

##### `augmentWithReExportedSymbols` — Summary
Augments symbol list with re-exported symbols from star exports.

For pure barrel files (no existing symbols), re-exports are returned in the
`reExports` array rather than being added to `symbols`. This ensures:
- The "Public Symbols" section correctly shows no declared symbols
- The "Re-Exported Symbol Anchors" section lists what the barrel re-exports
- Precision metrics remain accurate (re-exports aren't declared in the file)

##### `augmentWithReExportedSymbols` — Parameters
- `params`: Parameters for augmentation

##### `augmentWithReExportedSymbols` — Returns
Object containing augmented symbols and re-export info
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`coreConstants.MODULE_RESOLUTION_EXTENSIONS`](./coreConstants.ts.mdmd.md#symbol-module_resolution_extensions)
- [`coreConstants.SUPPORTED_SCRIPT_EXTENSIONS`](./coreConstants.ts.mdmd.md#symbol-supported_script_extensions)
- [`coreConstants.TYPESCRIPT_SOURCES_FOR`](./coreConstants.ts.mdmd.md#symbol-typescript_sources_for)
- [`coreTypes.DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`coreTypes.LocationInfo`](./coreTypes.ts.mdmd.md#symbol-locationinfo) (type-only)
- [`coreTypes.PublicSymbolEntry`](./coreTypes.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`coreTypes.ReExportedSymbolInfo`](./coreTypes.ts.mdmd.md#symbol-reexportedsymbolinfo) (type-only)
- [`coreUtils.displayDependencyKey`](./coreUtils.ts.mdmd.md#symbol-displaydependencykey)
- [`coreUtils.getNodeLocation`](./coreUtils.ts.mdmd.md#symbol-getnodelocation)
- [`symbolExtraction.collectExportedSymbols`](./symbolExtraction.ts.mdmd.md#symbol-collectexportedsymbols)
- [`symbolExtraction.inferScriptKind`](./symbolExtraction.ts.mdmd.md#symbol-inferscriptkind)
- [`typeScriptDepth.typeScriptBeyondDepth`](./typeScriptDepth.ts.mdmd.md#symbol-typescriptbeyonddepth)
- [`compareText`](../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../tooling/enginePath.ts.mdmd.md)
- [`pathUtils.normalizeWorkspacePath`](../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.SourceReads`](../tooling/sourceText.ts.mdmd.md#symbol-sourcereads) (type-only)
- [`sourceText.readSourceText`](../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`sourceText.throwIfMachineFailure`](../tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
- [`workspaceProbes.ListedFiles`](../tooling/workspaceProbes.ts.mdmd.md#symbol-listedfiles) (type-only)
- [`workspaceProbes.pathKind`](../tooling/workspaceProbes.ts.mdmd.md#symbol-pathkind)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->

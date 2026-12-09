# `packages/engine/src/live-docs/symbolExtraction.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/symbolExtraction.ts`
- File Bytes: 29843
- Generated At: 2026-12-09T00:46:56.542Z

## Authored
### Purpose
TypeScript AST symbol extraction for Live Documentation. Walks the AST of TypeScript/JavaScript source files to extract exported declarations (functions, classes, interfaces, types, enums, constants) and their type references for cross-Live-Doc linking.

### Notes
- Current binding extraction (2026-11-08): named, aliased, namespace and default imports retain their module/export identity per reference. Enclosing and nested generic parameters, mapped parameters and conditional inferred parameters shadow imports in their own lexical scopes. Deduplication includes binding identity so a real imported reference and a bound parameter of the same name and role both survive. A known import also takes precedence over the usual built-in-name filter.
- Extracted 2025-12-06 from the monolithic `core.ts` during the "break up core.ts" refactoring
- Reads TypeScript export and signature syntax without requiring a compiler program
- `collectExportedSymbols()` is the main entry point, returning a location-sorted symbol list
- `collectTypeReferencesFromFunction/Class/Interface/TypeAlias()` extract type dependencies
- Filters out primitive types (string, number, boolean, etc.) from type references
- Handles edge cases: `export =`, `export default`, namespace re-exports, type-only exports
- A symbol that an `export { … }` declaration only re-exports is marked `isReExport`, so the workspace symbol index can tell a declaration from a re-export (since 2026-09-28)
- `export * as Name from` publishes the namespace name as one re-exported public symbol, with its own anchor. It does not publish the provider's members under their unqualified names.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Extracts exported declarations (or top-level globals in classic browser
scripts) and their signature type references from a parsed TypeScript AST
without requiring a full compiler program.

Resolves each type reference's lexical binding—type parameters, local
declarations, imports, or module globals—so cross-doc links target proven
declarations instead of matching unrelated same-name types, and marks
`export { ... }` / `export * as Name` entries as re-exports.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `inferScriptKind` {#symbol-inferscriptkind}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/symbolExtraction.ts#L35)
- Returns: `ts.ScriptKind`

##### `inferScriptKind` — Summary
Infers the TypeScript ScriptKind from a file extension.

##### `inferScriptKind` — Parameters
- `extension`: File extension including the dot (e.g., ".ts", ".tsx")

##### `inferScriptKind` — Returns
The appropriate ScriptKind for parsing

#### `collectExportedSymbols` {#symbol-collectexportedsymbols}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/symbolExtraction.ts#L65)
- Returns: [`PublicSymbolEntry`](./coreTypes.ts.mdmd.md#symbol-publicsymbolentry)[]
- Parameters: `sourceFile`: `ts.SourceFile`

##### `collectExportedSymbols` — Summary
Scans a TypeScript source file for exported declarations and captures their metadata.

##### `collectExportedSymbols` — Parameters
- `sourceFile`: Parsed TypeScript source file produced by the compiler host.

##### `collectExportedSymbols` — Returns
A location-sorted list of exported symbols suitable for Live Doc rendering.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`classicScripts.isClassicScript`](./classicScripts.ts.mdmd.md#symbol-isclassicscript)
- [`classicScripts.scriptGlobals`](./classicScripts.ts.mdmd.md#symbol-scriptglobals)
- [`coreTypes.PublicSymbolEntry`](./coreTypes.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`coreTypes.TypeReference`](./coreTypes.ts.mdmd.md#symbol-typereference) (type-only)
- [`coreUtils.getNodeLocation`](./coreUtils.ts.mdmd.md#symbol-getnodelocation)
- [`coreUtils.hasDefaultModifier`](./coreUtils.ts.mdmd.md#symbol-hasdefaultmodifier)
- [`coreUtils.hasExportModifier`](./coreUtils.ts.mdmd.md#symbol-hasexportmodifier)
- [`coreUtils.resolveExportAssignmentName`](./coreUtils.ts.mdmd.md#symbol-resolveexportassignmentname)
- [`jsDoc.extractJsDocDocumentation`](./jsDoc.ts.mdmd.md#symbol-extractjsdocdocumentation)
- [`enginePath.path`](../tooling/enginePath.ts.mdmd.md)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->

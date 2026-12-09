# `packages/engine/src/live-docs/jsDoc.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/jsDoc.ts`
- File Bytes: 10782
- Generated At: 2026-12-09T00:46:56.521Z

## Authored
### Purpose
JSDoc/TSDoc documentation extraction for Live Documentation. Parses JSDoc comments attached to TypeScript nodes and produces a consistent `SymbolDocumentation` structure with summary, parameters, returns, examples, exceptions, and cross-references.

### Notes
- Extracted 2025-12-06 from the monolithic `core.ts` during the "break up core.ts" refactoring
- 366 lines — the largest single-purpose extraction, reflecting JSDoc's complexity
- Handles edge cases: malformed tags, missing descriptions, duplicate links, fenced code blocks in examples
- Normalizes tag variations (`@returns` vs `@return`, `@throws` vs `@exception`)
- Unknown tags are preserved in `rawFragments` for downstream inspection

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Parses JSDoc and TSDoc comments attached to a TypeScript AST node into a
normalized `SymbolDocumentation` structure.

Maps standard tags (`@param`, `@returns`/`@return`, `@template`,
`@throws`/`@exception`, `@see`/`@link`, `@example`, `@remarks`), splits
fenced code examples, deduplicates cross-references, and preserves unknown
or `@deprecated` tags in `rawFragments`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `extractJsDocDocumentation` {#symbol-extractjsdocdocumentation}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/jsDoc.ts#L41)
- Returns: [`SymbolDocumentation`](./coreTypes.ts.mdmd.md#symbol-symboldocumentation)
- Parameters: `node`: `ts.Node`

##### `extractJsDocDocumentation` — Summary
Extracts structured documentation from JSDoc comments on a TypeScript node.

##### `extractJsDocDocumentation` — Remarks
Supported JSDoc tags:
- `@param` - Parameter descriptions
- `@returns` / `@return` - Return value description
- `@template` - Type parameter descriptions
- `@throws` / `@exception` - Exception documentation
- `@see` / `@link` - Cross-references
- `@example` - Code examples (with optional language)
- `@remarks` - Additional remarks
- `@deprecated` - Deprecation notice

Unknown tags are preserved in `rawFragments`.

##### `extractJsDocDocumentation` — Parameters
- `node`: The TypeScript AST node to extract documentation from

##### `extractJsDocDocumentation` — Returns
Structured documentation object, or undefined if no meaningful content
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`coreTypes.SymbolDocumentation`](./coreTypes.ts.mdmd.md#symbol-symboldocumentation) (type-only)
- [`coreTypes.SymbolDocumentationExample`](./coreTypes.ts.mdmd.md#symbol-symboldocumentationexample) (type-only)
- [`coreTypes.SymbolDocumentationException`](./coreTypes.ts.mdmd.md#symbol-symboldocumentationexception) (type-only)
- [`coreTypes.SymbolDocumentationLink`](./coreTypes.ts.mdmd.md#symbol-symboldocumentationlink) (type-only)
- [`coreTypes.SymbolDocumentationLinkKind`](./coreTypes.ts.mdmd.md#symbol-symboldocumentationlinkkind) (type-only)
- [`compareText`](../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->

# `packages/engine/src/live-docs/coreConstants.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/coreConstants.ts`
- File Bytes: 1567
- Generated At: 2026-12-08T20:42:21.902Z

## Authored
### Purpose
Central repository of file extension constants for Live Documentation. Defines which extensions are analyzed by the TypeScript parser, which are treated as implementation code (vs assets), and which extensions are tried during module resolution.

### Notes
- Extracted 2025-12-06 from the monolithic `core.ts` during the "break up core.ts" refactoring
- `SUPPORTED_SCRIPT_EXTENSIONS`: TypeScript/JavaScript variants for AST parsing
- `IMPLEMENTATION_CODE_EXTENSIONS`: Polyglot coverage (TS, C/C++, C#, Java, Python, Ruby, Rust, PowerShell, ASP.NET)
- `MODULE_RESOLUTION_EXTENSIONS`: Order matters for TypeScript-style resolution
- `RESERVED_HEADING_NAMES`: Prevents user-authored sections from colliding with generated sections
- `.inl` joined the implementation extensions on 2026-10-16 with the C and C++ adapter's registration, so an inline file under a sample root is code and not an asset.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Constants for Live Documentation file extension handling.

These constants define which file extensions are supported by the
TypeScript AST parser, which are treated as implementation code,
and which extensions are tried during module resolution.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SUPPORTED_SCRIPT_EXTENSIONS` {#symbol-supported_script_extensions}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/coreConstants.ts#L15)

##### `SUPPORTED_SCRIPT_EXTENSIONS` — Summary
Extensions supported by the TypeScript parser for script analysis.

#### `MODULE_RESOLUTION_EXTENSIONS` {#symbol-module_resolution_extensions}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/coreConstants.ts#L29)

##### `MODULE_RESOLUTION_EXTENSIONS` — Summary
Extensions tried in order during module resolution (TypeScript-style).

#### `TYPESCRIPT_SOURCES_FOR` {#symbol-typescript_sources_for}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/coreConstants.ts#L45)

##### `TYPESCRIPT_SOURCES_FOR` — Summary
The TypeScript sources a specifier written with a JavaScript extension may name (`./widget.js` names `widget.ts`):
resolution tries them, and so does the rule that a left-out path is never named (`leftOutPaths.ts`).

#### `RESERVED_HEADING_NAMES` {#symbol-reserved_heading_names}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/coreConstants.ts#L56)

##### `RESERVED_HEADING_NAMES` — Summary
Reserved heading names that cannot be used as user-authored sections.
These are normalized to lowercase for comparison.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

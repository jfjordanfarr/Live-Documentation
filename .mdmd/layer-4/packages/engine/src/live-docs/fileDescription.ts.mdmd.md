# `packages/engine/src/live-docs/fileDescription.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/fileDescription.ts`
- File Bytes: 59702
- Generated At: 2026-12-08T20:42:22.057Z

## Authored
### Purpose
Pure, zero-filesystem extractor that turns each supported source file's top-level comment or docstring into normalized Markdown prose (`SourceAnalysisResult.description`), while stripping preamble directives, decorative banners, auto-generated notices, and copyright/license-only headers.

### Notes
- Added on 2026-12-08 as part of graduating the `.fpk` stored form to base substrate so 2D cards and the Explorer reader display each file's own top-level docstring when `.mdmd/layer-4/` authored prose is absent or pending.
- Supports TypeScript/JavaScript (via `ts.SourceFile` leading trivia), Python (PEP 257 module docstrings and unattached `#` runs), PowerShell (script-level comment-based help and `#` headers without stealing function-attached help), Rust (`//!`/`/*!` inner doc comments and unattached plain comments, excluding `///`/`/**`), Go (package comments above `package`), C#/Java/C/C++/CSS (unattached/preamble/Doxygen comments, excluding C# `///` XML docs and attached declarations), SQL (`--`/`/* */` script headers), Ruby (`#`/`=begin`), and HTML/XML/ASP.NET/Config (`<!-- -->`, `<%-- --%>`, `@* *@`).
- Returns `undefined` for JSON, binary content, unsupported file extensions, and files with `reading.unsupported === true`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Extracts a source file's top-level comment or docstring into clean Markdown prose.

Each language has its own rule for distinguishing a comment that describes
the file as a whole from one attached to its first declaration: explicit
file-level JSDoc tags (`@module`, `@file`, `@fileoverview`,
`@packageDocumentation`), Python module docstrings, Rust inner doc comments
(`//!` / `/*!`), Go package comments above `package`, PowerShell
script-level comment-based help, and unattached leading comments across
C-family, SQL, Ruby, and markup/configuration files. Preamble directives,
decorative banner rules, auto-generated notices, and copyright/license-only
headers are stripped so that real repositories never turn license banners
into card descriptions.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `supportsFileDescription` {#symbol-supportsfiledescription}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/fileDescription.ts#L103)

##### `supportsFileDescription` — Summary
Returns true when the file path has a supported comment syntax for file-level
description extraction (and is not JSON, binary, or an unsupported format).

#### `extractTsFileDescription` {#symbol-extracttsfiledescription}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/fileDescription.ts#L115)
- Parameters: `sourceFile`: `ts.SourceFile`

##### `extractTsFileDescription` — Summary
Extracts a file-level description from an already-parsed TypeScript or
JavaScript `ts.SourceFile`.

#### `extractFileDescription` {#symbol-extractfiledescription}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/fileDescription.ts#L142)

##### `extractFileDescription` — Summary
Extracts a file-level description from raw source text for any supported
language. Returns `undefined` for JSON, binary content, unsupported file
kinds, or files without a descriptive top-level file comment.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`coreConstants.SUPPORTED_SCRIPT_EXTENSIONS`](./coreConstants.ts.mdmd.md#symbol-supported_script_extensions)
- [`symbolExtraction.inferScriptKind`](./symbolExtraction.ts.mdmd.md#symbol-inferscriptkind)
- [`enginePath.path`](../tooling/enginePath.ts.mdmd.md)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->

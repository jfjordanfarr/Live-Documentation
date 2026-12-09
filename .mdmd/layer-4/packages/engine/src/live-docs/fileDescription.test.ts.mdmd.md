# `packages/engine/src/live-docs/fileDescription.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/fileDescription.test.ts`
- File Bytes: 24707
- Generated At: 2026-12-09T00:46:56.474Z

## Authored
### Purpose
Unit tests verifying cross-language top-level docstring extraction, attached-declaration exclusion, license/directive/auto-generated header stripping, real-repository fixtures, and relative Markdown link rebasing in `composeDescription`.

### Notes
- Exercises TypeScript/JavaScript, Python, PowerShell, Rust, Go, C#, Java, C, C++, CSS, SQL, Ruby, HTML/XML/ASP.NET/Config, and unsupported/JSON/binary inputs.
- Pins real-repository edge cases (`coreTypes.ts`, `reader-sections.ts`, `detailPanel.ts`, `types.ts`, `liveDocumentationConfig.ts`, estate `PaymentService.cs`/`Payment.cs`, and PowerShell `logging.ps1`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Unit tests for cross-language file-level docstring and comment extraction.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:path` - `path`
- [`compose.composeDescription`](./compose.ts.mdmd.md#symbol-composedescription)
- [`fileDescription.extractFileDescription`](./fileDescription.ts.mdmd.md#symbol-extractfiledescription)
- [`fileDescription.extractTsFileDescription`](./fileDescription.ts.mdmd.md#symbol-extracttsfiledescription)
- [`fileDescription.supportsFileDescription`](./fileDescription.ts.mdmd.md#symbol-supportsfiledescription)
- `typescript` - `ts`
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

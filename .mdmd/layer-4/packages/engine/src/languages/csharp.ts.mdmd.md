# `packages/engine/src/languages/csharp.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/languages/csharp.ts`
- File Bytes: 1694
- Generated At: 2026-12-08T20:42:21.158Z

## Authored
### Purpose
Provides C#-specific syntax configuration implementing `LanguageSyntax`. Defines comment delimiters (`//`, `/* */`), string delimiters (`"`, `@"`, `$"`, `'`), and a blocklist of common C# identifiers (`var`, `args`, `value`, etc.).

### Notes
Origin: [2026-01-29.1.md](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-29/2026-01-29.1.md) — scaffolded alongside other language configs. C# verbatim (`@"`) and interpolated (`$"`) string handling is regex-approximated; tree-sitter will provide accurate parsing.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
C# Language Syntax Configuration

Provides comment delimiters (including XML doc `///`), string delimiters
(including verbatim `@"` and raw `"""` literals), and framework type
filtering for C# source files.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `csharpSyntax` {#symbol-csharpsyntax}
- Type: const
- Source: [source](../../../../../../packages/engine/src/languages/csharp.ts#L49)

##### `csharpSyntax` — Summary
C# language syntax configuration.

Covers `.cs` extensions.  Comment stripping uses the shared C-style
default, which also handles `///` XML doc comments.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`syntax.CommentDelimiters`](./syntax.ts.mdmd.md#symbol-commentdelimiters) (type-only)
- [`syntax.StringDelimiters`](./syntax.ts.mdmd.md#symbol-stringdelimiters) (type-only)
- [`syntax.createLanguageSyntax`](./syntax.ts.mdmd.md#symbol-createlanguagesyntax)
<!-- LIVE-DOC:END Dependencies -->

# `packages/engine/src/languages/python.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/languages/python.ts`
- File Bytes: 3793
- Generated At: 2026-12-08T20:42:21.181Z

## Authored
### Purpose
Provides Python-specific syntax configuration implementing `LanguageSyntax`. Defines comment delimiters (`#`), string delimiters (`"""`, `'''`, `"`, `'`), and a blocklist of common Python identifiers (`self`, `cls`, `args`, `kwargs`, etc.).

### Notes
Origin: [2026-01-29.1.md](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-29/2026-01-29.1.md) — triple-quoted strings are stripped first to avoid false partial matches. The regex approach may mishandle raw strings (`r"..."`); tree-sitter integration will resolve edge cases.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Python Language Syntax Configuration

Provides comment delimiters, string delimiters (including docstrings,
raw strings, and f-strings), framework type filtering, and a
string-aware `#` comment stripper for Python source files.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `pythonSyntax` {#symbol-pythonsyntax}
- Type: const
- Source: [source](../../../../../../packages/engine/src/languages/python.ts#L125)

##### `pythonSyntax` — Summary
Python language syntax configuration.

Covers `.py` and `.pyw` extensions.  Uses a line-by-line
string-aware comment stripper because Python's `#` comment character
can appear inside string literals.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`syntax.CommentDelimiters`](./syntax.ts.mdmd.md#symbol-commentdelimiters) (type-only)
- [`syntax.StringDelimiters`](./syntax.ts.mdmd.md#symbol-stringdelimiters) (type-only)
- [`syntax.createLanguageSyntax`](./syntax.ts.mdmd.md#symbol-createlanguagesyntax)
<!-- LIVE-DOC:END Dependencies -->

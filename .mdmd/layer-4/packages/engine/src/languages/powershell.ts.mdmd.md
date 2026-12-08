# `packages/engine/src/languages/powershell.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/languages/powershell.ts`
- File Bytes: 2145
- Generated At: 2026-12-08T20:42:21.178Z

## Authored
### Purpose
PowerShell's entry in the language registry: its id, which names a file's language in the docs, and its extensions, which the PowerShell adapter registers; with the comment and string delimiters, framework types and comment stripper that the `LanguageSyntax` interface asks of every language.

### Notes
- Origin: [2026-01-29.1.md](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-29/2026-01-29.1.md), when the registry was written for every language.
- As of 2026-10-16 nothing reads its delimiters, framework types or comment stripper: the adapter takes comments and strings from the grammar's tree, and the `pwsh` adapter before it never read this module. They stay because the interface requires them of every language, which is a question for the interface. The stripper's line rule would also remove a `#` inside a string.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
PowerShell Language Syntax Configuration

Provides comment delimiters (`#` line + `<# … #>` block), string
delimiters (including here-strings `@'…'@`), and framework type
filtering for PowerShell source files.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `powershellSyntax` {#symbol-powershellsyntax}
- Type: const
- Source: [source](../../../../../../packages/engine/src/languages/powershell.ts#L63)

##### `powershellSyntax` — Summary
PowerShell language syntax configuration.

Covers `.ps1`, `.psm1`, `.psd1` extensions.  Uses a custom comment
stripper that handles `<# … #>` block comments and `#` line comments.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`syntax.CommentDelimiters`](./syntax.ts.mdmd.md#symbol-commentdelimiters) (type-only)
- [`syntax.StringDelimiters`](./syntax.ts.mdmd.md#symbol-stringdelimiters) (type-only)
- [`syntax.createLanguageSyntax`](./syntax.ts.mdmd.md#symbol-createlanguagesyntax)
<!-- LIVE-DOC:END Dependencies -->

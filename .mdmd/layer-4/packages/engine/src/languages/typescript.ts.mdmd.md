# `packages/engine/src/languages/typescript.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/languages/typescript.ts`
- File Bytes: 1500
- Generated At: 2026-12-08T20:42:21.192Z

## Authored
### Purpose
Provides TypeScript/JavaScript-specific syntax configuration implementing `LanguageSyntax`. Defines comment delimiters (`//`, `/* */`), string delimiters (`"`, `'`, `` ` ``), and a blocklist of common JS/TS identifiers (`data`, `result`, `item`, etc.).

### Notes
Origin: [2026-01-29.1.md](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-29/2026-01-29.1.md) — covers `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs` extensions. Template literal (backtick) stripping uses a simplified regex that may miss nested expressions; tree-sitter will handle these accurately.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
TypeScript/JavaScript Language Syntax Configuration

Provides comment delimiters, string delimiters (including template
literals), and framework type filtering for TypeScript and JavaScript
source files.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `typescriptSyntax` {#symbol-typescriptsyntax}
- Type: const
- Source: [source](../../../../../../packages/engine/src/languages/typescript.ts#L45)

##### `typescriptSyntax` — Summary
TypeScript/JavaScript language syntax configuration.

Covers `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs` extensions.
Comment stripping uses the shared C-style default,
which also handles JSDoc blocks.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`syntax.CommentDelimiters`](./syntax.ts.mdmd.md#symbol-commentdelimiters) (type-only)
- [`syntax.StringDelimiters`](./syntax.ts.mdmd.md#symbol-stringdelimiters) (type-only)
- [`syntax.createLanguageSyntax`](./syntax.ts.mdmd.md#symbol-createlanguagesyntax)
<!-- LIVE-DOC:END Dependencies -->

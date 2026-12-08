# `packages/engine/src/languages/rust.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/languages/rust.ts`
- File Bytes: 1555
- Generated At: 2026-12-08T20:42:21.186Z

## Authored
### Purpose
Provides Rust-specific syntax configuration implementing `LanguageSyntax`. Defines comment delimiters (`//`, `/* */`), string delimiters (`"`, `r#"..."#`), and a blocklist of common Rust identifiers (`self`, `result`, `err`, etc.).

### Notes
Origin: [2026-01-29.1.md](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-29/2026-01-29.1.md) — raw string literal syntax (`r#"..."#`) is partially supported via regex; deep nesting of `#` delimiters requires tree-sitter for accuracy.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Rust Language Syntax Configuration

Provides comment delimiters (including `///` and `//!` doc comments),
string delimiters (including raw `r"` / `r#"` literals), and framework
type filtering for Rust source files.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `rustSyntax` {#symbol-rustsyntax}
- Type: const
- Source: [source](../../../../../../packages/engine/src/languages/rust.ts#L51)

##### `rustSyntax` — Summary
Rust language syntax configuration.

Covers `.rs` extensions.  Comment stripping uses the shared C-style
default, which also handles `///` and `//!` doc
comments.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`syntax.CommentDelimiters`](./syntax.ts.mdmd.md#symbol-commentdelimiters) (type-only)
- [`syntax.StringDelimiters`](./syntax.ts.mdmd.md#symbol-stringdelimiters) (type-only)
- [`syntax.createLanguageSyntax`](./syntax.ts.mdmd.md#symbol-createlanguagesyntax)
<!-- LIVE-DOC:END Dependencies -->

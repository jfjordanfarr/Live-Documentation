# `packages/engine/src/languages/go.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/languages/go.ts`
- File Bytes: 3438
- Generated At: 2026-12-09T00:46:56.325Z

## Authored
### Purpose
Provides Go-specific syntax configuration implementing `LanguageSyntax`. Defines comment delimiters (`//`, `/* */`), string delimiters (`` " ``, `` ` ``), and a blocklist of common Go variable names (`err`, `ctx`, `req`, etc.) to reduce false-positive symbol matches.

### Notes
Origin: [2026-01-29.1.md](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-29/2026-01-29.1.md) — consolidates the `GO_COMMON_VARIABLE_NAMES` blocklist that was originally local to the Go heuristic. The ignored identifiers list merges knowledge from heuristic tuning (Dev Day 64-65) and planned tree-sitter integration.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Syntax metadata for Go (`.go`): built-in types, functions, and constants
filtered out by `goAdapter`, plus a character-by-character comment stripper
that preserves double-quoted and raw backtick strings.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `goSyntax` {#symbol-gosyntax}
- Type: const
- Source: [source](../../../../../../packages/engine/src/languages/go.ts#L122)

##### `goSyntax` — Summary
Go language syntax configuration.

Covers `.go` extensions.  Uses a character-by-character comment stripper
that preserves string literals (including raw backtick strings) instead
of the C-style regex default.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`syntax.CommentDelimiters`](./syntax.ts.mdmd.md#symbol-commentdelimiters) (type-only)
- [`syntax.StringDelimiters`](./syntax.ts.mdmd.md#symbol-stringdelimiters) (type-only)
- [`syntax.createLanguageSyntax`](./syntax.ts.mdmd.md#symbol-createlanguagesyntax)
<!-- LIVE-DOC:END Dependencies -->

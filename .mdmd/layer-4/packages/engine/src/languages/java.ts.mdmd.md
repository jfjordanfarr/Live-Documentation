# `packages/engine/src/languages/java.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/languages/java.ts`
- File Bytes: 1388
- Generated At: 2026-12-09T00:46:56.331Z

## Authored
### Purpose
Provides Java-specific syntax configuration implementing `LanguageSyntax`. Defines comment delimiters (`//`, `/* */`), string delimiters (`"`, `'`), and a blocklist of common Java identifiers (`args`, `result`, `value`, etc.).

### Notes
Origin: [2026-01-29.1.md](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-29/2026-01-29.1.md) — text blocks (Java 15+) are not yet handled by the regex stripper; tree-sitter integration will address this gap.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Syntax metadata for Java (`.java`): comment and text-block delimiters plus the
primitive and boxed type set filtered out of cross-file type references by
`javaAdapter`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `javaSyntax` {#symbol-javasyntax}
- Type: const
- Source: [source](../../../../../../packages/engine/src/languages/java.ts#L43)

##### `javaSyntax` — Summary
Java language syntax configuration.

Covers `.java` extensions.  Comment stripping uses the shared C-style
default, which also handles Javadoc blocks.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`syntax.CommentDelimiters`](./syntax.ts.mdmd.md#symbol-commentdelimiters) (type-only)
- [`syntax.StringDelimiters`](./syntax.ts.mdmd.md#symbol-stringdelimiters) (type-only)
- [`syntax.createLanguageSyntax`](./syntax.ts.mdmd.md#symbol-createlanguagesyntax)
<!-- LIVE-DOC:END Dependencies -->

# `scripts/oracle/declarations.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/oracle/declarations.test.ts`
- Generated At: 2026-12-04T08:14:34.921Z

## Authored
### Purpose
Holds the plain-text declarations oracle to what each language's text declares, so that the oracle the readers are measured by is itself measured: one case a language, and the lexers' traps.

### Notes
- Written with [the oracle](declarations.ts.mdmd.md) on 2026-12-04 for the census of files the readers could not read ([its record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)). Each case states the exact list of keywords and names, so that a pattern that counts a comment's, a string's or a directive's word, or misses a declaration, fails here before it misleads a census.
- A byte-order mark before `#if false` was found by the C# reader's test over this repository's samples (`ByteOrderMarkDirective.cs`, [the reader's test](../../packages/engine/src/live-docs/adapters/unreadLines.test.ts.mdmd.md)): the oracle took the line for no directive and counted the class the section holds.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`declarations.OracleLanguage`](./declarations.ts.mdmd.md#symbol-oraclelanguage) (type-only)
- [`declarations.declaredInText`](./declarations.ts.mdmd.md#symbol-declaredintext)
- [`declarations.languageOf`](./declarations.ts.mdmd.md#symbol-languageof)
- [`declarations.withoutCommentsAndStrings`](./declarations.ts.mdmd.md#symbol-withoutcommentsandstrings)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

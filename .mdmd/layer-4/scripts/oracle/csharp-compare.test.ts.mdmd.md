# `scripts/oracle/csharp-compare.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/oracle/csharp-compare.test.ts`
- File Bytes: 11279
- Generated At: 2026-12-07T05:04:56.116Z

## Authored
### Purpose
Holds the C# grader's comparison, [`csharp-compare.ts`](./csharp-compare.ts.mdmd.md), without .NET: a record in the compiler program's shape stands in for `dotnet`, and the cases hold that an edge drawn on a namesake is named so, and that a reference under a condition the default configuration does not meet, and an edge resting on it, are counted apart.

### Notes
- Written on 2026-11-21 with the grader ([the work item](../../../../AI-Agent-Workspace/Work/readers-on-main.md)). The compiler's own answers for the reviewer's cases are kept in the `names` fixture's `expected/csharp-compiler.json`, which the integration test of the C# reader holds it to.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `mkdirSync`, `mkdtempSync`, `rmSync`, `writeFileSync`
- `node:os` - `tmpdir`
- `node:path` - `path`
- [`csharp-compare.CompilerRecord`](./csharp-compare.ts.mdmd.md#symbol-compilerrecord) (type-only)
- [`csharp-compare.DOCUMENTATION_CAUSES`](./csharp-compare.ts.mdmd.md#symbol-documentation_causes)
- [`csharp-compare.compareCSharp`](./csharp-compare.ts.mdmd.md#symbol-comparecsharp)
- [`csharp-compare.compareDocumentation`](./csharp-compare.ts.mdmd.md#symbol-comparedocumentation)
- [`csharp-compare.documentationPairs`](./csharp-compare.ts.mdmd.md#symbol-documentationpairs-function)
- [`csharp-compare.writesUndeclaredParameter`](./csharp-compare.ts.mdmd.md#symbol-writesundeclaredparameter)
- `vitest` - `afterAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->

# `packages/engine/src/live-docs/adapters/java.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/java.ts`
- File Bytes: 33476
- Generated At: 2026-12-08T20:42:21.556Z

## Authored
### Purpose
The Java adapter: tree-sitter symbols (types, nested types and the members they expose, with Javadoc) and javac-style resolution of every type name a file uses against a workspace table of qualified type names.

### Notes
- Measured against `scip-java` on the four Java sample programs; `java/warehouse` is the one built to defeat a line scanner, and the adapter matches every compiler edge on all four.
- The table is keyed by package as declared, not by directory, so `src/main/java` and `src/test/java` halves of a package see each other; it is built once per generation run on the file index, and per-file facts are cached by modification time.
- The qualifier of a static call or field access (`Registry.register(...)`, `Unit.EACH`) is resolved as a type name; a local variable that shadows a type name would be mistaken for it.
- The program's entry point is reported on the analysis result since 2026-10-15 ([the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)), from which the doc carries `- Entry: program`: since 2026-10-16 any `main` the Java 25 launcher can run (JLS SE 25 §12.1.4 and JEP 512): `void`, not private, with a body, taking one `String[]` or nothing, static or an instance method of a type `new T()` can make, with its line; within one type the `String[]` form is preferred, otherwise the first in the file; a compact source file's top-level methods belong to its implicit class, which the bundled grammar parses as `method_declaration` under `program`. The rosetta sample's `String main(int)` overload beside its `main` does not count, and the line tells the doc's heading apart. Not followed: an inherited `main`; a compact file's top-level methods are not published as symbols nor their uses collected.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Java adapter: tree-sitter symbols and compiler-style name resolution across
the workspace.

A file's symbols are the types it declares, top-level and nested, and the
members those types expose (public or protected, or any member of an
interface), with Javadoc from the comment above each declaration.

Dependencies come from every type name the file uses, resolved the way javac
resolves a simple name: a nested type of an enclosing type, a type declared
in the same file, a single-type import, a type of the same package, then a
type of an on-demand (`.*`) import. A qualified name is looked up as written.
The workspace's types are tabled once per generation run from the `package`
declarations of every `.java` file, so a package split across `src/main` and
`src/test` is one package, as it is to the compiler. Names inside strings and
comments are never references.

The program's entry point is a `main` the launcher can run (JEP 512): `void`,
not private, static or instance, taking one `String[]` or nothing.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `javaAdapter` {#symbol-javaadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/java.ts#L693)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `javaAdapter` — Summary
Language adapter for Java (`.java`): tree-sitter symbols and javac-style name resolution across the workspace.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.javaSyntax`](../../languages/index.ts.mdmd.md#symbol-javasyntax)
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`java.javadoc.parseJavaDoc`](./java.javadoc.ts.mdmd.md#symbol-parsejavadoc)
- [`treeSitter.SyntaxNode`](./treeSitter.ts.mdmd.md#symbol-syntaxnode) (type-only)
- [`treeSitter.readTree`](./treeSitter.ts.mdmd.md#symbol-readtree)
- [`treeSitter.unreadLines`](./treeSitter.ts.mdmd.md#symbol-unreadlines)
- [`core.DependencyEntry`](../core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.PublicSymbolEntry`](../core.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`core.SymbolDocumentation`](../core.ts.mdmd.md#symbol-symboldocumentation) (type-only)
- [`core.TypeReference`](../core.ts.mdmd.md#symbol-typereference) (type-only)
- [`coreTypes.LineSpan`](../coreTypes.ts.mdmd.md#symbol-linespan) (type-only)
- [`coreTypes.ProgramEntry`](../coreTypes.ts.mdmd.md#symbol-programentry) (type-only)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.SourceReads`](../../tooling/sourceText.ts.mdmd.md#symbol-sourcereads) (type-only)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`sourceText.throwIfMachineFailure`](../../tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
- [`workspaceFiles.requireDiskFallback`](../../tooling/workspaceFiles.ts.mdmd.md#symbol-requirediskfallback)
<!-- LIVE-DOC:END Dependencies -->

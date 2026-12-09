# `packages/engine/src/live-docs/adapters/go.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/go.ts`
- File Bytes: 31954
- Generated At: 2026-12-09T00:01:19.677Z

## Authored
### Purpose
The Go adapter: tree-sitter symbols (exported declarations, methods, fields and interface methods with their doc comments) and package-aware resolution of every name a file uses, through sibling files of its package and through imports resolved by the nearest `go.mod`.

### Notes
- Measured against `scip-go` on `go/depot` and `go/rosetta`; the misses it keeps are scip-go's package-symbol artifact and one promoted method that needs type inference, both recorded in the decisions log.
- Locals are tracked per function (parameters, results, `:=`, `var`, `range`, type switches, labels) so a local that shadows a package-level name of a sibling file does not link; block-level scoping inside a function is not modelled.
- The package table is keyed by directory and package clause, built once per generation run on the file index; per-file facts are kept for the run (since 2026-11-22; before, by modification time).
- A file's module is found by walking up to the nearest `go.mod`, asking the run's listing whether each folder holds one before reading it (since 2026-11-22). Before, the walk read its way up, and since a failed read is kept by no one, the host was asked again for every Go file: 32 asks for eight absent `go.mod` files on `go/depot`, found by the independent review of that day (`go.module-probe.test.ts`).
- The program's entry point is reported on the analysis result since 2026-10-15 ([the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)), from which the doc carries `- Entry: program`: a top-level `func main` in `package main`, with its line; a `main` of another package, or a method named `main`, is none.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Go adapter: tree-sitter symbols and package-aware name resolution across the
module.

A file's symbols are its package-level declarations (functions, types,
constants, variables), exported or not, since every file of the package can
use them; the exported methods and fields of its types; and the methods of
its interfaces, each with the doc comment above it.

Dependencies follow the language's rules. A file belongs to the package its
`package` clause names, together with the other files of its directory that
name the same package, and uses their declarations without qualification; a
name declared inside the function shadows them. An import names a package by
path, resolved through the nearest `go.mod` to a directory of the workspace,
and `pkg.Name` depends on the file of that package that declares `Name`. A
dot import brings the package's exported names into scope; a blank import
depends on the whole package. A path that resolves to no directory is
external, and one whose first element has no dot is the standard library and
is not listed. Names inside strings and comments are never references.

The program's entry point is reported too: a top-level `func main` in
`package main`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `goAdapter` {#symbol-goadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/go.ts#L709)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `goAdapter` — Summary
Language adapter for Go (`.go`): tree-sitter symbols and package-aware name resolution across the module.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.goSyntax`](../../languages/index.ts.mdmd.md#symbol-gosyntax)
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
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
- [`extractionCache.FactCodec`](../../tooling/extractionCache.ts.mdmd.md#symbol-factcodec) (type-only)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.SourceReads`](../../tooling/sourceText.ts.mdmd.md#symbol-sourcereads) (type-only)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`sourceText.throwIfMachineFailure`](../../tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
- [`workspaceFiles.requireDiskFallback`](../../tooling/workspaceFiles.ts.mdmd.md#symbol-requirediskfallback)
- [`workspaceProbes.ListedFiles`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-listedfiles) (type-only)
- [`workspaceProbes.pathKind`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-pathkind)
<!-- LIVE-DOC:END Dependencies -->

# `packages/engine/src/live-docs/adapters/python.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/python.ts`
- File Bytes: 30557
- Generated At: 2026-12-09T00:01:19.732Z

## Authored
### Purpose
The Python adapter: tree-sitter symbols (classes, functions, assignments and public class members, with docstrings from `python.docstring.ts`) and import resolution that follows re-exports to the file where a name is defined.

### Notes
- Measured against `scip-python` on the four Python sample programs; `python/ledger` is the one built to defeat a line scanner. The one edge it misses there needs type inference: `account.balance()` on an object a repository lookup returned.
- A module named in a relative `from ..pkg import x` is a dependency even though scip-python emits no occurrence for it; `oracle:compare` lists that as one extra edge on the ledger.
- File existence is checked against the directory listing, not `stat` alone, because the workspace may sit on a case-insensitive mount and Python imports are case-sensitive.
- The program's entry point is reported on the analysis result since 2026-10-15 ([the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)), from which the doc carries `- Entry: program`: a module-level `if __name__ == "__main__"`, read from the tree (either quote style, either operand order, parentheses allowed; `!=`, a compound condition, `elif` and a guard inside a function or in a string do not count).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Python adapter: tree-sitter symbols and import resolution across the workspace.

A module's public symbols are its top-level classes, functions and assignments
and the public members of its classes (methods, properties, fields, nested
classes), with docstrings parsed by `python.docstring.ts`.

Dependencies follow the language's import semantics rather than its text:

- `from M import name` depends on M's own file and on the file where `name`
  is defined, followed through the `from .x import name` re-exports of a
  package's `__init__.py`; a name that is a submodule depends on that module.
- `import a.b.c [as m]` depends on module `a.b.c`, and `m.X` (or `a.b.c.X`)
  used anywhere in the file depends on where `X` is defined.
- `from M import *` depends on M and, for every public name of M the file
  uses, on where that name is defined.
- Imports inside functions and under `if TYPE_CHECKING:` count like any other;
  import text inside strings and comments does not, because the parser sees it
  for what it is.

An absolute module is looked up, in order, beside the importing file, at the
root of the package the file belongs to, at the workspace root and under its
`src/`; a module found nowhere is recorded by name as an external dependency.

A module whose top level holds `if __name__ == "__main__":` is the program's
entry point; the guard inside a function or a class, or in a string or a
comment, is not.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `pythonAdapter` {#symbol-pythonadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/python.ts#L688)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `pythonAdapter` — Summary
Language adapter for Python (`.py`): tree-sitter symbols, import resolution that follows re-exports to where a name is defined, and the `__main__` guard that marks a program's entry.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.pythonSyntax`](../../languages/index.ts.mdmd.md#symbol-pythonsyntax)
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`python.docstring.parseDocstring`](./python.docstring.ts.mdmd.md#symbol-parsedocstring)
- [`treeSitter.SyntaxNode`](./treeSitter.ts.mdmd.md#symbol-syntaxnode) (type-only)
- [`treeSitter.readTree`](./treeSitter.ts.mdmd.md#symbol-readtree)
- [`treeSitter.unreadLines`](./treeSitter.ts.mdmd.md#symbol-unreadlines)
- [`core.DependencyEntry`](../core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.PublicSymbolEntry`](../core.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`core.SymbolDocumentation`](../core.ts.mdmd.md#symbol-symboldocumentation) (type-only)
- [`core.TypeReference`](../core.ts.mdmd.md#symbol-typereference) (type-only)
- [`coreTypes.LineSpan`](../coreTypes.ts.mdmd.md#symbol-linespan) (type-only)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`extractionCache.FactCodec`](../../tooling/extractionCache.ts.mdmd.md#symbol-factcodec) (type-only)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.SourceReads`](../../tooling/sourceText.ts.mdmd.md#symbol-sourcereads) (type-only)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`workspaceProbes.ListedFiles`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-listedfiles) (type-only)
- [`workspaceProbes.folderChildren`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-folderchildren)
<!-- LIVE-DOC:END Dependencies -->

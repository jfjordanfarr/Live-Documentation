# `packages/engine/src/live-docs/adapters/rust.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/rust.ts`
- File Bytes: 44335
- Generated At: 2026-12-09T00:01:19.742Z

## Authored
### Purpose
The Rust adapter: tree-sitter symbols (public items, impl and trait methods, public fields, enum variants, with rustdoc) and path resolution through each crate's module tree, built from Cargo's crate roots and their `mod` declarations.

### Notes
- Measured against `rust-analyzer` on the four Rust sample programs; `rust/stockroom` is the one with a library and a binary in one package. The misses it keeps are a method call that needs type inference and a `crate/` reference that comes from a macro expansion; the extras are the library root named by the package name.
- Crate roots are found from the nearest `Cargo.toml` on disk, not from the file index, which carries only the files the configuration globs. `#[path]` attributes on `mod` declarations are not read.
- Inside a macro invocation the source is a token tree; `a::b::c` is read back from the tokens, so paths in `println!` and `assert_eq!` count.
- The program's entry point is reported on the analysis result since 2026-10-15 ([the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)), from which the doc carries `- Entry: program`: a top-level `fn main` in a binary crate root, public or not, with its line: `src/main.rs`, `src/bin/<name>.rs`, `src/bin/<name>/main.rs` and, since 2026-10-16, `examples/<name>.rs` and `examples/<name>/main.rs` relative to the nearest `Cargo.toml` (an example is an executable by Cargo's default), or any `main.rs` outside a package, as `crateRoots` reads roots; `src/lib.rs`, module files, `tests/` and `benches/` never, a test's `main` being its harness's and a bench not a program a person runs. Cargo's `[[example]]` tables and `autoexamples = false` are not read, as the bins' tables are not.
- Since 2026-11-21 ([the comment guard](./commentGuard.test.ts.mdmd.md)) a package's name is read from its `Cargo.toml` by the TOML parser (`readToml` in `manifest.ts`): the pattern before it stopped at the first `[` after `[package]`, so a comment or a value holding one before `name` gave the crate its folder's name.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Rust adapter: tree-sitter symbols and path resolution through the module tree.

A file's symbols are its public items (functions, structs, enums, traits, type
aliases, constants, statics, modules), the methods of its impl blocks and
traits, its public fields and its enum variants, each with the rustdoc above
it.

Dependencies follow the language's rules. Every crate root of a Cargo package
(`src/lib.rs`, `src/main.rs`, `src/bin`, `tests`, `examples`, `benches`) owns
the module tree its `mod` declarations reach, one file per module. A path is
resolved the way rustc resolves it: `crate`, `super` and `self` name modules of
the tree; a first segment names a child module, an item or a `use` binding of
the current module, or a library crate of the workspace by its package name;
a `use` re-export is followed to the item it names. Every module a path names
is a dependency, and the item it ends on is a dependency on its file. A glob
import links the names the file uses. The standard library (`std`, `core`,
`alloc`) is not listed; other crates the workspace does not contain are listed
by name. Names inside strings and comments are never references; names inside
macro invocations are.

The program's entry point is reported too: a top-level `fn main` in a binary
crate root, an example's among them.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `rustAdapter` {#symbol-rustadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/rust.ts#L996)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `rustAdapter` — Summary
Language adapter for Rust (`.rs`): tree-sitter symbols and path resolution through the crate's module tree.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.rustSyntax`](../../languages/index.ts.mdmd.md#symbol-rustsyntax)
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`manifest.readToml`](./manifest.ts.mdmd.md#symbol-readtoml)
- [`manifest.stringOf`](./manifest.ts.mdmd.md#symbol-stringof)
- [`manifest.tableOf`](./manifest.ts.mdmd.md#symbol-tableof)
- [`rust.rustdoc.parseRustDocumentation`](./rust.rustdoc.ts.mdmd.md#symbol-parserustdocumentation)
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
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`sourceText.throwIfMachineFailure`](../../tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
- [`workspaceFiles.requireDiskFallback`](../../tooling/workspaceFiles.ts.mdmd.md#symbol-requirediskfallback)
- [`workspaceProbes.ListedFiles`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-listedfiles) (type-only)
- [`workspaceProbes.pathKind`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-pathkind)
<!-- LIVE-DOC:END Dependencies -->

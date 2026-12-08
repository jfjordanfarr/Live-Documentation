# `scripts/oracle/scip-edges.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/scip-edges.ts`
- File Bytes: 15103
- Generated At: 2026-12-08T20:42:25.679Z

## Authored
### Purpose
Turns a SCIP index into the file-to-file edges a fixture's `expected/compiler-edges.json` records: every reference in one document that resolves to a definition in another, with the symbols that carry it.

### Notes
- Nothing is filtered to fit an analyzer. The indexer quirks it handles are recorded in the output instead of hidden: scip-dotnet's namespace-only type names are disambiguated by project visibility with the leftovers listed under `ambiguous`, scip-go's generated test binaries are listed under `outside` with no edges, and rust-analyzer's one `crate/` symbol for every crate root of a package is narrowed to the referencing file's own crate, with crates read from Cargo's layout by `cargoProjects`.
- Symbols are shown by their descriptors alone, with the scheme, package manager, package name and version stripped, so one converter reads every indexer's output.
- A C# project's references are taken from MSBuild's own evaluation of it (`dotnet msbuild -getItem:ProjectReference`) since 2026-11-21, in the joining of the readers ([the work item](../../../../AI-Agent-Workspace/Work/readers-on-main.md)): an independent review found the reader taking a commented-out `<ProjectReference>` for a real one, and this oracle read the references by a pattern with the same blindness, so it agreed with the bug. A project MSBuild cannot evaluate stops the oracle with the project's name; it never falls back to a pattern. Every committed C# fixture's references read the same by MSBuild as they did by the pattern. `readProjects` takes the evaluation as something it is handed, MSBuild by default, so that its tests run without `dotnet` as the repository's tests do: they hand it a stand-in, and the reading of MSBuild's answer (`projectReferencesFrom`) is held to two answers of MSBuild's kept as text, one evaluation and one MSB4019.
- A namespace or package symbol that several files define (C++'s `namespace rosetta`, reopened in every translation unit) makes no edge and no ambiguity, since it names no file; a crate root is the exception, narrowed to the referencing file's own crate; a file's own symbol, which scip-clang writes for every `#include` it resolves and which also ends in a slash, is kept, as it is the include edge the measurement of the include rule reads (2026-10-16).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Turns a SCIP index into file-to-file edges, with nothing filtered.

A reference occurrence in one document that resolves to a definition in another
document is an edge. Two wrinkles of the indexers are handled here, and both are
recorded in the output rather than hidden:

- scip-dotnet names a type by its innermost namespace only, so two projects that both
  declare `Controllers.PaymentsController` produce the same symbol. The solution's
  project references, as MSBuild evaluates them ({@link msbuildProjectReferences}),
  decide which definitions a document can see; when more than one
  visible definition remains, every candidate becomes an edge and the case is listed
  under `ambiguous`, so the reader sees it instead of a guess.
- scip-go also indexes the test binaries it generates outside the module, under the
  Go build cache. No source file exists for those documents, so they are listed under
  `outside` and take no part in the edges.
- rust-analyzer names every crate root of a Cargo package `crate/`, so the library, the
  binary and each integration test define the same symbol. A `crate::` path means the
  referencing file's own crate, so that one symbol is narrowed to the root of the crate
  the file belongs to, with crates read from Cargo's conventional layout.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScipIndex` {#symbol-scipindex}
- Type: interface
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L36)

##### `ScipIndex` — Summary
The parts of a SCIP index this module reads.

#### `ScipDocument` {#symbol-scipdocument}
- Type: interface
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L42)

##### `ScipDocument` — Summary
One indexed file and its symbol occurrences.

#### `OracleProject` {#symbol-oracleproject}
- Type: interface
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L48)

##### `OracleProject` — Summary
A project of the solution, by name, with the directory its files live under.

#### `OracleEdge` {#symbol-oracleedge}
- Type: interface
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L57)

##### `OracleEdge` — Summary
`from` references at least one symbol that `to` defines.

#### `OracleAmbiguity` {#symbol-oracleambiguity}
- Type: interface
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L64)

##### `OracleAmbiguity` — Summary
A reference the solution structure could not narrow to one defining file.

#### `OracleEdges` {#symbol-oracleedges}
- Type: interface
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L71)

##### `OracleEdges` — Summary
Compiler observations in fixture-relative coordinates. Persistence converts locations to JSON-file-relative paths.

#### `IndexContext` {#symbol-indexcontext}
- Type: interface
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L84)

##### `IndexContext` — Summary
What the caller knows about the fixture that the index does not.

#### `ProjectEvaluation` {#symbol-projectevaluation}
- Type: type
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L122)

##### `ProjectEvaluation` — Summary
What gives a project file's direct references, as the full paths of the projects they name.

#### `readProjects` {#symbol-readprojects}
- Type: function
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L128)
- Returns: [`OracleProject`](#symbol-oracleproject)[]
- Parameters: `evaluate`: [`ProjectEvaluation`](#symbol-projectevaluation)

##### `readProjects` — Summary
Reads the projects of a .sln, or the one project of a .csproj, with their direct project references as `evaluate`
gives them: MSBuild's own evaluation ({@link msbuildProjectReferences}) unless a test hands a stand-in.

#### `msbuildProjectReferences` {#symbol-msbuildprojectreferences}
- Type: function
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L171)

##### `msbuildProjectReferences` — Summary
The full paths of the projects a project file references, as MSBuild's own evaluation of it gives them
(`dotnet msbuild -getItem:ProjectReference`): conditions, imports and properties applied, and an XML comment no
element. Until 2026-11-21 the references were read from the file's text by a pattern, which took a commented-out
`<ProjectReference>` for a real one, so that the oracle agreed with the reader's own blindness. A project MSBuild
cannot evaluate stops the oracle, naming the project and MSBuild's first words of why: it never falls back to a
pattern.

#### `MsbuildAnswer` {#symbol-msbuildanswer}
- Type: interface
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L182)

##### `MsbuildAnswer` — Summary
What `dotnet msbuild -getItem:ProjectReference` answered for one project: its exit status and what it wrote.

#### `projectReferencesFrom` {#symbol-projectreferencesfrom}
- Type: function
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L192)
- Parameters: `answer`: [`MsbuildAnswer`](#symbol-msbuildanswer)

##### `projectReferencesFrom` — Summary
The full paths of the projects MSBuild's answer names, read from its JSON; an answer that is no evaluation (a
non-zero status, or output that is not its JSON) throws, naming the project and MSBuild's first error line.

#### `cargoProjects` {#symbol-cargoprojects}
- Type: function
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L235)
- Returns: [`OracleProject`](#symbol-oracleproject)[]

##### `cargoProjects` — Summary
Cargo's conventional targets of the package at `packageDir`: the library owns every other file under `src/`; each binary, test, example and bench is its own crate that sees the library.

#### `edgesFromIndex` {#symbol-edgesfromindex}
- Type: function
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L255)
- Returns: [`OracleEdges`](#symbol-oracleedges)
- Parameters: `index`: [`ScipIndex`](#symbol-scipindex); `context`: [`IndexContext`](#symbol-indexcontext)

##### `edgesFromIndex` — Summary
Derives the edges from an already-decoded index. Pure; the unit test drives it with plain objects.

#### `convertScipIndex` {#symbol-convertscipindex}
- Type: function
- Source: [source](../../../../scripts/oracle/scip-edges.ts#L341)
- Returns: [`OracleEdges`](#symbol-oracleedges)
- Parameters: `context`: [`IndexContext`](#symbol-indexcontext)

##### `convertScipIndex` — Summary
Decodes an index file and derives its edges.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
- `node:fs`
- `node:path` - `path`
- `node:process` - `process`
<!-- LIVE-DOC:END Dependencies -->

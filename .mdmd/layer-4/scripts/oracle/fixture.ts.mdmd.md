# `scripts/oracle/fixture.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/fixture.ts`
- File Bytes: 1905
- Generated At: 2026-12-08T20:42:25.606Z

## Authored
### Purpose
Copies a sample program to a temporary directory and lists its files, leaving out build outputs and the program's own `expected/` directory, so that neither `oracle:index` nor `oracle:compare` reads or writes a fixture in place.

### Notes
- The skip list names what compilers and indexers leave behind (`bin`, `obj`, `target`, `node_modules`, `__pycache__`, `index.scip`); git ignores the same names, so no commit carries them, but a working copy can: the C# editor extension's design-time builds keep `obj` beside every project of the C# samples in a checkout it has opened.
- `BUILD_OUTPUT` is that list alone, for a copy that keeps a sample's `expected/` (the CLI twin's cases leave `expected/` out by a rule of their own); `NOT_FIXTURE` adds `expected` to it (2026-11-27).
- `listFixtureFiles` is what `oracle:index` uses to choose an indexer, so a project file inside a build output can never be chosen.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A fixture is read in place and copied before anything runs over it. Build outputs
that a compiler or an indexer leaves behind are never part of a fixture, and neither
copy nor listing includes them.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `BUILD_OUTPUT` {#symbol-build_output}
- Type: const
- Source: [source](../../../../scripts/oracle/fixture.ts#L15)

##### `BUILD_OUTPUT` — Summary
What a build, a package manager or an indexer leaves in a working copy, which git ignores and a fresh checkout does
not hold. An editor makes some of it unasked: the C# extension's design-time builds keep `obj` beside every project
of the C# samples in a checkout it has opened.

#### `NOT_FIXTURE` {#symbol-not_fixture}
- Type: const
- Source: [source](../../../../scripts/oracle/fixture.ts#L18)

##### `NOT_FIXTURE` — Summary
What is never part of a fixture: build outputs, and its own `expected/` directory.

#### `copyFixture` {#symbol-copyfixture}
- Type: function
- Source: [source](../../../../scripts/oracle/fixture.ts#L21)

##### `copyFixture` — Summary
Copies the fixture, minus build outputs and its own `expected/` directory, to a fresh temporary directory.

#### `listFixtureFiles` {#symbol-listfixturefiles}
- Type: function
- Source: [source](../../../../scripts/oracle/fixture.ts#L31)

##### `listFixtureFiles` — Summary
Every file of the fixture as a POSIX path relative to its root, minus build outputs and `expected/`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:os` - `os`
- `node:path` - `path`
<!-- LIVE-DOC:END Dependencies -->

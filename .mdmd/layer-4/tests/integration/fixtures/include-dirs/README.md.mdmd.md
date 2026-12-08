# `tests/integration/fixtures/include-dirs/README.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `tests/integration/fixtures/include-dirs/README.md`
- File Bytes: 6748
- Generated At: 2026-12-08T22:05:40.767Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A small C++ program whose quoted includes tell apart the rules an analyzer could use to resolve a `#include "..."` without reading the build. Every unit is compiled with `-I include -I src -I .` (see `compile_commands.json`), so the compiler's own resolution of each include is known; `npm run oracle:index -- tests/integration/fixtures/include-dirs` writes what scip-clang resolved under those flags to `expected/compiler-edges.json`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `include-dirs` {#symbol-include-dirs}
- Type: heading
- Source: [source](../../../../../../tests/integration/fixtures/include-dirs/README.md#L1)

##### `include-dirs` — Summary
A small C++ program whose quoted includes tell apart the rules an analyzer could use to resolve a `#include "..."` without reading the build. Every unit is compiled with `-I include -I src -I .` (see `compile_commands.json`), so the compiler's own resolution of each include is known; `npm run oracle:index -- tests/integration/fixtures/include-dirs` writes what scip-clang resolved under those flags to `expected/compiler-edges.json`.

#### `Layout` {#symbol-layout}
- Type: heading
- Source: [source](../../../../../../tests/integration/fixtures/include-dirs/README.md#L5)

#### `The rules` {#symbol-the-rules}
- Type: heading
- Source: [source](../../../../../../tests/integration/fixtures/include-dirs/README.md#L19)

##### `The rules` — Summary
Three rules an analyzer could apply to a quoted include without reading the build:

#### `Each include under each rule` {#symbol-each-include-under-each-rule}
- Type: heading
- Source: [source](../../../../../../tests/integration/fixtures/include-dirs/README.md#L30)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

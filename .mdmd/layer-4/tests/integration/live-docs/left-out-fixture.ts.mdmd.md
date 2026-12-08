# `tests/integration/live-docs/left-out-fixture.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/left-out-fixture.ts`
- File Bytes: 8865
- Generated At: 2026-12-08T20:42:27.513Z

## Authored
### Purpose
The made folder behind the promise that a path a person left out of a scan is never named, only counted: a few kept files, shaped like the owner's code (C#, a project file, ASP.NET markup with a code-behind, a master page and registered controls, PowerShell that dot-sources and imports, SQL with `:r` and a call, TypeScript with and without extensions, a JSON and a `.config` that name files), which name every left-out file and folder in every way their languages can, and a leave-out list of each kind of line. Every left-out name is planted once and found nowhere else, so that a search of bytes can tell a leak from a coincidence.

### Notes
Written on 2026-12-03 for the owner's ruling of that day (Turns 8, 9 and 11 of the day's record): "if it was deliberately excluded, we shouldn't even include its name. We could include the _number_ of excluded files". It is a module and not a folder of files so that the command line's oracle (`left-out-names.test.ts`) and the scanning page's browser case write one fixture from one place. It does not grow: a new way of naming a path is a new kept line and a new planted name here. The names a left-out file declares (`DeclaredAlpha`, `DeclaredIota`, `DeclaredLambda`) are expected to be found where kept code names them: the promise is about paths, and those names are its stated limit.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A made folder, shaped like the code the tool is shown on, in which every file and folder the leave-out list leaves out
bears a name found nowhere else, and the kept files name them in every way their languages can: the oracle that no
path a person left out of a scan is written or shown anywhere the scan writes (the owner, 2026-12-03: "if it was
deliberately excluded, we shouldn't even include its name").

Shared by the command line's case (`left-out-names.test.ts`) and the scanning page's, so that both search one
folder's output for one set of names. It does not grow: a new way of naming a path is a new kept line here and a
new planted name below, never a second fixture.

- **Planted path names** ({@link PLANTED_PATH_NAMES}): the names of the folders and files the list leaves out. None
  may appear in any byte the scan writes or prints, in any case.
- **Declared names** ({@link DECLARED_NAMES}): the names a left-out file declares (a class, a procedure), which kept
  code still names in its own signatures and calls. The promise is about paths; these are expected to be found, each
  where it stands, so that a later reader takes them for the limit they are and not for a leak.
- **A broken reference the list cannot match** ({@link STILL_NAMED}) is named as written, as before.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LEAVE_OUT_LIST` {#symbol-leave_out_list}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/left-out-fixture.ts#L28)

##### `LEAVE_OUT_LIST` — Summary
The leave-out list, one line of each kind: a folder left out whole; two file patterns; a pattern with a `!` line
beneath it; and a folder named in another case than the disk's, for a list that matches without regard to case.

#### `PLANTED_PATH_NAMES` {#symbol-planted_path_names}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/left-out-fixture.ts#L43)

##### `PLANTED_PATH_NAMES` — Summary
The names of what the list leaves out: none may appear, in any case, in anything the scan writes or prints.

#### `DECLARED_NAMES` {#symbol-declared_names}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/left-out-fixture.ts#L69)
- Returns: `ReadonlyArray`

##### `DECLARED_NAMES` — Summary
The names left-out files declare, which kept code names in its own words: each is expected in the kept file's doc,
at the place given, as the limit of the promise (a type in a signature, a procedure called by name).

#### `STILL_NAMED` {#symbol-still_named}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/left-out-fixture.ts#L76)

##### `STILL_NAMED` — Summary
A reference to a path where no file is and no line of the list could match: named as written, as before.

#### `KEPT_FILES` {#symbol-kept_files}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/left-out-fixture.ts#L79)

##### `KEPT_FILES` — Summary
The kept files, by path; every one names left-out paths in the ways its language can.

#### `LEFT_OUT_FILES` {#symbol-left_out_files}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/left-out-fixture.ts#L183)

##### `LEFT_OUT_FILES` — Summary
The files the list leaves out, by path: each declares something, so that a scan that read one would show it.

#### `writeLeftOutFixture` {#symbol-writeleftoutfixture}
- Type: function
- Source: [source](../../../../../tests/integration/live-docs/left-out-fixture.ts#L204)

##### `writeLeftOutFixture` — Summary
Writes the fixture into `folder` (made if absent): the kept files and the left-out ones.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:path`
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/engine-and-hosts.mdmd.md`](../../../../layer-3/engine-and-hosts.mdmd.md)
<!-- LIVE-DOC:END Cited By -->

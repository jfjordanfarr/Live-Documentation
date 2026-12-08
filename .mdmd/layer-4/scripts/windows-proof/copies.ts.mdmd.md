# `scripts/windows-proof/copies.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/windows-proof/copies.ts`
- File Bytes: 4462
- Generated At: 2026-12-08T20:42:25.877Z

## Authored
### Purpose
Makes the three copies of a sample folder that the proof on Windows scans: as checked out, with CRLF line endings as git with `core.autocrlf=true` writes them, and under a path past Windows' 260 characters with spaces in its names. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- The CRLF copy is made on purpose because this repository's `.gitattributes` holds every text file to LF on any machine: a Windows checkout of this repository has no CRLF, while the owner's code, saved by Visual Studio and SSMS, has it.
- A file is text by git's own first test, no zero byte in its first 8,000 bytes; a lone CR and an existing CRLF are kept, as git keeps them.
- Copies are made outside every git repository, so that a scan of one takes the road of a folder with no git, as the owner's folders do; build output and a sample's `expected/` folder are left out, as every fixture copy leaves them (`scripts/oracle/fixture.ts`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The three copies of a sample folder that the proof on a Windows machine scans, so that each way Windows hands the
tool a folder is met on purpose rather than by luck:

- `lf`: the folder as this repository checks it out on every machine (`.gitattributes` holds every text file to LF,
  whatever `core.autocrlf` says, so a Windows checkout of this repository is LF too);
- `crlf`: every text file's line endings made CRLF, as git with `core.autocrlf=true` (Git for Windows' default)
  checks out a repository that does not hold them to LF, and as Visual Studio and SSMS save a file;
- `long`: the `lf` copy under a folder whose absolute path is past Windows' old 260-character limit, with spaces in
  its names, as a solution deep in a team's file share is.

A file is text, for the CRLF copy, by git's own first test: no zero byte in its first 8,000 bytes.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CopyKind` {#symbol-copykind}
- Type: type
- Source: [source](../../../../scripts/windows-proof/copies.ts#L23)

##### `CopyKind` — Summary
Which of the three copies: as checked out, with CRLF line endings, or under a long path.

#### `LONG_PATH_LENGTH` {#symbol-long_path_length}
- Type: const
- Source: [source](../../../../scripts/windows-proof/copies.ts#L26)

##### `LONG_PATH_LENGTH` — Summary
How long the long copy's absolute path is at least, past Windows' 260 (`MAX_PATH`) with room for its files' names.

#### `withCrlf` {#symbol-withcrlf}
- Type: function
- Source: [source](../../../../scripts/windows-proof/copies.ts#L35)

##### `withCrlf` — Summary
The bytes with every line ending CRLF, as git's checkout with `core.autocrlf=true` writes a text file; a binary unchanged.

#### `SampleCopy` {#symbol-samplecopy}
- Type: interface
- Source: [source](../../../../scripts/windows-proof/copies.ts#L52)

##### `SampleCopy` — Summary
A copy of a sample folder, and the folder to remove when done with it (which holds the copy).

#### `copySample` {#symbol-copysample}
- Type: function
- Source: [source](../../../../scripts/windows-proof/copies.ts#L65)
- Returns: [`SampleCopy`](#symbol-samplecopy)
- Parameters: `kind`: [`CopyKind`](#symbol-copykind)

##### `copySample` — Summary
Copies `sample` (build outputs and its `expected/` folder left out, as every fixture copy is) into a new folder
under the system's temporary folder, made as `kind` says. The copy lies outside every git repository, so that a
scan of it takes the road a folder with no git takes, as the owner's folders do.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:os` - `os`
- `node:path` - `path`
- [`fixture.NOT_FIXTURE`](../oracle/fixture.ts.mdmd.md#symbol-not_fixture)
<!-- LIVE-DOC:END Dependencies -->

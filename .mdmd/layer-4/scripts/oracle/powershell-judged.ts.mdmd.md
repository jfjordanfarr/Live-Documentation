# `scripts/oracle/powershell-judged.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/powershell-judged.ts`
- File Bytes: 18805
- Generated At: 2026-12-08T20:42:25.652Z

## Authored
### Purpose
Keeps the hand reading of 2026-11-19, 222 PowerShell wires two judges read in four public repositories, where a test can read it: it writes the extract of those repositories that `powershell-judged.test.ts` replays (each file a wire's answer rests on, with only its paths, the functions it defines, the judged calls and its loads, each at its line), and writes a corpus's skeleton from that extract for the PowerShell reader to read.

### Notes
- Run by hand, once, over the repositories as they were judged, with PowerShell's parser; the owner allowed the extract to be kept in this repository on 2026-11-22, "paths, function names, calls; no code" ([the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/powershell-extract/README.md)).
- A load is written again as the plainest load of the same kind of the same file, so a skeleton tests the reader's rule, not its reading of `Join-Path` and loops; the reader's one miss on the corpora's own text that this hides is named in the record.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The hand reading of 2026-11-19 kept where a test can read it: 222 PowerShell wires, each a call at a line of one
file claimed to reach a function another file defines, judged in the source by two readers who agreed on every one
(`AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/powershell-wires/samples.md`). The corpora they
were judged on are public repositories this one does not hold; what is kept of them is an extract, and from it a
skeleton of each corpus is written for the PowerShell reader to read.

The extract holds, for each corpus, only the files a judged wire's answer rests on, and of each file only what the
rule "loaded, else unique" reads: the functions it defines whose names a judged wire calls, at its own level or
local to another function or a script block, each at its line; the judged calls it makes, each at its line; and its
loads (dot-sources, imports, `using module`, `#requires`, a loop's listing, a script run by its path, a manifest's
entries) of other files of the extract, each as the file PowerShell's parser resolved it to. No line of a corpus's
code is kept: a load is written again as the plainest load of the same kind of the same file, so a skeleton tests
the reader's rule, not its reading of `Join-Path` and loops, which the parser-record tests grade on this
repository's own fixtures.

The files kept: every calling file and every file a wire claims, every file that defines a judged name at its own
level (so that "unique" means what it meant in the whole corpus), the module roots whose modules hold a calling
file with the files that put it there, and every file on a load path from a calling file or such a root to a
defining one (so that "loaded" does too). A load path through a file left out would be a load the extract lost;
none is, since every file on every such path is kept.

Written by hand, once, from the corpora at their commits, with PowerShell's parser (`powershell-ast.ps1`):

  npx tsx --tsconfig ./tsconfig.base.json scripts/oracle/powershell-judged.ts --out <extract.json> \
    --samples <samples.md> dbatools=<folder> al-go=<folder> azurestack-tools=<folder> tsqlt=<folder>

A record the parser already wrote may stand for a folder's run: `dbatools=<folder>@<record.json>`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ExtractFunction` {#symbol-extractfunction}
- Type: interface
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L41)

##### `ExtractFunction` — Summary
A function a file defines, by the name it is written by there and the line it starts on.

#### `ExtractCall` {#symbol-extractcall}
- Type: interface
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L47)

##### `ExtractCall` — Summary
A command a file calls, as written, at its line; `&` or `.` when the call is written with one.

#### `ExtractLoad` {#symbol-extractload}
- Type: interface
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L54)

##### `ExtractLoad` — Summary
A load of another file of the extract, by kind, at the line it stands on; `using module` and `#requires` are imports.

#### `ExtractFile` {#symbol-extractfile}
- Type: interface
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L61)

##### `ExtractFile` — Summary
What the extract keeps of one file.

#### `ExtractCorpus (interface)` {#symbol-extractcorpus-interface}
- Type: interface
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L73)

##### `ExtractCorpus (interface)` — Summary
One corpus: the repository it was read from, its licence, and the files kept.

#### `JudgedWire` {#symbol-judgedwire}
- Type: interface
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L86)
- Extends: [`HandVerdict`](./powershell-verdicts.ts.mdmd.md#symbol-handverdict)

##### `JudgedWire` — Summary
A judged wire: the row of the table, the definition's line, and why the judges said false or arguable.

#### `JudgedExtract` {#symbol-judgedextract}
- Type: interface
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L92)

##### `JudgedExtract` — Summary
The extract as it is committed.

#### `CORPORA` {#symbol-corpora}
- Type: const
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L101)

##### `CORPORA` — Summary
The corpora the table names, with where each was read from and its licence's notice.

#### `extractCorpus (function)` {#symbol-extractcorpus-function}
- Type: function
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L145)
- Parameters: `ast`: [`PowerShellAst`](./powershell-edges.ts.mdmd.md#symbol-powershellast); `rows`: [`HandVerdict`](./powershell-verdicts.ts.mdmd.md#symbol-handverdict)[]

##### `extractCorpus (function)` — Summary
The files of one corpus a judged wire's answer rests on, and what each keeps.

#### `skeletonText` {#symbol-skeletontext}
- Type: function
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L238)
- Parameters: `entry`: [`ExtractFile`](#symbol-extractfile)

##### `skeletonText` — Summary
The text of one skeleton file: each item on its line, items that share a line joined by `;`.

#### `writeSkeleton` {#symbol-writeskeleton}
- Type: function
- Source: [source](../../../../scripts/oracle/powershell-judged.ts#L264)
- Parameters: `corpus`: [`ExtractCorpus`](#symbol-extractcorpus-interface)

##### `writeSkeleton` — Summary
Writes a corpus's skeleton into a folder, one file for each kept, and returns their paths.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:path` - `path`
- `node:process` - `process`
- [`powershell-compare.folderFiles`](./powershell-compare.ts.mdmd.md#symbol-folderfiles)
- [`powershell-edges.PowerShellAst`](./powershell-edges.ts.mdmd.md#symbol-powershellast) (type-only)
- [`powershell-edges.PowerShellDataFileFacts`](./powershell-edges.ts.mdmd.md#symbol-powershelldatafilefacts) (type-only)
- [`powershell-edges.PowerShellScriptFacts`](./powershell-edges.ts.mdmd.md#symbol-powershellscriptfacts) (type-only)
- [`powershell-edges.isDataFileFacts`](./powershell-edges.ts.mdmd.md#symbol-isdatafilefacts)
- [`powershell-edges.parsePowerShellFixture`](./powershell-edges.ts.mdmd.md#symbol-parsepowershellfixture)
- [`powershell-verdicts.HandVerdict`](./powershell-verdicts.ts.mdmd.md#symbol-handverdict) (type-only)
- [`powershell-verdicts.readVerdicts`](./powershell-verdicts.ts.mdmd.md#symbol-readverdicts)
- [`powershell-wires.ParserWorkspace`](./powershell-wires.ts.mdmd.md#symbol-parserworkspace)
- [`powershell-wires.callName`](./powershell-wires.ts.mdmd.md#symbol-callname)
- [`powershell-wires.isManifest`](./powershell-wires.ts.mdmd.md#symbol-ismanifest)
- [`powershell-wires.parserLoads`](./powershell-wires.ts.mdmd.md#symbol-parserloads)
- [`powershell-wires.recordedShippedNames`](./powershell-wires.ts.mdmd.md#symbol-recordedshippednames)
<!-- LIVE-DOC:END Dependencies -->

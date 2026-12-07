# `tests/e2e/scanner-sample.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-sample.ts`
- File Bytes: 9171
- Generated At: 2026-12-07T05:04:57.567Z

## Authored
### Purpose
Writes a made folder into a temporary directory: a .NET Framework solution of eight C# projects and a Windows PowerShell module of 250 functions, the owner's kind of code. The scanning page's progress cases (`scanner-progress.spec.ts`) scan it. It is big enough that the C# and PowerShell readers' tables, each built over every file of its language, take seconds with the processor slowed four times.

### Notes
Written on 2026-12-03. A made folder, rather than a public repository, keeps the suite off the network and lets its size be chosen. It is honest for its use because every file is real C# or PowerShell that the readers read as they read real code. Its contents are not a fixture of what a reader finds; only the page's progress and answering are asked of it.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `makeScannerSample` {#symbol-makescannersample}
- Type: function
- Source: [source](../../../../tests/e2e/scanner-sample.ts#L20)

##### `makeScannerSample` — Summary
A folder made for the scanning page's progress cases: a .NET Framework solution and a Windows PowerShell module of
the owner's kind, written fresh into a temporary folder.

##### `makeScannerSample` — Remarks
Made rather than taken from a public repository so that the suite needs no network and the folder's size is chosen:
enough C# and PowerShell that the two readers' tables built over every file of their language (C#'s types,
`buildTypeTable` in `adapters/csharp.ts`; PowerShell's workspace in `adapters/powershell.ts`) take seconds with the
processor slowed four times, which is what made the progress line stand still for two minutes on DNN Platform
(2026-12-03, `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/`). It is
honest for that purpose because the readers read it as they read real code: every file is valid C# or PowerShell,
with namespaces, `using` lines, base classes and calls across files, functions dot-sourced by a module and calling
one another, so that each table is built from real declarations and every file is read twice, once by each pass. Its
contents are not a fixture of what a reader finds; only the page's progress and its answering are asked of it.

#### `makeScaleShapedSample` {#symbol-makescaleshapedsample}
- Type: function
- Source: [source](../../../../tests/e2e/scanner-sample.ts#L130)

##### `makeScaleShapedSample` — Summary
The made sample of {@link makeScannerSample}, small, with what makes the owner's folders large beside it: committed
NuGet `packages` folders of `<Id>.<Version>` folders with a `repositories.config`, one at the top and one in each
project; `bin` and `obj` beside every project file; images, and SQL Server scripts kept as `.SqlDataProvider` files,
which no reader reads. The shape of the folder of 103,534 files the scanning page was walked on (2026-12-03,
`make-scale-folder.mjs` in that day's `Probes/scanning-page-journey/`), at about a twentieth of its packages, so
that a browser case can list it, count its listings and weigh what the page holds for it in seconds. Honest for
that because listing, counting and holding depend on the folders and files a tree has and how they nest, which it
keeps; what the files hold matters only to the scan, which the cases do not time.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
<!-- LIVE-DOC:END Dependencies -->

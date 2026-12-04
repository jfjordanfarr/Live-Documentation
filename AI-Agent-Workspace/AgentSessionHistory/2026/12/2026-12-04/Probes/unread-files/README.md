# Files the readers could not read: the census, the reader that says so, and the C# grammar mended

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `parse`) for the root (Claude Fable 5.2), on a worktree reset to `3f071bf8a`. It answers a fault another builder found that morning ([the service proxies' record](../service-proxies/README.md)): in WebsitePanel's trunk, `EnterpriseServer.Client/BackupProxy.cs` holds a parameter named `async`; the C# grammar the engine loaded gave a tree whose root was an error, and **the whole file read as no C# at all, 0 symbols, and nothing anywhere said so.** The brief asked for three things, in this order: a census with an oracle that does not share the reader's eyes; the reader saying when it could not read; and the grammar mended at its cause.

## How it was measured

- **The corpora**: every corpus of `scripts/real-repositories/corpora.json`, fetched by the standing run's own fetch (`fetch.ts`) into a cache of this builder's, and this repository's samples (`tests/integration`). `websitepanel-svn` is the same checkout as `websitepanel-trunk`, read whole.
- **[census.mts](census.mts)**: for every file of a tree-sitter language, decoded by the engine's own `decodeSourceText`, the tree's account (whether its root is an error, the outermost error nodes, the supposed tokens) and the lines the engine's `unreadLines` gives; the plain-text count of its declarations by [the oracle](../../../../../../../scripts/oracle/declarations.ts) (comments and strings written over by a lexer of each language's own, then a pattern; no parser); what the reader drew for it in the corpus's scan (the standing run's stored form); and, for C#, Roslyn's own parse. It parses the text as the file holds it, where the C# reader first writes `#if false` sections over: two files differ by that, both named below. `--grammar c-sharp=<wasm>` measures a candidate grammar in the engine's place.
- **[roslyn-declarations.cs](roslyn-declarations.cs)**: Roslyn 4.12's parser over every `.cs` file, its syntax errors and its type declarations, with no preprocessor symbol. **It found no syntax error in any of the 31,660 C# files of the corpora**: every file the grammar could not read is C# the compiler reads.
- **[scan-diff.mts](scan-diff.mts)**: two stored forms of each corpus compared file by file, symbols and dependency lines, for what a change did to the scans.

To run again (from the repository root, with a cache the standing run has fetched, `npm run proof:real-repositories -- --cache <cache> --output <out>`):

```
dotnet run AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/roslyn-declarations.cs -- <folders…> > roslyn.jsonl
npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/census.mts --cache <cache> --roslyn roslyn.jsonl [--languages csharp] [--corpora a,b] [--grammar c-sharp=<wasm>] > census.json
npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/scan-diff.mts <runs-before> <runs-after> [corpus…]
```

## The census of C#

Files with lines the grammar could not read, files read as no C# at all (the root an error), and the lines lost, with the C# grammar the engine loaded until today (`@vscode/tree-sitter-wasm` 0.3.0, tree-sitter-c-sharp 0.23.1) and with the one it loads now (below):

| Corpus | C# files | Unread before: files | whole | lines | Unread now: files | whole | lines |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Dnn.Platform | 3,973 | 117 | 3 | 3,700 | 29 | 0 | 1,946 |
| mojoPortal | 1,900 | 52 | 0 | 96 | 1 | 0 | 2 |
| BugNET | 810 | 5 | 1 | 3,859 | 0 | 0 | 0 |
| Appleseed | 845 | 1 | 0 | 1 | 0 | 0 | 0 |
| Subtext | 871 | 5 | 0 | 5 | 0 | 0 | 0 |
| WebsitePanel's trunk | 2,040 | 11 | 2 | 1,211 | 0 | 0 | 0 |
| WebsitePanel's whole export | 23,446 | 133 | 22 | 13,333 | 0 | 0 | 0 |
| eShopModernizing, BlogEngine, tSQLt | 653 | 0 | 0 | 0 | 0 | 0 | 0 |
| This repository's samples | 152 | 1 | 0 | 1 | 1 | 0 | 1 |
| **All** | 34,690 | **325** | **28** | **22,206** | **31** | **0** | **1,949** |

No file read whole before has an unread line now. In the scans with the old grammar, 12 files whose text declares 20 types were drawn with no symbol at all (Dnn 9 files, 11 types; WebsitePanel's trunk 3 files, 9 types: `BackupProxy.cs`, `ImportProxy.cs`, and `ImportController.cs`, 200 of its 235 lines unread); the whole export's scan ran out of heap before and after (2,048 MiB, as [this morning's wild and legacy scans](../wild-and-legacy/README.md) found), so its stored form holds nothing to count.

### The causes, each with its smallest reproduction

Each reproduction is in [the held test](../../../../../../../scripts/oracle/unreadLines.test.ts), read by hand, and parsed by Roslyn with no error.

| Cause | Files | Whole | Lines | Where | Mended by |
| --- | ---: | ---: | ---: | --- | --- |
| A contextual keyword written as a name: `bool async` passed on (`new object[] { async, … }`, `Run(async)`), `required.Checked`, `await` as a name | 99 | 25 | 18,353 | WebsitePanel (trunk 8, the export 88: every `wsdl.exe` proxy with a `Backup` or `Import` method), BugNET 3 (LumiSoft's `SmartStream.cs` whole) | the patch |
| A directive on a file's last line with no line break after it (`#pragma warning restore 1591`, as Visual Studio ends a web reference or a designer file; `#endregion`) | 53 | 0 | 53 | WebsitePanel 48, BugNET 2, Subtext 2, Appleseed 1 | the patch |
| A semicolon after a type's closing brace and a space (`} ;`) | 3 | 0 | 3 | Subtext | the patch |
| A collection expression (`Links = [];`, C# 12) | 124 | 0 | 369 | Dnn 74, mojoPortal 50 | upstream 0.24.0 |
| A null-conditional assignment (`item?.Selected = true;`, C# 14) | 6 | 0 | 19 | Dnn | upstream 0.24.0 |
| An interpolated verbatim string with a doubled quote (`$@"""version"": ""{v}"""`): the scanner loses its way and the root is an error | 3 | 3 | 545 | Dnn (`SetPackageVersions.cs`, `DnnFormComboBoxItem.cs`, `SiteSettingsController.cs`) | upstream 0.24.0 |
| Others upstream mended between 0.23.1 and 0.24.0 | 6 | 0 | 919 | Dnn 5, mojoPortal 1 | upstream 0.24.0 |
| **A conditional section inside a declaration or an expression**: `#if` between a class's name and its base list, around attributes, inside an argument list, splitting a `try` from its `catch` | 30 | 0 | 1,948 | the log4net Dnn holds 29 (`LoggingEvent.cs` 1,249 of its 1,520 lines, `OptionConverter.cs` 609 of 639), mojoPortal's `ModuleWrapper.ascx.cs` | **not mended**: each line is said unread, and the readers' ledger keeps the cause |
| A line separator (U+2028) C# takes for a line break, before `#if false` | 1 | 0 | 1 | the sample `LineSeparatorDirective.cs`, written to test exactly that | not mended; said unread |

Two files the census counts differently from the reader: `TriCheckedState.cs` (Dnn) and the sample `LineSeparatorDirective.cs` hold `#if false`, which the reader writes over before parsing; the census parsed the text as written.

### The other tree-sitter languages

| Language | Files | With unread lines | Whole | Lines | Files drawn with fewer declarations than their text makes |
| --- | ---: | ---: | ---: | ---: | --- |
| PowerShell (the engine's own grammar) | 2,274 | 101 | 1 (AL-Go's `WorkflowInitialize.Test.ps1`) | 2,313 | 5, 20 functions (dbatools' `Find-DbaInstance.ps1`, AzureStack's `asdk-prechecker.ps1` and `InternalBackupUtils.psm1`, AL-Go's `DetermineProjectsToBuild.psm1` and `TelemetryHelper.psm1`) |
| Python, Ruby, C and C++, Go, Java, Rust | 200 (the samples and a few corpus files) | 0 | 0 | 0 | none |

PowerShell's unread lines are now said like C#'s. Its causes were not grouped here; the PowerShell grammar is held to PowerShell's own parser by [the November 19 probe](../../../../11/2026-11-19/Probes/powershell-wires/README.md), and is the next grammar to read this way.

## What the reader says now, and where

A reader that draws from a tree hands on the lines its grammar could not read (`unreadLines` in `treeSitter.ts`: each outermost error node's lines; the line of each token the grammar had to suppose; where that token is one the grammar hides, as C#'s identifier token is, the line of the node that holds it; a root that is itself an error, every line). C#, Java, Go, Rust, C and C++, PowerShell and Python do; Ruby takes only comments from its tree and draws by patterns.

- **The Live Doc**: a Metadata line after the `Entry` lines, `- Unread Lines: 1-349` or `- Unread Lines: 553, 575-576, 1632`. What the doc's generated sections say holds for the other lines only. In this repository: `scripts/oracle/sql-scriptdom.cs` and `csharp-compiler.cs` (their `#:package` directives) with the old grammar, `Tools.Tests.ps1` and `LineSeparatorDirective.cs` with any.
- **The stored form**: the file record's mark bit 4 and a list of runs; in the text form `[path,"unread-lines",[[from,to],…]]` (`.mdmd/layer-3/stored-form.mdmd.md`, sections 4.3 and 8). The page's graph (`graphOf`) and the command line's (`deriveLiveDocGraph`) both carry it.
- **The command line, at the end of a run**: `[live-docs] Partly read, so their docs name the lines their reader could not read: scripts/oracle/csharp-compiler.cs (1-4); …`, every file by name with its lines (the sentence as first written, "Lines a reader could not read, of which the docs say nothing", read as though the docs did not say so; reworded the same day).
- **`inspect --reachable`**: a file nothing reaches with unread lines is listed as **partly read**, apart from the unreachable and from the kinds no reader handles: what its unread lines declare or use is unknown, so it is not dead code.
- **The standing run's table**: a column of files with lines not read for every corpus, a list of them, and a column by kind (`scripts/real-repositories`).
- **The Explorer's Knowledge Sources**, since the evening of 2026-12-04: a list "Partly read" beside "Unsupported", apart from the unreachable, each file with its unread lines ("lines 12"), and the same list with its lines in the panel's JSON (`reach.partlyRead`); the panel and `inspect --reachable` call the one walk (`reachability`) and the one wording of the lines (`lineSpansWords`), and agree file for file on this repository (315 unreachable, 24 unsupported, 1 partly read, 46 reached only from tests). Its first form left the files out of every list, and `knowledge-sources.spec.ts` caught it; the spec now holds the list too. [The still](knowledge-sources-partly-read.png).
- **Not yet**: the Explorer's cards (a fork for the root, below); the history's summaries (`history/summary.ts`), which carry no such field, so a past commit's reachability cannot tell a partly read file.

## The grammar: candidates and choice

Measured over the 325 files the old grammar could not read whole (and, for the chosen one, over all 34,690 C# files, for anything read before and not now):

| Candidate | Still unread: files | whole | lines | Bytes | Gzip (-9) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `@vscode/tree-sitter-wasm` 0.3.0 (tree-sitter-c-sharp 0.23.1), the engine's until today | 325 | 28 | 22,206 | 5,103,332 | 302,840 |
| upstream 0.23.5 (npm) | 198 | 28 | 21,830 | 5,350,581 | 316,572 |
| upstream 0.24.0 (npm; the same bytes rebuilt with this repository's `tree-sitter-cli` 0.27.1) | 186 | 1 | 12,461 | 7,252,213 | 396,986 |
| **0.24.0 with this patch** (`packages/engine/grammars/c-sharp`) | **31** | **0** | **1,949** | **7,352,243** | **406,952** |

Upstream had not mended contextual keywords as names: 0.24.0 still reads `{ async, taskId }` as an error. The patch (`grammar.patch`, 194 lines of `grammar.js` and `src/scanner.c`) adds `async`, `await`, `required` and `with` to the names the grammar allows (`with` after the census: this repository's own `scripts/oracle/sql-scriptdom.cs` names a pattern's designation so); keeps `async x => x` and `async () => { }` the async lambdas C# reads (a lambda's return type stands only before a parenthesized parameter list, C#'s own rule, and `async` before a lambda is a modifier of higher dynamic precedence); ends a directive at the end of the file through an external token; and lets the optional semicolon after a type follow a space. Upstream's 193 corpus trees all still pass; this folder's six fail on unpatched 0.24.0 and pass patched. The census was run again over all 34,690 C# files with the committed build, `with` among its names: the same 31 files and 1,949 lines, and no file read whole by the build before it or by the bundled grammar has an unread line.

**What it costs**: the page carries the grammar gzipped in base64, so the scanning page grows by about 139 KB (104 KB gzipped). Loading it into `web-tree-sitter` took a median of 23 ms against 13 to 15 ms (seven loads each, Node, the same machine, twice). Parsing every C# file of the census took 883.6 s against 866.5 s, the two run side by side at a load of 10 to 25 (2 % more). No measurement was made on a weak Windows machine.

**What the change of today did to the standing run's scans**, measured by [scan-diff.mts](scan-diff.mts) over the scans before (this morning's code, the old grammar) and after (the committed code and grammar), every corpus but WebsitePanel's whole export, whose scan runs out of heap either way:

| Corpus | Files changed | Symbols gained | lost | Dependency lines gained | lost | Files with lines not read |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dnn.Platform | 38 | 182 | 17 | 18 | 3 | 29 |
| BugNET | 35 | 110 | 4 | 38 | 34 | 0 |
| WebsitePanel's trunk | 7 | 86 | 0 | 19 | 0 | 0 |
| mojoPortal | 3 | 9 | 0 | 0 | 0 | 1 |
| eShopModernizing, Appleseed, tSQLt | 0 | 0 | 0 | 0 | 0 | 3, 1, 3 (PowerShell) |
| dbatools, AL-Go, AzureStack-Tools, LazyWinAdmin | 0 | 0 | 0 | 0 | 0 | 46, 30, 9, 8 (PowerShell) |
| Subtext, BlogEngine, News Articles, utPLSQL, Bitwarden's SQL | 0 | 0 | 0 | 0 | 0 | 0 |

**One real loss, said nowhere:** log4net's `RollingFileAppender.cs` (Dnn) loses 11 methods (`OpenFile`, `GetNextOutputFileName`, `ExistingInit`, `ActivateOptions`, `RollOverTime` and six more). An `#if !NETCF` opens a `try {` whose `} finally { … }` stands in a second `#if`; reading both branches, 0.24.0's grammar matches the braces otherwise than 0.23.1 did and takes the methods after it for local functions of the method before, with no error on their lines, so they are neither drawn nor said unread. It is the unmended cause (a conditional section inside a declaration); the held test counts types, not members, and does not see it. Every other symbol "lost" was read by hand: it is the same symbol under a new heading, `Dispose (method overload 1)` where a file now draws a `Dispose` in each branch of an `#if`, or `class SmartStream (class)` where the file gained a constructor of its name, and a dependency line "lost" is a line into it whose anchor moved with it. In detail: files the old grammar lost gained their symbols and lines (WebsitePanel's two proxies, LumiSoft's `SmartStream.cs`, Dnn's three root errors); a symbol's anchor changed where a file gained an overload, and the lines into it moved with it. One shape changed under the reader: 0.24.0 gives a named attribute argument (`[ServiceContract(Namespace = "…")]`) a `name` field of its own, which the reader read as positional, so the estate sample's two WCF contracts fell back to `http://tempuri.org/`; `attributesOf` in `csharp.ts` reads the new field (the estate sample's tests caught it).

## The independent review, and what came of it

One reviewer of this builder's tier (`parse-review`), given the code, the corpora and the four guarantees and none of these conclusions, asked to break them:

| Found | Kind | Now |
| --- | --- | --- |
| A type, or a member, inside `#if` / `#elif` / `#else` around declarations was never drawn and never said unread: the reader's walk took the grammar's `preproc_if` for an expression. 15 declarations in 10 corpus files (log4net's `InterProcessLock` under `#if !NETCF`, mojoPortal's `Net35IOHelper` under `#if NET35`). Old, the old grammar the same | silent miss | **mended**: the reader walks every branch of a conditional section among declarations (`sectionedChildren` in `csharp.ts`), as its other rules read every branch; two reproductions in the held test, one ledgered (a type's header split across branches, whose lines are said unread) |
| `deriveLiveDocGraph` copied a doc field by field and left `unreadLines` out, so `inspect` called a partly read file unreachable | a field dropped | mended, with a test |
| The Explorer's Knowledge Sources lists reachability's `unread` under "Unsupported", "No reader handles these kinds of file yet": false for a C# file once its unread lines joined that list | mislabel | reachability now keeps such files apart, as `partlyRead`; the Explorer does not yet show that list (the fork below) |
| `withoutFalseSections` takes a `#if false` line inside a verbatim string for a directive and hides a real type after it, with no unread line | silent miss, old | not mended; the reader's own comment states the limit |
| The patched optional semicolon skips white space, so a type's node now ends at the next token; the held test stripped no `@` from drawn names; the oracle counts `foreach (var record in …)` as a record; the doc accepts a line number past what the stored form takes | small | the `@` mended; the others noted |

What held, in the reviewer's words: over all 32,481 C# files of eight corpora, a digest of the reader's whole answer under the old grammar and the new differed in 52 files, every one a file the old grammar could not read whole; 0 newly unread. 3,000 random mutations across Python, C#, PowerShell and C and C++: every tree with an error reported a line, every error node overlapped one, every reported line lay inside one.

## Decided here, and open

- **Decided: one fact, runs of lines.** Whether a file was read "in whole" or "in part" is not a second fact: a root that is an error spans every line, and a file with one bad statement says that one line. A tree-sitter tree recovers around a local error, so a reader's sections still hold what the rest of the file declares.
- **Decided: a Metadata line, not a section, and not the authored note.** Unsupported kinds keep their path-derived rule and their authored note; a file of a supported kind that could not be read is a generated, changing fact, so it is generated.
- **Decided: 0.24.0 with a patch,** over a patched 0.23.1, which would have needed every fix of upstream's year backported, and over unpatched 0.24.0, which keeps the WebsitePanel fault. One build script for every grammar of the engine's own, `packages/engine/grammars/build.sh <name>`, in place of PowerShell's own copy; it rebuilt PowerShell's committed wasm byte for byte.
- **Open, for the root and the owner: how the Explorer shows it.** The engine and the command line carry it; the page does not yet say it. Three forms, in words: (1) a file whose unread lines span it whole recedes as an unsupported file does, with the sentence "Live Documentation could not read this file's C#" in place of "cannot read .yml files yet", and a part-unread file shows the lines in its reader panel only; (2) a mark of the caution hue on the card's corner for any unread line, its lines under the pointer; (3) no sign on the card: a list "Partly read" in Knowledge Sources beside "Unsupported", and the lines in the reader panel. Recommended: (3) now and (1) for the whole-file case, since it reuses the sign the owner chose for "nothing of this is on the map"; (2) adds a sign of our own for a rare state. Whether a doc's runs cover the whole file needs the file's line count, which the doc does not carry; the reader knows it, and could write the runs as `all` when the root is an error, if the picture wants it.
- **Next**: the remaining cause (a conditional section inside a declaration) is the grammar's, and besides its said lines it costs `RollingFileAppender.cs`'s 11 methods, said nowhere: a mend in the grammar's handling of directives, since a reader cannot mend it without rewriting text, which the brief ruled out, and a held test of members as well as types; the PowerShell census grouped by cause, as C#'s is here; the history's summaries carrying the field; the Explorer's form (above); offering the patch upstream with its corpus tests.
